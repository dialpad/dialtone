/**
 * DtModal: a dialog over a backdrop, with a title, body copy, an optional banner, an optional footer and a close
 * button. Axes are the prop API:
 *
 *   kind               default or critical (the dialog's accent)
 *   banner             none, or a banner of the given kind across the top (`bannerKind` with `bannerHeaderText`)
 *   showClose          the close button
 *   footer             whether the footer slot holds anything (two buttons)
 *   transparentBackdrop  the surrounding backdrop drawn clear instead of dimmed
 *
 * THE SURFACE IS A STATED WIDTH, NOT THE WINDOW. The modal's root is `position: fixed; inset: 0`, so it is built as
 * a 720px block in the flow (`dt-harness-overlay-inline`, see verify-harness/overlay-inline.css): the backdrop paints
 * it and the dialog sits centred inside. A designer resizes the frame to the surface they are working on. `open` is
 * pinned true and `modal` false, so the dialog is shown in place and not promoted to the browser's top layer.
 *
 * Left out: `fullscreen` (fills the viewport: the frame would be the window), `fixedHeaderFooter` (only differs when
 * the content overflows and scrolls), `closeOnClick` and `initialFocusElement` (behaviour), the `*Class` props.
 * The footer is a native slot holding two exemplar buttons.
 */
const BANNERS = ['none', 'base', 'critical', 'info', 'positive', 'warning'];

export default {
  component: 'DtModal', label: '', page: 'Modal', family: 'Overlays',
  snapTokens: true,
  blockLayout: true,
  // Text blocks keep the measured height: the title's `text-box-trim` makes its line shorter than Figma's.
  flexLayout: true,
  // The close button is pinned to the dialog's corner.
  stretchInside: true,
  // The dialog's large shadow has layers that are transparent in light and solid in dark.
  modeShadowLayers: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Modal/Modal.vue',
    slots: [{ figma: 'Footer (Slot)', vue: 'footer', when: { Footer: true } }],
    skipProps: ['open', 'modal', 'bannerKind'],
  },

  axes: {
    kind: ['default', 'critical'],
    banner: BANNERS,
    showClose: [true, false],
    footer: [true, false],
    transparentBackdrop: [false, true],
  },
  variantName: c => `kind=${c.kind}, banner=${c.banner}, showClose=${c.showClose}, footer=${c.footer}, `
    + `transparentBackdrop=${c.transparentBackdrop}`,

  props: c => ({
    open: true,
    modal: false,
    kind: c.kind,
    headerText: 'Modal title',
    copy: 'Modal body copy goes here.',
    showClose: c.showClose,
    transparentBackdrop: c.transparentBackdrop,
    ...(c.banner === 'none' ? {} : { bannerHeaderText: 'Modal banner', bannerKind: c.banner }),
  }),
  slots: c => (c.footer ? ['footer'] : []),
  nativeSlots: ['footer'],
  // 'Banner Text', not 'Banner': a variant property of the same name would be ambiguous in Code Connect and in the panel.
  textProps: { 'Modal title': 'Title', 'Modal body copy goes here.': 'Body', 'Modal banner': 'Banner Text' },
  // As Dialtone draws a modal's footer: Cancel is a plain muted button, Confirm the primary one, and in a critical modal it
  // is the critical (red) button. The footer is `flex-direction: row-reverse`, so the FIRST in the code sits at the end:
  // Confirm first puts it on the right and Cancel on its left, as in Dialtone.
  slotContent: c => ({
    footer: [
      { component: 'DtButton', props: { size: 300, importance: 'primary', kind: c.kind === 'critical' ? 'critical' : 'default' }, text: 'Confirm' },
      { component: 'DtButton', props: { size: 300, importance: 'clear', kind: 'muted' }, text: 'Cancel' },
    ],
  }),

  // The modal focuses its first focusable element when it opens (the Cancel button), which drew a focus ring in every variant.
  blurFocus: true,
  // The banner is above the dialog in z-order, so the dialog's shadow, which reaches up over it, does not paint across it.
  stackFirstOnTop: ['d-modal'],

  containerClass: () => 'dt-harness-overlay-inline',
};
