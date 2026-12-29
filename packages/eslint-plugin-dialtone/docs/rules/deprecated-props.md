# deprecated-props

Detects any prop that your installed Dialtone release marks as deprecated, such as `kind` on `DtText` and `DtLink`, or `clickable` on `DtAvatar`. The rule reports only; it doesn't offer an autofix.

## Rule Details

The rule reads the `@deprecated` tags in the component metadata of the Dialtone version your project has installed, so a prop deprecated in a later release is reported once you upgrade, without a new rule. Each message names the prop, the component and the replacement or reason Dialtone gives:

```text
'kind' on DtText is deprecated. Use variant instead.
```

Static attributes, `:prop` and `v-bind:prop` bindings, the same-name shorthand (`:kind`), `v-model:prop` and `v-model` (the `modelValue` prop) are reported, in kebab-case or camelCase.

It reports a tag only when, as far as the file shows, the tag renders Dialtone's component. It finds the component the way Vue does: first the names declared or imported in a file with `<script setup>` (aliases and namespace tags such as `<Dialtone.DtText>` included), then the Options API `components` option (also read from a literal `defineOptions()` object), then global registration. A component imported from `@dialpad/dialtone/vue`, `@dialpad/dialtone/vue3` or `@dialpad/dialtone-vue` (or their `lib/*` subpaths) is checked against that package, if your project declares it as a dependency. A component imported any other way is a local component and isn't checked. **A tag the file neither imports nor registers is assumed to be Dialtone's, registered globally** (see [Limits](#limits)).

A tag that isn't a Dialtone name from `<script setup>` is also skipped when the script uses its name for anything else: as an identifier, key or string, such as a prop or a `defineModel()` name. The Dialtone import and registration, other uses of that import, member names such as `this.$refs.dtButton`, comments and TypeScript types (`typeof` included) don't count.

The rule finds the installed packages the way [deprecated-class-props](deprecated-class-props.md#component-metadata-resolution) does, from the dependencies the linted file's project declares. When both `@dialpad/dialtone` and `@dialpad/dialtone-vue` are declared, a globally registered component is reported only when both mark the prop deprecated. So if either release marks nothing deprecated, or its metadata can't be loaded, only components imported from the other are reported. Missing metadata is warned about once and never fails the run. Restart ESLint after installing another Dialtone version.

### Examples of incorrect code

```vue
<dt-text kind="headline" size="500">Inbox</dt-text>

<DtText :kind="textKind" />

<dt-link kind="muted" href="/help">Help</dt-link>

<dt-avatar clickable />
```

### Examples of correct code

```vue
<dt-text variant="headline-xl">Inbox</dt-text>

<dt-link tone="muted" href="/help">Help</dt-link>

<dt-avatar interactive />
```

## Migrating DtText kind

The `text-variant` migration stage rewrites supported `kind` and `size` pairs to `variant`. Other `kind` uses, such as `kind` alone or a value that isn't a literal, need a manual change. See [Convert existing kind and size pairs](https://dialtone.dialpad.com/guides/migration/typography/#convert-existing-kind-and-size-pairs).

## With the other deprecation rules

Each attribute is reported once:

- Where [deprecated-accessible-name-props](deprecated-accessible-name-props.md) or [deprecated-physical-naming](deprecated-physical-naming.md) also reports it, you get that rule's message, at that rule's severity, and `eslint-disable` comments naming that rule silence it.
- For a `DtButton` `icon-position` value such as `left`, you get `deprecated-physical-naming`'s message about the value. `icon-position` itself is also deprecated in favor of the icon slots; this rule says so once the value is fixed or that rule is off.

[deprecated-tshirt-sizes](deprecated-tshirt-sizes.md) checks `size` values separately, so a tag can get a report from both rules.

## Limits

- A tag that isn't imported or registered in the file is assumed to be Dialtone's. If your app supplies its own component under a Dialtone name without an import in the file (`app.component('DtText', MyText)`, or an auto-import plugin such as `unplugin-vue-components`), the rule reports it.
- Not reported: props passed through `v-bind="object"` or a dynamic argument (`:[name]`), `<component :is>`, a tag with `is="vue:…"`, render functions and JSX, components re-exported through your own module, markup under `v-pre`, and templates the parser doesn't expose, such as Pug.
- A props type or props object that's declared in another file, or built from computed names, isn't read, so a tag named after one of its props is assumed to be Dialtone's.
- A component swapped at runtime, such as `this.$options.components.DtText = Mine`, isn't noticed.
- A `SETUP` attribute in capitals is read as `<script setup>`, which Vue doesn't do.
- In a file with an external `<script src>` or a script the parser doesn't read, only tags bound by `<script setup>` or registered inline are checked.
- A file whose options can't be read (a spread, `mixins`, `extends`, a default export or `defineOptions()` argument that isn't an object literal or `defineComponent({})`) only has its `<script setup>` imports checked.
- `.prop` and `.attr` bindings set a DOM property or attribute rather than the component prop.
- Deprecated slots, events and prop values aren't checked.

## Setup

In your ESLint config:

```js
// eslint.config.js (flat config)
import dialtonePlugin from '@dialpad/eslint-plugin-dialtone';

export default [
  {
    plugins: { '@dialpad/dialtone': dialtonePlugin },
    rules: {
      '@dialpad/dialtone/deprecated-props': 'warn',
    },
  },
];
```

The rule requires `vue-eslint-parser` as the template parser. An `eslint-plugin-vue` config such as `flat/recommended` sets it; registering the plugin alone doesn't. Otherwise, follow the [ESLint plugin guide](https://dialtone.dialpad.com/guides/eslint/). Expect many warnings when you first turn it on in a large app.
