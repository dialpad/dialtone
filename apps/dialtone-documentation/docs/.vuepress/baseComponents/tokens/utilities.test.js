import { expect, test } from 'vitest';

import { addTokensToStructure } from './utilities';

test('lists the shared blur scale in CSS, Android, and iOS in either mode', () => {
  const catalog = {};
  addTokensToStructure(catalog);

  for (const mode of ['light', 'dark']) {
    for (const format of ['CSS', 'Android', 'iOS']) {
      const rows = catalog[format][`dp-${mode}`].blur._children;
      expect(rows).toHaveLength(13);
      expect(rows.find(({ name }) => name === (format === 'CSS' ? 'var(--dt-blur-0)' : 'dtBlur0')))
        .toMatchObject({ exampleValue: '0rem', exampleName: 'var(--dt-blur-0)' });
      expect(rows.find(({ name }) => name === (format === 'CSS' ? 'var(--dt-blur-50)' : 'dtBlur50')))
        .toMatchObject({ exampleValue: '0.4rem', exampleName: 'var(--dt-blur-50)' });
    }
  }
});
