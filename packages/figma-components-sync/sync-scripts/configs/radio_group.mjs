/**
 * DtRadioGroup: a fieldset of related radios, with an optional legend and a message row. Axes are the prop API (the
 * InputGroup mixin it extends): `legend` (shown or not), `disabled` and the message.
 *
 * The radios are exemplars of the Radio set in one shared "Options" slot, so any number can be dropped in. Which one is
 * selected is the group's `v-model`, but in Figma it is set on each radio (the first is selected here), as with the
 * tabs. `disabled` is the group's and every radio follows it. The message is an instance of DtValidationMessages.
 *
 * Left out: `name`, `value` and the model (behaviour), the `*Class` and `*ChildProps` pass-throughs.
 */
import { validationMessagesSwap } from '../validation-messages-swap.mjs';

const OPTIONS = [1, 2, 3];

export default {
  component: 'DtRadioGroup', label: '', page: 'RadioGroup', family: 'Selection controls',
  snapTokens: true,
  // The fieldset stacks its legend, its radios and its messages.
  blockLayout: true,
  // The legend's bottom margin is folded into its frame: it counts as the gap of the stack.
  blockLayoutMargins: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The legend is its text property, the radios the slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/RadioGroup/RadioGroup.vue',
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
    modelValue: '1',
    name: 'radio-group',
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
      component: 'DtRadio',
      // As for the checkbox group: the marker is a class, so it lands on the root, not on the inner <input>.
      slotClass: true,
      props: { value: String(i), label: `Option ${i}` },
      text: `Option ${i}`,
      swapTo: { component: 'radio', name: `Option ${i}`, variant: {
        modelValue: i === 1, disabled: c.disabled, showLabel: true, description: false, message: 'none', state: 'default',
      } },
    })),
  }),
};
