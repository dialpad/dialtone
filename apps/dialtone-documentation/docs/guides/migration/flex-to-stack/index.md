---
title: Migrating from flex CSS utilities to DtStack
description: Guide and migration tool for replacing d-d-flex utilities with the DtStack component. Covers automatic migration, edge cases, and flex-to-prop mapping.
keywords: ["d-d-flex", "flexbox utilities", "stack component", "layout", "spacing", "css utilities"]
---

## TLDR

- Use [DtStack](/components/stack.html) in place of Flex CSS Utilities.
- Use the [Migration Tool](#migration-tool-flex-to-stack) to replace `class="d-d-flex"` to `<dt-stack>`.

## Overview

[DtStack](/components/stack.html) is a primitive layout component using flexbox for simple vertical or horizontal layouts. It should be the first tool you reach for. It handles direction, alignment, justification, gap, and wrapping through props instead of utility classes. This reduces class clutter, improves intent, and improves readability.

A [Migration Tool](#migration-tool-flex-to-stack) is available to migrate `class="d-d-flex"` to `<dt-stack>`, or you may do so [manually](#manual-migration).

## Why use the migration tool?

The migration tool automates the conversion process with several key benefits:

- **Speed**: Migrate entire projects in minutes instead of hours
- **Consistency**: Ensures uniform conversion patterns across all files
- **Safety**: Automatically detects edge cases that would break if migrated
- **Accuracy**: No manual transcription errors or forgotten conversions
- **Visibility**: Color-coded diffs and warnings help you review changes

The tool is ideal for projects with many flex containers. For small, one-off changes, manual migration may be faster.

## Examples

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```html
<div
  class="
    d-d-flex
    d-ai-center
    d-jc-space-between
    d-g-200
  "
>
  <div>Left</div>
  <div>Right</div>
</div>
```

</div>
<div>

**After**

```html
<dt-stack
  direction="row"
  align="center"
  justify="space-between"
  gap="200"
>
  <div>Left</div>
  <div>Right</div>
</dt-stack>
```

</div>
</div>

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```html
<div class="d-d-flex d-fd-column d-g-300">
  <div>First</div>
  <div>Second</div>
  <div>Third</div>
</div>
```

</div>
<div>

**After**

```html
<dt-stack gap="300">
  <div>First</div>
  <div>Second</div>
  <div>Third</div>
</dt-stack>
```

</div>
</div>

## Migration tool: flex to stack

`dialtone-migrate-flex-to-stack` scans Vue files for `d-d-flex` patterns and converts them to DtStack. It's included with `@dialpad/dialtone-css`.

**The tool migrates:**

- Native HTML elements (`div`, `span`, `section`, etc.) with Flex CSS utilities, e.g. `d-d-flex`

**Requires [manual migration](#manual-migration):**

- Custom Vue components (e.g., `<my-component class="d-d-flex">`)
- Responsive utilities (e.g., `md:d-ai-center`)
- Dynamic `:class` bindings (e.g., `:class="{ 'd-d-flex': condition }"`)

The migration tool will log warnings for dynamic class bindings that contain flex utilities.

It also skips an element that already sets a prop it would add (such as `:gap` or `as`), and one with no matching closing tag.

### Where the `DtStack` import comes from

The tool imports `DtStack` the way the file, or else your app, already imports Dialtone, for example `@dialpad/dialtone/vue3/lib/stack` beside `@dialpad/dialtone/vue3/lib/button`. It only writes a path your app already uses for `DtStack` or one the installed package has.

When it can't tell, it leaves the whole file unchanged and lists it. Rerun with `--package <import path>`, or with `--no-import` if `DtStack` is registered globally.

### How the tool works

#### Direction handling

The migration tool automatically adds `direction="row"` to match flexbox's default behavior. CSS flexbox defaults to horizontal layout (`flex-direction: row`), while DtStack defaults to vertical layout (`direction="column"`).

**No direction utility (adds row):**

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```html
<div class="d-d-flex d-ai-center">
  <span>Item 1</span>
  <span>Item 2</span>
</div>
```

</div>
<div>

**After**

```html
<dt-stack direction="row" align="center">
  <span>Item 1</span>
  <span>Item 2</span>
</dt-stack>
```

</div>
</div>

**Explicit column (omits redundant prop):**

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```html
<div class="d-d-flex d-fd-column d-g-200">
  <span>Item 1</span>
  <span>Item 2</span>
</div>
```

</div>
<div>

**After**

```html
<!-- direction="column" is omitted - it's DtStack's default -->
<dt-stack gap="200">
  <span>Item 1</span>
  <span>Item 2</span>
</dt-stack>
```

</div>
</div>

#### Semantic HTML preservation

For non-div elements, the tool automatically adds an `as` prop to preserve semantic meaning:

```html
<!-- Before -->
<section class="d-d-flex d-g-200">
  <h2>Section Title</h2>
  <p>Content</p>
</section>

<!-- After -->
<dt-stack as="section" gap="200">
  <h2>Section Title</h2>
  <p>Content</p>
</dt-stack>
```

The tool handles all semantic HTML elements (`section`, `article`, `aside`, `nav`, `header`, `footer`, etc.) automatically.

#### Edge cases & special handling

The migration tool intelligently handles various edge cases:

**Classes Removed:**

- `d-d-flex` - Replaced by the `<dt-stack>` component itself
- `d-fl-center` - Converted to props (`align="center"` + `justify="center"`)

**Automatically Converted:**

- `d-fl-center` - Sets `display: flex`, `align-items: center`, and `justify-content: center`. Converts to DtStack with appropriate props.

**Skipped (with warnings):**

- `d-fl-col*` - Deprecated flex column system
- `d-stack*`, `d-flow*` - Auto-spacing utilities (margin-based, incompatible with gap). Also flagged by the [`deprecated-stack-flow-classes`](https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-stack-flow-classes.md) ESLint rule, which suggests `<dt-stack>` with the equivalent `gap` prop. The rule's docs include a px → `gap` prop mapping table.
- `d-d-inline-flex` - Inline flex containers (DtStack is block-level only)
- Elements with a bound `:ref`, and elements with `ref` attributes used for DOM manipulation (see [Ref attributes](#ref-attributes) below)
- Dynamic `:class` bindings containing flex utilities (see [Dynamic class bindings](#dynamic-class-bindings))

**Retained as Classes:**

The tool retains the following utilities as classes. Once you're on a DtStack with the `wrap` prop (`@dialpad/dialtone` 10.6.0 or `@dialpad/dialtone-vue` 4.4.0 and later), replace `d-fw-wrap` with the prop after migration wherever nothing else on the element sets `flex-wrap`; the tool prints that suggestion where it applies. On an older DtStack, keep `d-fw-wrap`. See [Stacks that already use `d-fw-wrap`](#stacks-that-already-use-d-fw-wrap).

**Flex Properties:**

- `d-fw-*` (flex-wrap: wrap, nowrap)
- `d-fl-grow*`, `d-fl-shrink*` (flex-grow, flex-shrink)
- `d-as-*` (align-self)
- `d-ac-*` (align-content)
- `d-order*` (order)

**Grid/Flex Hybrids:**

- `d-ji-*` (justify-items)
- `d-js-*` (justify-self)
- `d-plc-*` (place-content)
- `d-pli-*` (place-items)
- `d-pls-*` (place-self)

**Deprecated (with warnings):**

- `d-flg*` (deprecated flex gap) - Tool suggests using `d-g*` instead

**Other:**

- Large gaps (`d-g80`, `d-g96`, etc.) - No DtStack gap prop equivalent above `d-g64`

#### Ref attributes

Elements with `ref` attributes that are used for DOM manipulation are automatically skipped. When a native element is converted to a Vue component, the ref returns a component instance instead of a DOM element. This breaks code that expects DOM APIs.

An element with a bound `:ref` is always skipped, because a callback ref can use the DOM node directly.

**Example of what gets skipped:**

```html
<!-- This element will be SKIPPED because containerRef is used with addEventListener -->
<div ref="containerRef" class="d-d-flex d-ai-center">
  ...
</div>

<script setup>
const containerRef = ref(null);
onMounted(() => {
  containerRef.value.addEventListener('click', handler); // DOM API usage detected
});
</script>
```

**DOM APIs that trigger skip detection:**

- Event listeners: `addEventListener`, `removeEventListener`
- DOM queries: `querySelector`, `querySelectorAll`, `closest`, `contains`
- Measurements: `getBoundingClientRect`, `offsetWidth`, `clientHeight`, etc.
- Focus management: `focus`, `blur`, `click`
- Scrolling: `scrollIntoView`, `scrollTo`
- Style/attribute manipulation: `classList`, `setAttribute`, `style`
- DOM traversal: `parentNode`, `children`, `nextSibling`, etc.

**Manual fix:** If you need to convert an element with a ref, update your code to use `.$el`:

```javascript
// Before (native element ref)
containerRef.value.focus();

// After (component ref)
containerRef.value.$el.focus();
```

### Usage

#### Preview changes

```bash
npx dialtone-migrate-flex-to-stack --dry-run
```

#### Target a directory

```bash
npx dialtone-migrate-flex-to-stack --cwd ./src/components
```

#### Apply all changes

```bash
npx dialtone-migrate-flex-to-stack --yes
```

#### Interactive mode

```bash
npx dialtone-migrate-flex-to-stack
```

Interactive mode displays each change with:

- Color-coded diff (red = before, green = after)
- List of retained classes with explanations
- Warnings for edge cases

For each match, respond with:

- `y` or `yes`: Apply this change
- `n` or `no`: Skip this change
- `a` or `all`: Apply all remaining changes without further prompts
- `q` or `quit`: Stop and save

At the end, you'll see a summary showing files scanned, modified, and total changes applied.

Options:

- `--dry-run`: Show changes without applying
- `--validate`: Validate transformations and check for potential issues (implies `--dry-run`)
- `--cwd <path>`: Set working directory
- `--ext <ext>`: File extension to process (default: `.vue`). Can be specified multiple times
- `--file <path>`: Specific file to process. Can be specified multiple times. Relative or absolute paths supported
- `--yes` or `-y`: Auto-apply all changes
- `--show-outline`: Add attribute for visual debugging
- `--remove-outline`: Remove attributes after review
- `--no-import`: Skip import injection (use when `DtStack` is globally registered)
- `--package <path>`: Import path for injected `DtStack` imports, written as given (e.g. `@dialpad/dialtone-next/vue`). Overrides import-path detection
- `--help` or `-h`: Show help

**Process specific file extensions:**

```bash
# Process only markdown files (useful for documentation sites)
npx dialtone-migrate-flex-to-stack --ext .md --cwd ./docs --dry-run

# Process both .vue and .md files
npx dialtone-migrate-flex-to-stack --ext .vue --ext .md --yes
```

**Target specific files:**

```bash
# Single file
npx dialtone-migrate-flex-to-stack --file src/components/Header.vue --dry-run

# Multiple files
npx dialtone-migrate-flex-to-stack --file Header.vue --file Footer.vue --yes

# Absolute path
npx dialtone-migrate-flex-to-stack --file /absolute/path/to/Component.vue
```

When using `--file`, the `--cwd` option is ignored. The `--ext` option still validates file extensions.

**Validate transformations before applying:**

```bash
# Run validation to check for potential issues
npx dialtone-migrate-flex-to-stack --validate

# Validate specific directory
npx dialtone-migrate-flex-to-stack --validate --cwd ./src/components
```

Validation mode checks for:

- Missing closing tags for transformed elements
- Invalid transformation positions
- Overlapping transformations
- Large gaps between opening and closing tags (potential mismatch)

If validation passes, you can confidently run without `--validate` to apply changes.

### Post-migration

After running the migration tool, use ESLint to fix Vue attribute ordering. The migration tool preserves the original attribute order, but Vue style guide recommends directives like `v-if` come before other attributes.

```bash
# Run migration
npx dialtone-migrate-flex-to-stack --yes

# Fix attribute ordering with ESLint
npx eslint --fix "./src/**/*.vue"
```

Dialtone now enables the `vue/attributes-order` rule to ensure Vue style guide compliance. Directives like `v-if`, `v-for`, and `v-show` will be moved before props and classes.

## Flex utilities support

Flex CSS Utilities are still supported on DtStack, e.g. some flex utilities have no DtStack prop equivalent or there's an intentional use of a utility class.

**Examples**

- `d-fw-nowrap` (flex-wrap override)
- `d-fl-grow1`, `d-fl-shrink0` (flex grow/shrink)
- `d-as-*` (align-self)
- `d-ac-*` (align-content)
- `d-g*` values larger than `d-g64` (`700`)

Use `wrap` instead of `d-fw-wrap` to enable wrapping, once you're on a DtStack that has the prop (`@dialpad/dialtone` 10.6.0 or `@dialpad/dialtone-vue` 4.4.0 and later). An older DtStack ignores `wrap`, so keep `d-fw-wrap` there.

```html
<dt-stack direction="row" align="center" gap="100" wrap>
  ...
</dt-stack>
```

### Stacks that already use `d-fw-wrap`

To find existing `<dt-stack class="d-fw-wrap">` that can use the `wrap` prop, run:

```bash
npx dialtone-migrate --only stack-wrap --cwd ./src
```

It lists each `d-fw-wrap` written in a `dt-stack` or `DtStack` tag in `.vue` and `.html` files, with what to do, and changes no files. A class that comes from a variable or computed property, as in `:class="classes"`, isn't listed; check those Stacks by hand. A static `d-fw-wrap` with nothing else on the Stack that sets `flex-wrap` is listed as ready for the `wrap` prop. Other uses are listed with the reason to check them by hand, such as a competing flex-wrap value or a binding the tool can't read. Where the installed DtStack has no `wrap` prop, or the tool can't tell its version from the nearest `package.json` that declares `@dialpad/dialtone` or `@dialpad/dialtone-vue`, each use is listed as one to keep. It skips Markdown files, which mix prose about markup with markup; check those by hand. If `npx dialtone-migrate --help` doesn't list `stack-wrap`, the `dialtone-migrate` it runs predates it: update `@dialpad/dialtone`, or `@dialpad/dialtone-css` if you install it on its own, first.

`d-fw-wrap` is `!important` and the `wrap` prop's style is not, so a rule in your own CSS that sets `flex-wrap` or `flex-flow` on the Stack wins once you swap the class for the prop. `flex-flow: row` on its own turns wrapping off, so search your styles for both.

To catch new uses, enable the [`prefer-stack-wrap-prop`](https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/prefer-stack-wrap-prop.md) ESLint rule.

## Manual migration

### Native HTML elements

1. Find elements with `d-d-flex` class
2. Change the tag to `<dt-stack>`
3. Change closing tag to `</dt-stack>`
4. Convert classes to props using the [Flex to stack reference](#flex-to-stack-reference) below
5. Keep non-convertible classes on the component
6. Remove `d-d-flex` (DtStack is already flex)

### Custom components

> [!WARNING]
> Custom Vue components require manual migration.

**Option 1: Wrap the component**

```html
<!-- Before -->
<my-component class="d-d-flex d-ai-center d-g-200" />

<!-- After -->
<dt-stack align="center" gap="200">
  <my-component />
</dt-stack>
```

**Option 2: Update the component internally**

If you own the component, refactor its root element to use DtStack.

### Responsive patterns

> [!WARNING]
> Responsive utilities like `md:d-ai-center` need manual migration. Use [DtStack's](/components/stack.md#responsive) responsive prop syntax:

**Before:**

```html
<div class="d-d-flex d-ai-flex-start md:d-ai-center lg:d-jc-between">
```

**After:**

```html
<dt-stack
  :align="{ default: 'start', md: 'center' }"
  :justify="{ lg: 'space-between' }"
>
```

### Dynamic class bindings

> [!WARNING]
> Dynamic bindings like `:class="{ 'd-d-flex': active }"` cannot be auto-migrated. The migration tool will log warnings when it encounters dynamic class bindings with flex utilities. ESLint will also flag these for manual review.

**Before:**

```html
<div ... :class="{ 'd-ai-center': condition }">
```

**After:** remap to `align` prop

```html
<dt-stack ... :align="condition ? 'center' : 'start'">
```

**Before:**

```html
<div :class="{ 'd-d-flex d-ai-center': isActive }">
```

**After:**

```html
<dt-stack :align="isActive ? 'center' : ''">
```

## Flex to stack reference

| Old Utility | New Utility | DtStack Prop | Value |
| --- | --- | --- | --- |
| `d-d-flex` | — | (not needed) | DtStack is already flex |
| `d-ai-center` | — | `align` | `"center"` |
| `d-ai-flex-start` | — | `align` | `"start"` |
| `d-ai-flex-end` | — | `align` | `"end"` |
| `d-ai-stretch` | — | `align` | `"stretch"` |
| `d-ai-baseline` | — | `align` | `"baseline"` |
| `d-jc-center` | — | `justify` | `"center"` |
| `d-jc-flex-start` | — | `justify` | `"start"` |
| `d-jc-flex-end` | — | `justify` | `"end"` |
| `d-jc-space-between` | — | `justify` | `"space-between"` |
| `d-jc-space-around` | — | `justify` | `"space-around"` |
| `d-jc-space-evenly` | — | `justify` | `"space-evenly"` |
| `d-fd-row` | — | `direction` | `"row"` |
| `d-fd-column` | — | `direction` | `"column"` |
| `d-fd-row-reverse` | — | `direction` | `"row-reverse"` |
| `d-fd-column-reverse` | — | `direction` | `"column-reverse"` |
| `d-fw-wrap` | — | `wrap` | `true` (`@dialpad/dialtone` 10.6.0 or `@dialpad/dialtone-vue` 4.4.0 and later; keep the class on an older DtStack) |
| `d-g0` | `d-g-0` | `gap` | `"0"` |
| `d-g8` | `d-g-100` | `gap` | `"100"` |
| `d-g16` | `d-g-200` | `gap` | `"200"` |
| `d-g24` | `d-g-300` | `gap` | `"300"` |
| `d-g32` | `d-g-400` | `gap` | `"400"` |
| `d-g48` | `d-g-600` | `gap` | `"600"` |
| `d-g64` | `d-g-800` | `gap` | `"800"` |
| `d-gg0` | `d-g-0` | `gap` | `"0"` |
| `d-gg8` | `d-g-100` | `gap` | `"100"` |
| `d-gg16` | `d-g-200` | `gap` | `"200"` |
| `d-gg24` | `d-g-300` | `gap` | `"300"` |
| `d-gg32` | `d-g-400` | `gap` | `"400"` |
| `d-gg48` | `d-g-600` | `gap` | `"600"` |
| `d-gg64` | `d-g-800` | `gap` | `"800"` |
