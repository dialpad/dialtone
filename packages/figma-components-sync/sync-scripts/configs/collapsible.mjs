/**
 * DtCollapsible.
 *
 * A disclosure: an anchor with a chevron, and content that shows when `open`.
 *
 * A small set on purpose. `maxWidth`/`maxHeight` take arbitrary CSS lengths rather than a
 * scale, so there is no enumerable axis in them; `id`, `ariaLabel`, `ariaLabelledBy`,
 * `anchorClass` and `contentClass` paint nothing of their own; and `elementType` /
 * `contentElementType` change tag names without changing what is drawn.
 *
 * `open` defaults to `null`, not false: the component treats null as uncontrolled. Both
 * concrete states are swept and the uncontrolled default is left out, because "whatever the
 * component decides" is not a state a Figma variant can represent.
 *
 * No `state` axis: collapsible.less declares no :hover, :focus or :active rule. The anchor
 * inside it is a DtButton, which sweeps all five states in its own set.
 */
export default {
  component: 'DtCollapsible', label: 'Content', page: 'Collapsible', family: 'Layout',
  // Computed spacing at the nearest token (token-snap.mjs).
  snapTokens: true,
  // Its `display: block` wrappers are vertical auto-layouts, not coordinates (see the builder).
  blockLayout: true,
  // The anchor and the content fill the width, so the frame grows with whichever is wider.
  fillColumnWidth: true,
  // The content slot hugs what it holds (floor: the measured width), so a wide frame dropped into it widens the collapsible
  // and not only a longer anchor label. What it holds may reach past the slot's box, as in the browser.
  slotHugsMin: true,
  unclipSlots: true,

  // How the set reads in Dev Mode (see code-connect.mjs).

  codeConnect: {
    source: 'packages/dialtone-vue/components/Collapsible/Collapsible.vue',
    label: false,
    slots: [{ figma: 'Content (Slot)', vue: 'content', when: 'always' }],
  },

  axes: {
    open: [false, true],
  },

  // `open: null` (the prop default, which the default-variant rule cannot use) starts EXPANDED:
  // Collapsible.vue `data()` has `isOpen: true` and the `open` watcher only runs for non-null.
  effectiveDefaults: { open: true },

  invalid: () => false,
  props: c => ({ anchorText: 'More', open: c.open }),

  /**
   * The content is a NAMED slot (`name="content"`), not the default one.
   *
   * Without this the two variants came out byte-identical — 83x35, eight nodes, no content
   * node in either — because the harness's default slot went nowhere and `open` had nothing
   * to reveal. Two pixel-identical twins is worse than no set: every check passes and the
   * axis is decoration.
   */
  slots: () => ['content'],
  slotContent: () => ({
    content: { component: 'DtText', props: { as: 'p' }, text: 'Collapsible content' },
  }),
  // Free-form content, so a native Figma slot holding the example text, not a one-value swap.
  nativeSlots: ['content'],

  variantName: c => `open=${c.open}`,
  // `anchorText` is a prop in the code, so its text is a property in Figma.
  textProps: { More: 'Anchor Text' },
};
