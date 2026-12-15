/**
 * A docs page's <script setup> becomes the data its examples bind to (render/browser-setup.js, run in the render page).
 * Run: node --test packages/dialtone-claude-design/test/browser-setup.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../render/browser-setup.js', import.meta.url), 'utf8');
const pageSetup = (script, { Dialtone = {}, Vue = {}, ownScript = '' } = {}) => {
  const window = { __dt: { Vue: { ref: (value) => ({ value }), ...Vue }, Dialtone, Icons: {} } };
  vm.runInNewContext(source, { window });
  return window.__pageSetup(script, {}, ownScript);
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
`, { Dialtone: { MOTION_TEXT_ANIMATION_MODES: ['fade-in', 'none'], DtButton: 'DtButton' } });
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
    // Vue lists the names without reading them, so an example that reads none of them renders.
    assert.deepEqual(Object.keys(state), ['viewport', 'sizes']);
    assert.throws(() => state.sizes, /^Error: page script: useViewportBreakpoints is not defined/);
    assert.throws(() => state.viewport, /^Error: page script: useViewportBreakpoints is not defined/);
  });

  // Datepicker's page injects a provider the docs site has, warns that it's missing, then throws. The warning is the
  // script's, not the examples': it goes in the cause, and an example that reads none of the names still renders.
  it('moves the warnings a page script raised before it threw into the cause', () => {
    const warnings = [];
    const inject = (key) => { warnings.push(`injection "${key}" not found.`); };
    const script = `
import { inject } from 'vue';
const dialtoneUtils = inject('dialtoneUtils');
const { formatLong } = dialtoneUtils;
`;
    const state = pageSetup(script, { Vue: { inject } })(warnings);
    assert.deepEqual(warnings, []);
    assert.throws(
      () => state.dialtoneUtils,
      /^Error: page script: Cannot destructure .* \(after: injection "dialtoneUtils" not found\.\)$/,
    );

    // A script that warns and doesn't throw leaves its warning with the examples, as before.
    pageSetup(`
import { inject } from 'vue';
const dialtoneUtils = inject('dialtoneUtils');
`, { Vue: { inject } })(warnings);
    assert.deepEqual(warnings, ['injection "dialtoneUtils" not found.']);
  });

  it('names an example\'s own script, and a thrown value that isn\'t an Error, in the cause', () => {
    const own = pageSetup('const sizes = [\'sm\'];', { ownScript: 'const label = missing();' })();
    assert.throws(() => own.label, /^Error: example script: missing is not defined$/);
    const thrown = pageSetup('const sizes = [\'sm\'];\nthrow null;')();
    assert.throws(() => thrown.sizes, /^Error: page script: null$/);
  });
});
