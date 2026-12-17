/**
 * DtSelectMenu: a native `<select>` with an optional label, description and validation messages. Axes are the prop
 * API plus the messages mixin, mirroring Input: `size`, `state` (hover, focus, disabled), `validation`, `showLabel`
 * and `showDescription`.
 *
 * THE BOX IS THE SELECT, not a wrapper: `.d-select__input` paints the border, radius and background, and the chevron
 * is a background-image on `.d-select::after` (baked as a glyph). The selected option's label is a synthetic text
 * layer (verify-harness `nativeValueNode`), because a native control paints it from a property. The open option list
 * is browser UI and is not drawn.
 *
 * Left out: `labelSize`, `labelStrength` and the `*Class` / `*ChildProps` props (overrides, not design). Hover, focus
 * and disabled are only distinct without a validation kind (see Input).
 */
import { validationMessagesSwap } from '../validation-messages-swap.mjs';

export default {
  component: 'DtSelectMenu', label: '', page: 'SelectMenu', family: 'Text fields',
  snapTokens: true,
  flexLayout: true,
  alignNormalStretches: true,
  blockLayout: true,
  // The `<label>` wrapper stacks its text, its description and the control with a 4px margin between them, which the
  // stacking rule must count as the gap, or the wrapper keeps coordinates and nothing relays out.
  blockLayoutMargins: true,
  fillColumnWidth: 'min',
  // The label, the description and the message row hug, so a longer one widens the frame; the box fills it.
  hugColumnKids: ['d-text', 'base-input__messages'],

  codeConnect: {
    source: 'packages/dialtone-vue/components/SelectMenu/SelectMenu.vue',
    selfClosing: true,
    skipProps: ['modelValue', 'options'],
  },

  axes: {
    size: [100, 200, 300, 400, 500],
    state: ['default', 'hover', 'focus', 'disabled'],
    validation: ['none', 'critical', 'warning', 'positive'],
    showLabel: [true, false],
    showDescription: [false, true],
  },
  invalid: c => c.state !== 'default' && c.validation !== 'none',
  variantName: c => `size=${c.size}, state=${c.state}, validation=${c.validation}, showLabel=${c.showLabel}, `
    + `showDescription=${c.showDescription}`,
  props: c => ({
    size: Number(c.size),
    disabled: c.state === 'disabled',
    label: 'Label',
    showLabel: c.showLabel,
    description: c.showDescription ? 'Description' : '',
    options: [{ value: 'one', label: 'Option one' }, { value: 'two', label: 'Option two' }],
    modelValue: 'one',
    messages: c.validation === 'none' ? [] : [{ message: 'Validation message', type: c.validation }],
  }),
  slots: () => [],
  textProps: { Label: 'Label', Description: 'Description', 'Option one': 'Value' },

  anatomySwap: validationMessagesSwap,

  stateTarget: '.d-select__input',
  pseudo: c => (c.state === 'hover' ? ['hover'] : c.state === 'focus' ? ['focus', 'focus-visible'] : []),
};
