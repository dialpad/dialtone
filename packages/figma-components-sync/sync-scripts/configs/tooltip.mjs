/**
 * DtTooltip, OPEN: an anchor with its tooltip bubble beside it. Axes are the prop API: `showArrow` and `placement`
 * (which side of the anchor the bubble sits on, which also turns the arrow).
 *
 * THE BUBBLE IS DRAWN IN THE FLOW, UNDER THE ANCHOR, like DtPopover's dialog: in the app a positioning engine mounts it
 * in a tippy root on the page; here `appendTo` is `parent` and `dt-harness-overlay-inline` removes the absolute
 * positioning (see verify-harness/overlay-inline.css). So the set shows the anchor and the bubble as one block, and
 * `placement` changes the arrow, not where the bubble sits in the frame. `open` is pinned true.
 *
 * THE ANCHOR IS NOT PART OF THE SET. It is the consumer's own element (a button, an icon): it is mounted, because the tooltip
 * places itself against it, but taken out of the flow and left out of the tree, so the frame is the bubble and its arrow.
 *
 * Left out: `inverted` (deprecated), `offset`, `fallbackPlacements`, `sticky`, `delay`, `transition`, `enabled` and
 * `theme` (behaviour and positioning), the `*Class` props. The message is a TEXT property.
 */
export default {
  component: 'DtTooltip', label: '', page: 'Tooltip', family: 'Overlays',
  snapTokens: true,
  blockLayout: true,
  modeShadowLayers: true,
  // The arrow sits on the bubble's edge (flush with it on the left and right placements): pinned there, it stays when the
  // bubble's text comes out wider in Figma.
  stretchInside: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Tooltip/Tooltip.vue',
    label: false,
    skipProps: ['open', 'appendTo', 'delay', 'transition', 'fallbackPlacements'],
  },

  axes: {
    showArrow: [true, false],
    placement: ['top', 'bottom', 'left', 'right'],
  },
  variantName: c => `showArrow=${c.showArrow}, placement=${c.placement}`,
  props: c => ({
    open: true,
    appendTo: 'parent',
    delay: false,
    transition: false,
    // No fallback side: with one, the placement asked for is only a preference.
    fallbackPlacements: [],
    showArrow: c.showArrow,
    placement: c.placement,
    message: 'Tooltip message',
  }),
  // The anchor is the consumer's own element: it is mounted (the tooltip places itself against it) but is not part of the set.
  slots: () => ['anchor'],
  textProps: { 'Tooltip message': 'Message' },
  slotContent: () => ({
    anchor: { component: 'DtButton', props: { size: 300, importance: 'outlined', kind: 'default' }, text: 'Anchor' },
  }),
  omitSelectors: ['[data-qa="dt-tooltip-anchor"] > .d-btn'],
  // The arrow is one shape turned by CSS for each side; the turn is written into the markup (see the harness).
  bakeSvgTransform: true,

  containerClass: () => 'dt-harness-overlay-inline dt-harness-room-all dt-harness-hide-anchor',
};
