---
title: "DtComboboxMultiSelect layout"
description: "DtComboboxMultiSelect now lays out its chips and text box in one wrapping row inside DtInput. The measuring code, its methods and the chip wrapper size classes are gone, and reservedRightSpace now sets the text box minimum width."
keywords: ["combobox multi select", "reservedRightSpace", "leading slot", "chip wrapper", "wrapping row"]
---

## TLDR

> [!WARNING] Breaking Change
> `DtComboboxMultiSelect` now renders its chips in `DtInput`'s new `leading` slot, in one wrapping flex row with the text box. The JavaScript that measured chips and padded the input is removed, along with the methods it exposed and the `d-combobox-multi-select__chip-wrapper--{size}` classes. `reservedRightSpace` now sets the minimum width of the text box and no longer defaults to 64.

Previously the chips sat in a span next to the input, positioned over it, and the component measured them to pad the text box, grow its height and keep the text after the last chip. Now the chips and the text box are siblings in one flex row, so the browser lays them out. The text always follows the last chip, in left-to-right and right-to-left text, and nothing needs measuring.

No script migrates this change. Search your code for the items below and update what you find.

## Who Is Affected

- Code that calls the removed methods through a template ref.
- CSS or tests that select the removed classes, or that depend on where the chips sit in the DOM.
- Anything that sets `reservedRightSpace`, or depends on its old default of 64.
- Handlers for `focus` or `blur` on the combobox.
- Visual tests of the field height, especially at `size="100"`.

If you only use the component's props, slots and events, you only need to check the visual differences under [What Changed](#what-changed).

## What Changed

| | Before | After |
| --- | --- | --- |
| Chip position | In a span before `DtInput`, absolutely positioned over the text box | Inside `DtInput`, in the `leading` slot, in one wrapping row with the text box |
| Text box padding, height and width | Written as inline styles by measuring the chips | No inline styles. The row wraps in CSS |
| Chip wrapper element | Always rendered, empty when there were no chips | Rendered only when there is at least one chip |
| Chips in the DOM | Outside the `<label>` | Inside the `<label>` of the input |
| `reservedRightSpace` | Pixels reserved on the right before the caret wraps. Default `64` | Minimum width of the text box in pixels. Default unset, which uses the `--dt-layout-50` token (32px) |
| `blur` event | Fired when focus moved from the text box to a chip | Fires when focus leaves the field, from the text box or a chip. Moving between the text box and a chip fires nothing |
| `focus` event | Fired by the text box alone: Tab onto a chip fired nothing, and moving back from a chip to the text box fired it again | Fires when focus enters the field, on the text box or a chip. Moving between the text box and a chip fires nothing. The payload is the `focusin` event |
| `maxSelectedMessage` | Message only | The message type also sets the field border (`warning`, `critical` or `positive`). With `inputMessages` also shown, the more severe type sets it |
| Field height at `size="100"`, with at least one chip | About 24.4px | 28px. With no chips the field keeps `DtInput`'s own height |
| Collapsed height (`collapseOnFocusOut`) | Fixed `max-block-size` of 2.8rem (size 300) or 2.5rem (sizes 100 and 200) | One row, computed in CSS from the text box and chip sizes |
| Label and input | No `for` or `id` | Once a chip exists, the label has `for` and the input has a generated `id` (`dt-input-N`). An `id` set on `DtComboboxMultiSelect` stays on the combobox's outer element |
| Click in the field | Clicking the label, description or box focused the text box through the native label. The text box lay under the chips, so a click between chips reached it, and a click on a chip focused the chip | A click anywhere in the box, chip area included, focuses the text box once and opens the list when `hasSuggestionList` is on. A mousedown on the box background has its default prevented, so the text box does not blur. Clicks on the label and description still go to the native label, so their text stays selectable. Chips and other controls keep their own behavior. A disabled combobox ignores it |

### Classes

| Removed | Use instead |
| --- | --- |
| `d-combobox-multi-select__chip-wrapper--xs`, `--sm`, `--md` | None. The field takes its size from `DtInput` |
| `d-combobox-multi-select__chip-wrapper-xs--collapsed`, `-sm--collapsed`, `-md--collapsed` | `d-combobox-multi-select__field--collapsed` |

| Added | Where |
| --- | --- |
| `d-combobox-multi-select__field` | On `DtInput`'s `.d-input__wrapper`, always |
| `d-combobox-multi-select__field--collapsed` | On the same element, when `collapseOnFocusOut` is on and the field does not have focus |
| `d-input__leading` | On the span that holds the chips. It is `display: contents` inside the multi-select |
| `d-input--warning`, `d-input--critical`, `d-input--positive` | On the same element as `d-combobox-multi-select__field`, while a `maxSelectedMessage` shows. The most severe type of the shown `maxSelectedMessage` and `inputMessages` wins |

`d-combobox-multi-select__chip-wrapper` stays, as `display: contents`. `d-combobox-multi-select__chip` now has `max-inline-size: calc(100% - var(--dt-spacing-50))` instead of `100%`, and no longer has `z-index`. `d-combobox-multi-select__input-wrapper` no longer has `position: relative`, so content you position absolutely inside it is placed against the next positioned ancestor.

### Removed methods

These were reachable through a template ref and no longer exist. A call now throws a `TypeError`.

- `initSelectedItems`
- `setChipsTopPosition`
- `setInputPadding`
- `growInputForWrappedRows`
- `getComputedPx`
- `getCaretRowTop`
- `revertInputPadding`
- `setInputMinWidth`
- `setInitialInputHeight`
- `getFirstChip`
- `getLastChip`
- `getFullWidth`
- `getInput`

The computed properties `chipWrapperClass` and `inputHeightFloor`, the `initialInputHeight` data, the two internal observers and the watchers on `chipMaxWidth`, `label`, `description` and `size` are removed too.

### Unchanged

The `chip` slot and its props, `chipProps`, the `remove`, `select`, `keydown` and `chip-keydown` events, and the Tab order (chips still come before the text box).

## Migration

1. Search for the removed method names listed above and delete each call. The layout now updates by itself after a chip is added, removed or resized.

   ```js
   // Before
   this.$refs.multiSelect.setChipsTopPosition();
   this.$refs.multiSelect.setInputPadding();

   // After: nothing to call
   ```

2. Search your CSS and tests for `d-combobox-multi-select__chip-wrapper--` and `d-combobox-multi-select__chip-wrapper-`. Replace collapsed-state selectors with `d-combobox-multi-select__field--collapsed`. To style the field box, pass a class through `input-wrapper-class`, which is added to the same element as `d-combobox-multi-select__field`.

3. If a selector or test depends on the chips sitting next to the input, update it. Chips are now at `label.d-input__label > .d-input__wrapper > .d-input__leading > .d-combobox-multi-select__chip-wrapper`, immediately before the `<input>`. Style chips through `chip-props` or the `chip` slot.

4. If you set `reserved-right-space`, check the value. It is now the smallest width the text box keeps after the last chip, and the text box moves to a new row when less room is left. To keep the old wrap point, set it to `64`. If you do not set it, the text box minimum drops from 64px to 32px, so it wraps later than before.

   ```vue
   <!-- Keeps the old 64px wrap point. Omit the prop for the new 32px default. -->
   <dt-combobox-multi-select label="People" :reserved-right-space="64" />
   ```

   The value reaches the CSS as the `--combobox-multi-select-input-min-inline-size` custom property on the input root (`.d-input__root`), written only when the prop is set.

5. Review each `@focus` and `@blur` handler. Both now fire for the whole field: `focus` when focus enters it, on the text box or a chip, and `blur` when focus leaves it. Neither fires when focus moves between the text box and a chip. Update code that relied on them to track the text box alone. `focus` now passes the `focusin` event.

6. Check the layout by eye in your product. The field grows one chip row at a time. Each row is one chip high, with the same space above the first row and below the last: 4.59px at size 300, 3.09px at size 200 and 2px at size 100. Rows are 4px apart at sizes 300 and 200, and 2px at size 100. Update any visual snapshot that includes the multi-select, especially at `size="100"` (28px with chips) and with `collapse-on-focus-out`.
