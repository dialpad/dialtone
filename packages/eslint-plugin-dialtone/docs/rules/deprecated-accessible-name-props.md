# deprecated-accessible-name-props

Detects the deprecated accessible-name props on Dialtone Vue components and names the ARIA-named prop that replaces each one. The rule reports only; it doesn't offer an autofix.

## Background

Five props that only set an accessible name are renamed after the ARIA attribute they set. The old names keep working until the next major version and warn once per page in development.

| Component | Deprecated | Use |
| --- | --- | --- |
| `DtSegmentedControlItem` | `label` | `aria-label` (`ariaLabel`) |
| `DtTab` | `label` | `aria-label` (`ariaLabel`) |
| `DtTabGroup` | `label` | `aria-label` (`ariaLabel`) |
| `DtTabOverflow` | `label` | `aria-label` (`ariaLabel`) |
| `DtCollapsible` | `ariaLabelledBy` / `aria-labelled-by` | `aria-labelledby` (`ariaLabelledby`) |

See the [accessible-name props migration guide](https://dialtone.dialpad.com/guides/migration/accessible-name-props/) for how the old and new names combine.

## Rule Details

The rule reads attribute names the way Vue resolves props: `aria-labelled-by`, `ariaLabelledBy` and `:label.camel` are the deprecated props, but `Label` and `arialabelledby` are not. Static attributes, `:prop` and `v-bind:prop` bindings, the same-name shorthand (`:label`) and `v-model:label` are all reported.

It reports a prop only when it can tell that the tag renders Dialtone's component and the installed release has the new name. When it can't tell, it skips the tag. It finds the component the way Vue does: first the names declared or imported in a file with `<script setup>` (aliases and namespace tags such as `<Dialtone.DtTab>` included), then the Options API `components` option, then global registration.

- A component imported from `@dialpad/dialtone/vue` or `@dialpad/dialtone/vue3` (or their `lib/*` subpaths), or from `@dialpad/dialtone-vue` (or `lib/*`), is checked against that package. A component imported or declared any other way is a local component and isn't checked. Type-only imports don't count.
- The `components` option is read only from one plain `export default {}` or `export default defineComponent({})`, with literal keys and a literal `components` object.
- A component that isn't imported or registered in the file is taken to be registered globally. When the project declares both `@dialpad/dialtone` and `@dialpad/dialtone-vue`, the rule can't tell which one registered it, so it reports only when both releases have the new name.
- A release that doesn't have the new prop yet isn't reported: there's nothing to rename to.

The rule finds the installed packages the way [deprecated-class-props](deprecated-class-props.md#component-metadata-resolution) does, from the dependencies the linted file's project declares. If a declared package's metadata can't be loaded, the rule warns once and doesn't check components that could come from that package.

### Examples of incorrect code

```vue
<dt-tab-group label="Inbox">
  <dt-tab id="all" panel-id="all-panel" label="All messages">All</dt-tab>
</dt-tab-group>

<dt-segmented-control-item value="grid" :label="gridName" />

<dt-collapsible anchor-text="Details" :aria-labelled-by="headingId" />
```

### Examples of correct code

```vue
<dt-tab-group aria-label="Inbox">
  <dt-tab id="all" panel-id="all-panel" aria-label="All messages">All</dt-tab>
</dt-tab-group>

<dt-segmented-control-item value="grid" :aria-label="gridName" />

<dt-collapsible anchor-text="Details" :aria-labelledby="headingId" />

<!-- label is a visible label on other components -->
<dt-input label="Email" />
```

When you rename a same-name shorthand, keep the variable it read: `:label` becomes `:aria-label="label"`, and `:aria-labelled-by` becomes `:aria-labelledby="ariaLabelledBy"`.

## What it can't check

The runtime development warning covers these:

- Props passed in a `v-bind="object"` spread or under a dynamic argument (`:[name]`).
- Components rendered from a render function, JSX, `<component :is>`, or a tag with an `is` attribute.
- A component registered globally when both `@dialpad/dialtone` and an older `@dialpad/dialtone-vue` without the new names are declared.
- A local component registered globally under a Dialtone name (`app.component('DtTab', MyTab)`): the rule reports it as Dialtone's.
- A name declared in both the `<script>` and `<script setup>` blocks.
- Tags that aren't `<script setup>` names, in a file whose options it can't read: options with a spread, a computed or repeated key, `mixins` or `extends`, a `name` that is one of these components or isn't a string, a `components` value that isn't an object literal or has a spread or computed key, an `export default` that isn't an object literal or `defineComponent({})`, an `export { … as default }`, or `defineOptions()` with options.
- Templates written in another language, such as Pug, or files the parser gives no SFC blocks for.

Markup under `v-pre` isn't compiled by Vue, so the rule skips it.

## Setup

In your ESLint config:

```js
// eslint.config.js (flat config)
import dialtonePlugin from '@dialpad/eslint-plugin-dialtone';

export default [
  {
    plugins: { '@dialpad/dialtone': dialtonePlugin },
    rules: {
      '@dialpad/dialtone/deprecated-accessible-name-props': 'warn',
    },
  },
];
```

The rule requires `vue-eslint-parser` as the template parser. If you already use `eslint-plugin-vue`, the parser is already configured and no additional setup is needed. Otherwise, follow the [ESLint plugin guide](https://dialtone.dialpad.com/guides/eslint/), whose config sets `files` and `languageOptions.parser` for `.vue` files.
