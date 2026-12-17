/**
 * DtPopover, OPEN: an anchor (usually a button) with the floating dialog under it, holding optional header content,
 * the content, and optional footer content. Axes are the prop API: `padding` (none, small, medium, large: the content
 * and the header and footer), `showCloseButton`, `header` and `footer` (whether those slots hold anything).
 *
 * THE DIALOG IS DRAWN IN THE FLOW, UNDER THE ANCHOR. In the app it is positioned by a floating-ui engine and mounted
 * in a tippy root on the page; here `appendTo` is `parent` and `dt-harness-overlay-inline` (see
 * verify-harness/overlay-inline.css) removes the absolute positioning, so the set shows the anchor and the dialog as a
 * designer places them. `open` is pinned true. Placement, the offset and the transition are behaviour, not styling.
 *
 * Left out: `placement`, `offset`, `fallbackPlacements`, `tether`, `sticky`, `maxHeight` and `maxWidth` (positioning and
 * limits), `contentWidth`, `modal` and `focustrap` (behaviour), the `*Class` props. The anchor is a native slot holding an
 * exemplar button, and the content, header and footer are native slots holding example text.
 */
export default {
  component: 'DtPopover', label: '', page: 'Popover', family: 'Overlays',
  snapTokens: true,
  blockLayout: true,
  // The dialog's shadow has layers that are transparent in light and solid in dark.
  modeShadowLayers: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Popover/Popover.vue',
    label: false,
    slots: [
      { figma: 'Content (Slot)', vue: 'content', when: 'always' },
      { figma: 'Header (Slot)', vue: 'headerContent', when: 'content' },
      { figma: 'Footer (Slot)', vue: 'footerContent', when: 'content' },
    ],
    skipProps: ['open', 'appendTo'],
  },

  axes: {
    padding: ['medium', 'none', 'small', 'large'],
    showCloseButton: [true, false],
    header: [false, true],
    footer: [false, true],
  },
  variantName: c => `padding=${c.padding}, showCloseButton=${c.showCloseButton}, header=${c.header}, footer=${c.footer}`,
  props: c => ({
    open: true,
    modal: false,
    appendTo: 'parent',
    padding: c.padding,
    showCloseButton: c.showCloseButton,
    ariaLabel: 'Popover',
  }),
  slots: c => ['anchor', 'content', ...(c.header ? ['headerContent'] : []), ...(c.footer ? ['footerContent'] : [])],
  nativeSlots: ['content', 'headerContent', 'footerContent'],
  slotContent: () => ({
    // The anchor is the consumer's own element: mounted (the popover places itself against it), but not part of the set.
    anchor: { component: 'DtButton', props: { size: 300, importance: 'outlined', kind: 'default' }, text: 'Anchor' },
    content: { component: 'DtText', props: { variant: 'body-md', as: 'p' }, text: 'Popover content' },
    headerContent: { component: 'DtText', props: { variant: 'headline-sm', as: 'p' }, text: 'Popover header' },
    footerContent: { component: 'DtText', props: { variant: 'body-sm', as: 'p' }, text: 'Popover footer' },
  }),

  omitSelectors: ['[data-qa="dt-popover-anchor"] > .d-btn'],
  // With the anchor out of the flow, the component's own wrappers are 0x0 and the dialog hangs off them: the dialog is the root.
  flattenZeroBoxes: true,
  containerClass: () => 'dt-harness-overlay-inline dt-harness-hide-anchor',
};
