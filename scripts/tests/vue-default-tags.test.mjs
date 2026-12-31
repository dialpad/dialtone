import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, parseSource } from 'vue-docgen-api';
import { applyDefaultTags } from '../lib/vue-default-tags.mjs';

const vueRoot = join(dirname(fileURLToPath(import.meta.url)), '../../packages/dialtone-vue');

const fixture = `<script>
const SIZE_DEFAULT = 200;
const SHARED_MODE_PROP = { type: String, default: null };

export default {
  name: 'DefaultsFixture',
  props: {
    /**
     * Set from a constant, tagged with its value.
     * @default 200
     */
    size: { type: Number, default: SIZE_DEFAULT },
    /** Set from a constant, untagged. */
    width: { type: Number, default: SIZE_DEFAULT },
    /**
     * Spread from a shared prop definition, which docgen can't see into.
     * @default null
     */
    mode: SHARED_MODE_PROP,
  },
};
</script>`;

test('a @default tag replaces a constant default and supplies one docgen can\'t see', async () => {
  const doc = applyDefaultTags(await parseSource(fixture, 'DefaultsFixture.vue'));
  const prop = name => doc.props.find(p => p.name === name);
  assert.equal(prop('size').defaultValue.value, '200');
  assert.equal(prop('width').defaultValue.value, 'SIZE_DEFAULT');
  assert.equal(prop('mode').defaultValue.value, 'null');
});

// A prop defaulted from a constant states its value twice: the constant and the
// @default tag the docs show. This fails when the two drift apart.
const constantDefaults = [
  ['components/Meter/Meter.vue', 'components/Meter/MeterConstants.ts'],
  ['components/ProgressBar/ProgressBar.vue', 'components/ProgressBar/ProgressBarConstants.ts'],
  ['components/ProgressCircle/ProgressCircle.vue', 'components/ProgressCircle/ProgressCircleConstants.js'],
];

test('each @default tag matches the constant its prop defaults to', async () => {
  let checked = 0;
  for (const [component, constantsFile] of constantDefaults) {
    const constants = await import(pathToFileURL(join(vueRoot, constantsFile)).href);
    const doc = await parse(join(vueRoot, component), { alias: { '@': `${vueRoot}/` } });
    for (const prop of doc.props.filter(p => p.defaultValue?.value in constants)) {
      const tag = prop.tags?.default?.[0]?.description?.replace(/^'(.*)'$/, '$1');
      assert.equal(tag, String(constants[prop.defaultValue.value]), `${component} ${prop.name}`);
      checked++;
    }
  }
  assert.equal(checked, 6);
});
