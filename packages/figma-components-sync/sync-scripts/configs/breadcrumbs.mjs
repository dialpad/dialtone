/**
 * DtBreadcrumbs: the trail of links to the current page, in an ordered list. The items are DtBreadcrumbItem (a muted
 * link and a separator); the last one is the current page, `selected`.
 *
 * Three items are shown, each an instance of the DtBreadcrumbItem set (build that first: its variant ids are what these
 * instances point at) in one "Items" slot, so a designer adds or removes any number and types any text. The count is
 * not a design axis (a Figma set can show one arrangement), so the set has the one axis the component's look follows:
 * whether the current page, the last item, is shown selected, which is the only state a trail has.
 *
 * Left out: `inverted` (deprecated; a dark surface is a mode) and `ariaLabel` (screen-reader only).
 */
const ITEMS = [
  { label: 'Home', href: '#' },
  { label: 'Section', href: '#' },
  { label: 'Page', href: '#' },
];

export default {
  component: 'DtBreadcrumbs', label: '', page: 'Breadcrumbs', family: 'Navigation',
  snapTokens: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The items go in as the default slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/Breadcrumbs/Breadcrumbs.vue',
    label: false,
    slots: [{ figma: 'Items (Slot)', vue: 'default', when: 'always' }],
  },

  axes: {
    currentPage: [true, false],
  },
  variantName: c => `currentPage=${c.currentPage}`,
  // The component draws its own items from `breadcrumbs` (a list of `{ href, label, selected }`), so nothing is injected into its
  // slot: each rendered item (an `<li>`, the separator and the link) is MARKED instead, and becomes an exemplar of the item set
  // in one "Items" slot. Marking the link inside the item, as the injected content did, left the list item behind as a frame
  // around it: two separators per crumb, and one slot for each item, so a designer could not add another.
  props: c => ({
    ariaLabel: 'Breadcrumbs',
    breadcrumbs: ITEMS.map((item, i) => ({ href: item.href, label: item.label, selected: c.currentPage && i === ITEMS.length - 1 })),
  }),
  slots: () => [],
  flexLayout: true,
  blockLayout: true,
  // The crumbs keep the size of the item set (it holds the room for its slash), and the 8px between them, a margin in the code, is the
  // slot's gap.
  exemplarNaturalSize: true,
  slotGap: { items: { value: 8, token: 'spacing/100' } },
  // Every item but the last has the slash after it; the last is the current page (selected) or just the last link.
  markSlots: [
    { selector: '.d-breadcrumbs__list > .d-breadcrumbs__item:not(:last-child)', prefix: 'crumb.' },
    { selector: '.d-breadcrumbs__list > .d-breadcrumbs__item:last-child', prefix: 'last.' },
  ],
  nativeSlots: ['crumb.0', 'crumb.1', 'last.0'],
  slotGroups: { 'crumb.0': 'items', 'crumb.1': 'items', 'last.0': 'items' },
  slotLabels: { items: 'Items' },
  slotContent: c => ({
    crumb: ITEMS.slice(0, -1).map((item, i) => ({
      component: 'DtBreadcrumbItem', props: { href: item.href }, text: item.label,
      swapTo: { component: 'breadcrumb_item', name: `Item ${i + 1}`, variant: { selected: false, separator: true, state: 'default' } },
    })),
    last: [{
      component: 'DtBreadcrumbItem', props: { href: ITEMS[ITEMS.length - 1].href }, text: ITEMS[ITEMS.length - 1].label,
      swapTo: { component: 'breadcrumb_item', name: `Item ${ITEMS.length}`, variant: { selected: c.currentPage, separator: false, state: 'default' } },
    }],
  }),
};
