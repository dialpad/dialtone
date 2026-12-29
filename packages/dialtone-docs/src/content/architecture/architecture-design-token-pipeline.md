---
type: architecture
category: architecture
keywords: [design-tokens, style-dictionary, figma, dialtone-tokens, css-custom-properties, less, themes, token-pipeline, rem, runtime-theming]
ai_summary: How Dialtone tokens flow from Tokens Studio JSON through Style Dictionary into CSS, LESS, JS, Vue, Figma variables, and the runtime theming API.
last_updated: 2026-12-29
related_packages: [dialtone-tokens, dialtone-css, dialtone-vue]
---

# Design Token Pipeline

Design tokens are the single source of truth for all visual decisions in Dialtone — colors, spacing, typography, shadows, and radii. They live in `packages/dialtone-tokens/` and flow through a build pipeline that produces outputs for web, Android, and iOS from the same source.

## Overview

```
tokens/*.json              — source of truth (base / theme / components)
  ↓
Style Dictionary resolve   — set composition, expressions, transforms
  ↓                     ↘
  ↓                       Figma variables    — sync-scripts/, code to Figma only
  ↓
Style Dictionary build     — transforms + multi-platform output
  ↓
dist/                      — CSS, LESS, JSON, JS, Android, iOS
  ↓
dialtone-css               — consumes CSS/LESS, compiles component styles
  ↓
dialtone-vue               — applies compiled CSS classes + runtime theme switching
```

## Stage 1 — Figma Sync

**Code is the source of truth.** The token files in `tokens/` decide what the Figma variables collection contains, and the sync only runs in that direction.

`sync-scripts/` resolves the token sets through Style Dictionary using the same set composition as the CSS build. It converts the resolved values for Figma and writes the differences over the REST API. Aliases survive at any depth, so a semantic variable can reference the primitive underneath.

The Figma export doubles standalone `blur.*` radii for Layer blur and Background blur. For example, `blur.50` is 4 px in the source and 8 in Figma. Shadow radii and the web, Android and iOS outputs keep their original scale.

```bash
cd packages/dialtone-tokens
pnpm sync:variables:check      # resolved values against the built CSS, no Figma access
pnpm sync:variables -- --dry-run
pnpm sync:variables
```

Run it yourself, or let `.github/workflows/sync-variables-to-figma.yml` run it: a push to `staging` touching `packages/dialtone-tokens/tokens/**` or `packages/dialtone-tokens/sync-scripts/**` syncs the main file and a `/sync-tokens` comment on a pull request syncs a separate preview file. `issue_comment` triggers only evaluate the definition on the default branch (`staging`), so a change to the workflow has no effect until it merges there. See [workflow-figma-sync](../workflows/workflow-figma-sync.md) for the detail, including the limitations.

`sync_figma_to_tokens.ts` still exists and pulls the other way, but it is **not** authoritative. Running both directions risks whichever ran last winning.

## Stage 2 — Token Source Files

`tokens/` contains the organized, human-readable source files that Style Dictionary actually builds from. They are structured in three layers:

```
tokens/
├── root.json              # Root font size: 10px (used for rem conversion)
├── base/
│   ├── default.json       # Raw color palette (light mode)
│   └── dark.json          # Dark mode color overrides
├── theme/
│   ├── dp/                # Dialpad brand (default)
│   ├── deca/
│   ├── tmo/
│   ├── sunflower/
│   ├── melon/
│   ├── aegean/
│   └── ... (50+ brand themes total)
├── components/
│   ├── avatar/
│   ├── badge/
│   ├── button/
│   └── ... (component-specific token overrides)
├── $metadata.json         # Defines token set resolution order
└── $themes.json           # Theme configurations (light/dark per brand)
```

### Token Reference System

Tokens reference other tokens using `{path.to.token}` syntax. Style Dictionary resolves these at build time following the order defined in `$metadata.json`:

```json
// tokens/theme/dp/default.json
{
  "color": {
    "foreground": {
      "primary":  { "value": "{color.black.900}", "type": "color" },
      "secondary": { "value": "{color.black.700}", "type": "color" },
      "critical":  { "value": "{color.red.450}",   "type": "color" }
    }
  }
}
```

The resolution cascade is: `root` → `base/default` → `base/dark` → `theme/{brand}/default` → `theme/{brand}/dark` → `components/**`. Lower layers override higher ones, so a brand theme can override a base palette value without touching the base files.

### Semantic vs Raw Tokens

The token system has two tiers:

**Raw palette** — literal values, not intended for direct use in components:
```
color.black.900 = #1C1C1C
color.red.450 = #E8543A
```

**Semantic tokens** — reference raw tokens, describe intent:
```
color.foreground.primary → {color.black.900}
color.foreground.critical → {color.red.450}
```

Components and CSS classes reference **semantic tokens only**. This is what enables theme switching — changing `color.foreground.primary` in a brand theme automatically updates everything that references it.

## Stage 3 — Style Dictionary Build

`build.js` orchestrates the full build pipeline:

1. `build-sd-transforms.js` — Style Dictionary processing
2. `runPostCss()` — PostCSS transformations on the output
3. `writeDocs()` — documentation generation
4. `generateThemeFiles()` — JavaScript theme bundle generation
5. `vite build` — bundles JS theme exports

`build-docs.js` preserves zero values and source token deprecation reasons in documentation data. CSS entries also get the token's deprecation record (`migration` and `replacements`, with each replacement as a `--dt-*` name); other platforms get only the reason. The CSS documentation generator carries those reasons into search metadata and adds context-qualified legacy migrations from the preferred migration helper's shared maps; see [Migration Guidance](../development/development-css-utilities.md#migration-guidance).

### Custom Transforms

`dialtone-transforms.js` registers two key transforms:

**`dt/size/pxToRem`** — converts pixel values to rem using a **10px base font size** (set in `tokens/root.json`). This makes the math intentional and predictable:

```
8px  → 0.8rem
16px → 1.6rem
24px → 2.4rem
```

The 10px base is a deliberate decision — it makes converting any pixel value to rem mental arithmetic rather than requiring a calculator.

**`dt/fonts/transformToStack`** — appends system font fallbacks to font family tokens:

```
SF Pro → "SF Pro, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, ..."
```

### Output Platforms

Style Dictionary builds 7 output formats simultaneously:

| Format | Output | Naming | Location |
|--------|--------|--------|----------|
| CSS custom properties | `--dt-color-foreground-primary` | kebab-case | `dist/css/` |
| LESS variables | `@dt-color-foreground-primary` | kebab-case | `dist/less/` |
| Flat JSON | `{ "dtColorForegroundPrimary": "#1C1C1C" }` | camelCase | `dist/` |
| JS theme bundles | Per-brand/contrast modules consumed by the runtime API | — | `dist/themes/` |
| Android XML | `<color name="dtColorForegroundPrimary">` | — | `dist/android/res/` |
| Android Kotlin | `object DialtoneTokens { val colorForegroundPrimary }` | — | `dist/android/java/` |
| iOS Swift | `enum DialtoneTokens { static let colorForegroundPrimary }` | — | `dist/ios/` |

All CSS and LESS outputs are prefixed with `--dt` to avoid collisions with other CSS variables in the consuming application.

Gradient tokens (color tokens whose value starts with `linear-gradient(`, such as `color.gradient.gold-red-magenta-purple` and `color.gradient.orange-red-magenta-purple`) are web-only: they are emitted to CSS, LESS, JSON, and `doc.json`, and filtered out of the Android and iOS outputs by the `startsWith('linear-gradient')` file filters in `build-sd-transforms.js`.

~120 CSS files and the equivalent LESS files are generated — one per brand × mode combination plus the layered per-dimension overrides (e.g., `tokens-dp-light.css`, `tokens-dp-dark.css`, `tokens-aegean-light.css`).

## Stage 4 — dialtone-css Consumption

`packages/dialtone-css/` uses Gulp to import token outputs and compile the full CSS library:

1. Gulp copies token CSS files from `packages/dialtone-tokens/dist/css/` into `packages/dialtone-css/lib/dist/tokens/`
2. LESS source files import token LESS variables via `@import`
3. Component and utility styles reference `--dt-*` CSS custom properties throughout
4. Gulp compiles the full LESS tree into `lib/dist/dialtone.min.css`

Component LESS files reference semantic tokens directly:

```less
// packages/dialtone-css — button component
.d-btn--primary {
  background-color: var(--dt-action-color-background-base-primary-default);
  color: var(--dt-action-color-foreground-base-primary-default);
  border-radius: var(--dt-size-radius-400);
}
```

## Stage 5 — Vue Components

Vue components in `packages/dialtone-vue/` apply Dialtone CSS utility classes and component classes — they do not reference token variables directly. The CSS layer handles that.

```vue
<template>
  <button class="d-btn d-btn--primary">
    <slot />
  </button>
</template>
```

The `d-btn--primary` class sets `--button-color-background` from `--dt-action-color-background-base-primary-default`, which resolves to the current theme's primary action color.

### Runtime Theme Switching

The `dist/themes/` JavaScript entrypoints back the layered runtime API in `@dialpad/dialtone/themes/config`. Apps initialize once on startup and switch any of the four theming dimensions (mode, brand, contrast, material) at runtime without a page reload.

```javascript
import {
  initDialtoneTheme,
  setMode,
  setBrand,
  setContrast,
  setMaterial,
} from '@dialpad/dialtone/themes/config';
import Dp from '@dialpad/dialtone/themes/dp';
import Tmo from '@dialpad/dialtone/themes/tmo';
import HighContrast from '@dialpad/dialtone/themes/high-contrast';

initDialtoneTheme(Dp, 'light');  // load core, base, dp brand, light mode
setMode('dark');                 // toggle data-dt-mode attribute
setBrand(Tmo);                   // inject Tmo brand CSS, set data-dt-brand
setContrast(HighContrast);       // inject contrast CSS, set data-dt-contrast
setMaterial('steel');            // inject steel override CSS, set data-dt-material
```

The four dimensions split along two switching mechanisms:

- **Mode** is attribute-driven. The runtime sets `data-dt-mode` on the root; pre-bundled core CSS (loaded once at app startup) applies via `[data-dt-mode="..."]` attribute selectors.
- **Brand, material, and contrast** are injection-driven. The runtime injects per-theme override `<style>` tags keyed by id (`dialtone-css-brand-colors`, `dialtone-css-material`, `dialtone-css-contrast`). Brand and contrast each ship one small CSS payload per option; material's five override ramps are bundled together (they're tiny) and looked up by name, but still injected the same way rather than left in a pre-loaded bundle.

Brands can pair to a locked material via the `shell.base.material` token in their source JSON. When `setBrand` is called for a locked brand, it injects that material's override CSS and sets `data-dt-material` automatically, alongside `data-dt-brand`, in the same paint frame.

For the full API surface (including `getBrandMaterial` / `hasBrandMaterialLock` getters, the brand-locked-material order-of-operations, and Web Components / Shadow DOM support), see the [Theme and Mode guide](https://dialtone.dialpad.com/guides/theme-and-mode/).

## All Token Outputs at a Glance

```
packages/dialtone-tokens/dist/
├── css/                    # ~120 CSS files (--dt-* custom properties)
├── less/                   # ~120 LESS files (@dt-* variables)
├── themes/                 # ~55 JS bundles for the runtime API
│   └── chunks/             # Shared CSS chunks (Vite code splitting)
├── postcss/                # PostCSS plugins
│   ├── debug-mode.js       # Highlights token-driven values in orange
│   ├── rem-to-px.js        # Fallback conversion for px-required contexts
│   └── root-to-host.js     # :root → :host for web components
├── types/                  # TypeScript declarations
├── android/                # Android XML + Kotlin
├── ios/                    # Swift enums
└── tokens-*.json           # 35 flat JSON files
```

## Naming Convention

All token output names follow the same hierarchy: `dt-{category}-{semantic-name}`:

```
--dt-color-foreground-primary     # color → foreground (intent) → primary
--dt-color-surface-primary        # color → surface (container) → primary
--dt-font-size-200                # font-size scale
--dt-spacing-100                  # spacing scale
--dt-size-radius-400              # border radius (8px)
--dt-shadow-card-3-color          # shadow system
--dt-blur-50                      # element and backdrop blur (4px)
```

Categories: `color`, `font-size`, `font-family`, `font-weight`, `spacing` (padding, margins, gaps, insets), `layout` (heights, widths, sizes and percentages such as `layout.100-percent`), `size` (border widths and radii under `size.border.*` and `size.radius.*`; the direct numeric stops such as `size.400` and the percentages such as `size.100-percent` are legacy), `opacity`, `shadow`, `blur` (radii for element and backdrop filters), `text` (composite text styles; most `typography` composites are deprecated).
