/**
 * DtCombobox: an input with a list under it. The root is a plain `div` that paints nothing itself: the look is its
 * parts, an Input in the `input` slot and a list of ListItems in the `list` slot. Axes are the prop API: `size`
 * (forwarded to the input) and the list state, one axis because the states exclude each other (`loading` and
 * `emptyList` replace the slot list, which only shows when the list is open).
 *
 *   closed  `showList` false: the input alone
 *   open    the slot list under the input
 *   loading seven skeleton rows (the component's own)
 *   empty   the empty-state message (the component's own)
 *
 * Both parts are exemplars of other sets (Input, ListItem), so build those first. The list renders in flow (not in a
 * popover; that is ComboboxWithPopover), so it sits in the set. Left out: `listRenderedOutside`, `clickOnSelect` and
 * the list-navigation callbacks (behaviour), `listId` (identity).
 */
const ITEMS = [1, 2, 3];

export default {
  component: 'DtCombobox', label: '', page: 'Combobox', family: 'Menus & pickers',
  snapTokens: true,
  blockLayout: true,
  // The Input and the list items keep the height their own components have: the measured box is a few pixels smaller
  // (snapped paddings), which cropped the Input and let the list draw over it.
  exemplarNaturalHeight: true,
  // The loading list's 8px top margin collapses through its wrapper and shows as the root's gap, not as padding.
  marginAsGap: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Combobox/Combobox.vue',
    label: false,
    slots: [
      { figma: 'Input (Slot)', vue: 'input', when: 'always' },
      { figma: 'List (Slot)', vue: 'list', when: 'content' },
    ],
    skipProps: ['showList', 'loading', 'emptyList'],
  },

  axes: {
    size: [300, 100, 200, 400, 500],
    list: ['closed', 'open', 'loading', 'empty'],
  },
  variantName: c => `size=${c.size}, list=${c.list}`,
  props: c => ({
    label: 'Label',
    size: Number(c.size),
    showList: c.list !== 'closed',
    loading: c.list === 'loading',
    emptyList: c.list === 'empty',
    emptyStateMessage: 'No results',
  }),
  slots: c => ['input', ...(c.list === 'open' ? ['list'] : [])],
  textProps: { 'No results': 'Empty Message' },

  nativeSlots: ['input', ...ITEMS.map(i => `list.${i - 1}`)],
  slotGroups: Object.fromEntries(ITEMS.map(i => [`list.${i - 1}`, 'items'])),
  slotLabels: { items: 'List' },
  slotContent: c => ({
    input: {
      component: 'DtInput',
      // DtInput forwards only `class` to its root, so the exemplar marker goes there as a class.
      slotClass: true,
      props: { label: 'Label', size: Number(c.size), modelValue: 'Value' },
      swapTo: { component: 'input', name: 'Input', variant: {
        size: Number(c.size), state: 'default', validation: 'none', showLabel: true, showDescription: false,
        startIcon: false, endIcon: false,
      } },
    },
    list: ITEMS.map(i => ({
      component: 'DtListItem',
      props: { navigationType: 'arrow-keys' },
      text: `List item ${i}`,
      swapTo: { component: 'list_item', name: `List item ${i}`, variant: {
        selected: false, state: 'default', showStart: false, showSubtitle: false, showEnd: false,
      } },
    })),
  }),

  containerClass: () => 'dt-harness-width-480',
};
