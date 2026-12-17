/**
 * DtButtonGroup: a row of buttons, aligned `start`, `end` or `space-between`. The one design axis is `alignment`.
 *
 * Three buttons are shown, each an exemplar of the Button set in one shared "Buttons" slot, so a designer adds or
 * removes any number. `alignment` only shows when the group is wider than its buttons, so the harness gives it a
 * width (see verify-harness/container-widths.css); a designer resizes the instance.
 */
const BUTTONS = [1, 2, 3];

export default {
  component: 'DtButtonGroup', label: '', page: 'ButtonGroup', family: 'Buttons',
  snapTokens: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The buttons go in as the default slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/ButtonGroup/ButtonGroup.vue',
    label: false,
    slots: [{ figma: 'Buttons (Slot)', vue: 'default', when: 'always' }],
  },

  axes: {
    alignment: ['start', 'end', 'space-between'],
  },
  variantName: c => `alignment=${c.alignment}`,
  props: c => ({ alignment: c.alignment }),
  slots: () => [],

  // Each button is a native slot holding the button instance, all in ONE slot (a swap property would show a single
  // default across every variant).
  nativeSlots: BUTTONS.map(i => `default.${i - 1}`),
  slotGroups: Object.fromEntries(BUTTONS.map(i => [`default.${i - 1}`, 'buttons'])),
  slotLabels: { buttons: 'Buttons' },
  slotContent: () => ({
    default: BUTTONS.map(i => ({
      component: 'DtButton',
      props: { kind: 'default', importance: 'outlined', size: 300 },
      text: `Button ${i}`,
      swapTo: { component: 'button', name: `Button ${i}`, variant: {
        kind: 'default', importance: 'outlined', size: 300, state: 'default', loading: false,
      } },
    })),
  }),
  // Wide enough for the three buttons on one row (in 240 they wrap onto a second one), with room left for the alignment
  // to show.
  containerClass: () => 'dt-harness-width-480',
};
