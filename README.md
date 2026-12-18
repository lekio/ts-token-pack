# ts-token-pack

A high-density TypeScript source code packer designed specifically to optimize token usage and BPE efficiency for LLM prompts and context injection.

## Overview
`ts-token-pack` is a self-contained CLI utility that compresses TypeScript (`.ts` / `.mts`) source code into an LLM-optimized format. Instead of generic regex manipulation, it leverages the TypeScript Compiler API to safely transform the AST, combined with an aggressive native ESLint post-pass to eliminate formatting noise while keeping the source code valid, runnable, and idempotent.

## Why BPE-Friendly (Not Just Shorter Bytes)
Byte size and token count do not scale linearly under modern BPE tokenizers:

- **Fewer Boundary Splits:** Removing redundant indentation, optional braces, trailing commas, and semicolons eliminates standalone whitespace/punctuation tokens that fragment lines into extra sub-tokens.
- **Idiomatic High-Frequency Forms:** Enforcing compact canonical TypeScript syntax (`T[]` over `Array<T>`, `Record<K,V>` over index signatures, `interface` method signatures, object shorthands, `as-needed` arrow parens) favors patterns that tokenizers merge more densely and LLMs see more often during pretraining.
- **Signal Over Minification:** Identifiers, types, and runtime semantics are preserved so the model keeps full reasoning sharpness and code pinpointing accuracy.

## Benchmarks
Measured with local tokenizers (`o200k_base`, `cl100k_base`, and `google:gemma4:gemini-3.5-flash`) on two real-world TypeScript codebases (with `typeAware` enabled via `tsconfig.json`):

| Codebase | Size (raw → packed) | o200k_base | cl100k_base | gemma4 |
| :--- | :--- | :---: | :---: | :---: |
| (102 files, 16 kLOC) | 566,560 B → 413,143 B (**−27.1%**) | 129,075 → 105,238 (**−18.5%**) | 129,308 → 105,498 (**−18.4%**) | 150,680 → 120,327 (**−20.1%**) |
| (89 files, 6 kLOC) | 192,186 B → 139,955 B (**−27.2%**) | 45,957 → 38,224 (**−16.8%**) | 45,569 → 37,803 (**−17.0%**) | 53,890 → 44,340 (**−17.7%**) |

*All runs completed with zero fix warnings, zero errors, and valid TypeScript syntax.*
*Self-hosted: ts-token-pack packs itself cleanly, and the resulting .min.ts build re-packs its own source identically.*

## Features
- **AST-Driven Compression:** Re-prints code via the TypeScript compiler to enforce object shorthands, simplify safe property access, and remove redundant structural elements safely.
- **Token-Shredding Post-Pass:** Uses an embedded native ESLint + `@stylistic` configuration tuned against real tokenizers. Automatically enables type-aware rules when a `tsconfig.json` is present in `--cwd` (with a safe fallback for loose root `.ts`/`.mts` files).
- **Zero-Dependency Host Setup:** Operates entirely out of its own directory. The target codebase does not need ESLint or TypeScript installed.
- **Flexible Modes:** Outputs a monolithic bundle with compact `// File: <path/from/project-root>` headers or emits side-by-side `.min.ts` / `.min.mts` files.

## Installation

Prerequisites: Node.js >= 24.

From your local clone of the `ts-token-pack` repository:

1. Install dependencies:
    ```bash
    npm install
    ```

2. Link the binary globally to make it available across your system:
    ```bash
    npm link
    ```

## Usage

### Bundle Mode

Aggressively packs and minifies all matched files into a single monolithic output (defaults to `**/*.{ts,mts}` when no target is given, and `bundle.min.ts` when `--out` is omitted):

```bash
ts-token-pack --pack
ts-token-pack --pack src/*.ts --out bundle.min.ts
```

Common build/ignored directories (`node_modules`, `dist`, `.git`, `.next`, `.turbo`, `coverage`, `build`, `output`) as well as `.d.ts`/`.d.mts`, `.min.ts`/`.min.mts` files are skipped automatically.

### Standalone Mode

Optimizes individual files into `.min.ts` / `.min.mts` outputs without merging them:

```bash
ts-token-pack src/test.ts
```

### Flags

* `--pack`            Bundle matched `.ts`/`.mts` files into one single output
* `--out <file>`      Output file path (defaults to `bundle.min.ts` in `--pack` mode; single target only otherwise)
* `--cwd <dir>`       Base directory for resolving targets and outputs (defaults to `process.cwd()`)
* `--no-lint`         Skip the automated token-shredding ESLint pass
* `--keep-comments`   Preserve original source comments
* `--verbose`         Print non-autofixable rule warnings and errors

## Caveats & Limitations

* **Scope:** Targets `.ts` and `.mts` source files only (no `.tsx`/`.jsx`/`.cts`).
* **Read-Only / One-Off Analysis Scope:** Intended strictly for read-only processing, making it best suited for one-off codebase summaries, logic analysis, checking for potential optimizations and bug hunting. Because the AST re-synthesis and formatting compression alter the visual layout (indentation, line choices, token shorthand), the output exhibits structural drift from the original source files. It should not be used as a source for bidirectional agentic workflows.

## License

This project is licensed under the [GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.en.html).

See the [LICENSE](LICENSE) file for the full license text.
