/**
 * DtPagination: previous and next around a row of pages. The pages are the designer's: they place PaginationItem instances
 * (and PaginationEllipsis ones) in the Items slot, so the numbers, the current page and where the middle is elided are all
 * theirs to set. The set itself has only what the component's frame decides: whether the previous and the next button are
 * disabled (in code, the first and the last page).
 *
 * Every variant has the same default Items (the sixth of twelve pages, current), as drawn by the real component: the disabled
 * state of the two buttons is set on them after the render, since in code it follows the current page. `ariaLabel` is required
 * but paints nothing, so it is a constant.
 */
// The most pages a variant can show beside the current one: `maxVisible` 7 includes the ellipsis and the edges.
const PAGE_SLOTS = [0, 1, 2, 3, 4, 5, 6];

export default {
  component: 'DtPagination', label: '', page: 'Pagination', family: 'Navigation',
  snapTokens: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The two axes are what the page position decides in code, not props.
  codeConnect: {
    source: 'packages/dialtone-vue/components/Pagination/Pagination.vue',
    selfClosing: true,
    skipProps: ['previousDisabled', 'nextDisabled'],
  },

  axes: {
    previousDisabled: [false, true],
    nextDisabled: [false, true],
  },
  variantName: c => `previousDisabled=${c.previousDisabled}, nextDisabled=${c.nextDisabled}`,
  // Every variant renders the same pages (the sixth of twelve), so the Items hold the same default whichever buttons are
  // disabled: the two axes are the buttons' state and nothing else, and are set on the buttons after the render.
  props: () => ({
    ariaLabel: 'Pagination',
    totalPages: 12,
    activePage: 6,
    maxVisible: 5,
    showEdges: true,
  }),
  // A fresh mount for each variant: an attribute set on a button stays on it when the harness reuses the component for the next
  // variant, which then drew a disabled button it was not asked for.
  remount: true,
  setAttributes: c => [
    ...(c.previousDisabled ? [{ selector: '[data-qa="dt-pagination-prev"]', name: 'disabled' }] : []),
    ...(c.nextDisabled ? [{ selector: '[data-qa="dt-pagination-next"]', name: 'disabled' }] : []),
  ],
  slots: () => [],

  // The pages are drawn by the component itself (it has no slot to put them through), so after the render each is
  // MARKED as a slot exemplar: the current page, the other pages and the ellipsis. They share ONE slot, "Items", in
  // the row's own order, so a designer adds, removes and retypes pages freely. A page is an instance of the
  // PaginationItem set and an ellipsis one of the PaginationEllipsis set (build both first: their variant ids are what
  // these instances point at).
  flexLayout: true,
  blockLayout: true,
  // The ellipsis is as tall as its icon, and the row centres it (it is not stretched to the pages' height).
  centerSlotMembers: ['gap.'],
  markSlots: [
    { selector: '.d-pagination > div:has(> .d-btn--primary)', prefix: 'current.' },
    { selector: '.d-pagination > div:has(> .d-btn:not(.d-btn--primary))', prefix: 'page.' },
    { selector: '.d-pagination > .d-pagination__separator', prefix: 'gap.' },
  ],
  nativeSlots: ['current.0', ...PAGE_SLOTS.map(i => `page.${i}`), 'gap.0', 'gap.1'],
  slotGroups: Object.fromEntries(['current.0', ...PAGE_SLOTS.map(i => `page.${i}`), 'gap.0', 'gap.1'].map(k => [k, 'items'])),
  slotLabels: { items: 'Items' },
  slotContent: () => ({
    gap: [0, 1].map(() => ({
      component: 'DtPagination', props: {}, text: '',
      swapTo: { component: 'pagination_ellipsis', name: 'Ellipsis', variant: { type: 'ellipsis' } },
    })),
    current: [{
      component: 'DtButton', props: {}, text: '1',
      swapTo: { component: 'pagination_item', name: 'Page', variant: { current: true, state: 'default' } },
    }],
    page: PAGE_SLOTS.map(() => ({
      component: 'DtButton', props: {}, text: '1',
      swapTo: { component: 'pagination_item', name: 'Page', variant: { current: false, state: 'default' } },
    })),
  }),
};
