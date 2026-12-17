/**
 * DtCard: a container with a header, a content area and a footer, each a slot. The header and the footer are drawn
 * only when something is in them (`hasSlotContent`), so `showHeader` and `showFooter` are the axes; the content area
 * is always there.
 *
 * Each slot is a native Figma slot holding example text, so a designer drops anything in. Left out: `maxHeight`
 * (makes the content scroll: behaviour), and the `*Class` pass-through props.
 *
 * No interactive states: the card itself has no hover, focus or active rule ("generally interactive", but that is the
 * consumer's).
 */
export default {
  component: 'DtCard', label: '', page: 'Card', family: 'Layout',
  snapTokens: true,
  // The header, content and footer are blocks that only hold their slot: auto-layout, so their padding holds and a
  // taller slot grows the card instead of overflowing it.
  blockLayout: true,
  // The header, the content and the footer fill the card's width, so the card grows with the widest of them.
  // Held at the measured width as a floor (the card has a width of its own before any text), so it grows, and does not shrink
  // to the text it holds.
  fillColumnWidth: 'min',
  // In dark mode the card shadow adds four solid-black 1px edge layers (transparent in light). They are built, bound to
  // their mode variables, so they show in dark and paint nothing in light.
  modeShadowLayers: true,

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/Card/Card.vue',
    label: false,
    slots: [
      { figma: 'Header (Slot)', vue: 'header', when: 'content' },
      { figma: 'Content (Slot)', vue: 'content', when: 'always' },
      { figma: 'Footer (Slot)', vue: 'footer', when: 'content' },
    ],
  },

  axes: {
    showHeader: [true, false],
    showFooter: [true, false],
  },
  variantName: c => `showHeader=${c.showHeader}, showFooter=${c.showFooter}`,
  props: () => ({}),

  slots: c => [...(c.showHeader ? ['header'] : []), 'content', ...(c.showFooter ? ['footer'] : [])],
  slotContent: () => ({
    header: { component: 'DtText', props: { variant: 'headline-sm', as: 'h3' }, text: 'Card header' },
    content: { component: 'DtText', props: { variant: 'body-md', as: 'p' }, text: 'Card content' },
    footer: { component: 'DtText', props: { variant: 'body-sm', as: 'p' }, text: 'Card footer' },
  }),
  nativeSlots: ['header', 'content', 'footer'],

  // `.d-card` is a flex column and fills its container; alone the harness root has no width, so it is given one.
  containerClass: () => 'dt-harness-width-240',
};
