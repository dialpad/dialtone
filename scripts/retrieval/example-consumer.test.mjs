import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { checkTemplateApi } from './example-consumer.mjs';

const require = createRequire(new URL('../../apps/dialtone-documentation/package.json', import.meta.url));
const { baseParse } = createRequire(require.resolve('vue/package.json'))('@vue/compiler-dom');
const metadata = [{ displayName: 'DtToggle', props: [{ name: 'modelValue', values: [] }, { name: 'showIcon', values: [] }], events: [{ name: 'update:modelValue' }], slots: [{ name: 'default' }] }];

test('consumer API checks normalize kebab props and require a supported v-model event', () => {
  assert.doesNotThrow(() => checkTemplateApi(baseParse('<dt-toggle v-model="checked" :show-icon="false">Label</dt-toggle>'), metadata, []));
  assert.throws(() => checkTemplateApi(baseParse('<dt-toggle invalid-prop />'), metadata, []), /invalid-prop/);
  assert.throws(() => checkTemplateApi(baseParse('<dt-toggle v-model="checked" />'), [{ ...metadata[0], events: [] }], []), /update:modelValue/);
});

test('consumer API validation rejects opaque object-form prop bindings', () => {
  assert.throws(() => checkTemplateApi(baseParse('<dt-toggle v-bind="{ invalidProp: true }" />'), metadata, []), /Object-form v-bind/);
});

test('consumer icon API checks use installed exports and declared props', () => {
  const icons = { DtIconPhone: { props: { size: { type: [String, Number] } } } };
  assert.doesNotThrow(() => checkTemplateApi(baseParse('<dt-icon-phone :size="iconSize" />'), metadata, [], icons));
  assert.throws(() => checkTemplateApi(baseParse('<dt-icon-phone invalid-prop />'), metadata, [], icons), /invalid-prop/);
  assert.throws(() => checkTemplateApi(baseParse('<dt-icon-missing />'), metadata, [], icons), /dt-icon-missing/);
});


test('consumer API checks distinguish named-slot templates from default content', () => {
  const avatar = [{ displayName: 'DtAvatar', props: [], slots: [{ name: 'icon' }] }];
  assert.doesNotThrow(() => checkTemplateApi(baseParse('<dt-avatar><template #icon><span>Icon</span></template></dt-avatar>'), avatar, []));
  assert.throws(() => checkTemplateApi(baseParse('<dt-avatar>Default content</dt-avatar>'), avatar, []), /default slot/);
  assert.throws(() => checkTemplateApi(baseParse('<dt-avatar><template #unknown>Icon</template></dt-avatar>'), avatar, []), /unknown/);
});

test('consumer API checks accept documented native attributes from generated Input metadata', () => {
  const documentation = JSON.parse(readFileSync(new URL('../../packages/dialtone-vue/dist/component-documentation.json', import.meta.url), 'utf8'));
  const input = [documentation.find(component => component.displayName === 'DtInput')];
  for (const attribute of ['placeholder="Placeholder"', ':placeholder="hint"']) {
    assert.deepEqual(checkTemplateApi(baseParse(`<dt-input label="Label" ${attribute} />`), input, []), ['DtInput.label', 'DtInput.placeholder']);
  }
  for (const attribute of ['placehoder="Hint"', 'autocomplete="off"', 'v-model:placeholder="hint"', ':[placeholder]="hint"']) {
    assert.throws(() => checkTemplateApi(baseParse(`<dt-input ${attribute} />`), input, []), /DtInput/);
  }
  for (const tags of [{}, { property: [{ name: 'placeholder', description: 'component property' }] }]) {
    assert.throws(() => checkTemplateApi(baseParse('<dt-input placeholder="Hint" />'), [{ ...input[0], tags }], []), /DtInput.placeholder/);
  }
});

test('documented native attributes cannot bypass declared prop restrictions', () => {
  const input = { displayName: 'DtInput', slots: [], events: [],
    tags: { property: [{ name: 'placeholder', description: 'attribute' }] } };
  for (const [prop, error] of [
    [{ name: 'placeholder', tags: { deprecated: true } }, /deprecated/],
    [{ name: 'placeholder', values: ['Only allowed'] }, /Hint/],
  ]) {
    assert.throws(() => checkTemplateApi(baseParse('<dt-input placeholder="Hint" />'), [{ ...input, props: [prop] }], []), error);
  }
});

test('consumer API checks reject a deprecated prop value, plain or bound', () => {
  const kind = { name: 'kind', values: ['default', 'muted', 'inverted'] };
  const button = { displayName: 'DtButton', events: [], slots: [{ name: 'default' }] };
  const seeded = [{ ...button, props: [{ ...kind, deprecatedValues: [{ value: 'inverted', replacement: null, note: 'Use v-dt-mode.' }] }] }];
  for (const attribute of ['kind="inverted"', ':kind="\'inverted\'"']) {
    assert.throws(() => checkTemplateApi(baseParse(`<dt-button ${attribute}>Save</dt-button>`), seeded, []), { code: 'deprecated-value' });
  }
  assert.doesNotThrow(() => checkTemplateApi(baseParse('<dt-button kind="muted">Save</dt-button>'), seeded, []));
  assert.doesNotThrow(() => checkTemplateApi(baseParse('<dt-button kind="inverted">Save</dt-button>'), [{ ...button, props: [kind] }], []));
});

test('consumer fixture paths accept nested authored and encoded preset IDs only', async () => {
  const { assertExampleId } = await import('./example-consumer.mjs');
  for (const id of ['examples/button-default', 'examples/docs/components/filter-pill/controlled-single-selection', 'examples/presets/DtAvatar/with%20presence%2C%20no%20icon'])
    assert.equal(assertExampleId(id), id);
  for (const id of ['examples/../escape', 'examples/presets/DtAvatar/..', 'examples/Docs/Upper', 'other/button-default'])
    assert.throws(() => assertExampleId(id), /Unsupported example ID path/);
});

test('consumer API checks parse delivered templates with HTML void elements', async () => {
  const { parseTemplate } = await import('./example-consumer.mjs');
  const compilerDom = createRequire(require.resolve('vue/package.json'))('@vue/compiler-dom');
  const text = [{ displayName: 'DtText', props: [], slots: [{ name: 'default' }] }];
  assert.deepEqual(checkTemplateApi(parseTemplate(compilerDom, '<dt-text>Line 1<br>Line 2</dt-text>'), text, []), []);
});
