---
type: development
category: development
keywords: [design-tokens, style-dictionary, figma, tokens-json, semantic-tokens, raw-tokens, css-custom-properties, less, theme, build]
ai_summary: How to add design tokens to dialtone-tokens — file structure, reference syntax, semantic vs raw distinction, and build steps.
last_updated: 2026-12-02
related_packages: [dialtone-tokens, dialtone-css]
---

# Design Token Development

Design tokens are the source of truth for all visual values in Dialtone. They live in `packages/dialtone-tokens/tokens/` as JSON files and are compiled by Style Dictionary into CSS, LESS, JSON, and JavaScript outputs consumed by all other packages.

## Token File Structure

```
packages/dialtone-tokens/tokens/
├── root.json               # Root font size: 10px (drives rem conversion math)
├── base/
│   ├── default.json        # Raw color palette (light mode base)
│   └── dark.json           # Dark mode color overrides
├── theme/
│   ├── dp/                 # Dialpad brand (default theme)
│   │   ├── default.json    # Brand-specific semantic token overrides
│   │   └── dark.json
│   ├── aegean/
│   ├── deca/
│   ├── tmo/
│   ├── sunflower/
│   └── ... (14 brands total)
├── components/
│   ├── button/
│   ├── avatar/
│   └── ... (component-specific token overrides)
├── $metadata.json          # Defines token set resolution order
└── $themes.json            # Theme configurations (which sets combine per theme)
```

## Semantic vs Raw Tokens

The token system has two distinct tiers. Understanding this is critical before adding any token.

**Raw tokens** — Literal values in `base/default.json`. These are the palette:

```
color.black.900 = #1C1C1C
color.red.450 = #E8543A
color.indigo.200 = #C3D0F5
```

Raw tokens are **reference-only**. CSS and Vue components must never use them directly.

**Semantic tokens** — Named by intent, defined in `theme/*/default.json`. These reference raw tokens:

```
color.foreground.primary → {color.black.900}
color.foreground.critical → {color.red.450}
```

Components and CSS classes only reference semantic tokens. This is what makes theming work — a brand theme can override `color.foreground.primary` to point at a different raw palette value without touching any component code.

## Token Reference Syntax

Tokens reference other tokens with `{path.to.token}` syntax:

```json
{
  "color": {
    "foreground": {
      "primary": {
        "value": "{color.black.900}",
        "type": "color"
      }
    }
  }
}
```

The path uses dot notation matching the JSON object structure. Style Dictionary resolves references at build time following the order defined in `$metadata.json`.

**Resolution cascade** — lower files override higher ones:

```
root
  → base/default
    → base/dark (for dark mode)
      → theme/{brand}/default
        → theme/{brand}/dark
          → components/**
```

## Adding a New Color Token

### Raw Color (New Palette Entry)

Edit `tokens/base/default.json`:

```json
{
  "color": {
    "myColor": {
      "100": { "value": "#F0F4FF", "type": "color" },
      "200": { "value": "#C3D0F5", "type": "color" },
      "500": { "value": "#2D5BE3", "type": "color" },
      "900": { "value": "#0F1B4D", "type": "color" }
    }
  }
}
```

For dark mode overrides, add matching paths in `tokens/base/dark.json`.

### Semantic Color (Intent Mapping)

Edit the appropriate theme file in `tokens/theme/dp/default.json` (or another brand if brand-specific):

```json
{
  "color": {
    "foreground": {
      "myIntent": {
        "value": "{color.myColor.900}",
        "type": "color"
      }
    }
  }
}
```

Output CSS: `--dt-color-foreground-my-intent`

### Brand Theme Override

To override a color only for a specific brand, edit `tokens/theme/{brand}/default.json`:

```json
{
  "color": {
    "foreground": {
      "primary": {
        "value": "{color.myColor.500}",
        "type": "color"
      }
    }
  }
}
```

This overrides `color.foreground.primary` for that brand only. All other brands remain unaffected.

## Adding a New Spacing Token

Edit `tokens/base/default.json` in the `spacing` object. Stops from `25` up are multiples of `{spacing.base}` (8px, set in `root.json`); `0` and `1` are literal pixel values. Each stop also needs its negative pair (`"100-negative": { "value": "{spacing.100} * -1", "type": "dimension" }`), and a stop gets utility classes only once it's in `SPACING_STOPS` in `packages/dialtone-css/postcss/constants.cjs`. The `description` records the pixel value:

```json
{
  "spacing": {
    "100": { "value": "{spacing.base}",       "type": "dimension", "description": "8px" },
    "200": { "value": "{spacing.base} * 2",   "type": "dimension", "description": "16px" },
    "350": { "value": "{spacing.base} * 3.5", "type": "dimension", "description": "28px" },
    "400": { "value": "{spacing.base} * 4",   "type": "dimension", "description": "32px" }
  }
}
```

Spacing stops built from `{spacing.base}` stay in pixels. `spacing.base` comes from `size.base` (8px) in `root.json`, which the `dt/size/pxToRem` transform skips, and the CSS output keeps the references (`--dt-spacing-200: calc(var(--dt-spacing-base) * 2)`). The transform converts `dimension` tokens written as pixel values, such as `spacing.1`, `size.radius.*` and `size.border.*`, using the 10px root font size set in `root.json`:

```
8px  → 0.8rem
16px → 1.6rem
32px → 3.2rem
```

This base is intentional — it makes mental arithmetic straightforward without a calculator.

Output CSS: `--dt-spacing-100`, `--dt-spacing-200`, `--dt-spacing-350`, `--dt-spacing-400`

## Token JSON Format

Every token entry needs `value` and `type`. `description` is optional but recommended for non-obvious tokens:

```json
{
  "color": {
    "foreground": {
      "primary": {
        "value": "{color.black.900}",
        "type": "color",
        "description": "Primary text color. Used for body copy and headings."
      }
    }
  }
}
```

`type` values in use: `color`, `dimension` (spacing, layout, sizes, radii, border widths, font sizes and line heights), `number` (including opacity), `typography`, `boxShadow`, `fontWeight` and `fontWeights`, `fontFamilies`, `textCase` and `other`.

## CSS Variable Naming

Output CSS variable names follow the token JSON path hierarchy, converted to kebab-case with `--dt-` prefix:

| JSON path | CSS variable |
|-----------|-------------|
| `color.foreground.primary` | `--dt-color-foreground-primary` |
| `spacing.100` | `--dt-spacing-100` |
| `size.radius.400` | `--dt-size-radius-400` |
| `shadow.card.3.color` | `--dt-shadow-card-3-color` |
| `text.body.md` | `--dt-text-body-md` |

LESS output uses `@` prefix instead: `@dt-color-foreground-primary`

## Build Steps After Adding Tokens

Run the token build from the `dialtone-tokens` package:

```bash
pnpm nx run dialtone-tokens:build
```

The build runs sequentially:
1. **`build-sd-transforms.js`** — Style Dictionary resolves references and applies custom transforms. Outputs 36 CSS files and 36 LESS files (one per theme × mode) into `dist/css/` and `dist/less/`
2. **PostCSS** — Composes shorthand typography and box-shadow tokens from their component parts
3. **`writeDocs()`** — Regenerates token documentation metadata
4. **`generateThemeFiles()`** — Generates JavaScript theme bundles
5. **Vite build** — Bundles the 59 JS theme files in `dist/themes/`

After the token build, rebuild `dialtone-css` to pick up the new CSS variables:

```bash
pnpm nx run dialtone-css:build
```

`dialtone-css` copies the token CSS files from `dialtone-tokens/dist/css/` into its own `lib/dist/tokens/` during its build.

## What Gets Regenerated

After a token change, the following outputs are regenerated:

```
dist/css/tokens-{theme}-{mode}.css   — 36 files (--dt-* custom properties)
dist/less/tokens-{theme}-{mode}.less — 36 files (@dt-* variables)
dist/themes/                          — 59 JS bundles for runtime switching
dist/tokens-*.json                    — 35 flat JSON files (camelCase)
dist/android/                         — Android XML + Kotlin
dist/ios/                             — Swift enums
```

## PostCSS Debug Mode

The token build also generates a debug mode CSS at `dist/postcss/debug-mode.js`. When applied, it turns all token-driven values bright orange, making it easy to identify which values on screen are controlled by the token system vs hardcoded values.

## Deprecating a Token

A deprecated token keeps compiling until a major release removes it. Its deprecation record lives in the token source, and every tool reads that one record, so no consumer keeps its own list.

**The record.** A deprecated size, space or success token has `$deprecated`, a one-sentence reason, and `$extensions.dt.deprecation`. The deprecated typography composites have only `$deprecated`, a format that predates the records: the docs catalogue shows their Deprecated badge with no replacement, and the editor and lint rules don't flag them. That holds `migration`, the id of the migration that makes the swap (or `null`), and `replacements`, one entry per usage context (`spacing`, `layout`, `border`, `radius`, or `any`). An entry names the replacement `token`, whether the migration makes that swap (`automated`), and a `valueChange` when the values differ. Where no token fits, the entry has `token: null` and a `note` saying why.

**The generator.** Don't write records by hand. `node scripts/generate-migration-guidance.mjs` computes them for the size, space and success tokens from the migration-helper configs and the token values. It writes them into `tokens/**`, with the `$deprecated` text for size and space (success tokens keep their hand-written text), along with the lint plugins' generated projections and the command projection in `dialtone-query-core`. CI runs it with `--check`. To deprecate a token in another family, extend `computeDeprecations` in `scripts/lib/migration-guidance.mjs`.

**The drift test.** `node --test scripts/tests/token-deprecations.test.mjs` checks the records four ways: against a hand-kept inventory of every deprecated path, against the helper maps, against hand-written expectations, and against what the helpers actually output for each recorded swap. Add a new token to the inventory first, so the test fails until its record exists.

**The command gate.** Lint messages, the CLI and the MCP server name a migration command only when `HELPER_VERSION` in `scripts/lib/migration-guidance.mjs` is set, and only for a token the migration makes at least one swap for (lint, which knows the property, names it only when the replacement it recommends for that use is one the migration makes). It is pinned to an exact published `@dialpad/dialtone-css` version, never a range, and renders as `npx --package @dialpad/dialtone-css@<version> dialtone-migrate --only <id> --dry-run`. Bump it only after `npm view @dialpad/dialtone-css@<version> bin` lists `dialtone-migrate`, and after the pinned command has been run in projects with older Dialtone installs: `--dry-run` must change no file, and an applied run must match the records. Then rerun the generator, and update the command wherever it is written by hand (the test `every exact-version command written by hand names HELPER_VERSION` lists them) along with the `@dialpad/dialtone` version in the caveat beside it: the first bundle release that ships the same helper.

**Where it shows.** `build-docs.js` copies the record into `doc.json`, which the CLI, the MCP server and the editor extension read. The docs catalogue shows a Deprecated badge and the replacement for each context, not the `$deprecated` text. The Stylelint and ESLint rules read their generated projection, and Figma sync leaves deprecated tokens out.

## Common Mistakes

**Adding raw tokens directly to component LESS** — Components must always reference `--dt-*` CSS custom properties, never hardcoded hex values. Hardcoded values break theming.

**Adding semantic tokens to `base/default.json`** — Base files hold raw palette values only. Semantic tokens (foreground, surface, border, etc.) belong in `theme/*/default.json`.

**Forgetting to rebuild dialtone-css after a token change** — The token CSS files are copied during the CSS build. Changing tokens and only rebuilding tokens means the CSS package still has the old values.

**Using the wrong token tier in components** — Using `--dt-color-black-900` directly instead of `--dt-color-foreground-primary` means the component will not respond to theme changes.
