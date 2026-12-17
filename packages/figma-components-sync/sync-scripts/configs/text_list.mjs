/**
 * DtTextList: a bulleted or numbered list of text (a `ul` or an `ol`), with DtTextListItem children. Axes are the
 * prop API: `type`, `marker` and `markerTone`.
 *
 * THE MARKERS ARE SYNTHESIZED. A list's bullets and numbers are the browser's own `::marker`, which belongs to no DOM
 * node, so the harness builds each as a text child of its item (see `listMarkerNode` in verify-harness/main.js): the
 * bullet character or the item's number (decimal, letters, roman numerals), in the marker's font and colour, placed to
 * the left of the item as an outside marker sits. It is an approximation: the bullets are the closest characters to
 * the shapes the browser draws, and the gap is a space of the marker's font. The marker is text in Figma, so a
 * designer who adds an item duplicates a row and renumbers it.
 *
 * `marker` is `auto` (the depth-aware default: a disc for a bulleted list, decimal for a numbered one), one of the
 * type's own markers, or `none`. A bulleted list's markers are disc, circle and square; a numbered list's are decimal,
 * lower and upper alpha and lower and upper roman. `markerTone` is the marker's colour (the default is tertiary).
 *
 * Left out: `gap` (a stack gap with 14 values), `start` and `reversed` (they only change the numbers), nested lists
 * (a list inside an item: the next marker style down) and the custom `marker` slot of the item.
 */
const ITEMS = [1, 2, 3];
const UNORDERED = ['auto', 'disc', 'circle', 'square', 'none'];
const ORDERED = ['auto', 'decimal', 'lower-alpha', 'upper-alpha', 'lower-roman', 'upper-roman', 'none'];

export default {
  component: 'DtTextList', label: '', page: 'TextList', family: 'Content',
  snapTokens: true,
  // The list is a block that stacks its items.
  blockLayout: true,
  // The markers hang in the list's left padding, outside the Items slot, which clips what it holds: they were built but
  // never showed.
  unclipSlots: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The items go in as the default slot.
  codeConnect: {
    source: 'packages/dialtone-vue/components/TextList/TextList.vue',
    label: false,
    slots: [{ figma: 'Items (Slot)', vue: 'default', when: 'always' }],
  },

  axes: {
    type: ['unordered', 'ordered'],
    marker: [...new Set([...UNORDERED, ...ORDERED])],
    markerTone: ['default', 'primary', 'secondary', 'muted', 'critical', 'positive', 'warning', 'info'],
  },
  invalid: (c) => {
    // A marker belongs to a type: a bulleted list takes the shapes, a numbered one the numerals.
    if (!(c.type === 'unordered' ? UNORDERED : ORDERED).includes(c.marker)) return true;
    // With no marker there is nothing to colour.
    if (c.marker === 'none' && c.markerTone !== 'default') return true;
    return false;
  },
  variantName: c => `type=${c.type}, marker=${c.marker}, markerTone=${c.markerTone}`,
  props: c => ({
    type: c.type,
    ...(c.marker === 'auto' ? {} : { marker: c.marker }),
    ...(c.markerTone === 'default' ? {} : { markerTone: c.markerTone }),
  }),
  slots: () => [],

  // The items are native rows in one shared slot, so a designer adds or removes any number.
  nativeSlots: ITEMS.map(i => `default.${i - 1}`),
  slotGroups: Object.fromEntries(ITEMS.map(i => [`default.${i - 1}`, 'items'])),
  slotLabels: { items: 'Items' },
  slotContent: () => ({
    default: ITEMS.map(i => ({ component: 'DtTextListItem', text: `List item ${i}` })),
  }),
};
