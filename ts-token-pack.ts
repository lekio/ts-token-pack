#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { ESLint } from 'eslint'
import { createConfig } from './eslint.config.mjs'

type CliOptions = {
    pack: boolean
    outFile?: string
    lint: boolean
    stripComments: boolean
    verbose: boolean
    baseExecutionDir: string
    targets: string[]
}

const IGNORED_DIRS = new Set([
    'node_modules',
    'dist',
    '.git',
    '.next',
    '.turbo',
    'coverage',
    'build',
    'output',
])

const PROJECT_ROOT_MARKERS = ['package.json', 'tsconfig.json', '.git']
const SHEBANG_RE = /^#![^\r\n]*(?:\r?\n|$)/

const args = process.argv.slice(2)
const options = parseArgs(args)
const cwd = options.baseExecutionDir
const projectRoot = findProjectRoot(cwd)
const targets = resolveTargets(cwd, options)

if (!options.pack && options.targets.length === 0) {
    printUsage()
    process.exit(1)
}

if (!options.pack && options.outFile && targets.length > 1) {
    console.error('❌ Error: Cannot use --out with multiple targets unless --pack is enabled.')
    process.exit(1)
}

if (targets.length === 0) {
    console.error('❌ No valid TypeScript (.ts/.mts) inputs found')
    process.exit(1)
}

const hasTsConfig = fs.existsSync(path.join(cwd, 'tsconfig.json'))

const eslintEngine = options.lint
    ? new ESLint({
        overrideConfigFile: true,
        overrideConfig: createConfig({ typeAware: hasTsConfig }),
        fix: true,
        cwd,
        errorOnUnmatchedPattern: false,
    })
    : null

if (!options.pack) {
    for (const file of targets) {
        const compressed = await compressFile(file, options.stripComments, options.verbose, eslintEngine)

        const outFile = path.resolve(
            cwd,
            options.outFile && targets.length === 1
                ? options.outFile
                : file.replace(/\.m?ts$/i, ext => ext.toLowerCase() === '.mts' ? '.min.mts' : '.min.ts')
        )

        fs.writeFileSync(outFile, compressed, 'utf8')
        console.log(`✅ Packed Standalone: ${toPosixRelative(cwd, outFile)}`)
    }
} else {
    const parts: string[] = []
    let bundleShebang = ''

    for (const file of targets) {
        let content = (await compressFile(file, options.stripComments, options.verbose, eslintEngine)).trim()
        if (!content) continue

        const shebangMatch = content.match(SHEBANG_RE)
        if (shebangMatch) {
            if (!bundleShebang && parts.length === 0) bundleShebang = shebangMatch[0].trimEnd()
            content = content.slice(shebangMatch[0].length).trimStart()
            if (!content) continue
        }

        const relativePath = toPosixRelative(projectRoot, file)
        parts.push(`// File: ${relativePath}\n${content}`)
    }

    const header = bundleShebang ? `${bundleShebang}\n` : ''
    const outFile = path.resolve(cwd, options.outFile ?? 'bundle.min.ts')
    fs.writeFileSync(outFile, `${header}${parts.join('\n\n')}\n`, 'utf8')
    console.log(`✅ Packed Monolithic Bundle: ${toPosixRelative(cwd, outFile)}`)
}

function findProjectRoot(startDir: string): string {
    let dir = path.resolve(startDir)
    while (true) {
        if (PROJECT_ROOT_MARKERS.some(marker => fs.existsSync(path.join(dir, marker)))) {
            return dir
        }
        const parent = path.dirname(dir)
        if (parent === dir) return path.resolve(startDir)
        dir = parent
    }
}

function toPosixRelative(baseDir: string, filePath: string): string {
    return path.relative(baseDir, filePath).replaceAll('\\', '/')
}

async function compressFile(
    file: string,
    stripComments: boolean,
    verbose: boolean,
    engine: ESLint | null
): Promise<string> {
    const transformed = printTransformedFile(file, stripComments)
    if (!engine) return transformed

    try {
        const [result] = await engine.lintText(transformed, { filePath: file })
        if (!result) return transformed

        const ignoredMessage = result.messages.find(
            msg => msg.ruleId === null && /ignored|outside of base path/i.test(msg.message)
        )
        if (ignoredMessage) {
            if (verbose) console.warn(`⚠️ ESLint skipped ${path.basename(file)}: ${ignoredMessage.message}`)
            return transformed
        }

        const fatalError = result.messages.find(msg => msg.fatal === true)
        if (fatalError) {
            console.error(
                `❌ Syntax error after transform in ${path.basename(file)}: ${fatalError.message}` +
                `${fatalError.line ? ` (${fatalError.line}:${fatalError.column ?? 1})` : ''}`
            )
            return transformed
        }

        if (verbose) {
            for (const msg of result.messages) {
                const level = msg.severity === 2 ? 'error' : 'warn'
                console.warn(
                    `   ${level} ${path.basename(file)} [${msg.ruleId ?? 'eslint'}]: ${msg.message}` +
                    `${msg.line ? ` (${msg.line}:${msg.column ?? 1})` : ''}`
                )
            }
        }

        return result.output ?? transformed
    } catch (error) {
        console.error(
            `❌ Programmatic ESLint failure for ${path.basename(file)}:`,
            error instanceof Error ? error.message : error
        )
        return transformed
    }
}

function printUsage(): void {
    console.error(`Usage:
        ts-token-pack file.ts [more.ts|more.mts]
        ts-token-pack --pack
        ts-token-pack --pack src/*.ts
        ts-token-pack --pack src/*.{ts,mts} --out bundle.min.ts

        Flags:
        --pack            Bundle matched TS/MTS files into one output
        --out <file>      Output file path
        --cwd <dir>       Base directory for resolving targets and outputs
        --no-lint         Skip ESLint post-pass
        --keep-comments   Preserve comments
        --verbose         Print non-autofixable rules warnings and errors
    `)
}

function parseArgs(argv: string[]): CliOptions {
    const out: CliOptions = {
        pack: false,
        lint: true,
        stripComments: true,
        verbose: false,
        baseExecutionDir: process.cwd(),
        targets: [],
    }

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (arg === '--pack') out.pack = true
        else if (arg === '--out') out.outFile = argv[++i]
        else if (arg === '--cwd') out.baseExecutionDir = path.resolve(argv[++i] ?? process.cwd())
        else if (arg === '--no-lint') out.lint = false
        else if (arg === '--keep-comments') out.stripComments = false
        else if (arg === '--verbose') out.verbose = true
        else out.targets.push(arg)
    }

    return out
}

function printTransformedFile(file: string, stripComments: boolean): string {
    const source = fs.readFileSync(file, 'utf8')
    const sourceFile = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS
    )

    const transformed = transformSourceFile(sourceFile)
    const printer = ts.createPrinter({
        newLine: ts.NewLineKind.LineFeed,
        removeComments: stripComments,
        omitTrailingSemicolon: true,
    })

    return printer.printFile(transformed)
}

function dedupe<T>(values: T[]): T[] {
    return [...new Set(values)]
}

function hasIgnoredSegment(relPath: string): boolean {
    return relPath.split(/[\\/]/).some(segment => IGNORED_DIRS.has(segment))
}

function resolveTargets(cwd: string, options: CliOptions): string[] {
    const patterns = options.pack && options.targets.length === 0
        ? ['**/*.{ts,mts}']
        : options.targets

    const out: string[] = []
    for (const target of patterns) {
        const directPath = path.resolve(cwd, target)
        if (!target.includes('*') && fs.existsSync(directPath)) {
            if (isPackableTs(directPath)) out.push(directPath)
            continue
        }

        const matches = fs.globSync(target, { cwd })
        for (const rel of matches) {
            if (hasIgnoredSegment(rel)) continue
            const resolved = path.resolve(cwd, rel)
            if (isPackableTs(resolved)) out.push(resolved)
        }
    }
    return dedupe(out)
}

function isPackableTs(file: string): boolean {
    return (
        fs.existsSync(file) &&
        fs.statSync(file).isFile() &&
        /\.m?ts$/i.test(file) &&
        !/\.d\.m?ts$/i.test(file) &&
        !/\.min\.m?ts$/i.test(file) &&
        !/bundle(\.min)?\.m?ts$/i.test(path.basename(file))
    )
}

function isSafePropertyAccessName(name: string): boolean {
    return /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u.test(name)
}

type TargetLoop =
    | ts.ForStatement
    | ts.ForOfStatement
    | ts.ForInStatement
    | ts.WhileStatement
    | ts.DoStatement

function isTargetLoop(node: ts.Node): node is TargetLoop {
    return (
        ts.isForStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isWhileStatement(node) ||
        ts.isDoStatement(node)
    )
}

function transformSourceFile(sourceFile: ts.SourceFile): ts.SourceFile {
    const transformer: ts.TransformerFactory<ts.SourceFile> = context => {
        const { factory } = context

        const visit = (node: ts.Node): ts.VisitResult<ts.Node> => {
            if (ts.isObjectLiteralExpression(node)) {
                const updated = ts.visitEachChild(node, visit, context)
                return factory.updateObjectLiteralExpression(
                    updated,
                    updated.properties.map(prop => {
                        if (
                            ts.isPropertyAssignment(prop) &&
                            ts.isIdentifier(prop.name) &&
                            ts.isIdentifier(prop.initializer) &&
                            prop.name.text === prop.initializer.text
                        ) return factory.createShorthandPropertyAssignment(prop.name)
                        return prop
                    })
                )
            }

            if (ts.isElementAccessExpression(node)) {
                const updated = ts.visitEachChild(node, visit, context)
                const arg = updated.argumentExpression
                if (arg && ts.isStringLiteral(arg) && isSafePropertyAccessName(arg.text)) {
                    return updated.questionDotToken
                        ? factory.createPropertyAccessChain(updated.expression, updated.questionDotToken, arg.text)
                        : factory.createPropertyAccessExpression(updated.expression, arg.text)
                }
                return updated
            }

            if (isTargetLoop(node)) {
                const updated = ts.visitEachChild(node, visit, context)
                if (ts.isBlock(updated.statement) && updated.statement.statements.length > 0) {
                    const statements = [...updated.statement.statements]
                    const lastStmt = statements[statements.length - 1]
                    if (lastStmt && ts.isContinueStatement(lastStmt) && !lastStmt.label) {
                        statements.pop()
                        const newBlock = factory.createBlock(statements, true)
                        if (ts.isForStatement(updated)) {
                            return factory.updateForStatement(updated, updated.initializer, updated.condition, updated.incrementor, newBlock)
                        }
                        if (ts.isForOfStatement(updated)) {
                            return factory.updateForOfStatement(updated, updated.awaitModifier, updated.initializer, updated.expression, newBlock)
                        }
                        if (ts.isForInStatement(updated)) {
                            return factory.updateForInStatement(updated, updated.initializer, updated.expression, newBlock)
                        }
                        if (ts.isDoStatement(updated)) {
                            return factory.updateDoStatement(updated, newBlock, updated.expression)
                        }
                        return factory.updateWhileStatement(updated, updated.expression, newBlock)
                    }
                }
                return updated
            }

            return ts.visitEachChild(node, visit, context)
        }

        return root => ts.visitNode(root, visit) as ts.SourceFile
    }

    const result = ts.transform(sourceFile, [transformer])
    try {
        return result.transformed[0] as ts.SourceFile
    } finally {
        result.dispose()
    }
}