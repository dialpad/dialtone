/**
 * A docs page's <script setup> becomes the data its examples bind to (render/browser-setup.js, run in the render page).
 * Run: node --test packages/dialtone-claude-design/test/browser-setup.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../render/browser-setup.js', import.meta.url), 'utf8');
const pageSetup = (script, Dialtone = {}) => {
  const window = { __dt: { Vue: { ref: (value) => ({ value }) }, Dialtone, Icons: {} } };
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

  // The docs site resolves @dialpad/dialtone-vue and dialtone-vue to Dialtone too (MotionText's page imports its modes
  // from one).
  it('binds names imported from every Dialtone package name the docs pages use', () => {
    const setup = pageSetup(`
import { MOTION_TEXT_ANIMATION_MODES } from '@dialpad/dialtone-vue';
import { DtButton } from 'dialtone-vue';
const animationModes = MOTION_TEXT_ANIMATION_MODES.filter(mode => mode !== 'none');
const button = DtButton;
`, { MOTION_TEXT_ANIMATION_MODES: ['fade-in', 'none'], DtButton: 'DtButton' });
    const { animationModes, button } = setup();
    assert.deepEqual([...animationModes], ['fade-in']);
    assert.equal(button, 'DtButton');
  });

  // A script that throws would leave its names undefined, and an example that reads one would render its lists and
  // labels empty. That example fails instead, with the cause; one that reads none of them still renders.
  it('fails an example that reads a name from a page script that threw, naming the cause', () => {
    const setup = pageSetup(`
import { useViewportBreakpoints } from '@composables/useViewportBreakpoints.js';
const viewport = useViewportBreakpoints();
const sizes = ['sm', 'md'];
`);
    const state = setup();
    assert.throws(() => state.sizes, /^Error: page script: useViewportBreakpoints is not defined/);
    assert.throws(() => state.viewport, /^Error: page script: useViewportBreakpoints is not defined/);
  });
});
