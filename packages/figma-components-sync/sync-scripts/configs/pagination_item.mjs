/**
 * DtPaginationItem: one page of a DtPagination, as its own set so the group can hold any number of instances of it,
 * each with its own number.
 *
 * DtPagination draws a page as a DtButton wearing `d-pagination__item` (tabular figures) with `d-pagination__item-label`
 * on its label (a hair of negative tracking). The current page is `kind="default" importance="primary"`; every other page
 * is `kind="muted" importance="clear"`. So the axes are `current` and the button's own states, and the set is that
 * button, mounted the way the pagination mounts it.
 *
 * There is no component called DtPaginationItem in the code: this set stands for the page button, and the pagination's
 * own template is where it lives. The ellipsis is not part of it (it is an icon in a plain wrapper, not a button), so it
 * stays a native frame in the group's slot.
 */
export default {
  component: 'DtButton', label: '1', page: 'PaginationItem', family: 'Navigation',
  snapTokens: true,

  axes: {
    current: [false, true],
    // Figma variant value is 'focus'; the CSS pseudo-class is ':focus-visible'
    state: ['default', 'hover', 'focus'],
  },
  variantName: c => `current=${c.current}, state=${c.state}`,
  props: c => ({
    kind: c.current ? 'default' : 'muted',
    importance: c.current ? 'primary' : 'clear',
    labelClass: 'd-pagination__item-label',
  }),
  slots: () => [],
  rootClass: 'd-pagination__item',
  pseudo: c => (c.state === 'hover' ? ['hover'] : c.state === 'focus' ? ['focus-visible'] : []),
};
