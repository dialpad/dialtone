import { expect, test, vi } from 'vitest';
import { formatDeprecatedValue, formatTokenDeprecation, normalizeDeprecatedValues, normalizeTokens } from '../src/deprecation-entry.js';

// A command for a migration no real token uses, so the token cases above are unaffected.
vi.mock('../src/migration-commands.json', async importOriginal => {
  const { default: actual } = await importOriginal<{ default: { commands: Record<string, string | null> } }>();
  return { default: { ...actual, commands: { ...actual.commands, 'value-rename': 'npx dialtone-migrate value-rename' } } };
});

test('prints one line per context, marking approximate, manual and gap entries, then the pinned command', () => {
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
    'Migrate with: npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only size-to-layout --dry-run',
  ]);
});

test('names no command when the migration makes none of the swaps', () => {
  expect(formatTokenDeprecation({
    deprecated: true,
    alternatives: [],
    migration: 'space-to-spacing',
    replacementsByContext: [
      { context: 'spacing', token: null, note: 'no spacing token at 72px' },
      { context: 'layout', token: '--dt-layout-100', automated: false, valueChange: '72px → 64px' },
    ],
  })).toEqual([
    'Replacement by context (migration: space-to-spacing):',
    '  spacing → no token: no spacing token at 72px',
    '  layout → ≈ --dt-layout-100 (manual; 72px → 64px)',
  ]);
});

test('falls back to the flat alternatives for data without per-context entries', () => {
  expect(formatTokenDeprecation({ deprecated: true, alternatives: ['--dt-spacing-100'] })).toEqual(['Use instead: --dt-spacing-100']);
  expect(formatTokenDeprecation({ deprecated: true, alternatives: [] })).toEqual([]);
});

test('keeps keys named like Object.prototype members as unknown keys, and skips records that are not objects', () => {
  const entry = JSON.parse('{"context":"any","token":"--dt-w","__proto__":1,"constructor":2}');
  const data = {
    '--dt-x': null,
    '--dt-y': { base: { value: '1px' } },
    '--dt-z': { metadata: { deprecated: true, alternatives: [], replacementsByContext: [entry], migration: null, docs: '/guide/' } },
  } as never;
  // Nothing to drop, so the data comes back as it was.
  expect(normalizeTokens(data)).toBe(data);
});

test('a deprecated prop value uses the shared marks and reads a gap as no replacement value', () => {
  expect(formatDeprecatedValue({ value: 'inverted', replacement: null, note: 'Use the v-dt-mode directive instead.' }))
    .toBe('inverted: no replacement value (gap). Use the v-dt-mode directive instead.');
  // Nothing marks a value swap automated yet, so only an explicit `automated: false` reads as manual.
  expect(formatDeprecatedValue({ value: 'around', replacement: 'space-around' })).toBe('around → space-around');
  expect(formatDeprecatedValue({ value: 'sm', replacement: 'md', automated: false, valueChange: '12px → 16px', note: 'Check the gap.' }))
    .toBe('sm → ≈ md (manual; 12px → 16px). Check the gap.');
});

test('a deprecated prop value names its migration but never prints a command', () => {
  // A token with the same migration does get one, so the mock is in effect.
  expect(formatTokenDeprecation({ deprecated: true, alternatives: [], migration: 'value-rename', replacementsByContext: [{ context: 'any', token: '--dt-x', automated: true }] }))
    .toContain('Migrate with: npx dialtone-migrate value-rename');
  expect(formatDeprecatedValue({ value: 'around', replacement: 'space-around', migration: 'value-rename' }))
    .toBe('around → space-around (migration value-rename)');
});

test('raw is a token-only field, so a prop value keeps it as unknown data and never prints it', () => {
  const components = [{ displayName: 'DtButton', props: [{ name: 'kind', deprecatedValues: [{ value: 'inverted', replacement: null, note: 'Use the directive.', raw: { source: 'legacy' } }] }] }];
  expect(normalizeDeprecatedValues(components)).toBe(components);
  expect(formatDeprecatedValue({ value: 'inverted', replacement: null, note: 'Use the directive.', raw: 'legacy' }))
    .toBe('inverted: no replacement value (gap). Use the directive.');
});
