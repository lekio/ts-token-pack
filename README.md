# ts-token-pack

A high-density TypeScript source code packer designed specifically to optimize token usage for LLM prompts and context injection.

## Overview
`ts-token-pack` is a self-contained CLI utility that compresses TypeScript/TSX source code into an LLM-optimized format. Instead of using generic regex string manipulation, it leverages the TypeScript Compiler API to safely transform the AST, combined with an aggressive automated ESLint post-pass to shred unnecessary formatting tokens (whitespace, indentation, optional braces, semicolons) while keeping the source code perfectly valid and runnable.

## Features
- **AST-Driven Compression:** Re-prints code via the TypeScript compiler to flatten expressions, enforce object shorthands, and remove redundant structural elements safely.
- **Token-Shredding Post-Pass:** Uses an embedded, highly tailored ESLint configuration to programmatically compress formatting tokens (e.g., stripping semicolons, forcing dense indentation, removing optional block wrappers).
- **Zero-Dependency Host Setup:** The tool operates entirely out of its own directory. The target codebase does not need ESLint or TypeScript configurations to be compatible.
- **Flexible Modes:** Outputs as a monolithic code bundle for multi-file contexts, or processes individual source files in-place.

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

Aggressively packs and minifies all matched files into a single monolithic output:

```bash
ts-token-pack --pack src/*.ts --out bundle.min.ts
```

### Standalone Mode

Optimizes individual files without merging them:

```bash
ts-token-pack src/test.ts
```

### Flags

* `--pack`            Bundle matched TS files into one single output
* `--out <file>`      Output file path
* `--cwd <dir>`       Base directory for resolving targets and outputs (defaults to `process.cwd()`)
* `--no-lint`         Skip the automated token-shredding ESLint pass
* `--keep-comments`   Preserve original source comments
* `--verbose`         Print non-autofixable rules warnings and errors

## Caveats & Limitations

* **Read-Only / One-Off Analysis Scope:** This tool is intended strictly for read-only processing, making it best suited for one-off codebase summaries, logic analysis, checking for potential optimizations and bug hunting rather than bidirectional editing workflows. Because the AST re-synthesis and formatting compression alter the visual layout (indentation, line choices, token shorthand), the output exhibits structural drift from the original source files. It should not be used as a source for bidirectional agentic code modifications.

## License

This project is licensed under the [GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.en.html).

See the [LICENSE](LICENSE) file for the full license text.