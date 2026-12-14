import assert from 'node:assert/strict';

import { test } from 'vitest';

import { transformHtmlTable } from './transform-html-table.mjs';

test('strips nested element and component tags from cells but keeps their text', () => {
  const output = transformHtmlTable([
    '<table>',
    '  <tr><th>Name</th><th>Status</th></tr>',
    '  <tr><td><code>kind</code></td><td><dt-badge kind="info">New</dt-badge></td></tr>',
    '</table>',
  ]);

  assert.deepEqual(output, [
    '| Name | Status |',
    '| --- | --- |',
    '| kind | New |',
    '',
  ]);
});

test('drops a column whose cells only hold self-closing component previews', () => {
  const output = transformHtmlTable([
    '<table>',
    '  <tr><th>Preview</th><th>Usage</th></tr>',
    '  <tr><td><dt-button /></td><td>Primary action</td></tr>',
    '</table>',
  ]);

  assert.deepEqual(output, [
    '| Usage |',
    '| --- |',
    '| Primary action |',
    '',
  ]);
});

test('keeps a colspan header over the last column it spans so it survives dropping empty columns', () => {
  const output = transformHtmlTable([
    '<table>',
    '  <tr><th>Token</th><th colspan="2">Value</th></tr>',
    '  <tr><td>size</td><td><dt-badge /></td><td>16px</td></tr>',
    '</table>',
  ]);

  assert.deepEqual(output, [
    '| Token | Value |',
    '| --- | --- |',
    '| size | 16px |',
    '',
  ]);
});

test('skips rows that have no cells', () => {
  const output = transformHtmlTable([
    '<table>',
    '  <tr><th>Name</th></tr>',
    '  <tr></tr>',
    '  <tr><td>kind</td></tr>',
    '</table>',
  ]);

  assert.deepEqual(output, [
    '| Name |',
    '| --- |',
    '| kind |',
    '',
  ]);
});

test('returns no lines for a table without rows', () => {
  assert.deepEqual(transformHtmlTable(['<table>', '</table>']), []);
});
