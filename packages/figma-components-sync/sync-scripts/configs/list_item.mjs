/**
 * DtListItem: a row in a list, built on DtItemLayout. Axes are the props that change what is painted: `selected` (a
 * check in the end section), the interaction state, and which sections are present (`showStart`, `showSubtitle`,
 * `showEnd`, forwarded to the layout's slots). The title is always there.
 *
 * Left out, by decision:
 *   - `type: custom` (the consumer supplies the whole interior: nothing to draw) and `navigationType: none` (no focus
 *     ring and no highlight: a static row). `navigationType` is `arrow-keys`, the default, which is what makes the
 *     item focusable at all, so `state` has a focus value.
 *   - `role`, `id`, `elementType` and `wrapperClass` (semantic or pass-through).
 *
 * No hover: list-item.less has no :hover rule (the highlight follows keyboard navigation, `--highlighted`), so a hover
 * sweep would be a pixel-identical twin of the default.
 */
export default {
  component: 'DtListItem', label: 'List item', page: 'ListItem', family: 'Menus & pickers',
  snapTokens: true,
  // As for ItemLayout, which a list item is built from: its texts hug, and its start and end slots stretch to the row
  // and centre their content.
  flexLayout: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The selected check is the component's, from `selected`.
  codeConnect: {
    source: 'packages/dialtone-vue/components/ListItem/ListItem.vue',
    skipProps: ['navigationType', 'type'],
    slots: [
      { figma: 'Start (Slot)', vue: 'start', when: 'content' },
      { figma: 'End (Slot)', vue: 'end', when: 'content' },
    ],
  },

  axes: {
    selected: [false, true],
    state: ['default', 'focus'],
    showStart: [false, true],
    showSubtitle: [false, true],
    showEnd: [false, true],
  },
  variantName: c => `selected=${c.selected}, state=${c.state}, showStart=${c.showStart}, showSubtitle=${c.showSubtitle}, `
    + `showEnd=${c.showEnd}`,
  props: c => ({ type: 'default', navigationType: 'arrow-keys', selected: c.selected }),

  slots: c => [
    ...(c.showStart ? ['start'] : []),
    ...(c.showSubtitle ? ['subtitle'] : []),
    ...(c.showEnd ? ['end'] : []),
  ],
  slotContent: () => ({
    subtitle: { component: 'DtText', props: { variant: 'body-sm', tone: 'secondary' }, text: 'Subtitle' },
  }),
  nativeSlots: ['start', 'end'],
  textProps: { Subtitle: 'Subtitle' },

  stateTarget: '.d-list-item',
  pseudo: c => (c.state === 'focus' ? ['focus', 'focus-visible'] : []),
};
