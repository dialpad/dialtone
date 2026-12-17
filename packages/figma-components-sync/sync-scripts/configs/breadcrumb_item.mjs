/**
 * DtBreadcrumbItem: one crumb of a DtBreadcrumbs trail, as its own set so the group can hold any number of instances
 * of it (the way DtSegmentedControl holds its items), each with its own text.
 *
 * The crumb is a muted link; the current page is `selected` (medium weight, not a link colour). The slash between
 * crumbs is the group's: `:not(:last-of-type)` on the item draws it, so a crumb mounted alone, always the last of its
 * type, would never show one. It is a `separator` axis instead, forced on by the harness (see
 * verify-harness/breadcrumb-separator.css), so a crumb dropped in after the others brings its own slash. The current
 * page has none.
 *
 * Left out: `inverted` (deprecated; a dark surface is a mode), `href` (not design).
 */
export default {
  component: 'DtBreadcrumbItem', label: '', page: 'BreadcrumbItem', family: 'Navigation',
  snapTokens: true,
  // The crumb's own 12px margin, where its slash sits, is part of the frame: instances sit side by side.
  foldRootMargins: true,
  // The item is a block holding one link, so it is a vertical auto-layout that hugs it: a longer label makes a wider item (as a
  // frame with no layout did not: retyped, "Section" ran over its own slash). The slash is absolute, at the end edge, and
  // follows it when the label grows.
  blockLayout: true,
  stretchInside: true,
  // The library's text style would override the link's hover underline (as it does for ButtonLink).
  textStyles: false,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Breadcrumbs/BreadcrumbItem.vue',
  },

  axes: {
    selected: [false, true],
    separator: [true, false],
    state: ['default', 'hover', 'focus'],
  },
  // The current page draws no slash and is not hovered or focused as a link: one variant for it.
  invalid: c => c.selected && (c.separator || c.state !== 'default'),
  variantName: c => `selected=${c.selected}, separator=${c.separator}, state=${c.state}`,
  props: c => ({ label: 'Item', href: '#', selected: c.selected }),
  slots: () => [],
  textProps: { Item: 'Label' },

  // The variables the group defines, and the slash (see the CSS file).
  containerClass: c => 'd-breadcrumbs' + (c.separator ? ' dt-harness-crumb-separator' : ''),

  stateTarget: '.d-breadcrumbs__link',
  pseudo: c => (c.state === 'hover' ? ['hover'] : c.state === 'focus' ? ['focus-visible'] : []),
};
