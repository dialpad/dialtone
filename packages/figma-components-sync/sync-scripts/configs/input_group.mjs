/**
 * DtInputGroup: a fieldset of related inputs, with an optional legend and a message row. Axes are the prop API (its own
 * InputGroup mixin): `legend` (shown or not), `disabled` and the message.
 *
 * The inputs are exemplars of the Input set in one shared "Inputs" slot, so any number can be dropped in. The group's
 * `disabled` and its validation state reach every input (the same injected context as the checkbox group), so the
 * exemplars are the Input variants that match: a group message of critical, warning or positive gives each input that
 * validation, and `info` draws no border on an input, so it gives none.
 *
 * Left out: `name`, `value` (behaviour), the `*Class` and `*ChildProps` pass-throughs.
 */
import { validationMessagesSwap } from '../validation-messages-swap.mjs';

const INPUTS = [1, 2];

export default {
  component: 'DtInputGroup', label: '', page: 'InputGroup', family: 'Text fields',
  snapTokens: true,
  // The fieldset stacks its legend, its inputs and its messages.
  blockLayout: true,
  // The legend's bottom margin is folded into its frame: it counts as the gap of the stack.
  blockLayoutMargins: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The legend is its text property, the inputs the slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/InputGroup/InputGroup.vue',
    label: false,
    slots: [{ figma: 'Inputs (Slot)', vue: 'default', when: 'always' }],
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
    messages: c.message === 'none' ? [] : [{ message: 'Validation message', type: c.message }],
  }),
  slots: () => [],
  textProps: { Legend: 'Legend' },
  anatomySwap: validationMessagesSwap,

  nativeSlots: INPUTS.map(i => `default.${i - 1}`),
  slotGroups: Object.fromEntries(INPUTS.map(i => [`default.${i - 1}`, 'inputs'])),
  slotLabels: { inputs: 'Inputs' },
  slotContent: c => ({
    default: INPUTS.map(i => ({
      component: 'DtInput',
      // DtInput forwards only `class` to its root, so the exemplar marker goes there as a class.
      slotClass: true,
      props: { label: `Input ${i}`, modelValue: 'Value' },
      swapTo: { component: 'input', name: `Input ${i}`, variant: {
        size: 300, state: c.disabled ? 'disabled' : 'default',
        // A disabled input has no validation variant (disabled beats it), so none.
        validation: !c.disabled && ['critical', 'warning', 'positive'].includes(c.message) ? c.message : 'none',
        showLabel: true, showDescription: false, startIcon: false, endIcon: false,
      } },
    })),
  }),
};
