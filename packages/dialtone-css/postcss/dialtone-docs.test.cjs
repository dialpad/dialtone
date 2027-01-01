const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Use the token builder's declared PostCSS dependency; this is a build-pipeline test.
const postcss = require('node:module').createRequire(path.resolve(__dirname, '../../dialtone-tokens/package.json'))('postcss');
const plugin = require('./dialtone-docs.cjs');
const { lessDeprecations } = require('./less-deprecations.cjs');

async function generateDocumentation (source) {
  // Capture the generator's actual output boundary; leave fresh build data intact.
  const outputs = {};
  const writeFile = fs.promises.writeFile;
  fs.promises.writeFile = async (file, value) => { outputs[path.basename(file)] = JSON.parse(value); };
  try {
    await postcss([plugin()]).process(source, { from: undefined });
  } finally {
    fs.promises.writeFile = writeFile;
  }
  return outputs;
}

test('generated metadata carries safe legacy migrations and source token deprecation', async () => {
  const outputs = await generateDocumentation(`
      .d-p8, .d-p-100 { padding: var(--dt-spacing-100) !important; }
      .d-bar6, .d-bar-350 { border-radius: var(--dt-size-radius-350) !important; }
      .d-bar-pill, .d-btr-pill { border-radius: var(--dt-size-radius-pill) !important; }
      .d-bar-circle, .d-btr-circle { border-radius: var(--dt-size-radius-circle) !important; }
      .d-flg8 > * { --fl-gap: var(--dt-spacing-100) !important; }
      ${fs.readFileSync(path.resolve(__dirname, '../lib/build/less/utilities/flex.less'), 'utf8').match(/\.d-flg2 > \* \{[^}]+\}/)[0]}
      .d-g8 > *, .d-cg8 > * { --fl-gap: var(--dt-spacing-100); margin: unset; }
      .d-pt96 { padding-block-start: 6rem !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  for (const [legacy, current] of [['d-p8', 'd-p-100'], ['d-bar6', 'd-bar-350'], ['d-flg8', 'd-g-100']]) {
    assert.deepEqual(utilities[legacy]?.metadata?.alternatives, [current]);
    assert.equal(utilities[legacy]?.metadata?.deprecated, true);
  }
  assert.equal(utilities['d-p-100'].metadata, undefined);
  for (const keyword of ['pill', 'circle']) {
    assert.equal(utilities[`d-bar-${keyword}`].metadata, undefined);
    assert.deepEqual(utilities[`d-btr-${keyword}`].metadata.alternatives, [`d-bbsr-${keyword}`]);
  }
  assert.deepEqual(utilities['d-pt96']?.metadata?.alternatives, []);
  assert.match(utilities['d-flg8'].metadata.reason, /manual layout review/);
  assert.equal(utilities['d-flg2'].values[0].value, 'var(--dt-spacing-1) !important');
  assert.equal(utilities['d-flg2'].values[0].description, '0.1rem');
  assert.deepEqual(utilities['d-flg2'].metadata.alternatives, []);
  assert.match(utilities['d-flg2'].metadata.reason, /1px.*manual.*review/i);
  for (const name of ['d-g8', 'd-cg8']) {
    assert.match(utilities[name].metadata.reason, /child margins.*manual layout review/);
  }
  const tokens = outputs['tokens-docs.json'];
  assert.equal(tokens['--dt-space-400']['base-light'].value, '0.8rem');
  assert.equal(tokens['--dt-spacing-100']['base-light'].value, '8px');
  assert.equal(tokens['--dt-space-400-negative']['base-light'].value, '-0.8rem');
  assert.equal(tokens['--dt-spacing-100-negative']['base-light'].value, '-8px');
  assert.deepEqual(tokens['--dt-space-400']?.metadata?.alternatives, ['--dt-spacing-100']);
  assert.deepEqual(tokens['--dt-space-400-negative']?.metadata?.alternatives, ['--dt-spacing-100-negative']);
  assert.deepEqual(tokens['--dt-space-50-percent']?.metadata?.alternatives, []);
  assert.deepEqual(tokens['--dt-space-50-percent'].metadata.replacementsByContext, [
    { context: 'any', token: '--dt-layout-50-percent', automated: false },
  ]);
  // The record, not the name, decides: per-context advice, with value changes and gaps kept.
  const layoutEntry = name => tokens[name].metadata.replacementsByContext.find(entry => entry.context === 'layout');
  // Every context has a token here, but a different one, so none is a flat alternative.
  for (const name of ['--dt-size-825', '--dt-size-1115', '--dt-size-400']) {
    assert.equal(tokens[name].metadata.deprecated, true);
    assert.equal(tokens[name].metadata.migration, 'size-to-layout');
    assert.deepEqual(tokens[name].metadata.alternatives, []);
  }
  assert.deepEqual(layoutEntry('--dt-size-825'), { context: 'layout', token: '--dt-layout-250', automated: true, valueChange: '164px → 160px' });
  assert.equal(layoutEntry('--dt-size-1115').raw, '1140px');
  assert.equal(tokens['--dt-color-foreground-success']?.metadata?.deprecated, true);
  assert.match(tokens['--dt-color-foreground-success'].metadata.reason, /positive/);
  assert.deepEqual(tokens['--dt-color-foreground-success'].metadata.alternatives, ['--dt-color-foreground-positive']);
  // Automated but not exact in dark, so it stays out of the flat alternatives.
  const opaque = tokens['--dt-color-surface-success-subtle-opaque'].metadata;
  assert.deepEqual(opaque.alternatives, []);
  assert.match(opaque.replacementsByContext[0].valueChange, /^dark: alpha 0\.60 → 0\.85/);
  // An internal primitive by name, but its record makes it a deprecation with a noted gap.
  assert.deepEqual(tokens['--dt-space-base'].metadata, {
    deprecated: true,
    category: 'migration',
    reason: 'Deprecated in Dialtone 10. No token replacement; review manually.',
    alternatives: [],
    replacementsByContext: [{ context: 'any', token: null, note: 'internal; use a spacing.* stop' }],
    migration: null,
    docs: 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/',
  });
  for (const theme of Object.values(tokens['--dt-size-825']).filter(entry => entry.value !== undefined)) {
    assert.equal(theme.record, undefined);
  }
});

test('a value change only one theme records survives any theme order', async () => {
  // Strip the dark difference from every theme but dp-dark, then put dp-dark first and last.
  const docPath = require.resolve(path.resolve(__dirname, '../node_modules/@dialpad/dialtone-tokens/dist/doc.json'));
  const original = require(docPath);
  const key = 'color/surface/success-subtle-opaque';
  const withoutValueChange = entry => {
    const copy = { ...entry };
    delete copy.valueChange;
    return copy;
  };
  const strip = (theme, entry) => {
    const css = entry['css/variables'];
    if (theme === 'dp-dark' || !css.replacements) return entry;
    return { ...entry, 'css/variables': { ...css, replacements: css.replacements.map(withoutValueChange) } };
  };
  const themes = Object.keys(original);
  const reordered = order => Object.fromEntries(order.map(theme => [theme, {
    ...original[theme],
    ...(original[theme][key] && { [key]: strip(theme, original[theme][key]) }),
  }]));
  const dark = ['dp-dark', ...themes.filter(theme => theme !== 'dp-dark')];
  try {
    for (const order of [dark, [...dark].reverse()]) {
      require.cache[docPath].exports = reordered(order);
      const { 'tokens-docs.json': tokens } = await generateDocumentation('');
      const [entry] = tokens['--dt-color-surface-success-subtle-opaque'].metadata.replacementsByContext;
      assert.equal(entry.valueChange, original['dp-dark'][key]['css/variables'].replacements[0].valueChange);
    }
  } finally {
    require.cache[docPath].exports = original;
  }
});

test('catalogs the public utility after a non-public selector with all source declarations', async () => {
  const layout = fs.readFileSync(path.resolve(__dirname, '../lib/build/less/utilities/layout.less'), 'utf8');
  const source = layout.match(/\.sr-only,\s*\.d-vi-visible-sr\s*\{[^}]+\}/)[0];
  const expectedValues = postcss.parse(source).first.nodes.map(node => ({ prop: node.prop, value: node.value }));
  const outputs = await generateDocumentation(source);
  const utilities = outputs['dialtone-docs.json'];
  assert.deepEqual(utilities['d-vi-visible-sr']?.values.map(({ prop, value }) => ({ prop, value })), expectedValues);
  assert.equal(utilities['sr-only'], undefined);
});

test('preserves grouped component exclusions and filters non-public and state selectors', async () => {
  const outputs = await generateDocumentation(`
      .d-d-block, .unprefixed { display: block !important; }
      .d-input, .d-textarea { appearance: none; }
      .sm\\:d-d-inline, .d-fc-primary:hover, .d-d-inline { display: inline !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  assert.deepEqual(utilities['d-d-block']?.values, [{ prop: 'display', value: 'block !important' }]);
  assert.deepEqual(utilities['d-d-inline']?.values, [{ prop: 'display', value: 'inline !important' }]);
  for (const name of ['d-input', 'd-textarea', 'unprefixed', 'sm\\:d-d-inline', 'd-fc-primary:hover']) {
    assert.equal(utilities[name], undefined);
  }
});

test('excludes component classes by their whole kebab-cased name and keeps utilities that only share a prefix', async () => {
  const outputs = await generateDocumentation(`
      .d-box--pie-100 { padding-inline-end: var(--dt-spacing-100); }
      .d-input-group__legend-text, .d-input-group--inline { display: flex; }
      .d-tablist__item--vertical { display: block; }
      .d-stack16 > * + * { margin-block-start: var(--dt-spacing-200) !important; }
      .d-pie-100 { padding-inline-end: var(--dt-spacing-100) !important; }
      .d-label { display: block; }
      .d-label--md { font: var(--dt-typography-label-md); }
      .d-label-base { font: var(--dt-typography-label-md); }
    `);
  const utilities = outputs['dialtone-docs.json'];
  // InputGroup.vue is the file name; its classes are the kebab-cased d-input-group.
  for (const name of ['d-box--pie-100', 'd-input-group__legend-text', 'd-input-group--inline', 'd-tablist__item--vertical', 'd-label', 'd-label-base']) {
    assert.equal(utilities[name], undefined, name);
  }
  // A utility that merely starts with a component name survives, and so do the current typography names.
  for (const name of ['d-stack16', 'd-pie-100', 'd-label--md']) {
    assert.ok(utilities[name], name);
  }
});

test('keeps a Less-deprecated component class and the replacement its note names', async () => {
  const outputs = await generateDocumentation(`
      .d-input--error { border-color: red; }
      .d-input--critical { border-color: var(--dt-color-border-critical); }
      .d-input--other { border-color: blue; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  assert.deepEqual(utilities['d-input--error']?.metadata?.alternatives, ['d-input--critical']);
  assert.ok(utilities['d-input--critical'], 'the replacement a lookup suggests must be findable');
  assert.equal(utilities['d-input--other'], undefined);
});

test('marks child-scoped stack and flow auto-spacing utilities as deprecated in favor of DtStack gap', async () => {
  const outputs = await generateDocumentation(`
      .d-stack8 > * + * { margin-block-start: var(--dt-spacing-100) !important; }
      .d-flow8 > * + * { margin-inline-start: var(--dt-spacing-100) !important; }
      .d-stack16 > * + * { margin-block-start: var(--dt-spacing-200) !important; }
      .d-stack72 > * + * { margin-block-start: calc(var(--dt-spacing-100) * 9) !important; }
      .d-stack0 > * + * { margin-block-start: 0 !important; }
      .d-mis-100 { margin-inline-start: var(--dt-spacing-100) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  for (const name of ['d-stack8', 'd-flow8']) {
    assert.equal(utilities[name].metadata.deprecated, true);
    assert.match(utilities[name].metadata.reason, /direct children/);
    assert.match(utilities[name].metadata.reason, /DtStack/);
    assert.match(utilities[name].metadata.docs, /components\/stack/);
  }
  // The reason names the gap stop each class already declares.
  assert.match(utilities['d-stack8'].metadata.reason, /gap="100"/);
  assert.match(utilities['d-stack16'].metadata.reason, /gap="200"/);
  assert.match(utilities['d-stack0'].metadata.reason, /gap="0"/);
  // A computed value has no single stop; it must not borrow the multiplied token's stop.
  assert.doesNotMatch(utilities['d-stack72'].metadata.reason, /gap="/);
  assert.equal(utilities['d-mis-100'].metadata, undefined);
});

test('stack and flow reasons name the DtStack direction and flag sizes with no gap stop', async () => {
  const outputs = await generateDocumentation(`
      .d-stack8 > * + * { margin-block-start: var(--dt-spacing-100) !important; }
      .d-flow8 > * + * { margin-inline-start: var(--dt-spacing-100) !important; }
      .d-stack72 > * + * { margin-block-start: calc(var(--dt-spacing-100) * 9) !important; }
      .d-flow72 > * + * { margin-inline-start: calc(var(--dt-spacing-100) * 9) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  // d-flow sets margin-inline-start, so its DtStack is a row; d-stack is the default column.
  assert.match(utilities['d-flow8'].metadata.reason, /direction="row" and gap="100"/);
  assert.match(utilities['d-stack8'].metadata.reason, /direction="column" and gap="100"/);
  // No exact stop: say so instead of promising an equivalent gap prop.
  assert.match(utilities['d-stack72'].metadata.reason, /direction="column" and review the gap manually/);
  assert.match(utilities['d-flow72'].metadata.reason, /direction="row" and review the gap manually/);
  assert.doesNotMatch(utilities['d-flow72'].metadata.reason, /equivalent gap prop/);
});

test('among d-fw, d-ff, d-fs and d-lh classes only those that set weight, size or line height get the typography notice', async () => {
  const outputs = await generateDocumentation(`
      .d-fw-bold { font-weight: var(--dt-font-weight-bold) !important; }
      .d-fs-200 { font-size: var(--dt-font-size-200) !important; }
      .d-lh-300 { line-height: var(--dt-font-line-height-300) !important; }
      .d-ff-mono { font-family: var(--dt-font-family-mono) !important; }
      .d-ff-row-wrap { flex-flow: row wrap !important; }
      .d-fw-wrap { flex-wrap: wrap !important; }
      .d-fs-italic { font-style: italic !important; }
      .d-fs-mixed { font-size: 1rem !important; color: red !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  for (const name of ['d-fw-bold', 'd-fs-200', 'd-lh-300']) {
    assert.equal(utilities[name].metadata.category, 'typography', name);
    assert.equal(utilities[name].metadata.discouraged, true, name);
    assert.ok(utilities[name].metadata.alternatives.includes('d-headline-*'), name);
  }
  // Font family, font style and flex classes share the prefixes but are not what the composed classes replace.
  for (const name of ['d-ff-mono', 'd-ff-row-wrap', 'd-fw-wrap', 'd-fs-italic', 'd-fs-mixed'])
    assert.equal(utilities[name].metadata, undefined, name);
});

test('legacy side spacing and inset replacements point at the logical twin when it exists', async () => {
  const outputs = await generateDocumentation(`
      .d-ml8, .d-ml-100, .d-mis-100 { margin-inline-start: var(--dt-spacing-100) !important; }
      .d-mrn8, .d-mr-n100, .d-mie-n100 { margin-inline-end: calc(var(--dt-spacing-100) * -1) !important; }
      .d-pl8, .d-pl-100, .d-pis-100 { padding-inline-start: var(--dt-spacing-100) !important; }
      .d-t8, .d-t-100, .d-ibs-100 { inset-block-start: var(--dt-spacing-100) !important; }
      .d-mt8, .d-mt-100 { margin-block-start: var(--dt-spacing-100) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  assert.deepEqual(utilities['d-ml8'].metadata.alternatives, ['d-mis-100']);
  assert.deepEqual(utilities['d-mrn8'].metadata.alternatives, ['d-mie-n100']);
  assert.deepEqual(utilities['d-pl8'].metadata.alternatives, ['d-pis-100']);
  assert.deepEqual(utilities['d-t8'].metadata.alternatives, ['d-ibs-100']);
  // No logical twin in the catalog: keep the physical replacement rather than name a missing class.
  assert.deepEqual(utilities['d-mt8'].metadata.alternatives, ['d-mt-100']);
  assert.equal(utilities['d-mis-100'].metadata, undefined);
  // The wording must not call a non-directional or physical-fallback replacement "logical".
  for (const name of ['d-ml8', 'd-mt8', 'd-pl8']) {
    assert.match(utilities[name].metadata.reason, /Use the corresponding token-stop class\./);
    assert.doesNotMatch(utilities[name].metadata.reason, /logical/);
  }
});

test('a class marked // @deprecated in the Less source is deprecated in lookup with its replacement', async () => {
  const { marked, unmatched } = lessDeprecations();
  assert.deepEqual(unmatched, [], 'put each // @deprecated note unindented, directly above an unindented rule of plain class selectors');
  assert.ok(marked.has('d-input--error') && marked.has('d-input--success'));
  // Replacements count only if the stylesheet has them: give the build every note's replacement that the
  // Less source defines, so a misspelled one is dropped and fails below.
  const lessClasses = new Set();
  (function read (folder) {
    for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, item.name);
      if (item.isDirectory()) read(file);
      else if (item.name.endsWith('.less')) {
        const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        for (const match of code.matchAll(/\.(d-[\w-]+)/g)) lessClasses.add(match[1]);
      }
    }
  })(path.resolve(__dirname, '../lib/build/less'));
  const replacements = [...marked.values()]
    .flatMap(metadata => metadata.alternatives)
    .filter(name => lessClasses.has(name));
  const names = new Set([...marked.keys(), ...replacements]);
  const outputs = await generateDocumentation([...names].map(name => `.${name} { color: red; }`).join('\n'));
  for (const name of marked.keys()) {
    assert.ok(outputs['dialtone-docs.json'][name], `${name}: lookup does not catalog this class, so a // @deprecated note on it has no effect`);
    const metadata = outputs['dialtone-docs.json'][name].metadata;
    assert.equal(metadata?.deprecated, true, name);
    assert.ok(metadata.alternatives.length > 0, `${name}: name an existing replacement class in its // @deprecated note`);
  }
  assert.deepEqual(outputs['dialtone-docs.json']['d-input--error'].metadata.alternatives, ['d-input--critical']);
});

test('a replacement a Less note names but the stylesheet lacks is dropped', async () => {
  const outputs = await generateDocumentation('.d-input--error { color: red; }');
  assert.deepEqual(outputs['dialtone-docs.json']['d-input--error'].metadata.alternatives, []);
});

test('a // @deprecated note inside another rule is reported, not read as its own rule', () => {
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'less-deprecated-'));
  try {
    fs.writeFileSync(path.join(folder, 'nested.less'), '.d-parent {\n  // @deprecated Use .d-new\n  .d-child { color: red; }\n}\n');
    const { marked, unmatched } = lessDeprecations(folder);
    assert.equal(marked.size, 0);
    assert.deepEqual(unmatched, ['nested.less:2']);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('success color classes point at the positive twin, except -inverted ones, which point at the mode directive', async () => {
  const outputs = await generateDocumentation(`
      .d-bc-success { border-color: var(--dt-color-border-success) !important; }
      .d-bc-positive { border-color: var(--dt-color-border-positive) !important; }
      .d-bc-success-inverted { border-color: var(--dt-color-border-success-inverted) !important; }
      .d-bc-positive-inverted { border-color: var(--dt-color-border-positive-inverted) !important; }
      .d-divide-success > * + * { border-color: var(--dt-color-border-success) !important; }
      .d-divide-positive > * + * { border-color: var(--dt-color-border-positive) !important; }
      .d-divide-success-subtle-inverted > * + * { border-color: var(--dt-color-border-success-subtle-inverted) !important; }
      .d-divide-positive-subtle-inverted > * + * { border-color: var(--dt-color-border-positive-subtle-inverted) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  assert.deepEqual(utilities['d-bc-success'].metadata.alternatives, ['d-bc-positive']);
  assert.deepEqual(utilities['d-divide-success'].metadata.alternatives, ['d-divide-positive']);
  // The color docs say to avoid -inverted classes, so none is offered as the replacement.
  for (const name of ['d-bc-success-inverted', 'd-divide-success-subtle-inverted']) {
    assert.equal(utilities[name].metadata.deprecated, true, name);
    assert.deepEqual(utilities[name].metadata.alternatives, [], name);
    assert.match(utilities[name].metadata.reason, /v-dt-mode:invert/, name);
    assert.match(utilities[name].metadata.docs, /mode-island/, name);
  }
});

test('a base color reason says the replacement is the closest class, or that there is no automatic mapping', async () => {
  const outputs = await generateDocumentation(`
      .d-fc-green-800 { color: var(--dt-color-green-800) !important; }
      .d-fc-green-500 { color: var(--dt-color-green-500) !important; }
      .d-fc-positive { color: var(--dt-color-foreground-positive) !important; }
      .d-fc-positive-strong { color: var(--dt-color-foreground-positive-strong) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  // green-800 has the same value as foreground-positive-strong (green-700 is positive); the earlier map was one stop off.
  assert.deepEqual(utilities['d-fc-green-800'].metadata.alternatives, ['d-fc-positive-strong']);
  assert.match(utilities['d-fc-green-800'].metadata.reason, /closest/);
  assert.doesNotMatch(utilities['d-fc-green-800'].metadata.reason, /exact/i);
  assert.deepEqual(utilities['d-fc-green-500'].metadata.alternatives, []);
  assert.match(utilities['d-fc-green-500'].metadata.reason, /no automatic mapping/i);
  assert.doesNotMatch(utilities['d-fc-green-500'].metadata.reason, /no exact semantic equivalent/i);
});

test('d-label--* stays findable as deprecated with a pointer to DtText and the typography guide', async () => {
  const outputs = await generateDocumentation(`
      .d-label--md { font: var(--dt-typography-label-md); }
      .d-label-base { font: var(--dt-typography-label-md); }
    `);
  const utilities = outputs['dialtone-docs.json'];
  const { metadata } = utilities['d-label--md'];
  assert.equal(metadata.deprecated, true);
  assert.deepEqual(metadata.alternatives, ['DtText']);
  assert.match(metadata.reason, /DtText/);
  assert.match(metadata.docs, /migration\/typography/);
  assert.equal(utilities['d-label-base'], undefined);
});

test('stylesheet classes of components that have no Vue file are excluded with their continuations', async () => {
  const outputs = await generateDocumentation(`
      .d-table { border-collapse: collapse; }
      .d-table__caption { text-align: start; }
      .d-table--striped { color: red; }
      .d-table--inverted { color: blue; }
      .d-toggle-group { display: flex; }
      .d-input-icon { position: absolute; }
      .d-list-item-separator { list-style: none; }
      .d-d-table { display: table !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  for (const name of ['d-table', 'd-table__caption', 'd-table--striped', 'd-table--inverted', 'd-toggle-group', 'd-input-icon', 'd-list-item-separator']) {
    assert.equal(utilities[name], undefined, name);
  }
  // The display utility only shares letters with the table component.
  assert.ok(utilities['d-d-table']);
});

test('physical direction classes name a logical class with the same declarations, and grid ones are left to the reader', async () => {
  const outputs = await generateDocumentation(`
      .d-mt-100, .d-mbs-100 { margin-block-start: var(--dt-spacing-100) !important; }
      .d-mr-n25, .d-mie-n25 { margin-inline-end: var(--dt-spacing-25-negative) !important; }
      .d-mb-auto, .d-mbe-auto { margin-block-end: auto !important; }
      .d-pl-unset, .d-pis-unset { padding-inline-start: unset !important; }
      .d-ta-start, .d-ta-left { text-align: start !important; }
      .d-ta-end, .d-ta-right { text-align: end !important; }
      .d-r-inline, .d-r-horizontal { resize: inline !important; }
      .d-r-block, .d-r-vertical { resize: block !important; }
      .d-ji-left { justify-items: left !important; }
      .d-js-right { justify-self: right !important; }
      .d-r-100, .d-iie-100 { inset-inline-end: var(--dt-spacing-100) !important; }
      .d-pt-200 { padding-block-start: var(--dt-spacing-200) !important; }
    `);
  const utilities = outputs['dialtone-docs.json'];
  for (const [physical, logical] of [
    ['d-mt-100', 'd-mbs-100'], ['d-mr-n25', 'd-mie-n25'], ['d-mb-auto', 'd-mbe-auto'], ['d-pl-unset', 'd-pis-unset'],
    ['d-ta-left', 'd-ta-start'], ['d-ta-right', 'd-ta-end'], ['d-r-horizontal', 'd-r-inline'], ['d-r-vertical', 'd-r-block'],
  ]) {
    assert.equal(utilities[physical].metadata.deprecated, true, physical);
    assert.deepEqual(utilities[physical].metadata.alternatives, [logical], physical);
    assert.deepEqual(utilities[logical].values, utilities[physical].values, physical);
    assert.equal(utilities[logical].metadata, undefined, logical);
  }
  for (const grid of ['d-ji-left', 'd-js-right']) {
    assert.equal(utilities[grid].metadata.deprecated, true, grid);
    assert.deepEqual(utilities[grid].metadata.alternatives, [], grid);
    assert.match(utilities[grid].metadata.reason, /by hand.*right-to-left/);
  }
  // Inset sides are not badged, and a side class with no logical twin in the catalog has nothing to name.
  for (const name of ['d-r-100', 'd-iie-100', 'd-pt-200']) assert.equal(utilities[name].metadata, undefined, name);
});

// Reads the built CSS: run `dialtone-css:build` first.
test('shell color tokens get classes named by group, and other shell tokens get none', () => {
  const tokenByClass = {};
  postcss.parse(fs.readFileSync(path.resolve(__dirname, '../lib/dist/dialtone.css'), 'utf8')).walkRules(/^\.d-[\w-]*shell-[\w-]*(?!:|[\w-])/, rule => {
    tokenByClass[rule.selectors[0].split(' ')[0]] = /var\((--dt-[\w-]+)\)/.exec(rule.first.value)[1];
  });
  for (const [className, token] of [
    ['.d-fc-shell-primary', '--dt-shell-color-foreground-primary'],
    ['.d-bgc-shell-default', '--dt-shell-color-surface-default'],
    ['.d-bc-shell-subtle', '--dt-shell-color-border-subtle'],
    ['.d-divide-shell-subtle', '--dt-shell-color-border-subtle'],
    ['.d-fc-shell-action-primary', '--dt-shell-action-color-foreground-primary-default'],
    ['.d-fc-shell-action-primary-strong', '--dt-shell-action-color-foreground-primary-strong'],
    ['.d-bgc-shell-action-muted', '--dt-shell-action-color-background-muted-default'],
    ['.d-bgc-shell-action-muted-selected', '--dt-shell-action-color-background-muted-selected'],
    ['.d-fc-shell-mention-primary', '--dt-shell-mention-color-foreground-primary'],
    ['.d-bgc-shell-mention-primary', '--dt-shell-mention-color-surface-primary'],
  ]) {
    assert.equal(tokenByClass[className], token, className);
  }
  assert.deepEqual(Object.values(tokenByClass).filter(token => /^--dt-shell-(base|logo|presence)-/.test(token)), []);
});

// Reads the built files: run `dialtone-css:build` first.
test('a shell action color changes on hover and press in one class, between the plain and selected classes', () => {
  const rules = [];
  postcss.parse(fs.readFileSync(path.resolve(__dirname, '../lib/dist/dialtone.css'), 'utf8')).walkRules(/^\.d-(fc|bgc)-shell-/, rule => {
    const { value, important } = rule.first;
    rules.push({ selector: rule.selectors[0], token: /var\((--dt-[\w-]+)\)/.exec(value)[1], important });
  });
  const docs = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../lib/dist/dialtone-docs.json'), 'utf8'));
  const enabled = ':not(:disabled, [aria-disabled="true"])';

  for (const [className, plain, prop, token] of [
    ['d-bgc-shell-action-primary', 'd-bgc-shell-default', 'background-color', '--dt-shell-action-color-background-primary'],
    ['d-bgc-shell-action-secondary', 'd-bgc-shell-default', 'background-color', '--dt-shell-action-color-background-secondary'],
    ['d-bgc-shell-action-muted', 'd-bgc-shell-default', 'background-color', '--dt-shell-action-color-background-muted'],
    ['d-fc-shell-action-muted', 'd-fc-shell-primary', 'color', '--dt-shell-action-color-foreground-muted'],
  ]) {
    const expected = [
      { selector: `.${className}`, token: `${token}-default`, important: true },
      { selector: `.${className}:where(:hover${enabled})`, token: `${token}-hover`, important: true },
      { selector: `.${className}:where(:active${enabled})`, token: `${token}-active`, important: true },
      { selector: `.${className}-selected`, token: `${token}-selected`, important: true },
    ];
    const order = [`.${plain}`, ...expected.map(({ selector }) => selector)];
    assert.deepEqual(rules.filter(({ selector }) => order.slice(1).includes(selector)), expected);
    assert.deepEqual(rules.map(({ selector }) => selector).filter(selector => order.includes(selector)), order);
    assert.deepEqual(docs[className].values.map(value => value.prop), [prop, `:hover ${prop}`, `:active ${prop}`]);
  }
});

// Reads the built file: run `dialtone-css:build` first.
test('lookup data carries auto-fit and auto-fill grid columns that cannot overflow', () => {
  const docs = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../lib/dist/dialtone-docs.json'), 'utf8'));
  for (const mode of ['fit', 'fill']) {
    const name = `d-g-cols-${mode}-400`;
    assert.deepEqual(docs[name]?.values.map(({ prop, value }) => [prop, value]), [
      ['grid-template-columns', `repeat(auto-${mode}, minmax(min(100%, var(--dt-layout-400)), 1fr)) !important`],
    ]);
    assert.equal(docs[name].metadata, undefined);
  }
});
