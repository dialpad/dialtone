// DOM parity's canonical HTML (normalize.mjs) for select options. Node's test runner, with jsdom for the DOM.
//   node --test packages/dialtone-react/parity/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { normalize } from './normalize.mjs';

const body = html => new JSDOM(`<!doctype html><body>${html}</body>`).window.document.body;
const canonical = html => normalize([...body(html).childNodes]);

test('options with the same labels and selection but different values differ', () => {
  const right = canonical('<select><option value="1">A</option><option value="b" selected>B</option></select>');
  const wrong = canonical('<select><option value="99">A</option><option value="b" selected>B</option></select>');
  assert.notEqual(wrong, right);
  assert.match(right, /<option data-parity-value="1">A<\/option>/);
});

test('an option with no value attribute has its text as its value, as its select reports it', () => {
  assert.equal(canonical('<select><option>A</option></select>'),
    canonical('<select><option value="A">A</option></select>'));
});

test('a tooltip directive id compares equal whether it is Vue\'s counter id or the port\'s', () => {
  const vue = canonical('<button data-dt-tooltip-id="dt8">A</button><button data-dt-tooltip-id="dt9">B</button>');
  const react = canonical('<button data-dt-tooltip-id="dt-tooltip-1">A</button><button data-dt-tooltip-id="dt-tooltip-2">B</button>');
  assert.equal(react, vue);
  assert.match(vue, /<button data-dt-tooltip-id="ref-1">A<\/button><button data-dt-tooltip-id="ref-2">B<\/button>/);
});

test('tooltip directive ids still tell apart anchors that share a tooltip from ones that don\'t', () => {
  assert.notEqual(
    canonical('<button data-dt-tooltip-id="dt-tooltip-1">A</button><button data-dt-tooltip-id="dt-tooltip-2">B</button>'),
    canonical('<button data-dt-tooltip-id="dt-tooltip-1">A</button><button data-dt-tooltip-id="dt-tooltip-1">B</button>'));
});

test('a tooltip id the case passed in stays as it is', () => {
  const nodes = [...body('<button data-dt-tooltip-id="dt-tooltip-1">A</button>').childNodes];
  assert.match(normalize(nodes, { keepIds: ['dt-tooltip-1'] }), /data-dt-tooltip-id="dt-tooltip-1"/);
});

test('selection is live state: the selected attribute and the select\'s value property serialize the same', () => {
  const byProperty = body('<select><option value="1">A</option><option value="2">B</option></select>');
  byProperty.querySelector('select').value = '2';
  assert.equal(normalize([...byProperty.childNodes]),
    canonical('<select><option value="1">A</option><option value="2" selected>B</option></select>'));
});
