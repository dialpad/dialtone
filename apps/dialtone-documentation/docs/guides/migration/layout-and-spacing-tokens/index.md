---
title: Migrating layout and spacing tokens
description: The --dt-size-* and --dt-space-* token families are being replaced by two purpose-built systems — --dt-layout-* for structural sizing and --dt-spacing-* for whitespace.
keywords: ["size tokens", "dimension tokens", "css variables", "whitespace", "structural sizing"]
---

> [!WARNING] Breaking change
> Two token families are being deprecated in favor of purpose-built replacements.

## TLDR

- `--dt-size-*` → `--dt-layout-*` for layout use (widths, heights — 64px base unit)
- `--dt-space-*` → `--dt-spacing-*` for spacing use (padding, margin, gap — 8px base unit)
- Old tokens still compile (deprecated aliases) but will be removed in a future major version
- Migrate with `dialtone-migrate`, run at the exact version in [Migration tool](#migration-tool)
- The previous `space-to-size` config has been **removed**; use `space-to-spacing` and `size-to-layout` instead

The 8px and 64px bases are fixed Dialtone values. Migration changes which scale a value uses; it does not configure either scale per project.

## Why two systems?

Spacing and layout have fundamentally different size requirements, and a single token scale can't serve both well at the same time.

Spacing — padding, margin, gap — operates at small increments. You need 2px, 4px, 6px, 8px, 12px. An 8px base unit gives you exactly that: logical, fine-grained steps at the low end of the scale where whitespace decisions actually live. Layout — widths, heights, structural dimensions — operates at much larger values where that same granularity isn't useful. A 64px base unit produces a scale that matches how layout sizes actually work in practice.

The old `--dt-size-*` and `--dt-space-*` tokens were the same values shared across both contexts. This worked reasonably well at the low end of the scale — those small stops mapped well enough to spacing use cases — but once you reached the larger values, the scale became awkward. There was a jarring jump around the 600px range where the stops shifted into territory that only made sense for layout, yet the tokens carried no signal about which context they belonged to. The intent was blurred. Spacing and layout are different efforts, and they deserve different tools.

- **`--dt-spacing-*`** — 8px base unit, fine-grained steps for padding, margin, gap, and inset
- **`--dt-layout-*`** — 64px base unit, larger steps for widths, heights, and structural dimensions

## `--dt-layout-*` Tokens

Use layout tokens for `width`, `height`, `min-width`, `max-width`, `min-height`, `max-height`, and similar structural properties.

**Fixed Dialtone base:** `--dt-layout-base` = 64px. Numbered stops multiply the base (e.g., `layout-100` = 64px, `layout-200` = 128px). Off-scale exceptions include the unit in their names, such as `layout-1px`.

### Mapping from `--dt-size-*`

| Old Token | Old Value | New Token | New Value |
| --- | --- | --- | --- |
| `--dt-size-0` | 0px | `--dt-layout-0` | 0px |
| `--dt-size-500` | 16px | `--dt-layout-25` | 16px |
| `--dt-size-600` | 32px | `--dt-layout-50` | 32px |
| `--dt-size-650` | 48px | `--dt-layout-75` | 48px |
| `--dt-size-700` | 64px | `--dt-layout-100` | 64px |
| `--dt-size-750` | 96px | `--dt-layout-150` | 96px |
| `--dt-size-800` | 128px | `--dt-layout-200` | 128px |
| `--dt-size-850` | 192px | `--dt-layout-300` | 192px |
| `--dt-size-900` | 256px | `--dt-layout-400` | 256px |
| `--dt-size-950` | 384px | `--dt-layout-600` | 384px |
| `--dt-size-1000` | 512px | `--dt-layout-800` | 512px |
| `--dt-size-1050` | 768px | `--dt-layout-1200` | 768px |
| `--dt-size-1100` | 1024px | `--dt-layout-1600` | 1024px |

### Nearest-neighbor mappings

These old tokens have no exact equivalent in the new scale. The migration tool maps them to the closest available stop.

| Old Token | Old Value | New Token | New Value | Δ |
| --- | --- | --- | --- | --- |
| `--dt-size-825` | 164px | `--dt-layout-250` | 160px | 4px |
| `--dt-size-875` | 216px | `--dt-layout-350` | 224px | 8px |
| `--dt-size-905` | 264px | `--dt-layout-400` | 256px | 8px |
| `--dt-size-925` | 332px | `--dt-layout-500` | 320px | 12px |
| `--dt-size-975` | 464px | `--dt-layout-700` | 448px | 16px |
| `--dt-size-1020` | 628px | `--dt-layout-1000` | 640px | 12px |
| `--dt-size-1040` | 764px | `--dt-layout-1200` | 768px | 4px |
| `--dt-size-1060` | 828px | `--dt-layout-1300` | 832px | 4px |
| `--dt-size-1080` | 912px | `--dt-layout-1400` | 896px | 16px |

### Tokens above the layout scale

The following tokens exceed the layout scale (max `--dt-layout-1600` = 1024px) and have no token equivalent. The migration tool leaves them as is and adds a `TODO` comment, so you can choose a replacement by hand.

| Old Token | Old Value |
| --- | --- |
| `--dt-size-1115` | 1140px |
| `--dt-size-1120` | 1268px |
| `--dt-size-1125` | 1280px |
| `--dt-size-1130` | 1340px |
| `--dt-size-1150` | 1536px |
| `--dt-size-1200` | 2048px |

Earlier versions of the tool replaced these tokens with raw `rem` values that assumed a 16px root, so they render smaller than the original token (Dialtone's root is 10px). To find them, search for `TODO: no --dt-layout-* equivalent for --dt-size-`. Each comment names the original stop, but the earlier tool also dropped a `-negative` suffix and gave it the same output and comment, so check the file's history for the original token before you restore it and choose a replacement by hand.

| Old Token | Earlier output | Rendered |
| --- | --- | --- |
| `--dt-size-1115` | `71.25rem` | 712.5px |
| `--dt-size-1120` | `79.25rem` | 792.5px |
| `--dt-size-1125` | `80rem` | 800px |
| `--dt-size-1130` | `83.75rem` | 837.5px |
| `--dt-size-1150` | `96rem` | 960px |
| `--dt-size-1200` | `128rem` | 1280px |

If you need a token at one of these sizes, [open a request](https://github.com/dialpad/dialtone/issues).

## `--dt-spacing-*` Tokens

Use spacing tokens for `padding`, `margin`, `gap`, `inset`, and similar whitespace properties.

**Fixed Dialtone base:** `--dt-spacing-base` = 8px. Most stops multiply the base, including fractional in-between stops such as `spacing-25` = 2px. `spacing-1` is the supported 1px exception and is named directly for its value.

### Mapping from `--dt-space-*`

| Old Token | Old Value | New Token | New Value |
| --- | --- | --- | --- |
| `--dt-space-0` | 0px | `--dt-spacing-0` | 0px |
| `--dt-space-100` | 1px | `--dt-spacing-1` | 1px |
| `--dt-space-200` | 2px | `--dt-spacing-25` | 2px |
| `--dt-space-300` | 4px | `--dt-spacing-50` | 4px |
| `--dt-space-350` | 6px | `--dt-spacing-75` | 6px |
| `--dt-space-400` | 8px | `--dt-spacing-100` | 8px |
| `--dt-space-450` | 12px | `--dt-spacing-150` | 12px |
| `--dt-space-500` | 16px | `--dt-spacing-200` | 16px |
| `--dt-space-525` | 20px | `--dt-spacing-250` | 20px |
| `--dt-space-550` | 24px | `--dt-spacing-300` | 24px |
| `--dt-space-600` | 32px | `--dt-spacing-400` | 32px |
| `--dt-space-625` | 42px | `--dt-spacing-525` | 42px |
| `--dt-space-650` | 48px | `--dt-spacing-600` | 48px |
| `--dt-space-700` | 64px | `--dt-spacing-800` | 64px |

Tokens at `--dt-space-720` (72px), `--dt-space-730` (84px), and `--dt-space-750` and above (96px+) have no spacing equivalent — values at this scale belong in `--dt-layout-*`. The migration tool leaves these unchanged for manual review.

## Migration tool

Run each migration at the exact version below, from your project root. A `dialtone-migrate` already installed in your project can predate the fixes these migrations need. The dry run lists the files it would change; run the same command without `--dry-run` to apply it, then review the diff. Files with three or fewer line breaks, such as minified files, are skipped; update those by hand. Run space-to-spacing first. If `@dialpad/dialtone` below 10.18.0 is installed, upgrade it first or run the command from outside the project with `--cwd <project path>`: with both packages installed, `npx` can run that package's older `dialtone-migrate` instead.

```bash
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only space-to-spacing --dry-run
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only size-to-layout --dry-run
```

The [lint rules](#lint-rule) and `dialtone token --name=--dt-size-300` name the replacement for each use, and the same command.

The two migrations:

- **`space-to-spacing`** — migrates `--dt-space-*` → `--dt-spacing-*`
- **`size-to-layout`** — migrates `--dt-size-*` → `--dt-layout-*` or `--dt-spacing-*` based on the property of each token's own declaration (spacing properties route to `--dt-spacing-*`, layout properties route to `--dt-layout-*`, and every value in a shorthand follows that shorthand). Tokens in other properties or outside a declaration fall back to the layout map. Negative tokens outside spacing properties, and tokens above the layout scale, are left as is with a `TODO` comment.

**Note:** The previous `space-to-size` config has been removed. Tokens it produced (`--dt-size-*`) follow the size-to-layout mapping; `--dt-space-*` tokens follow space-to-spacing directly, with no `space-to-size` step.

## Lint rule

The Stylelint rule `@dialpad/stylelint-plugin-dialtone/no-deprecated-size-tokens` warns on each remaining `--dt-size-*` occurrence and names the replacement for the declaration's property, or says there is none. It also reports `--dt-space-*` unless you set `includeSpaceTokens: false` and enable `no-deprecated-space-tokens` instead. The opt-in `@dialpad/stylelint-plugin-dialtone/recommended` preset sets that up. For inline styles, `:style` bindings and script strings, enable the ESLint rule `dialtone/deprecated-tokens`. See the [Stylelint guide](../../stylelint/).
