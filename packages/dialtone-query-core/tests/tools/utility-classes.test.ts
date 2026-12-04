import { expect, test } from 'vitest';
import { formatResults } from '../../src/tools/utility-classes.js';
import type { Metadata, SearchResult } from '../../src/types.js';

const result = (name: string, metadata: Metadata | null): SearchResult => ({
  type: 'utility-class', name, metadata,
  details: { properties: [{ prop: 'margin-inline-start', value: 'var(--dt-spacing-100)' }] },
});

test('a deprecated class with one replacement class shows the replacement where the Usage example sits', () => {
  const output = formatResults([result('d-ml8', { deprecated: true, reason: 'Legacy naming.', alternatives: ['d-mis-100'] })], 'd-ml8');
  expect(output).toContain('Usage (replacement): <div class="d-mis-100">...</div>');
  expect(output).not.toContain('class="d-ml8"');
});

test.each([
  ['no replacement class', undefined],
  ['several replacement classes', ['d-fc-primary', 'd-fc-secondary']],
  ['a replacement pattern', ['d-headline-*']],
])('a deprecated class with %s shows no Usage example', (_, alternatives) => {
  const output = formatResults([result('d-flow8', { deprecated: true, reason: 'Use DtStack.', alternatives })], 'd-flow8');
  expect(output).not.toContain('Usage');
});

test('a discouraged class keeps its own Usage example', () => {
  const output = formatResults([result('d-fw-bold', { discouraged: true, reason: 'Prefer type classes.', alternatives: ['d-body-base'] })], 'd-fw-bold');
  expect(output).toContain('Usage: <div class="d-fw-bold">...</div>');
});
