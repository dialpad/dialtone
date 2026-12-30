---
title: Migrating base color stops
description: Base color stops have been standardized to a 12-stop scale. Includes migration tools for stop renames and upgrading to semantic color tokens.
keywords: ["color tokens", "base colors", "semantic colors", "palette", "12-stop scale"]
---

> [!WARNING] Breaking Change
> This requires migration. If your app is on Dialtone 9.191 or earlier and hasn't been converted, use the [Color Stops Migration Tool](#migration-tool-color-stops) with `--from-9`.

## TLDR

- Base color stops (black, white, gray, red, green, blue, yellow, orange, purple, magenta, gold) are >renamed to a standard 12-stop scale.
- On an app on Dialtone 9.191 or earlier that hasn't been converted, use the [Color Stops Migration Tool](#migration-tool-color-stops) with `--from-9` to rename old stops. Without it, nothing changes.
- Use the [Base to Semantic Migration Tool](#migration-tool-base-to-semantic) to upgrade base color utilities and CSS tokens to semantic equivalents.
- Deprecated stops have been removed and will no longer resolve, e.g. `var(--dt-color-purple-350)`.

## Overview

Six of the base color ramps (`purple`, `blue`, `magenta`, `gold`, `green`, `red`) previously used irregular stop numbers (`250`, `350`, `425`, etc.). This was previously necessary as part of mid-2025's Dialpad Rebrand. Some colors like `black` already used a 12-stop scale and remain unchanged.

All colors now follow a consistent 12-stop scale:

```text
50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 | 1000
```

**Only names changed.** They've just moved to new positions in the scale. For example, the color for `purple-350` is now `purple-500`.

## Examples: color stop renames

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

### Before

```css
.foo {
  color: var(--dt-color-purple-350);
  background: var(--dt-color-red-450);
}
```

</div>
<div>

### After

```css
.foo {
  color: var(--dt-color-purple-500);
  background: var(--dt-color-red-600);
}
```

</div>
</div>

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

### Before (utility classes)

```html
<div class="d-bgc-purple-350 d-fc-blue-425">
  ...
</div>
```

</div>
<div>

### After

```html
<div class="d-bgc-purple-500 d-fc-blue-500">
  ...
</div>
```

</div>
</div>

## Color stop rename reference

Stops not listed (e.g. `50`, `100`, `200`, `1000`) are unchanged for all colors. Blue, gold, green, and red also keep `300` unchanged. Colors not listed here already use a 12-stop scale and remain unchanged.

### Purple

| Old Stop | New Stop |
| --- | --- |
| `250` | `300` |
| `300` | `400` |
| `350` | `500` |
| `400` | `600` |
| `450` | `700` |
| `500` | `800` |
| `550` | `900` |
| `600` | `950` |

### Blue

| Old Stop | New Stop |
| --- | --- |
| `425` | `500` |
| `450` | `600` |
| `475` | `700` |
| `500` | `800` |
| `600` | `900` |
| `900` | `950` |

### Magenta

| Old Stop | New Stop |
| --- | --- |
| `250` | `300` |
| `300` | `400` |
| `400` | `500` |
| `425` | `600` |
| `475` | `700` |
| `500` | `800` |
| `600` | `900` |
| `900` | `950` |

### Gold

| Old Stop | New Stop |
| --- | --- |
| `350` | `400` |
| `400` | `500` |
| `450` | `600` |
| `500` | `700` |
| `600` | `800` |
| `700` | `900` |
| `900` | `950` |

### Green

| Old Stop | New Stop |
| --- | --- |
| `350` | `400` |
| `400` | `500` |
| `425` | `600` |
| `475` | `700` |
| `500` | `800` |
| `600` | `900` |
| `900` | `950` |

### Red

| Old Stop | New Stop |
| --- | --- |
| `350` | `400` |
| `400` | `500` |
| `450` | `600` |
| `500` | `700` |
| `600` | `800` |
| `700` | `900` |
| `900` | `950` |

## Migration tool: color stops

`dialtone-migrate` renames old color stop references to the new standard scale. It's included with `@dialpad/dialtone-css`.

Most stop numbers exist on both scales: `purple-400` is valid before and after, as two different colors. The tool can't tell which one your app means, so **it changes nothing unless you pass `--from-9`**. Pass it only for an app that was on Dialtone 9.191 or earlier (7 and 8 too) and hasn't been converted yet. Don't pass it for an app that started on Dialtone 9.192 or later, or one already converted by hand.

> [!CRITICAL] Check your version first
> Run `npx dialtone-migrate --help` and look for `--from-9`. A version that doesn't list it ignores the option and converts every value, including ones already on the new scale.

**The tool migrates:**

- `var(--dt-color-{color}-{oldStop})` → `var(--dt-color-{color}-{newStop})`
- Utility classes: `d-bgc-{color}-{oldStop}`, `d-fc-*`, `d-bc-*`, `d-bgg-from-*`, `d-bgg-to-*`
- HSL and OKLCH variants: `-h`, `-s`, `-c`, `-l`, `-a`, `-hsl`, `-hsla`, `-oklch`, `-oklcha`

### Usage

```bash
# Report only: lists values that only the old scale has, and changes nothing
npx dialtone-migrate --only color-stops --cwd ./src

# Preview, then convert
npx dialtone-migrate --only color-stops --from-9 --dry-run --cwd ./src
npx dialtone-migrate --only color-stops --from-9 --cwd ./src
```

### What `--from-9` does

- **Records the folder** in `.dialtone-migrations/color-stops` at the repository root, even when there was nothing to convert. Commit that file. A later run doesn't convert values in a recorded folder: it says how many it left, and still reports values only the old scale has. If you undid the run that recorded it, remove its `from-9 <folder>` line and run again.
- **Doesn't say the migration is finished.** A run says how many values it converted and lists what it left. Check those, and check your app.
- **Refuses a folder that already uses a new-only stop** (such as `red-800`), and lists where. Use `--cwd` on folders without them and convert the rest by hand. A new-only stack gap refuses colors too, in every run. `--only color-stops` judges colors alone: use it only if the folder's stack gaps were already converted.
- **Refuses when it can't read a file**, since it can't tell which scale that file is on.
- **Needs a git repository**, so a run can be undone. If a run doesn't finish, undo its changes, remove the `started <folder>` line from the record file and run again.
- **In a monorepo**, run it once for each package that is still on Dialtone 9.191 or earlier.
- **Skips minified files** (3 line breaks or fewer) and lists them to convert by hand.
- **Doesn't convert** SCSS, Sass, Stylus or `.mjs` files, or a `var()` with a fallback such as `var(--dt-color-purple-350, #000)`. Convert those by hand. The run lists the old-only stops it couldn't rewrite in the files it does read, such as that fallback, `var( --dt-color-purple-350 )` or a bare custom property name. With `--from-9`, it lists those for stops on both scales too, and it also lists the values in the SCSS, Sass, Stylus and `.mjs` files.

`dialtone-migration-helper` no longer runs this migration.

### File types processed

- **Stylesheets**: CSS, LESS
- **Templates**: HTML, Vue, Markdown
- **Scripts**: JavaScript, TypeScript, JSX, TSX

## Adopting semantic color tokens

After renaming stops, many base color usages have a direct semantic equivalent. For example, `d-fc-red-600` is the same color as `d-fc-critical`. The semantic version is theme-aware, adapting automatically to dark mode, high contrast, and brand variants.

The base-to-semantic migration tool auto-replaces a base color when a semantic token has the same light-mode value. A few stops have no identical semantic token, so the tool maps them to the closest semantic of their own color; the reference tables below mark these rows "(closest)", or "(approximate)" where another semantic is nearly as close. It uses context to determine the correct semantic category:

- **Utility class prefix** tells the category: `d-fc-*` → foreground, `d-bgc-*` → surface, `d-bc-*` → border
- **CSS property** tells the category: `color:` → foreground, `background[-color]:` → surface, `border[-*][-color]:` → border

## Examples: base to semantic

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

### Before (utility classes)

```html
<p class="d-fc-red-600">Error message</p>
<div class="d-bgc-black-100">Card</div>
<div class="d-bc-green-700">Success</div>
```

</div>
<div>

### After

```html
<p class="d-fc-critical">Error message</p>
<div class="d-bgc-secondary">Card</div>
<div class="d-bc-positive">Success</div>
```

</div>
</div>

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

### Before (CSS properties)

```css
.alert {
  color: var(--dt-color-red-600);
  background-color: var(--dt-color-red-100);
  border-color: var(--dt-color-red-600);
}
```

</div>
<div>

### After

```css
.alert {
  color: var(--dt-color-foreground-critical);
  background-color: var(--dt-color-surface-critical);
  border-color: var(--dt-color-border-critical);
}
```

</div>
</div>

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

### Before (border shorthand)

```css
.foo {
  border: var(--dt-size-border-100) solid
    var(--dt-color-red-600);
}
```

</div>
<div>

### After

```css
.foo {
  border: var(--dt-size-border-100) solid
    var(--dt-color-border-critical);
}
```

</div>
</div>

Notice that the same base color `red-600` maps to **different semantics** depending on which CSS property it's used in: `foreground-critical` for text, `surface-critical-strong` for backgrounds, and `border-critical` for borders.

## Migration tool: base to semantic

Convert the color stops first: this tool reads every stop as a new-scale one.

```bash
npx dialtone-migration-helper --cwd ./src
# Select "base to semantic" from the config list
```

### What the tool auto-replaces

- Utility classes: `d-fc-*`, `d-bgc-*`, `d-bc-*`, `d-divide-*` with mapped base colors
- CSS declarations: `color:`, `background[-color]:`, `border[-side][-color]:` with mapped base color vars
- Supports shorthand properties (`background:`, `border:`)
- Supports physical and logical border properties (`border-top-color`, `border-block-start`, `border-inline-end-color`, etc.)

### What requires manual review

The tool leaves unmapped base colors unchanged. Dialtone's ESLint rule (`deprecated-base-color-classes`) and Stylelint rule (`no-base-color-tokens`) will flag these for manual review:

- Unmapped colors (magenta, mid-range stops without a semantic equivalent)
- Custom property definitions (`--my-var: var(--dt-color-*)`)
- SVG properties (`fill`, `stroke`)
- HSL decomposed values (`var(--dt-color-red-600-h)`)

## Semantic color reference

These tables list the most common mappings and are partial. The migration tool also maps some base colors that are not listed here; the complete mapping is in `base-to-semantic.mjs` in the `dialtone-css` package.

### Foreground

| Base Color | Semantic Class | Semantic Token |
| --- | --- | --- |
| `black-600` (closest) | `d-fc-tertiary` | `var(--dt-color-foreground-tertiary)` |
| `black-700` (approximate) | `d-fc-secondary` | `var(--dt-color-foreground-secondary)` |
| `black-900` | `d-fc-primary` | `var(--dt-color-foreground-primary)` |
| `red-600` | `d-fc-critical` | `var(--dt-color-foreground-critical)` |
| `red-700` | `d-fc-critical-strong` | `var(--dt-color-foreground-critical-strong)` |
| `green-800` | `d-fc-positive-strong` | `var(--dt-color-foreground-positive-strong)` |
| `green-900` (closest) | `d-fc-positive-strong` | `var(--dt-color-foreground-positive-strong)` |
| `gold-800` | `d-fc-warning-strong` | `var(--dt-color-foreground-warning-strong)` |

### Surface

| Base Color | Semantic Class | Semantic Token |
| --- | --- | --- |
| `black-50` | `d-bgc-primary` | `var(--dt-color-surface-primary)` |
| `black-100` | `d-bgc-secondary` | `var(--dt-color-surface-secondary)` |
| `black-200` | `d-bgc-moderate` | `var(--dt-color-surface-moderate)` |
| `black-300` | `d-bgc-bold` | `var(--dt-color-surface-bold)` |
| `black-600` | `d-bgc-strong` | `var(--dt-color-surface-strong)` |
| `black-800` | `d-bgc-contrast` | `var(--dt-color-surface-contrast)` |
| `red-50` | `d-bgc-critical-subtle` | `var(--dt-color-surface-critical-subtle)` |
| `red-100` | `d-bgc-critical` | `var(--dt-color-surface-critical)` |
| `red-600` | `d-bgc-critical-strong` | `var(--dt-color-surface-critical-strong)` |
| `gold-50` | `d-bgc-warning-subtle` | `var(--dt-color-surface-warning-subtle)` |
| `gold-100` | `d-bgc-warning` | `var(--dt-color-surface-warning)` |
| `gold-400` (closest) | `d-bgc-warning-strong` | `var(--dt-color-surface-warning-strong)` |
| `green-50` | `d-bgc-positive-subtle` | `var(--dt-color-surface-positive-subtle)` |
| `green-100` | `d-bgc-positive` | `var(--dt-color-surface-positive)` |
| `green-800` (closest) | `d-bgc-positive-strong` | `var(--dt-color-surface-positive-strong)` |
| `blue-50` | `d-bgc-info-subtle` | `var(--dt-color-surface-info-subtle)` |
| `blue-100` | `d-bgc-info` | `var(--dt-color-surface-info)` |
| `blue-800` (closest) | `d-bgc-info-strong` | `var(--dt-color-surface-info-strong)` |
| `purple-50` | `d-bgc-brand-subtle` | `var(--dt-color-surface-brand-subtle)` |
| `purple-100` | `d-bgc-brand` | `var(--dt-color-surface-brand)` |
| `purple-600` (closest) | `d-bgc-brand-strong` | `var(--dt-color-surface-brand-strong)` |

### Border

| Base Color | Semantic Class | Semantic Token |
| --- | --- | --- |
| `red-300` | `d-bc-critical-subtle` | `var(--dt-color-border-critical-subtle)` |
| `red-600` | `d-bc-critical` | `var(--dt-color-border-critical)` |
| `red-800` | `d-bc-critical-strong` | `var(--dt-color-border-critical-strong)` |
| `green-300` | `d-bc-positive-subtle` | `var(--dt-color-border-positive-subtle)` |
| `green-700` | `d-bc-positive` | `var(--dt-color-border-positive)` |
| `green-900` | `d-bc-positive-strong` | `var(--dt-color-border-positive-strong)` |
| `gold-300` | `d-bc-warning-subtle` | `var(--dt-color-border-warning-subtle)` |
| `gold-500` | `d-bc-warning` | `var(--dt-color-border-warning)` |
| `gold-700` | `d-bc-warning-strong` | `var(--dt-color-border-warning-strong)` |
| `purple-300` | `d-bc-brand-subtle` | `var(--dt-color-border-brand-subtle)` |
| `purple-600` (closest) | `d-bc-brand` | `var(--dt-color-border-brand)` |
| `purple-800` | `d-bc-brand-strong` | `var(--dt-color-border-brand-strong)` |
| `blue-500` | `d-bc-focus` | `var(--dt-color-border-focus)` |

## Breaking changes

> [!WARNING]
> Old color stops have been **removed**. Consumers on Dialtone 9.191 or earlier must run the color stops migration tool with `--from-9` when upgrading. Base color usage is deprecated. Adopt semantic tokens for theme compatibility.
