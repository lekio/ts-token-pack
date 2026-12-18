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

const args = process.argv.slice(2)
const options = parseArgs(args)
const cwd = options.baseExecutionDir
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
    console.error('❌ No valid TypeScript inputs found')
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
                : file.replace(/\.tsx?$/i, ext => ext === '.tsx' ? '.min.tsx' : '.min.ts')
        )

        fs.writeFileSync(outFile, compressed, 'utf8')
        console.log(`✅ Packed Standalone: ${path.relative(cwd, outFile)}`)
    }
} else {
    const parts: string[] = []

    for (const file of targets) {
        const content = (await compressFile(file, options.stripComments, options.verbose, eslintEngine)).trim()
        if (!content) continue

        const relativePath = path.relative(cwd, file).replaceAll('\\', '/')
        parts.push(`// ==========================================\n// File: ${relativePath}\n// ==========================================\n${content}`)
    }

    const outFile = path.resolve(cwd, options.outFile ?? 'bundle.min.ts')
    fs.writeFileSync(outFile, parts.join('\n\n') + '\n', 'utf8')
    console.log(`✅ Packed Monolithic Bundle: ${path.relative(cwd, outFile)}`)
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
        ts-token file.ts [more.ts]
        ts-token --pack
        ts-token --pack src/*.ts
        ts-token --pack src/*.ts --out bundle.min.ts

        Flags:
        --pack            Bundle matched TS files into one TS output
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
        targets: []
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
        file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    )

    const transformed = transformSourceFile(sourceFile)
    const printer = ts.createPrinter({
        newLine: ts.NewLineKind.LineFeed,
        removeComments: stripComments,
        omitTrailingSemicolon: true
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
        ? ['**/*.{ts,tsx}']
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
        /\.tsx?$/i.test(file) &&
        !/\.d\.ts$/i.test(file) &&
        !/\.min\.tsx?$/i.test(file) &&
        !/bundle(\.min)?\.tsx?$/i.test(path.basename(file))
    )
}

function isSafePropertyAccessName(name: string): boolean {
    return /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u.test(name)
}

function isTargetLoop(node: ts.Node): node is ts.ForStatement | ts.ForOfStatement | ts.ForInStatement | ts.WhileStatement {
    return (
        ts.isForStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isWhileStatement(node)
    )
}

function transformSourceFile(sourceFile: ts.SourceFile): ts.SourceFile {
    const transformer: ts.TransformerFactory<ts.SourceFile> = context => {
        const { factory } = context

        const visit = (node: ts.Node): ts.VisitResult<ts.Node> => {
            if (ts.isParenthesizedExpression(node)) {
                if (ts.isObjectLiteralExpression(node.expression)) {
                    return ts.visitEachChild(node, visit, context)
                }
                return ts.visitNode(node.expression, visit)
            }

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
                    return factory.createPropertyAccessExpression(updated.expression, arg.text)
                }
                return updated
            }

            if (ts.isArrowFunction(node)) {
                const updated = ts.visitEachChild(node, visit, context)
                if (ts.isBlock(updated.body) && updated.body.statements.length === 1) {
                    const [stmt] = updated.body.statements
                    if (ts.isReturnStatement(stmt) && stmt.expression) {
                        return factory.updateArrowFunction(
                            updated,
                            updated.modifiers,
                            updated.typeParameters,
                            updated.parameters,
                            updated.type,
                            updated.equalsGreaterThanToken,
                            stmt.expression
                        )
                    }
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