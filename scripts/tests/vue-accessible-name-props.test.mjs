import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { componentPath, readText } from '../lib/vue-doc-checks.mjs';

// Checks the accessible-name prop convention in .agents/resources/rules/vue-components.md. The template check is
// narrow on purpose: it reads props bound straight to aria-label (`X`, `X || undefined`, `X ?? undefined`), not props
// reached through a computed.
// Runs over the built docs data. CI builds it first; locally, run `pnpm nx run dialtone-vue:build`.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const docsPath = resolve(root, 'packages/dialtone-vue/dist/component-documentation.json');
const built = existsSync(docsPath);

if (!built && process.env.CI) {
  throw new Error(`${docsPath} is missing. Build it with pnpm nx run dialtone-vue:build before this test.`);
}

const skip = built ? false : 'component-documentation.json is not built';
const docs = built ? JSON.parse(readText(docsPath)) : [];
const publicComponents = docs.filter(component => component.identity?.kind === 'public');
const require = createRequire(import.meta.url);
const ESLINT_RENAMES = require('../../packages/eslint-plugin-dialtone/lib/util/accessible-name-renames.js');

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
  const source = readText(resolve(root, componentPath(component, root)));
  return (source.match(/<template[^>]*>([\s\S]*)<\/template>/)?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '');
};

test('a prop named after an ARIA attribute spells one, the way Vue camelizes it', { skip }, () => {
  const misspelled = publicComponents.flatMap(component => (component.props ?? [])
    .filter(prop => !isDeprecated(prop))
    .map(prop => ({ prop: prop.name, start: prop.name.search(/(^aria|Aria)[A-Z]/) }))
    .filter(({ start }) => start >= 0)
    .map(({ prop, start }) => ({ component: component.displayName, prop, attribute: hyphenate(`a${prop.slice(start + 1)}`) }))
    .filter(({ attribute }) => !ARIA_ATTRIBUTES.has(attribute)));

  assert.deepEqual(misspelled, []);
});

test('a prop bound straight to aria-label is named ariaLabel, <part>AriaLabel or screenReaderText', { skip }, () => {
  const binding = /(?:^|\s)(?::|v-bind:)aria-label="\s*(\w+)\s*(?:(?:\|\||\?\?)\s*undefined\s*)?"/g;
  const misnamed = publicComponents.flatMap(component => {
    const propNames = new Set((component.props ?? []).map(prop => prop.name));
    const allowed = VISIBLE_LABELS[component.displayName] ?? [];
    return [...template(component).matchAll(binding)]
      .map(([, name]) => name)
      .filter(name => propNames.has(name) && !allowed.includes(name))
      .filter(name => !/(^a|A)riaLabel$|^screenReaderText$/.test(name))
      .map(prop => ({ component: component.displayName, prop }));
  });

  assert.deepEqual(misnamed, []);
});

// Renames to an attribute's own name. Physical-to-logical renames (DtSplitButton's alphaAriaLabel) belong to the
// deprecated-physical-naming rule.
test('the ESLint rule renames exactly the props deprecated for ariaLabel, ariaLabelledby or ariaDescribedby', { skip }, () => {
  const deprecatedRenames = Object.fromEntries(publicComponents
    .map(component => [hyphenate(component.displayName), Object.fromEntries((component.props ?? [])
      .map(prop => [prop, String(prop.tags?.deprecated?.[0]?.description ?? '').match(/^Use (aria(?:Label|Labelledby|Describedby))\b/)?.[1]])
      .filter(([, replacement]) => replacement)
      .map(([prop, replacement]) => [hyphenate(prop.name), hyphenate(replacement)]))])
    .filter(([, renames]) => Object.keys(renames).length));

  assert.deepEqual(deprecatedRenames, ESLINT_RENAMES);
});
