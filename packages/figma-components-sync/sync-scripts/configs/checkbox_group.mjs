/**
 * DtCheckboxGroup: a fieldset of related checkboxes, with an optional legend and a message row. Axes are the prop API
 * (the InputGroup mixin it extends): `legend` (shown or not), `disabled` and the message.
 *
 * The checkboxes are exemplars of the Checkbox set in one shared "Options" slot, so any number can be dropped in. Which
 * one is checked is NOT an axis: it is the group's `v-model`, but in Figma it is set on each checkbox (the first is
 * checked here), as with the tabs. `disabled` is the group's, and every checkbox follows it, so the exemplars are the
 * Checkbox variants that match. The message is an instance of DtValidationMessages, as in Checkbox itself.
 *
 * Left out: `name`, `value` and the model (behaviour), the `*Class` and `*ChildProps` pass-throughs.
 */
import { validationMessagesSwap } from '../validation-messages-swap.mjs';

const OPTIONS = [1, 2, 3];

export default {
  component: 'DtCheckboxGroup', label: '', page: 'CheckboxGroup', family: 'Selection controls',
  snapTokens: true,
  // The fieldset stacks its legend, its checkboxes and its messages.
  blockLayout: true,
  // The legend's bottom margin is folded into its frame: it counts as the gap of the stack.
  blockLayoutMargins: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The legend is its text property, the checkboxes the slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/CheckboxGroup/CheckboxGroup.vue',
    label: false,
    slots: [{ figma: 'Options (Slot)', vue: 'default', when: 'always' }],
  },

  axes: {
    showLegend: [true, false],
    disabled: [false, true],
    message: ['none', 'critical', 'warning', 'positive', 'info'],
  },
  variantName: c => `showLegend=${c.showLegend}, disabled=${c.disabled}, message=${c.message}`,
  props: c => ({
    legend: c.showLegend ? 'Legend' : '',
    disabled: c.disabled,
    modelValue: ['1'],
    messages: c.message === 'none' ? [] : [{ message: 'Validation message', type: c.message }],
  }),
  slots: () => [],
  textProps: { Legend: 'Legend' },
  anatomySwap: validationMessagesSwap,

  nativeSlots: OPTIONS.map(i => `default.${i - 1}`),
  slotGroups: Object.fromEntries(OPTIONS.map(i => [`default.${i - 1}`, 'options'])),
  slotLabels: { options: 'Options' },
  slotContent: c => ({
    default: OPTIONS.map(i => ({
      component: 'DtCheckbox',
      // DtCheckbox sends every attribute but `class` and `style` to its inner <input>, so the exemplar marker, as an
      // attribute, marked the 16px input and the instance was squeezed into it. As a class it marks the ROOT.
      slotClass: true,
      props: { value: String(i), label: `Option ${i}` },
      text: `Option ${i}`,
      swapTo: { component: 'checkbox', name: `Option ${i}`, variant: {
        modelValue: i === 1, indeterminate: false, disabled: c.disabled, showLabel: true, description: false,
        message: 'none', state: 'default',
      } },
    })),
  }),
};
