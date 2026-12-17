/**
 * DtListItemGroup: a titled group of list items (a `ul` with an optional heading). The one design axis is `showHeading`
 * (the `heading` prop, or its slot). The heading is a TEXT property.
 *
 * The list items are exemplars of the ListItem set in one shared "Items" slot, so a designer adds or removes any number.
 * Build DtListItem first: its variant ids are what these instances point at.
 *
 * Left out: `id` (identity), `headingClass` and `listClass` (pass-through).
 */
const ITEMS = [1, 2, 3];

export default {
  component: 'DtListItemGroup', label: '', page: 'ListItemGroup', family: 'Menus & pickers',
  snapTokens: true,
  // The list stacks its heading and its items.
  blockLayout: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The heading is its text property, the items the slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/ListItemGroup/ListItemGroup.vue',
    label: false,
    slots: [{ figma: 'Items (Slot)', vue: 'default', when: 'always' }],
  },

  axes: {
    showHeading: [true, false],
  },
  variantName: c => `showHeading=${c.showHeading}`,
  props: c => ({ heading: c.showHeading ? 'Heading' : '' }),
  slots: () => [],
  textProps: { Heading: 'Heading' },

  nativeSlots: ITEMS.map(i => `default.${i - 1}`),
  slotGroups: Object.fromEntries(ITEMS.map(i => [`default.${i - 1}`, 'items'])),
  slotLabels: { items: 'Items' },
  slotContent: () => ({
    default: ITEMS.map(i => ({
      component: 'DtListItem',
      props: { navigationType: 'arrow-keys' },
      text: `List item ${i}`,
      swapTo: { component: 'list_item', name: `List item ${i}`, variant: {
        selected: false, state: 'default', showStart: false, showSubtitle: false, showEnd: false,
      } },
    })),
  }),
};
