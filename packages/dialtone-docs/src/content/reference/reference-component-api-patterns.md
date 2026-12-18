---
type: reference
category: reference
keywords:
  [
    component-api,
    props,
    events,
    slots,
    constants,
    vue-components,
    dialtone-vue,
    v-model,
    provide-inject,
    aria,
    aria-label,
    accessible-name,
    data-qa,
    icon-sizes,
    dt-text,
    dt-box,
    logical-props,
  ]
ai_summary: Recurring Dialtone Vue props, events, slots, and API patterns; supported values and exceptions depend on the selected component.
last_updated: 2026-12-15
related_packages: [dialtone-vue]
---

# Component API Patterns

This reference explains recurring API patterns, not a universal contract for every component. Follow the [current Vue requirements](../../../../../.agents/resources/rules/vue-components.md) and inspect the selected component's props, emits, slots and validators before relying on an example. The size and filename guidance below is checked against current source; other component examples are navigation aids, not a complete API inventory.

## Constants File Pattern

Components that need exported value maps use a PascalCase file such as [ButtonConstants.js](../../../../dialtone-vue/components/Button/ButtonConstants.js). A constants file is not required when the component has no such definitions.

The component's validator and class binding use these maps; an empty class string can represent the default appearance. Some constants are re-exported through the component's `index.js`. Check that barrel before assuming a constant is public. Keep allowed/deprecated values in the owning source instead of copying the map into another reference.

## Standard Prop Patterns

### Size

Component ordinal sizes prefer numeric values. [The shared scale](../../../../dialtone-vue/common/constants/sizes.js) defines the common stops, while each component's constants and validator determine its supported subset and default. For example, [Button](../../../../dialtone-vue/components/Button/Button.vue) accepts numeric sizes with default `300`; t-shirt keys in its constants are deprecated compatibility aliases, not the preferred values for new code.

Do not apply one size contract to every component. Modal's fullscreen behavior, typography sizes and icon-family scales are separate APIs. For typography, inspect [Text.vue](../../../../dialtone-vue/components/Text/Text.vue) before combining `variant`, numeric `size` or legacy `kind`.

- DtChip uses numeric sizes `100` to `700`, with `300` as the default. `xs`, `sm` and `md` remain as deprecated aliases for `100`, `200` and `300`.

### Logical Geometry Props

Primitive container APIs use logical CSS naming for directional props. DtBox uses this pattern for padding, border widths, sizing, and positioning:

- `paddingBlockStart`, `paddingBlockEnd`, `paddingInlineStart`, `paddingInlineEnd`
- `borderWidthBlockStart`, `borderWidthBlockEnd`, `borderWidthInlineStart`, `borderWidthInlineEnd`
- `blockSize`, `inlineSize`, `minBlockSize`, `maxInlineSize`
- `insetBlockStart`, `insetBlockEnd`, `insetInlineStart`, `insetInlineEnd`

Use logical names in public component APIs. Documentation may mention physical equivalents such as top, right, bottom, and left for discoverability, but do not add physical prop aliases when logical props exist.

DtBox positioning props cover container positioning: `position`, logical inset props, and `zIndex`. Logical inset props accept documented coordinate values, including negative spacing coordinates and side-specific `50p` / `100p` percentage coordinates. Keep CSS utility classes available for responsive modifiers, calc coordinates, CSS-wide reset values, arbitrary coordinates, and non-DtBox elements.

### Kind

Color or semantic variant. Values vary per component:

- DtButton: `default`, `muted`, `critical`, `positive`, `inverted`, `unstyled`
- DtModal: `default`, `critical`
- DtNotice: `base`, `critical`, `info`, `positive`, `warning`
- DtBadge: `kind` selects a group (`status`, `counter`, `release`, `lifecycle`). The variants are listed under Variant.

For DtText, `kind` is legacy composition syntax. Prefer `variant` for new text compositions.

### Variant

Visual variant or complete composition. Values vary per component.

- DtBadge: per `kind` group. `status`: `neutral`, `info`, `positive`, `warning`, `critical`. `counter`: `count`, `mention`. `release`: `pre-release`, `release`. `lifecycle`: `draft`, `edited`, `unsaved`, `saved`, `published`, `archived`, `scheduled`
- DtChip: `default`, `people`

DtText uses `variant` for complete typography compositions such as `headline-md`, `body-md`, `label-md`, and `code-sm`. `variant` can be combined with numeric `size` when the composition is correct but the font-size token needs an explicit override.

### Emphasis

Visual weight within a variant. Values vary per component:

- DtBadge: `base`, `strong`. The `release` group also supports `subtle` (outline).
- DtChip: `subtle`, `base`, `strong`

### Importance

Visual weight. Currently specific to DtButton: `clear`, `outlined`, `primary`. Other components do not use this prop.

### Class Customization

Components expose class customization where their API defines it. Examples include:

- DtButton → `labelClass`
- DtInput → `inputClass`
- DtAvatar → `avatarClass`
- DtModal → `modalClass`
- DtToggle → `labelClass`

These are bound with Vue's `:class` binding on the inner element, separate from the root element's `class` prop.

### Accessible Name Props

A prop whose only job is an accessible name or description is named after the ARIA attribute it sets, camelCased the way Vue camelizes that attribute. Consumers then write the real attribute in a template, and Vue binds it to the prop:

| Sets | Prop | Consumers write |
| --- | --- | --- |
| `aria-label` | `ariaLabel` | `aria-label="…"` |
| `aria-labelledby` | `ariaLabelledby` (lowercase `b`) | `aria-labelledby="…"` |
| `aria-describedby` | `ariaDescribedby` (no component takes one yet) | `aria-describedby="…"` |
| `aria-label` on a part other than the main element | `<part>AriaLabel`, such as DtAvatar's `iconAriaLabel` or DtSplitButton's `startAriaLabel` | `icon-aria-label="…"` |
| Visually hidden text in the DOM | `screenReaderText`, as on DtKeyboardShortcut and DtMotionText | `screen-reader-text="…"` |

`label` is for text that's visible, or visible by default with `showLabel` to hide it, as on DtInput and DtCheckbox. A prop that only sets `aria-label` isn't called `label`.

A component declares one of these props only when the name has to land on an element other than its root, or when the component reads the value. Otherwise `aria-label` and `aria-labelledby` fall through to the root as ordinary attributes, as on DtLink.

An older name stays as a deprecated alias until the next major version. In releases that include the renames in the [migration guide](https://dialtone.dialpad.com/guides/migration/accessible-name-props/), both names work, the new one wins when both are passed (unless it's `null` or `undefined`), and the old one warns once per page in development. Earlier releases take only the old names. Two older names stay for now and aren't a pattern to copy: DtPresence's `srText`, and DtModal's `describedById`, which pairs with `labelledById` (the id DtModal puts on its own title).

## v-model Contract

Most form components implement Vue 3 v-model via `modelValue` prop + `update:modelValue` emit:

| Component    | modelValue type     | Notes                                        |
| ------------ | ------------------- | -------------------------------------------- |
| DtInput      | `String \| Number`  | Also emits `update:length`, `update:invalid` |
| DtCheckbox   | `Boolean`           | Via CheckableMixin                           |
| DtRadio      | `String \| Number`  | Via CheckableMixin                           |
| DtSelectMenu | `String \| Number`  |                                              |
| DtToggle     | `Boolean \| String` | Supports `'mixed'` for indeterminate state   |
| DtSlider     | `Number \| [Number, Number]` | A number is single-thumb mode, a 2-length array is range mode. Also emits `change` on commit only (pointer up / blur), separate from the continuous `update:modelValue` |
| DtChoiceCardGroup | `String \| Number \| null` (single), `Array` (multiple) | `multiple` sets the shape and is fixed for the group's life. Emits each card's declared value, so a number stays a number; on a user change, multiple emits a new array of the mounted cards' values in card order, then any selected value whose card isn't rendered; a value the parent sets, and a reset to it, keep their own order. `v-model` is optional: without it the group keeps its own selection. A cancelable `before-change` (new value in `event.detail.value`) fires first; `preventDefault()` refuses the change |

FilterPill's `overlayMinInlineSize` defaults to `anchor`: both overlays have a minimum inline size matching the full pill, including Clear, while longer content may widen them. Custom values follow DtBox layout stops: `"300"` resolves to `var(--dt-layout-300)` and `"0"` restores natural content sizing. The shared fixed layout scale validates these values; this prop does not accept percentages or arbitrary CSS lengths. `popoverMaxWidth` still caps the result. Shared Popover/Dropdown `contentWidth="anchor"` remains an exact trigger-width setting.

Controlled DtFilterPill selection and `opened` require `@dialpad/dialtone` 10.12.0 or later. DtFilterPill selects its controlled contract only when `Array.isArray(options)` is true at creation, including `[]`: bind `v-model:selected` to `string | null` for `useDropdown=true`, or to a string array for the checkbox popover. Initial omitted, `undefined`, `null` or other non-array options preserve the existing mutable `modelValue` item contract. A controlled instance stays controlled if its options later become invalid, with safe unchecked, disabled choices. In single-selection dropdowns, records may also set `disabled`, `description` and `group` (10.14.0 or later) to keep an unavailable choice visible, explain it and head consecutive choices; a malformed field is ignored with a development warning and never invalidates the options. In either pattern, `hidden: true` (10.19.0 or later) keeps a record's `shortLabel` or `label` for the pill and its accessible name without a menu row or checkbox; in multiple selection, "All" needs exactly the listed options. Earlier controlled releases ignore `hidden` and list the option. Keep the contract and controlled `useDropdown` pattern stable for an instance; remount with a key when intentionally switching them.

Options and committed selection stay owned by the consumer. Optional `neutralValue` and option `shortLabel` treat `null` and `undefined` as absent; an empty string remains valid. Refreshing options alone preserves an open deferred draft. A semantic parent selection change replaces that draft. External writes made synchronously before or after calling `apply()` win over the draft. Writes after an `await` while Apply is pending can be overwritten; await `apply()` before issuing those later external writes. A custom controlled footer calls `apply()` alone; `apply(); close()` cancels the pending proposal. Awaiting Apply does not await terminal overlay cleanup.

Use one write/side-effect path for a controlled FilterPill action. Bind `v-model:selected` to plain state and use `selection-change` for a needed side effect, or pass `:selected` and handle `selection-change` through an application setter. Do not invoke the same command from both events or from both `clear` and `selection-change`. The action payload reports a proposal, including same-value single activation; external selection changes do not emit it. See the [FilterPill guide](https://dialtone.dialpad.com/components/filter-pill.html) for deferred selection, neutral values and slot bindings. In the built-in controlled dropdown, `headerContent` supplies a noninteractive heading. A full `content` override owns its headings, accessible naming, roles and keyboard handling; popover headers retain their existing behavior.

The hero, single-selection and multiple-selection starters and the six controlled Combinator presets require `@dialpad/dialtone` 10.12.0 or later. The unavailable-choices-and-groups starter and its `controlled unavailable choices` preset also use the option `disabled`, `description` and `group` fields, which require 10.14.0 or later. Two controlled sections keep owned lookup exclusions because they exceed bounded setup: Labels and counts needs application handlers, reactive options and computed counts; Closing before removal needs named handlers and component refs. Live documentation and Storybook demos remain available. All 11 legacy source-example IDs and the original `examples/presets/DtFilterPill/default` record are preserved. Generated legacy slot metadata uses the unchanged camelCase runtime binding names `activeFilters`, `activeFilterList`, `activeFilterOverflow` and `pendingFilters`.

Controlled FilterPill visibility APIs require `@dialpad/dialtone` 10.12.0 or later. `open` and `update:open` report logical visibility. `v-model:open` keeps parent state synchronized; a bound `false` does not veto opening, and repeatedly assigning an unchanged `false` while ignoring updates is not an observable close command. Its controlled-only `opened(boolean)` event follows the overlay's completed transition and cleanup. Removing a pill while it is open or closing releases its scroll lock only in releases that include the scroll-lock cleanup; earlier releases, including 10.12.0, can leave page scrolling disabled. To let it close visibly first, request closure and wait for `opened(false)`. The [FilterPill guide](https://dialtone.dialpad.com/components/filter-pill.html#closing-before-removal) shows the removal recipe.

Visibility-toggle components use `update:open`:

| Component  | Emit          |
| ---------- | ------------- |
| DtModal    | `update:open` |
| DtTooltip  | `update:open` |
| DtToast    | `update:open` |
| DtPopover  | `update:open` |
| DtDropdown | `update:open` |

Popover and Dropdown accept an optional `visibilityChangeCallback` prop. When supplied, it receives the open boolean synchronously on logical visibility changes, including initial `true` during creation before mount when `open=true`. Neither component declares or emits `open-change`; existing custom DOM listeners retain their fallthrough behavior. The visible surface starts with `aria-hidden="false"` when initially open.

The callback runs inside a synchronous Vue watcher. You can remove a modal Popover or Dropdown while it is open or closing: in releases that include the scroll-lock cleanup, unmounting releases its scroll lock, and other open overlays keep theirs. Earlier releases, including 10.12.0, can leave page scrolling disabled; with them, keep `modal=true`, the anchor and the root scroll container (including its `data-overlayscrollbars` state) unchanged until the closing `opened(false)` notification, then remove it. Removal skips the closing transition and focus restoration, so move focus to an element that remains. To let a Popover or Dropdown close visibly first, request closure and remove it after the closing `opened(false)` notification. DtModal does not emit `opened`. Logical `open=false` alone does not establish that the leave transition has completed. Separately, defer a direct `app.unmount()` with `nextTick` to avoid interrupting Vue's render during prop delivery.

For Popover and Dropdown, `opened` and `update:open` report the current completed transition. Opening finishes initial focus before notifying listeners, so a focus choice made inside `opened` is preserved. `open=null` emits no `update:open`. Canceled transitions and stale async completions do not notify terminal state or restore obsolete focus.

With a boolean `open` prop, both components keep default anchor toggling disabled. `forwardAnchorArrowKeys` defaults to `false`; opting in forwards anchor ArrowUp/ArrowDown through `keydown` without toggling. A closed opted-in Dropdown lets the consumer handle default/propagation and preserves first-row focus only when opening is synchronously accepted in Dropdown's own emitted `keydown` callback. Ancestor DOM listeners and delayed updates do not carry that focus guarantee; handlers should distinguish anchor targets from content targets. Default anchor-arrow handling is unchanged when forwarding is disabled.

## Event Naming

Native DOM events are forwarded as-is: `focus`, `blur`, `focusin`, `focusout`, `input`, `click`, `keydown`.

Custom events use the `update:{prop}` convention to stay compatible with `v-model`:

```text
update:modelValue   — default model value changed
update:selected     — named selection model changed (controlled DtFilterPill)
update:open         — visibility changed
update:length       — input length changed (DtInput)
update:invalid      — validation state changed (DtInput)
update:activePage   — active page changed (DtPagination)
```

## Slot Conventions

| Slot name                | Used by                   | Purpose                 |
| ------------------------ | ------------------------- | ----------------------- |
| `default`                | Components that expose it | Primary content         |
| `icon`                   | Button, Badge, Avatar     | Single icon placement   |
| `leftIcon` / `rightIcon` | Input                     | Directional icon slots  |
| `header` / `footer`      | Modal                     | Section slots           |
| `banner`                 | Modal                     | Top banner area         |
| `anchor`                 | Tooltip, Popover          | Trigger element         |
| `description`            | Input, Checkbox           | Helper/description text |

Icon slots pass sizing data via slot props:

```vue
<slot name="icon" :icon-size="iconSize" />
```

## Icon Size Mapping

Icon sizing is component-specific. Read the owning maps in [ButtonConstants.js](../../../../dialtone-vue/components/Button/ButtonConstants.js), [InputConstants.js](../../../../dialtone-vue/components/Input/InputConstants.js) or [AvatarConstants.js](../../../../dialtone-vue/components/Avatar/AvatarConstants.js) instead of reusing a global component-to-icon table. A component ordinal and an icon-size value are distinct scales.

Follow the icon slot's documented `iconSize` binding and current icon implementation for its rendering size. Do not infer pixels or another component's mapping from a matching ordinal.

## Provide/Inject for Group Components

Group-child relationships use Vue's provide/inject. The parent provides a reactive context object plus action methods:

**Tab group** (`tab_group.vue`):

```javascript
provides: { groupContext: { selected, disabled }, setFocus }
```

**Input groups** (CheckboxGroup, RadioGroup via `input_group.js` mixin):

```javascript
provides: { groupContext: { name, disabled, validationState, value, selectedValues }, setGroupValue }
```

Child components inject with defaults so they also work standalone:

```javascript
inject: {
  groupContext: { default: {} },
  setGroupValue: { default: () => () => {} },
}
```

## App-wide defaults

Only the dropdown scrollbar does this today: an app sets it once, and each component's own prop still wins. Don't add an app-wide default to another component unless its ticket asks for one; most props should stay per instance.

How DtDropdown does it:

- The app provides `true` under `DROPDOWN_SCROLLBAR_DEFAULT_KEY`, a `Symbol.for(...)` key so it matches across the package's ES and CJS builds.
- The component injects it with an off default, so an app that never provides it sees no change.
- Only `true` turns it on; any other provided value is ignored, so a typo can't enable it.
- The prop's own default is `undefined`, not `false`: "not set" (follow the app) has to differ from an explicit `false` (opt out). Resolve it with `??`, not `||`, so an explicit `false` isn't replaced by the app default.

```javascript
// The app: app.provide(DROPDOWN_SCROLLBAR_DEFAULT_KEY, true);
inject: {
  appScrollbarDefault: { from: DROPDOWN_SCROLLBAR_DEFAULT_KEY, default: false },
},
props: {
  scrollbar: { type: Boolean, default: undefined },
},
computed: {
  popoverScrollbar () {
    return this.scrollbar ?? this.appScrollbarDefault === true;
  },
},
```

### A component's own menu, on by default

A component that renders its own DtDropdown menu (DtSplitButton, DtFilterPill with `useDropdown`, DtTabGroup's and DtSegmentedControl's More menus) has the scrollbar on by default and its own setting: the `dropdownScrollbar` prop, or for DtTabGroup the `scrollbar` key of `overflowMenuProps`. DtSegmentedControl's More menu has no setting of its own and starts at step 2. It resolves in this order, with `resolveMenuScrollbar` from `components/Dropdown/dropdown_scrollbar_default.js`:

1. The component's own prop, when set.
2. The app default, when provided as `true` or `false`; `false` turns these menus off app-wide.
3. On.

The component injects the key with an `undefined` default, which keeps "not provided" apart from `false`, and passes the result to DtDropdown's `scrollbar` as an explicit boolean. The helper is internal: import it by file path, since the `Dropdown` barrel doesn't export it.

```javascript
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '@/components/Dropdown';
import { resolveMenuScrollbar } from '@/components/Dropdown/dropdown_scrollbar_default';

inject: {
  appDropdownScrollbar: { from: DROPDOWN_SCROLLBAR_DEFAULT_KEY, default: undefined },
},
props: {
  dropdownScrollbar: { type: Boolean, default: undefined },
},
computed: {
  resolvedDropdownScrollbar () {
    return resolveMenuScrollbar(this.dropdownScrollbar, this.appDropdownScrollbar);
  },
},
```

## Teleport and Floating Elements

DtModal uses Vue's native `<teleport>` with an `appendTo` prop (CSS selector string). When `appendTo` is undefined, the modal renders in-place.

DtTooltip, DtPopover, and DtHovercard use Tippy.js with a similar `appendTo` prop that defaults to `'body'`.

## Data-QA Attributes

All components use `data-qa` attributes for test selectors. Pattern: `dt-{component}` for the root, `dt-{component}-{element}` for children:

```html
data-qa="dt-button" data-qa="dt-button-icon" data-qa="dt-button-label"
data-qa="dt-modal-title" data-qa="dt-input-label"
```

Tests query these with `wrapper.find('[data-qa="dt-button"]')`.

## Prop Validation Warnings

Some components validate prop combinations at runtime and log warnings. There is no shared validation framework — most components implement their own checks in `watch` or `mounted()`:

- DtButton: warns on `circle + link` conflict, invalid `kind + importance` combinations
- DtBadge: errors on `type: 'ai'` with `kind: 'count'`, decoration with non-default type/kind
- DtAvatar: errors when `imageSrc` is provided without `imageAlt`
- DtTooltip: warns when both `enabled` and `show` props are set
- DtSlider: warns (dev-only `console.info`) when range mode (array `modelValue`) has no `getValueText`, and when there's no accessible name from `label`, a non-empty `label` slot, `aria-label`, or `aria-labelledby`
- DtProgressBar, DtProgressCircle: warn (dev-only `console.info`) when there's no non-blank `aria-label` or `aria-labelledby`, through the shared [`useAccessibleNameWarning`](../../../../dialtone-vue/common/composables/useAccessibleNameWarning.js) composable. It reads `aria-labelledby` from attrs, because a prop validator can't see a fallthrough attribute.
- DtModal, DtImageViewer, DtPopover (`modal`, the default, or `focustrap`; DtDropdown, DtHovercard and the DtFilterPill and DtSplitButton menus note as DtPopover), DtBanner (`important`), DtBox (`scrollbar`), DtFilterPill (tooltip text or `readOnly`) and DtSplitButton (tooltip text): note (dev-only `console.info`, once per directive per app) when they use `v-dt-focustrap`, `v-dt-scrollbar` or `v-dt-tooltip` and the app hasn't registered it, naming the `app.use(...)` line, through the shared [`useDirectiveWarning`](../../../../dialtone-vue/common/composables/useDirectiveWarning.js) composable.

Check each component's source and validators for invalid combinations; inspect its constants file when present.
