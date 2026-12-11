import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// Checks the accessible-name prop convention in .agents/resources/rules/vue-components.md.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Consume metadata generated separately by the standard dialtone-vue:build.
const docs = JSON.parse(readFileSync(resolve(root, 'packages/dialtone-vue/dist/component-documentation.json'), 'utf8'));
const publicComponents = docs.filter(component => component.identity?.kind === 'public');

// WAI-ARIA 1.2 states and properties (https://www.w3.org/TR/wai-aria-1.2/#state_prop_def).
const ARIA_ATTRIBUTES = new Set([
  'activedescendant', 'atomic', 'autocomplete', 'busy', 'checked', 'colcount', 'colindex', 'colspan', 'controls',
  'current', 'describedby', 'description', 'details', 'disabled', 'errormessage', 'expanded', 'flowto', 'haspopup',
  'hidden', 'invalid', 'keyshortcuts', 'label', 'labelledby', 'level', 'live', 'modal', 'multiline',
  'multiselectable', 'orientation', 'owns', 'placeholder', 'posinset', 'pressed', 'readonly', 'relevant', 'required',
  'roledescription', 'rowcount', 'rowindex', 'rowspan', 'selected', 'setsize', 'sort', 'valuemax', 'valuemin',
  'valuenow', 'valuetext',
].map(name => `aria-${name}`));

// `label` props that are visible text and also name an element.
const VISIBLE_LABELS = {
  DtComboboxMultiSelect: ['label'],
  DtFilterPill: ['label'],
};

const isDeprecated = prop => Boolean(prop.tags?.deprecated);
const hyphenate = name => name.replace(/\B([A-Z])/g, '-$1').toLowerCase();
const template = component => {
  const source = readFileSync(resolve(root, 'packages/dialtone-vue', component.identity.source.path), 'utf8');
  return source.match(/<template>([\s\S]*)<\/template>/)?.[1] ?? '';
};

test('a prop named after an ARIA attribute spells one, the way Vue camelizes it', () => {
  const misspelled = publicComponents.flatMap(component => (component.props ?? [])
    .filter(prop => !isDeprecated(prop))
    .map(prop => ({ prop: prop.name, start: prop.name.search(/(^aria|Aria)[A-Z]/) }))
    .filter(({ start }) => start >= 0)
    .map(({ prop, start }) => ({ component: component.displayName, prop, attribute: hyphenate(`a${prop.slice(start + 1)}`) }))
    .filter(({ attribute }) => !ARIA_ATTRIBUTES.has(attribute)));

  assert.deepEqual(misspelled, []);
});

test('a prop bound straight to aria-label is named ariaLabel or <part>AriaLabel', () => {
  const misnamed = publicComponents.flatMap(component => {
    const propNames = new Set((component.props ?? []).map(prop => prop.name));
    const allowed = VISIBLE_LABELS[component.displayName] ?? [];
    return [...template(component).matchAll(/:aria-label="(\w+)"/g)]
      .map(([, name]) => name)
      .filter(name => propNames.has(name) && !/(^a|A)riaLabel$/.test(name) && !allowed.includes(name))
      .map(prop => ({ component: component.displayName, prop }));
  });

  assert.deepEqual(misnamed, []);
});
