import { expect, test } from 'vitest';
import { deprecationNote } from '../src/deprecation-note.js';

test.each([
  ['not deprecated', { description: 'Renders the icon.' }, null],
  ['a bare generated tag', { tags: { deprecated: [{ description: true, title: 'deprecated' }] } }, ''],
  ['a tag over two lines', { tags: { deprecated: [{ description: 'Use startIcon\nfrom 10.0', title: 'deprecated' }] } }, 'Use startIcon'],
  ['the description prefix older slot data carries', { description: '@deprecated Use endIcon' }, 'Use endIcon'],
  ['a longer tag name in the description prefix', { description: '@deprecated-values Use x' }, null],
])('%s', (_, item, note) => {
  expect(deprecationNote(item)).toBe(note);
});
