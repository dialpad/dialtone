/**
 * DtItemLayout: the row layout list items are made of: an optional `start` section, a content block (title, subtitle
 * and an optional `blockEnd` line) and an optional `end` section. Each section is drawn only when its slot has
 * content (`hasSlotContent`), so the axes are which of them are present: `showStart`, `showSubtitle`, `showBlockEnd`
 * and `showEnd`. The title is always there.
 *
 * The title, the subtitle and the block-end line are text (TEXT properties); `start` and `end` are native slots holding
 * an icon, so a designer drops anything in. Left out: `unstyled` (the custom layout DtListItem uses), `as` and the
 * `*Class` props (pass-through), the deprecated `left`, `right` and `bottom` slots, and the `selected` section (it is
 * DtListItem's selected check).
 *
 * No interactive states: the layout itself has no hover, focus or active rule.
 */
export default {
  component: 'DtItemLayout', label: 'Title', page: 'ItemLayout', family: 'Menus & pickers',
  snapTokens: true,
  // The title, the subtitle and the footer are text blocks that hug their text (they were pinned at the measured size,
  // so longer text ran out of the frame), and the row's `align-items: stretch` makes the start and end slots as tall as
  // the row, with their own content centred in them, as in the browser.
  flexLayout: true,
  // The layout's minimum height (32) and its sections' are values the layout-scale snapping moved to 28: left exact.
  noSnap: ['minHeight'],

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/ItemLayout/ItemLayout.vue',
    slots: [
      { figma: 'Start (Slot)', vue: 'start', when: 'content' },
      { figma: 'End (Slot)', vue: 'end', when: 'content' },
    ],
  },

  axes: {
    showStart: [false, true],
    showSubtitle: [false, true],
    showBlockEnd: [false, true],
    showEnd: [false, true],
  },
  variantName: c => `showStart=${c.showStart}, showSubtitle=${c.showSubtitle}, showBlockEnd=${c.showBlockEnd}, showEnd=${c.showEnd}`,
  props: () => ({}),

  slots: c => [
    ...(c.showStart ? ['start'] : []),
    ...(c.showSubtitle ? ['subtitle'] : []),
    ...(c.showBlockEnd ? ['blockEnd'] : []),
    ...(c.showEnd ? ['end'] : []),
  ],
  slotContent: () => ({
    subtitle: { component: 'DtText', props: { variant: 'body-sm', tone: 'secondary' }, text: 'Subtitle' },
    blockEnd: { component: 'DtText', props: { variant: 'body-sm', tone: 'secondary' }, text: 'Block end' },
  }),
  // The start and end content is an icon a designer swaps for anything: native slots holding the default icon.
  nativeSlots: ['start', 'end'],
  textProps: { Subtitle: 'Subtitle', 'Block end': 'Block End' },
};
