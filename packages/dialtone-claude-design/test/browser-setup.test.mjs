/**
 * A docs page's <script setup> becomes the data its examples bind to (render/browser-setup.js, run in the render page).
 * Run: node --test packages/dialtone-claude-design/test/browser-setup.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../render/browser-setup.js', import.meta.url), 'utf8');
const pageSetup = (script) => {
  const window = { __dt: { Vue: { ref: (value) => ({ value }) }, Dialtone: {}, Icons: {} } };
  vm.runInNewContext(source, { window });
  return window.__pageSetup(script, {}, '');
};

describe('page setup', () => {
  it('gives the examples the declarations of a page whose script is indented', () => {
    const setup = pageSetup(`
  import { ref } from 'vue';
  const views = ref(['Overview', 'Activity']);
  function moreLabel (count) {
    const hidden = count - 1;
    return \`More, \${hidden} hidden\`;
  }
`);
    const { views, moreLabel } = setup();
    assert.deepEqual([...views.value], ['Overview', 'Activity']);
    assert.equal(moreLabel(3), 'More, 2 hidden');
  });
});
