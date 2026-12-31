---
type: development
category: development
keywords:
  [
    css-utilities,
    less,
    postcss,
    gulp,
    responsive,
    utility-classes,
    dialtone-css,
    naming-convention,
    generators,
    breakpoints,
  ]
ai_summary: How CSS utility classes are structured and added in dialtone-css — static LESS files, PostCSS generators, naming conventions, and Gulp build.
last_updated: 2026-12-30
related_packages: [dialtone-css, dialtone-tokens, postcss-responsive-variations]
---

# CSS Utilities Development

CSS utility classes in Dialtone live in `packages/dialtone-css/`. They can be defined in two ways depending on whether the class follows a repeating pattern or is a one-off.

Prefer component primitives before adding or recommending utility classes when a primitive already exposes the same concern. For example, DtBox covers token-backed container surface, spacing, sizing, positioning, logical insets, and z-index. Keep utilities for non-component HTML, responsive variants, calc coordinates, reset values, arbitrary coordinates, and highly local adjustments.

## Migration Guidance

The unchanged preferred migration-helper configs supply generated search metadata and lint recommendations. `node scripts/generate-migration-guidance.mjs` extracts their flat literal maps into `packages/dialtone-css/postcss/migration-guidance.json` and the standalone lint projections; `--check` verifies all outputs agree with those sources. Do not edit the generated maps. The bounded extractor rejects unsupported syntax, so a future source-map shape change requires a deliberate extractor update.

The same command writes each deprecated size, space and success token's deprecation record into the token source (`packages/dialtone-tokens/tokens/**`): its `$deprecated` text and `$extensions.dt.deprecation`, with one replacement per usage context. `--check` covers these records too. Do not edit them by hand; change the helper config or the token and rerun the generator.

Legacy Dialtone 9 names and Dialtone 10 conventions use different stops. For spacing properties, the legacy `--dt-space-400` resolves to `0.8rem` with the token build's 10px base and maps to `--dt-spacing-100` (`8px`); the negative pair preserves `-8px`. Verify the installed target supports each replacement. Standalone package major versions do not identify the umbrella migration version.

Run space-to-spacing, size-to-layout and success-to-positive at the exact version pinned by `HELPER_VERSION` in `scripts/lib/migration-guidance.mjs`, for example `npx --package @dialpad/dialtone-css@9.18.0 dialtone-migrate --only size-to-layout --dry-run`; an older installed helper lacks fixes these three need. If `@dialpad/dialtone` below 10.25.0 is installed, upgrade it first or run from outside the project with `--cwd`, because `npx` can otherwise run that package's older `dialtone-migrate`. `size-to-layout` routes each token by the property of its own declaration, with the layout map as the fallback for other properties, including exact mappings, approved nearest-stop value changes, and 0.5px → 1px spacing rounding. Tokens above the layout scale and negative tokens outside spacing properties stay as is with follow-up review comments; unmapped tokens pass through unchanged. Legacy flex gutters and gap compatibility rules affect child margins and `--fl-gap`, so replacing them with native gap also requires layout review. In particular, the legacy `d-flg2` resolves to 1px despite its suffix and has no automatic replacement recommendation.

## Package Structure

```text
packages/dialtone-css/
├── lib/
│   ├── build/
│   │   ├── less/
│   │   │   ├── utilities/       # Static utility class definitions
│   │   │   │   ├── spacing.less
│   │   │   │   ├── layout.less
│   │   │   │   ├── flex.less
│   │   │   │   ├── sizing.less
│   │   │   │   ├── colors.less
│   │   │   │   ├── typography.less
│   │   │   │   └── ...
│   │   │   ├── components/      # Component-specific styles
│   │   │   └── dialtone.less    # Root import — imports everything
│   │   └── js/
│   └── dist/                    # Compiled output (generated, do not edit)
│       ├── dialtone.css
│       ├── dialtone.min.css
│       └── tokens/              # Copied from dialtone-tokens/dist/css/
├── postcss/
│   ├── dialtone-generators.cjs  # Dynamic utility generator plugin
│   ├── constants.cjs            # Value mappings (size scale, etc.)
│   └── helpers.cjs              # Shared generator utilities
└── gulpfile.cjs                 # Build orchestration
```

## Naming Convention

Current utility classes follow the pattern `d-{category-abbreviation}-{stop}`, where the stop list depends on the family (see below). The older `d-{category-abbreviation}{pixels}` form (`d-mt8`) is legacy and deprecated.

```text
d-mbs-100      margin-block-start with spacing-100 token (8px)
d-h-100        block-size with layout-100 token (64px)
d-fc-primary   font-color foreground-primary
d-bgc-primary  background-color surface-primary
d-p-0          padding 0
d-h100p        block-size 100%
d-t50p         inset-block-start 50% (position)
```

Category abbreviations used:

- `m`, `mbs`, `mie`, `mbe`, `mis` — margin and logical directional (physical `mt`, `mr`, `mb`, `ml` are aliases)
- `p`, `pbs`, `pie`, `pbe`, `pis` — padding and logical directional (physical `pt`, `pr`, `pb`, `pl` are aliases)
- `fc` — font color
- `bgc` — background color
- `bc` — border color
- `h`, `w` — height, width
- `ibs`, `iie`, `ibe`, `iis`, `x`, `y`, `all` — insets (position); physical `t`, `r`, `b`, `l` are aliases
- `d` — display
- `bd` — backdrop effects, as in `d-bd-blur-50`

Each family takes its stops from its own list in `postcss/constants.cjs`:

- Spacing (margin `m*`, padding `p*`, gap `g`, `rg`, `cg`, and inset `ibs`, `iie`, `ibe`, `iis`, `x`, `y`, `all`, with physical aliases `t`, `r`, `b`, `l`): `SPACING_STOPS`, mapped to `--dt-spacing-{stop}`. Margins and insets also take negative stops, such as `d-mbs-n100`. Stops are `0`, `1`, `25`, `50`, `75`, `100`, `125`, `150`, `175`, `200`, `250`, `300`, `350`, `400`, `450`, `500`, `525`, `550`, `600`, `650`, `700`, `750`, `800`.
- Height and width (`h`, `hmn`, `hmx`, `w`, `wmn`, `wmx`, and `size` for both at once): `LAYOUT_STOPS`, mapped to `--dt-layout-{stop}`, plus a literal-zero `-0` class for each prefix except `size`. Layout stops scale from a 64px base, so `d-h-100` is `block-size: var(--dt-layout-100)` (64px), not 8px, and `d-h-25` is 16px. A few stops are pixel-indexed (`1px`, `2px`, `8px`, `20px`, `24px`).
- Auto-fit and auto-fill grid columns (`g-cols-fit`, `g-cols-fill`): `GRID_AUTO_COLUMN_STOPS`, the `LAYOUT_STOPS` from `100` to `800`, mapped to a minimum column width of `--dt-layout-{stop}`.
- Flex basis (`fl-basis`): `LAYOUT_STOPS`, mapped to `--dt-layout-{stop}`, plus `d-fl-basis-auto` and `d-fl-basis-0`. There are no percentage classes.
- Border radius (`bar` and its corner and side variants): `RADIUS_STOPS`, mapped to `--dt-size-radius-{stop}`. Stops are `0`, `100`, `200`, `300`, `350`, `400`, `450`, `500`, `550`, `600`, `pill` and `circle`.
- Element blur and backdrop blur use `BLUR_STOPS` through `FILTER_EFFECTS`, mapped to `--dt-blur-{stop}`.
- Percentage classes (`d-h100p`, `d-t50p`) and color classes (`d-fc-primary`) use their own suffixes, not stops.

Pixel suffixes such as `d-mt8` are legacy (deprecated); use `d-mbs-100`. The physical `d-mt-100` is an alias of the same rule and isn't for new code.

## Approach 1 — Static LESS Files

Use this for utility classes that don't follow a generated pattern, or are singletons like `d-m-auto`.

**Choose the right file** based on category:

- Spacing utilities → `lib/build/less/utilities/spacing.less`
- Layout (display, object-fit, position, overflow, z-index) → `lib/build/less/utilities/layout.less`
- Sizing (width, height) → `lib/build/less/utilities/sizing.less`
- Flexbox → `lib/build/less/utilities/flex.less`
- Color → `lib/build/less/utilities/colors.less`

**Write the class** using a CSS custom property from `dialtone-tokens`:

```less
// spacing.less
.d-m-auto {
  margin: auto !important;
}
.d-mx-auto {
  margin-left: auto !important;
  margin-right: auto !important;
}

// Hypothetical one-off with a token variable (dialtone-css has no scroll-margin utilities today)
.d-scroll-mbs-100 {
  scroll-margin-block-start: var(--dt-spacing-100) !important;
}
```

All utility classes use `!important` to ensure they override component styles when applied.

After adding the class, run the build and the class appears in `lib/dist/dialtone.css`.

## Approach 2 — PostCSS Generator

Use this when adding a whole category of classes that follow a repeating pattern (e.g., every spacing size for every side of a property).

The generator lives in `postcss/dialtone-generators.cjs`. It is a PostCSS plugin that runs after LESS compilation and appends generated rules.

**Step 1 — Add value mappings to `postcss/constants.cjs`:**

```javascript
// A new stop list. Each stop must also be in SPACING_STOPS, because Step 2 reads --dt-spacing-{stop}.
// A stop that is new to the system also needs its spacing token and its `-negative` pair defined in
// dialtone-tokens (see "Adding a New Spacing Token" in the design tokens guide).
// Reuse SPACING_STOPS directly when it fits.
// Also add MY_STOPS to the require('./constants.cjs') list at the top of dialtone-generators.cjs.
module.exports = {
  MY_STOPS: [0, 1, 25, 50, 100, 200],
};
```

**Step 2 — Create a generator function in `postcss/dialtone-generators.cjs`:**

```javascript
function myPropertyUtilities(clonedSource, declaration) {
  MY_STOPS.forEach((stop) => {
    generatedRules.myProperty.push(
      new Rule({
        source: clonedSource,
        selector: `.d-myprop-${stop}`,
        nodes: [
          declaration.clone({
            prop: 'my-property',
            value: `var(--dt-spacing-${stop}) !important`,
          }),
        ],
      }),
    );
  });
}
```

**Step 3 — Register it in `_generateUtilities`:**

```javascript
function _generateUtilities(clonedSource, declaration) {
  colorUtilities(clonedSource, declaration);
  tokenGapUtilities(clonedSource, declaration);
  myPropertyUtilities(clonedSource, declaration); // Add here
}
```

**Step 4 — Pre-declare in `generatedRules`** at the top of the file:

```javascript
const generatedRules = {
  myProperty: [],
  // ... existing categories
};
```

### Composing filter utilities

Add an effect to `FILTER_EFFECTS` in `postcss/constants.cjs` with its class variants and the CSS properties it supports. For each property, the generator applies functions in registration order and emits a non-inheriting custom property for each effect. Registrations sit outside the utility layer. The classes use separate lists for `filter` and `backdrop-filter`.

An effect's `-none` class resets only its own custom property. Each active effect appends the next active effect. When all effects are reset, the filter declaration falls back to `revert-rule` so the component's own filter can apply. Keep this fallback on the whole property because a CSS-wide keyword cannot appear alongside a filter function.

`d-filter-none` and `d-bd-filter-none` set the corresponding property to `none` and reset all its effect variables. This keeps a later responsive utility from reapplying an earlier effect.

In browsers without `revert-rule`, leaving the active blur class in place alongside its reset can also clear the underlying filter. Remove the active blur class to restore a component filter across browsers. Put blur on a separate element to keep both effects active.

## Responsive Variants

Responsive variants come from the `@dialpad/postcss-responsive-variations` package, which consuming apps run on their own class list. dialtone-css does not configure them, so a new utility needs no responsive work here. For a class the app lists, the plugin creates breakpoint-prefixed versions:

| Prefix | Media Query           |
| ------ | --------------------- |
| `sm:`  | `(min-width: 480px)`  |
| `md:`  | `(min-width: 640px)`  |
| `lg:`  | `(min-width: 960px)`  |
| `xl:`  | `(min-width: 1264px)` |

Example output:

```css
.d-mbs-100 {
  margin-block-start: var(--dt-spacing-100) !important;
}
@media (min-width: 480px) {
  .sm\:d-mbs-100 {
    margin-block-start: var(--dt-spacing-100) !important;
  }
}
@media (min-width: 640px) {
  .md\:d-mbs-100 {
    margin-block-start: var(--dt-spacing-100) !important;
  }
}
@media (min-width: 960px) {
  .lg\:d-mbs-100 {
    margin-block-start: var(--dt-spacing-100) !important;
  }
}
@media (min-width: 1264px) {
  .xl\:d-mbs-100 {
    margin-block-start: var(--dt-spacing-100) !important;
  }
}
```

## Hover and Focus Variants

The generator also appends hover, focus, and focus-visible variants for color-based utility classes:

```text
h\:d-fc-primary   — applies on :hover
f\:d-fc-primary   — applies on :focus
fv\:d-fc-primary  — applies on :focus-visible
```

These are appended by `appendHoverFocusSelectors` inside `dialtone-generators.cjs`.

## Gulp Build Pipeline

The full build is orchestrated by `gulpfile.cjs`:

1. **Clean** — Deletes `lib/dist/`
2. **Tokens** — Copies `node_modules/@dialpad/dialtone-tokens/dist/css/*.css` into `lib/dist/tokens/`. Token CSS files are not compiled here — they are pre-built by `dialtone-tokens` and simply copied.
3. **Fonts** — Copies `.woff2` files to `lib/dist/fonts/`
4. **SVGs** — Processes spot illustration SVGs and system icon SVGs
5. **Styles** — The main compilation step:
   - Input: `lib/build/less/dialtone.less` (imports everything)
   - LESS compilation via `gulp-less`
   - PostCSS pipeline: `dialtone-generators` plugin (appends generated utility classes) → `autoprefixer`
   - Output: `lib/dist/dialtone.css`
   - Minification via `cssnano` → `lib/dist/dialtone.min.css`

```bash
# Full build
pnpm nx run dialtone-css:build

# Watch mode (skips minification, uses sourcemaps)
pnpm nx run dialtone-css:start
```

## Referencing Tokens in Styles

Component LESS files and utility classes reference tokens via CSS custom properties. Never use raw hex values — always reference a `--dt-*` variable:

```less
.d-btn--primary {
  background-color: var(--dt-action-color-background-base-primary-default);
  color: var(--dt-action-color-foreground-base-primary-default);
  border-radius: var(--dt-size-radius-400);
}
```

This is what enables runtime theme switching: changing `--dt-action-color-background-base-primary-default` in the DOM updates every component and utility that references it.

## What Not to Edit

`lib/dist/` is fully generated. Do not edit files there directly — they will be overwritten on the next build. All source edits go in `lib/build/less/` (static) or `postcss/` (dynamic generators).
