---
paths:
  - "packages/language-server/**"
---

# Language Server Rules

The Dialtone language server provides IDE completions for utility classes, design tokens, and Vue components. Built on Volar; consumed via the VSCode extension and any LSP-aware editor.

## Subpackages

```text
packages/language-server/
├── server/          # The LSP itself — @volar/language-server
└── vscode/          # VSCode extension wrapper
```

Both have their own `package.json`, `tsconfig.json`, and `CHANGELOG.md`. They version independently.

## Server Architecture

- Built on `@volar/language-server` and `@volar/language-service`
- `src/index.ts` is the connection entry — wires services and the language plugin
- `src/services/` — one file per Dialtone domain (`dialtone-tokens`, `dialtone-classes`, `dialtone-components`)
- `src/resolvers/` — completion item builders that pull from data sources
- `src/language-plugin.ts` — the Volar language plugin
- `src/embedded-codes.ts` (top-level SFC blocks, parsed with `vscode-html-languageservice`) and `src/deprecated-tokens.ts` — free of Volar's runtime, so tests can run them on their own
- `src/generated/token-occurrences.js` — the lint plugins' reference parser, copied in by `scripts/generate-migration-guidance.mjs` (it skips comments, including `//` line comments, and quoted strings); edit `scripts/lib/token-occurrences.cjs` and rerun the generator

## Embedded documents

The language plugin splits each file into embedded documents, and services gate on their ids:

- a Vue file's template is `template`; each `<style>` block is `style_0`, `style_1` and so on, in source order;
- a whole `.css` or `.less` file is `style_0`.

Check style documents with `isStyleCode(id)` (`startsWith('style')`), never the literal `'style'`. Style mappings set `verification: true`, which Volar needs to map diagnostics back to the source.

Each service is a factory: `export function create() { ... }` returning a Volar `LanguageServicePlugin`. Wire new services in `src/index.ts`.

## Data Sources

The server consumes generated JSON from sibling workspace packages through `require`:

```typescript
const DialtoneDocs = require('../../node_modules/@dialpad/dialtone-css/lib/dist/dialtone-docs.json');
const tokensDocumentation = require('../../node_modules/@dialpad/dialtone-tokens/dist/doc.json');
```

- Utility classes and components come from the same `dialtone-docs.json` / `component-documentation.json` that `dialtone-query-core` consumes. Tokens come from `dialtone-tokens/dist/doc.json`, whose `css/variables` entries carry each deprecated token's `replacements` and `migration`.
- Only tokens with a structured deprecation record are flagged as deprecated; a bare `deprecated` string (typography) is not.
- Do NOT parse or generate documentation here — read the published JSON
- If a new data type is needed, add it upstream (in `dialtone-css`, `dialtone-tokens`, etc.) and consume here

## stdout Discipline

**LSP servers communicate over stdio.** Any stray `console.log` corrupts the JSON-RPC frame and breaks the client.

- Debug logging → `console.error` (stderr is safe). `console.info` writes to stdout too.
- Protocol messages → handled by `@volar/language-server` automatically
- Existing `console.log` and `console.info` calls in resolvers and services are a known bug — do not propagate the pattern

## VSCode Extension

`packages/language-server/vscode/`:

- Sends the server `.vue`, `.css` and `.less` files (the client's document selector in `src/extension.ts`)
- `src/extension.ts` is the entry — `activate(context)` / `deactivate()`
- Published via `vsce` — release workflow in `.github/workflows/publish-vscode.yml`
- Releases by path: only a change under `packages/language-server/vscode/` gives the extension a new version. A server-only change ships in the extension once something under `vscode/` changes too.

## Build

- `pnpm nx run dialtone-language-server:build` bundles the extension client and the server with esbuild into `vscode/dist/` (`client.js`, `server.js`); `pnpm nx run dialtone-language-server:pack` builds the `.vsix`
- The build hashes `doc.json` as a dependent task output, so a token-only change rebuilds the bundle
- Each subpackage has its own `tsconfig.json` that extends `packages/language-server/tsconfig.base.json`

## Testing

- `pnpm nx run dialtone-language-server:test` runs the provider-level tests in `server/tests/` with `node --import tsx --test`. They drive a real Volar language service over the language plugin, so ranges are checked after mapping back to the source. CI runs them in the `test-language-server` job.
- Manual verification: open a `.vue` or `.less` file in VSCode with the extension installed; trigger completion (Ctrl+Space) on a utility class prefix (`d-p`, `d-bgc-`, etc.); confirm Dialtone classes appear with token-aware descriptions
- When adding new services, include a manual verification step in the PR description

## Anti-Patterns

- `console.log` in server code — corrupts LSP protocol
- Importing JSON via `import` instead of `require` — Volar's runtime expects CommonJS resolution for these data files
- Duplicating documentation data here — always pull from the published JSON in the source package
- Adding business logic to services that should live in `dialtone-query-core` — keep services thin, delegate search to the query core when overlap arises
- Editing `vscode/` and `server/` in lockstep without bumping both `CHANGELOG.md` files — they ship independently (semantic-release regenerates the sibling `CHANGELOG.json` automatically)
