/**
 * The ellipsis between a pagination's pages: the separator DtPagination draws where it elides the middle. Its own set,
 * beside PaginationItem, so a designer places it in the Pagination's Items slot like any page.
 *
 * It is not a component of its own in code: it is a `div` the pagination renders in place of a page. So the set mounts a
 * DtPagination that has one (twelve pages, the first active, five visible) and keeps only that separator as the render.
 */
export default {
  component: 'DtPagination', label: '', page: 'PaginationEllipsis', family: 'Navigation',
  snapTokens: true,
  // As tall as its icon: a vertical auto-layout that hugs it, not a box of the measured height.
  blockLayout: true,
  // The icon box is as tall as the icon (18px), not the 25.59px line the browser sets it in, where the dots sat in the upper part of the box:
  // so centred in the row, the dots are centred.
  hugBlocks: ['d-pagination__separator', 'd-pagination__separator-icon'],

  axes: {
    type: ['ellipsis'],
  },
  variantName: c => `type=${c.type}`,
  props: () => ({
    ariaLabel: 'Pagination', totalPages: 12, activePage: 1, maxVisible: 5, showEdges: true,
  }),
  slots: () => [],

  // Only the separator, as the whole render: not the row around it, which is the width of the whole pagination.
  isolate: '.d-pagination__separator',
};
