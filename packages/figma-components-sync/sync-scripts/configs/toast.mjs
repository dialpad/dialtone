/**
 * DtToast: a time-based message, drawn in one of two layouts. Axes are the prop API:
 *
 *   layout       `default` (the Notice anatomy: icon, content, action, close) or `alternate` (a header row with the
 *                icon, the title and the close button, over the message)
 *   kind         base, critical, info, positive, warning; `alternate` adds `gradient`
 *   important    the strong surface: `default` layout only
 *   header       whether a title is shown (`headerText`)
 *   showIcon, showClose
 *   showAction   an action slot: `default` layout only (the alternate layout has none)
 *
 * What the alternate layout ignores is not swept (see `invalid`), so no variant has a pixel-identical twin: it has no
 * `important` and no action, and `gradient` exists only there. As in Notice, the action is a native slot holding an
 * exemplar button, and the icon is the kind's own glyph. Notice and Toast share their parts (icon, content, action).
 *
 * `open` is pinned true: a closed toast renders nothing. `duration` (a timer) and `role` (ARIA) are not axes.
 */
export default {
  component: 'DtToast', label: '', page: 'Toast', family: 'Overlays',
  snapTokens: true,
  flexLayout: true,
  // The root stacks its one child, the dialog (a vertical auto-layout, so it hugs and grows); the dialog fills it, and its
  // content fills the dialog, held at its measured width so it cannot collapse: a longer title or message widens the toast,
  // and resizing it carries the close button to the end. As for Notice.
  blockLayout: true,
  // The alternate layout's content has a side margin: folded into its padding, as a flex child's would be.
  foldBlockMargins: true,
  fillColumnWidth: true,
  fillKeepsMin: true,
  // The title and the message wrap at the content column (see Notice).
  hugTextHeight: true,
  wrapTextFill: ['d-text'],
  // The alternate root's `0 0 0 0 inset` ring paints nothing (its colour is not compared).
  zeroShadowLayers: true,
  // The medium shadow has layers that are transparent in light and solid in dark; they are built, bound to their mode
  // variables, so the shadow follows the mode.
  modeShadowLayers: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Toast/Toast.vue',
    slots: [{ figma: 'Action (Slot)', vue: 'action', when: { 'Show Action': true } }],
    skipProps: ['showAction', 'open'],
  },

  axes: {
    layout: ['default', 'alternate'],
    kind: ['base', 'critical', 'info', 'positive', 'warning', 'gradient'],
    important: [false, true],
    header: [false, true],
    showIcon: [true, false],
    showClose: [true, false],
    showAction: [false, true],
  },
  invalid: (c) => {
    // `gradient` is an alternate-only kind.
    if (c.layout === 'default' && c.kind === 'gradient') return true;
    // The alternate layout has no important surface and no action: one value each stands for both.
    if (c.layout === 'alternate' && (c.important || c.showAction)) return true;
    return false;
  },
  variantName: c => `layout=${c.layout}, kind=${c.kind}, important=${c.important}, header=${c.header}, `
    + `showIcon=${c.showIcon}, showClose=${c.showClose}, showAction=${c.showAction}`,

  props: c => ({
    open: true,
    layout: c.layout,
    kind: c.kind,
    important: c.important,
    showIcon: c.showIcon,
    showClose: c.showClose,
    showAction: true,
    message: 'Toast message',
    ...(c.header ? { headerText: 'Toast title' } : {}),
  }),
  // Without slot content the action renders nothing, so the slot is filled only when its axis is on.
  slots: c => (c.showAction ? ['action'] : []),
  nativeSlots: ['action'],
  textProps: { 'Toast title': 'Title', 'Toast message': 'Message' },
  slotContent: () => ({
    action: {
      component: 'DtButton',
      props: { size: 200, importance: 'outlined', kind: 'muted' },
      text: 'Action',
      swapTo: { component: 'button', variant: {
        kind: 'muted', importance: 'outlined', size: 200, state: 'default', loading: false,
      } },
    },
  }),
  slotDefaults: { icon: 'd-notice__icon' },
};
