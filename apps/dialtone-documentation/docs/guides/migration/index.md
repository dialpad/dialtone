---
title: Migration guide
description: Step-by-step guides for migrating to the latest Dialtone major version. Each guide covers what changed, why it changed, and how to update your code — including automated migration tools.
keywords: ["upgrade", "breaking changes", "deprecations", "codemod", "automated tooling"]
---

This guide walks you through every breaking and deprecation change in the upcoming Dialtone major release. Work through each section that applies to your codebase, run the provided migration tools, and verify the results. Reviewing a migrated surface as a designer or QA? Start with [Visual Changes for Designers](./visual-changes/) — before/after imagery of the most significant intentional visual changes and how to tell a refresh from a regression.

The component pages themselves are a comparison resource: the current docs and the Next preview render the same live examples, so you can put any component and prop combination side by side. For example, compare [DtButton today](https://dialtone.dialpad.com/components/button.html) with [DtButton on Next](https://dialtone.dialpad.com/components/button.html). Whenever you need to confirm an intended rendering, the Next docsite is the source of truth.

> [!INFO] Automated tooling available
> Most migrations ship with CLI tools or ESLint auto-fix rules. Run them first, then handle the manual cases flagged in each guide.

## Migration checklist

Work through each applicable guide in order. Guides earlier in the list are prerequisites for later ones (e.g. color stop renames before base-to-semantic).

### CSS and design tokens

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 1 | [CSS cascade layers](./css-cascade-layers/) | No | — | All Dialtone CSS now uses `@layer`. No consumer changes required, but learn how to write overrides. |
| 2 | [Color stops](./color-stops/) | **Yes** | `dialtone-migration-helper` | Base color ramps standardized to a 12-stop scale. Old stops removed. |
| 3 | [HSL to OKLCH](./hsl-to-oklch/) | **Yes** | `dialtone-migration-helper` | Color tokens moved from HSL to OKLCH. Per-channel breakout variables removed (~3,200 CSS vars). |
| 4 | [Base to semantic colors](./color-stops/#adopting-semantic-color-tokens) | Deprecation | `dialtone-migration-helper` | Upgrade base color utilities/tokens to theme-aware semantic equivalents. |
| 5 | [Layout & spacing tokens](./layout-and-spacing-tokens/) | **Yes** | `dialtone-migrate`, [exact version](#master-migration-script-recommended) | `--dt-size-*` becomes `--dt-layout-*`, `--dt-space-*` becomes `--dt-spacing-*`. |
| 6 | [Success to positive](./success-to-positive/) | Deprecation | `dialtone-migrate`, [exact version](#master-migration-script-recommended) | `success*` design tokens and `d-fc-success*` / `d-bgc-success*` / `d-bc-success*` utility classes deprecated in favor of `positive*`. Includes ESLint and Stylelint rules. |
| 7 | [Border-radius logical names](./border-radius/) | **Yes** | ESLint + `dialtone-migrate --only border-radius` | Physical directional radius classes (`d-btr*`, `d-bbr*`, `d-blr*`, `d-brr*`) replaced by logical equivalents (`d-bbsr*`, `d-bber*`, `d-bisr*`, `d-bier*`). Numeric stops standardized. |
| 8 | [Transition delay 25 ms removed](./td25-removal/) | **Yes** | `dialtone-migrate --only td25-to-td50` | `--td25` and `.d-t-delay25` removed. Use `--td50` and `.d-t-delay50`; the delay changes from 25 ms to 50 ms. |

### Components

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 9 | [Flex to DtStack](./flex-to-stack/) | Deprecation | `dialtone-migrate-flex-to-stack` | Replace `d-d-flex` utilities with the `<dt-stack>` component. |
| 10 | [Link and button navigation](./link-and-button-navigation/) | Deprecation | `dialtone-migrate --only link-rendering` | DtButton and DtLink gain `to`/`href` props; `<a class="d-btn">` and `<router-link class="d-link">` workarounds replaced with components. DtLink `d-td-*` classes replaced by the `:underline` prop. |
| 11 | [Component sizes to numeric](./component-sizes/) | Deprecation | ESLint + `dialtone-migrate --only tshirt-to-numeric` | `size="sm"` becomes `:size="200"` across all components. |
| 12 | [Avatar updates](./avatar-updates/) | **Yes** | Manual (grep) | `DtAvatar` size prop moves to numeric, `iconSize` removed, group avatar behavior changed. |
| 13 | [Logical naming](./logical-naming/) | Deprecation | `dialtone-migration-helper` | Slots, props, events: `left`/`right` becomes `start`/`end`. |
| 14 | [Removal of Dialtone recipes](./recipes-to-ui-kits/) | **Yes** | Migration script | All `DtRecipe*` components have been removed. Use standalone `@dialpad/` UI Kit packages instead. |
| 15 | [Component props & events](./component-props/) | **Yes** | `dialtone-migrate --only component-props` | Value renames (including DtBox `surface`/`bc`, DtText `tone-strong`, DtButton `link-kind`), `show` becomes `open`, `hide-*` inversion, `title` becomes `header-text`, event/slot renames, `rootClass` removal. |
| 16 | [DtChip interactive default](./chip-interactive/) | **Yes** | `dialtone-migrate --only chip-interactive` | `interactive` prop default changed from `true` to `false`. Chips that need click/keyboard behavior must opt in with `:interactive="true"`. |
| 17 | [Badge and Chip API updates](./badge-chip-api/) | **Yes** | `dialtone-migrate-badge-api`, `dialtone-migrate-chip-api` | Badge gains `kind` groups (`status`, `counter`, `release`, `lifecycle`) and moves to `variant`/`emphasis`/`label`, with `startIcon`, `endIcon`, `leading` and `trailing` slots; Chip moves to `variant`/`emphasis`, uses the `startIcon`, `startAvatar` and `endIcon` slots, defaults `showClose` to `false` (the remove button works without `interactive`), and puts attributes other than `class`, `style` and `data-qa` on the label. |
| 18 | [DtComboboxMultiSelect layout](./combobox-multi-select-layout/) | **Yes** | — | Chips and the text box now share one wrapping row inside `DtInput`'s new `leading` slot. The measuring methods and `d-combobox-multi-select__chip-wrapper--{size}` classes are removed, and `reservedRightSpace` now sets the text box minimum width (default 32px, was 64px reserved). |
| 19 | [Scrollbar :never → :always](./scrollbar-always/) | **Yes** | `dialtone-migrate --only scrollbar-always` | `v-dt-scrollbar:never` renamed to `v-dt-scrollbar:always`; `DtBox` `scrollbar="never"` renamed to `scrollbar="always"`. |
| 20 | [DtModal native dialog](./modal-native-dialog/) | No | — | `DtModal` now uses a native `<dialog>` element. Popovers and tooltips inside modals auto-append to the dialog. Only affects consumers targeting internal DOM structure. |
| 21 | [Typography utilities to DtText](./typography/) | Deprecation | `dialtone-migrate --only typography` | Replace legacy typography utility classes (`d-headline--*`, `d-body--*`, `d-label--*`, `d-code--md`, `d-fw-*`, `d-fc-*`, `d-lh-*`, `d-truncate`, `d-ta-*`, `d-ff-mono`) on text elements with `<dt-text>` variant and modifier props. |
| 22 | [Accessible-name props](./accessible-name-props/) | Deprecation | ESLint (report only) | `label` on DtSegmentedControlItem, DtTab, DtTabGroup and DtTabOverflow becomes `aria-label`; DtCollapsible `ariaLabelledBy` becomes `aria-labelledby`. |

### Framework

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 23 | [Theme to mode](./theme-to-mode/) | **Yes** | `dialtone-migration-helper` | Legacy `setTheme` deprecated. New layered API uses `setMode` / `setBrand` / `setContrast` / `initDialtoneTheme`. Root attributes `data-dt-theme` → `data-dt-mode` + `data-dt-brand` + `data-dt-contrast`. |
| 24 | [Vue 2 removal](./vue2-removal/) | **Yes** | — | Vue 2 support dropped. Last Vue 2 version: `9.154.0`. |

## Quick start

### Master migration script (recommended)

The fastest path is the master migration script. It orchestrates all tools in the correct order and includes a health check to see what's left.

> [!WARNING] Layout, spacing and success tokens: run the exact version
> The space-to-spacing, size-to-layout and success-to-positive migrations need fixes that only recent `@dialpad/dialtone-css` versions have. A `dialtone-migrate` already installed in your project can be older, so run these three, `--all`, `--include-opt-in` and the interactive selection at the exact version below. If `@dialpad/dialtone` below 10.18.0 is installed, upgrade it first or run the command from outside the project with `--cwd <project path>`: with both packages installed, `npx` can run that package's older `dialtone-migrate` instead. The first run asks before installing that version; in scripts, add `--yes` before `--package`. The [Stylelint](../stylelint/) and [ESLint](../eslint/) rules and `dialtone token --name=--dt-*` name the same command when the replacement they recommend is one these migrations make.
>
> The pinned version does not include the td25 task: `@dialpad/dialtone-css@9.10.0` does not have `td25-to-td50`, so `--all` and `--health-check` at that version skip it without a message. The task is opt-in. After the release that removes `--td25`, run it separately: `npx dialtone-migrate --only td25-to-td50 --cwd ./src`. See [Transition delay 25 ms removed](./td25-removal/).

```bash
# Check which migrations your codebase still needs
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --health-check --cwd ./src

# Run all required (breaking-change) migrations interactively
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --cwd ./src

# Run all required migrations non-interactively
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --all --yes --cwd ./src

# Run required + opt-in migrations non-interactively
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --all --include-opt-in --yes --cwd ./src

# Dry run: list the files that would change, without writing them
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --all --dry-run --cwd ./src

# Run specific migrations only
npx dialtone-migrate --only color-stops,border-radius --cwd ./src

# Dry run: list the files that would change, without writing them
npx dialtone-migrate --only color-stops,border-radius --dry-run --cwd ./src

# Run Dialtone under a custom package alias (injected component imports use it)
npx dialtone-migrate --only flex-to-stack,typography --package @dialpad/dialtone-next --cwd ./src
```

> [!INFO] Custom package name
> Some teams run multiple versions of Dialtone side by side during an incremental migration by installing the new version under an alias such as `@dialpad/dialtone-next`. Pass `--package <name>` so migrations that inject component imports (Flex to Stack, Typography) reference that alias instead of `@dialpad/dialtone-vue`.
>
> Both import-injecting migrations are opt-in, and `--all` runs only the required migrations — so `--all --package …` will not apply the alias. Select them explicitly with `--only flex-to-stack,typography`, add `--include-opt-in` to run every migration, or use the interactive prompt.

### Individual scripts

You can also run each migration tool individually. Each tool runs interactively by default — it will show you the files to be modified and ask for confirmation before applying changes. Add `--force` (migration-helper) or `--yes` (other scripts) to skip prompts.

```bash
# 1. Color stops (renames old stop numbers)
npx dialtone-migration-helper --cwd ./src
# Select "color stops"

# 2. HSL to OKLCH (removes channel breakout vars)
npx dialtone-migration-helper --cwd ./src
# Select "hsl-to-oklch"

# 3. Base to semantic colors
npx dialtone-migration-helper --cwd ./src
# Select "base to semantic"

# 4–6. Space to spacing, size to layout, success to positive
# (exact version; see the warning above). Each dry run lists the files it
# would change; run the same command without --dry-run to apply it, then
# review the diff. If @dialpad/dialtone
# below 10.18.0 is installed, upgrade it first or run from outside the project
# with --cwd <project path>.
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only space-to-spacing --dry-run
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only size-to-layout --dry-run
npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only success-to-positive --dry-run

# 7. Border-radius logical names
npx dialtone-migrate --only border-radius --cwd ./src

# 8. Theme to Mode (deprecates setTheme, switches to layered API)
npx dialtone-migration-helper --cwd ./src
# Select "theme to mode"

# 9. Flex to Stack
npx dialtone-migrate-flex-to-stack --cwd ./src

# 10. Stack wrap class to prop (lists d-fw-wrap on DtStack that can use the wrap prop; changes no files)
npx dialtone-migrate --only stack-wrap --cwd ./src

# 11. Link and Button navigation (anchor/router-link to DtButton/DtLink)
npx dialtone-migrate --only link-rendering --cwd ./src

# 12. T-shirt sizes to numeric
npx dialtone-migrate --only tshirt-to-numeric --cwd ./src

# 13. Physical to logical naming
npx dialtone-migration-helper --cwd ./src
# Select "physical-to-logical"

# 14. Component props, events, and slots
npx dialtone-migrate --only component-props --cwd ./src

# 15. DtChip interactive default (adds :interactive="true" to clickable chips)
npx dialtone-migrate --only chip-interactive --cwd ./src

# 16. Badge and Chip API updates (run after the step above so show-close is added to those chips)
npx dialtone-migrate-badge-api --cwd ./src
npx dialtone-migrate-chip-api --cwd ./src

# 17. Scrollbar :never → :always
npx dialtone-migrate --only scrollbar-always --cwd ./src

# 18. Typography utilities to DtText
npx dialtone-migrate --only typography --cwd ./src

# 19. Transition delay 25 ms removed (--td25 and .d-t-delay25 become 50 ms)
npx dialtone-migrate --only td25-to-td50 --cwd ./src

# 20. ESLint auto-fix pass
npx eslint --fix "src/**/*.vue"
```

After running all tools, review terminal output for warnings about skipped cases that need manual attention. The size-to-layout migration also leaves inline `/* TODO: --dt-size-* left as is … */` comments on negative tokens outside spacing properties and on tokens that exceed the layout scale.

## Need help?

Reach out in the **#dialtone** Dialpad channel with any questions or issues.
