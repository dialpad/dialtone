---
title: Migration guide
description: Step-by-step guides for migrating to the latest Dialtone major version. Each guide covers what changed, why it changed, and how to update your code — including automated migration tools.
keywords: ["upgrade", "breaking changes", "deprecations", "codemod", "automated tooling"]
---

This guide walks you through every breaking and deprecation change in Dialtone 10. Work through each section that applies to your codebase, run the provided migration tools, and verify the results. Reviewing a migrated surface as a designer or QA? Start with [Visual Changes for Designers](./visual-changes/) — before/after imagery of the most significant intentional visual changes and how to tell a refresh from a regression.

To confirm how a component should look now, check its page, such as [DtButton](/components/button.md).

> [!INFO] Automated tooling available
> Most migrations ship with CLI tools or ESLint auto-fix rules. Run them first, then handle the manual cases flagged in each guide.

## Migration checklist

Work through each applicable guide in order. Guides earlier in the list are prerequisites for later ones (e.g. color stop renames before base-to-semantic).

### CSS and design tokens

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 1 | [CSS cascade layers](./css-cascade-layers/) | No | — | All Dialtone CSS now uses `@layer`. No consumer changes required, but learn how to write overrides. |
| 2 | [Color stops](./color-stops/) | **Yes** | `dialtone-migrate --only color-stops --from-9`, only on Dialtone 9.191 or earlier and not yet converted | Base color ramps standardized to a 12-stop scale. Old stops removed. |
| 3 | [HSL to OKLCH](./hsl-to-oklch/) | **Yes** | `dialtone-migration-helper` | Color tokens moved from HSL to OKLCH. Per-channel breakout variables removed (~3,200 CSS vars). |
| 4 | [Base to semantic colors](./color-stops/#adopting-semantic-color-tokens) | Deprecation | `dialtone-migration-helper` | Upgrade base color utilities/tokens to theme-aware semantic equivalents. |
| 5 | [Layout & spacing tokens](./layout-and-spacing-tokens/) | **Yes** | `dialtone-migrate`, [exact version](#master-migration-script-recommended) | `--dt-size-*` becomes `--dt-layout-*`, `--dt-space-*` becomes `--dt-spacing-*`. |
| 6 | [Success to positive](./success-to-positive/) | Deprecation | `dialtone-migrate`, [exact version](#master-migration-script-recommended) | `success*` design tokens and `d-fc-success*` / `d-bgc-success*` / `d-bc-success*` utility classes deprecated in favor of `positive*`. Includes ESLint and Stylelint rules. |
| 7 | [Border-radius logical names](./border-radius/) | **Yes** | ESLint + `dialtone-migrate --only border-radius` | Physical directional radius classes (`d-btr*`, `d-bbr*`, `d-blr*`, `d-brr*`) replaced by logical equivalents (`d-bbsr*`, `d-bber*`, `d-bisr*`, `d-bier*`). Numeric stops standardized. |

### Components

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 8 | [Flex to DtStack](./flex-to-stack/) | Deprecation | `dialtone-migrate-flex-to-stack` | Replace `d-d-flex` utilities with the `<dt-stack>` component. |
| 9 | [Link and button navigation](./link-and-button-navigation/) | Deprecation | `dialtone-migrate --only link-rendering` | DtButton and DtLink gain `to`/`href` props; `<a class="d-btn">` and `<router-link class="d-link">` workarounds replaced with components. DtLink `d-td-*` classes replaced by the `:underline` prop. |
| 10 | [Component sizes to numeric](./component-sizes/) | Deprecation | ESLint + `dialtone-migrate --only tshirt-to-numeric` | `size="sm"` becomes `:size="200"` across all components. |
| 11 | [Avatar updates](./avatar-updates/) | **Yes** | Manual (grep) | `DtAvatar` size prop moves to numeric, `iconSize` removed, group avatar behavior changed. |
| 12 | [Logical naming](./logical-naming/) | Deprecation | `dialtone-migration-helper` | Slots, props, events: `left`/`right` becomes `start`/`end`. |
| 13 | [Removal of Dialtone recipes](./recipes-to-ui-kits/) | **Yes** | Migration script | All `DtRecipe*` components have been removed. Use standalone `@dialpad/` UI Kit packages instead. |
| 14 | [Component props & events](./component-props/) | **Yes** | `dialtone-migrate --only component-props` | Value renames (including DtBox `surface`/`bc`, DtText `tone-strong`, DtButton `link-kind`), `show` becomes `open`, `hide-*` inversion, `title` becomes `header-text`, event/slot renames, `rootClass` removal. |
| 15 | [DtChip interactive default](./chip-interactive/) | **Yes** | `dialtone-migrate --only chip-interactive` | `interactive` prop default changed from `true` to `false`. Chips that need click/keyboard behavior must opt in with `:interactive="true"`. |
| 16 | [Scrollbar :never → :always](./scrollbar-always/) | **Yes** | `dialtone-migrate --only scrollbar-always` | `v-dt-scrollbar:never` renamed to `v-dt-scrollbar:always`; `DtBox` `scrollbar="never"` renamed to `scrollbar="always"`. |
| 17 | [DtModal native dialog](./modal-native-dialog/) | No | — | `DtModal` now uses a native `<dialog>` element. Popovers and tooltips inside modals auto-append to the dialog. Only affects consumers targeting internal DOM structure. |
| 18 | [Typography utilities to DtText](./typography/) | Deprecation | `dialtone-migrate --only typography` | Replace legacy typography utility classes (`d-headline--*`, `d-body--*`, `d-label--*`, `d-code--md`, `d-fw-*`, `d-fc-*`, `d-lh-*`, `d-truncate`, `d-ta-*`, `d-ff-mono`) on text elements with `<dt-text>` variant and modifier props. |
| 19 | [Accessible-name props](./accessible-name-props/) | Deprecation | ESLint (report only) | `label` on DtSegmentedControlItem, DtTab, DtTabGroup and DtTabOverflow becomes `aria-label`; DtCollapsible `ariaLabelledBy` becomes `aria-labelledby`. |
| 20 | [DtIcon to icon components](./icon-components/) | Deprecation | `dialtone-migrate --only icon-components` | A static `<dt-icon name="x">` becomes `<dt-icon-x>` with its import. It lists most of what it can't convert, and the guide has a search for the rest. |

### Framework

| # | Guide | Breaking? | Tool | Summary |
| --- | --- | --- | --- | --- |
| 21 | [Theme to mode](./theme-to-mode/) | **Yes** | `dialtone-migration-helper` | Legacy `setTheme` deprecated. New layered API uses `setMode` / `setBrand` / `setContrast` / `initDialtoneTheme`. Root attributes `data-dt-theme` → `data-dt-mode` + `data-dt-brand` + `data-dt-contrast`. |
| 22 | [Vue 2 removal](./vue2-removal/) | **Yes** | — | Vue 2 support dropped. Last Vue 2 version: `9.154.0`. |

## Quick start

### Master migration script (recommended)

The fastest path is the master migration script. It orchestrates all tools in the correct order and includes a health check to see what's left.

> [!WARNING] Layout, spacing and success tokens: run the exact version
> The space-to-spacing, size-to-layout and success-to-positive migrations need fixes that only recent `@dialpad/dialtone-css` versions have. A `dialtone-migrate` already installed in your project can be older, so run these three, `--all`, `--include-opt-in` and the interactive selection at the exact version below. If `@dialpad/dialtone` below 10.18.0 is installed, upgrade it first or run the command from outside the project with `--cwd <project path>`: with both packages installed, `npx` can run that package's older `dialtone-migrate` instead. The first run asks before installing that version; in scripts, add `--yes` before `--package`. Version 9.10.0 doesn't include [DtIcon to icon components](./icon-components/): run that one from your installed package. The pinned version below predates `--from-9` and converts every color stop and stack gap it runs on, so don't run color stops or stack gaps with it on an app already on Dialtone 9.192 or later, or on a folder whose colors or gaps were already converted. That includes `--all`: run the other migrations there by name (see "Color and gap values" below). The [Stylelint](../stylelint/) and [ESLint](../eslint/) rules and `dialtone token --name=--dt-*` name the same command when the replacement they recommend is one these migrations make.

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
npx dialtone-migrate --only border-radius,link-rendering --cwd ./src

# Dry run: list the files that would change, without writing them
npx dialtone-migrate --only border-radius,link-rendering --dry-run --cwd ./src

# Run Dialtone under a custom package alias (injected component imports use it)
npx dialtone-migrate --only flex-to-stack,typography --package @dialpad/dialtone-next/vue --cwd ./src
```

> [!INFO] Custom package name
> Some teams run multiple versions of Dialtone side by side during an incremental migration by installing the new version under an alias such as `@dialpad/dialtone-next`. Pass `--package <path>` so migrations that inject component imports (Flex to Stack, Typography) use it. The value is written as the import path, so pass one that exports the components, such as `@dialpad/dialtone-next/vue`. Without it, they follow the imports your app already has and leave a file unchanged when they can't tell.
>
> Flex to Stack and Typography are opt-in, and `--all` runs only the required migrations — so `--all --package …` will not apply the alias. Select them explicitly with `--only flex-to-stack,typography`, add `--include-opt-in` to run every migration, or use the interactive prompt.
>
> [DtIcon to icon components](./icon-components/) also adds imports, but ignores `--package`: it picks the icon import path from your installed packages.

### Individual scripts

You can also run each migration tool individually. Each tool runs interactively by default — it will show you the files to be modified and ask for confirmation before applying changes. Add `--force` (migration-helper) or `--yes` (other scripts) to skip prompts.

```bash
# 1. Color stops, and optionally stack gaps. Only for an app on Dialtone 9.191 or earlier,
# and only with a version whose --help lists --from-9 (see "Color and gap values" below)
npx dialtone-migrate --only color-stops,stack-gap-to-spacing --from-9 --cwd ./src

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

# 16. Scrollbar :never → :always
npx dialtone-migrate --only scrollbar-always --cwd ./src

# 17. Typography utilities to DtText
npx dialtone-migrate --only typography --cwd ./src

# 18. DtIcon to icon components (static <dt-icon> tags; lists the rest)
npx dialtone-migrate --only icon-components --cwd ./src

# 19. ESLint auto-fix pass
npx eslint --fix "src/**/*.vue"
```

After running all tools, review terminal output for warnings about skipped cases that need manual attention. The size-to-layout migration also leaves inline `/* TODO: --dt-size-* left as is … */` comments on negative tokens outside spacing properties and on tokens that exceed the layout scale.

## Color and gap values that need `--from-9`

Color stops and `DtStack` / `DtDescriptionList` gap values changed scale in Dialtone 10, and most numbers exist on both: `gap="100"` was 1px and is now 8px. So `dialtone-migrate` changes neither unless you pass `--from-9`, which says the folder is on Dialtone 9.191 or earlier (7 and 8 too) and not yet converted. That includes `--all`.

> [!CRITICAL] Check your version first
> Run `npx dialtone-migrate --help` and look for `--from-9`. A version that doesn't list it, including the pinned version above, ignores the option and converts every value.

Without the option, these two migrations change no file (other migrations in the same run still do). The run reports values only the old scale has, or how many values exist on both scales. With the option, it says how many values it converted and lists what it left (it doesn't say the migration is finished), records each converted folder in `.dialtone-migrations/`, refuses a folder that already uses new-only values, and needs a git repository. A new-only value on either scale refuses both, in every run. To run both, use one command:

```bash
npx dialtone-migrate --only color-stops,stack-gap-to-spacing --from-9 --cwd ./src
```

Naming just one of the two with `--only` judges that scale alone. Do that only for a folder whose other scale was already converted. See [what `--from-9` does](./color-stops/#what-from-9-does).

### Stack gaps

Stack gaps are opt-in:

```bash
npx dialtone-migrate --only stack-gap-to-spacing --from-9 --cwd ./src
```

| Old | New | Size |
| --- | --- | --- |
| `50`, `100` | `1` | 1px |
| `200` | `25` | 2px |
| `300` | `50` | 4px |
| `350` | `75` | 6px |
| `400` | `100` | 8px |
| `450` | `150` | 12px |
| `500` | `200` | 16px |
| `525` | `250` | 20px |
| `550` | `300` | 24px |
| `600` | `400` | 32px |
| `625` | `525` | 42px |
| `650` | `600` | 48px |
| `700` | `800` | 64px |

It changes `gap` only on `DtStack` and `DtDescriptionList`, and their `d-stack--gap-*` (responsive ones too) and `d-description-list--gap-*` classes, matched as whole class names. A new-only gap class in a CSS, Less, SCSS, Sass or Stylus file also shows the folder is on the new scale; those files are never rewritten. Convert by hand:

- object and ternary `:gap` bindings. The run lists every binding that holds a number; only quoted numbers count toward telling the scale;
- JSX `gap={400}` and gaps held in variables (not listed).

Run it before Flex to DtStack, which writes new-scale gaps. In one command the order is handled for you.

## Need help?

Reach out in the **#dialtone** Slack channel with any questions or issues.
