# Language Server Rules

Apply to `packages/language-server/**`.

## Architecture

- Language-server behavior depends on Dialtone data sources and query behavior.
- Keep protocol-facing responses stable and quiet.
- Do not write debug output to stdout in server code; use `console.error` (`console.log` and `console.info` both write to stdout).
- Embedded documents: a Vue template is `template`, each `<style>` block is `style_<n>`, and a whole `.css` or `.less` file is `style_0`. Gate style services with `startsWith('style')`; style mappings need `verification: true` for diagnostics.

## Data

- When completions or docs lookup depend on generated data, update or rebuild the owning package instead of editing generated output directly.
- Tokens come from `dialtone-tokens/dist/doc.json`. Only tokens with a structured deprecation record (`replacements`) are flagged as deprecated.

## Verification

- Build the language server after source changes: `pnpm nx run dialtone-language-server:build`.
- Run the provider-level tests: `pnpm nx run dialtone-language-server:test`.
- The extension releases only when something under `packages/language-server/vscode/` changes.
- Run relevant query-core validation when data/search behavior changes.
