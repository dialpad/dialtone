import { expect, test } from 'vitest';
import { formatTokenDeprecation, normalizeDeprecationEntry } from '../src/deprecation-entry.js';

test('prints one line per context, marking approximate, manual and gap entries', () => {
  expect(formatTokenDeprecation({
    deprecated: true,
    alternatives: [],
    migration: 'size-to-layout',
    replacementsByContext: [
      { context: 'spacing', token: null, note: 'no spacing token at 164px' },
      { context: 'layout', token: '--dt-layout-250', automated: true, valueChange: '164px → 160px' },
      { context: 'border', token: '--dt-size-border-300', automated: false },
      { context: 'radius', token: null, note: 'above the largest layout token', raw: '1140px' },
    ],
  })).toEqual([
    'Replacement by context (migration: size-to-layout):',
    '  spacing → no token: no spacing token at 164px',
    '  layout → ≈ --dt-layout-250 (164px → 160px)',
    '  border → --dt-size-border-300 (manual)',
    '  radius → no token: above the largest layout token (value 1140px)',
  ]);
});

test('falls back to the flat alternatives for data without per-context entries', () => {
  expect(formatTokenDeprecation({ deprecated: true, alternatives: ['--dt-spacing-100'] })).toEqual(['Use instead: --dt-spacing-100']);
  expect(formatTokenDeprecation({ deprecated: true, alternatives: [] })).toEqual([]);
});

test('drops a malformed optional field but keeps the entry and its unknown keys', () => {
  expect(normalizeDeprecationEntry({ context: 'any', token: '--dt-x', automated: 'yes', future: 1 }))
    .toEqual({ context: 'any', token: '--dt-x', future: 1 });
  expect(normalizeDeprecationEntry({ context: 'any', token: null, note: 7 })).toBeNull();
});
