/**
 * DtDescriptionList: term and description pairs. The content is an `items` PROP (an array of `{ term, description }`),
 * not a slot, so the two pairs shown are text the harness injects, and each text is a TEXT property of the set.
 *
 * Two pairs rather than one: `direction` and `gap` both describe the space BETWEEN pairs, and a list of one has none.
 * A third pair is a duplicated layer; the set shows two.
 *
 * `direction` changes the anatomy: row puts each term beside its description, column stacks them. `gap` is a stack
 * gap with 23 values; three points on the scale (the default and two larger) rather than all of them, since each only
 * binds the same property to a different token.
 *
 * Code Connect cannot bind text inside the `items` array, so Dev Mode writes the sample pairs.
 */
const ITEMS = [
  { term: 'Term 1', description: 'Description 1' },
  { term: 'Term 2', description: 'Description 2' },
];

export default {
  component: 'DtDescriptionList', label: '', page: 'DescriptionList', family: 'Content',
  snapTokens: true,
  // The terms and the descriptions are cells of a share of the row (40% and 50%) whose text WRAPS: each is a vertical
  // auto-layout at its measured width with its text filling it, so a longer text wraps and grows the cell, and the list
  // hugs its pairs' height. (Hugging the text instead put both pairs on one line.)
  blockLayout: true,
  wrapTextBlocks: ['d-description-list__term', 'd-description-list__description'],
  hugBlocks: ['d-description-list'],

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/DescriptionList/DescriptionList.vue',
    selfClosing: true,
    always: [':items="[{ term: \'Term 1\', description: \'Description 1\' }, { term: \'Term 2\', description: \'Description 2\' }]"'],
  },

  axes: {
    direction: ['row', 'column'],
    gap: [100, 300, 500],
  },
  variantName: c => `direction=${c.direction}, gap=${c.gap}`,
  props: c => ({ items: ITEMS, direction: c.direction, gap: String(c.gap) }),
  slots: () => [],
  textProps: {
    'Term 1': 'Term 1', 'Description 1': 'Description 1', 'Term 2': 'Term 2', 'Description 2': 'Description 2',
  },

  // A row wraps at a share of its width, and the harness root shrinks to its content, so everything would sit on one
  // line: the list is given the width it would have in a column.
  containerClass: () => 'dt-harness-width-240',
};
