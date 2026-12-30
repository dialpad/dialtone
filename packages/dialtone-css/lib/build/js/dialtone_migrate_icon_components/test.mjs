import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { iconSource } from './icon_source.mjs';
import { transformContent } from './index.mjs';

const ICONS = '@dialpad/dialtone-icons/vue';

function write (root, file, text) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, typeof text === 'string' ? text : JSON.stringify(text));
  return full;
}

function exportName (name) {
  return `dt-icon-${name}`.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join('');
}

function iconsPackage (root, dir, { version = '5.6.2', names = ['close', 'bell', 'arrow-up'], entry = 'vue' } = {}) {
  const barrel = './vue/dist/dialtone-icons.js';
  write(root, `${dir}/package.json`, { version, exports: { [`./${entry}`]: { import: barrel } } });
  write(root, `${dir}/dist/icons.js`, `export default ${JSON.stringify(names)}`);
  write(root, `${dir}/vue/dist/dialtone-icons.js`,
    `export { ${names.map((name, i) => `i${i} as ${exportName(name)}`).join(', ')} };`);
}

function dialtonePackage (root, dir, { entry = 'vue' } = {}) {
  write(root, `${dir}/package.json`, {
    version: '10.23.0',
    exports: {
      './vue': { import: './dist/vue3/dialtone-vue.js' },
      [`./icons/${entry}`]: { import: './dist/icons/index.mjs' },
    },
  });
  write(root, `${dir}/dist/icons/index.mjs`, `// Re-exports the icons package.\nexport * from '${ICONS}';\n`);
}

/** An app with the bundle and the icons package installed side by side. */
function makeApp (t, { dependencies = { '@dialpad/dialtone': '^10', '@dialpad/dialtone-icons': '^5' }, install = true } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'icon-components-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  write(root, 'package.json', { name: 'app', dependencies });
  if (install) {
    dialtonePackage(root, 'node_modules/@dialpad/dialtone');
    iconsPackage(root, 'node_modules/@dialpad/dialtone-icons');
  }
  return root;
}

const source = (root, content = '', specifier = '@dialpad/dialtone/vue') =>
  iconSource(path.join(root, 'src/App.vue'), specifier, content);

test('a declared icons package is imported directly, with its names', t => {
  const found = source(makeApp(t));
  assert.equal(found.specifier, ICONS);
  assert.equal(found.version, '5.6.2');
  assert.equal(found.has('arrow-up'), true);
  assert.equal(found.has('arrow-sideways'), false);
});

test('a name the barrel does not export is not there', t => {
  const root = makeApp(t);
  write(root, 'node_modules/@dialpad/dialtone-icons/dist/icons.js', 'export default ["close","ghost"]');
  assert.equal(source(root).has('ghost'), false);
});

test('a hoisted icons package the app does not declare is reached through the bundle', t => {
  const found = source(makeApp(t, { dependencies: { '@dialpad/dialtone': '^10' } }));
  assert.equal(found.specifier, '@dialpad/dialtone/icons/vue');
});

test('pnpm symlinks are compared by real path', t => {
  const root = makeApp(t, { install: false });
  iconsPackage(root, 'store/icons/node_modules/@dialpad/dialtone-icons');
  dialtonePackage(root, 'store/dt/node_modules/@dialpad/dialtone');
  const link = (from, to) => {
    fs.mkdirSync(path.dirname(path.join(root, from)), { recursive: true });
    fs.symlinkSync(path.join(root, to), path.join(root, from));
  };
  link('store/dt/node_modules/@dialpad/dialtone-icons', 'store/icons/node_modules/@dialpad/dialtone-icons');
  link('node_modules/@dialpad/dialtone', 'store/dt/node_modules/@dialpad/dialtone');
  link('node_modules/@dialpad/dialtone-icons', 'store/icons/node_modules/@dialpad/dialtone-icons');
  assert.equal(source(root).specifier, ICONS);
});

test('DtIcon\'s copy is the one beside the real package, not the hoisted one', t => {
  const root = makeApp(t, { install: false });
  dialtonePackage(root, 'store/dt/node_modules/@dialpad/dialtone');
  iconsPackage(root, 'store/dt/node_modules/@dialpad/dialtone-icons');
  iconsPackage(root, 'node_modules/@dialpad/dialtone-icons', { version: '5.0.0' });
  fs.symlinkSync(path.join(root, 'store/dt/node_modules/@dialpad/dialtone'), path.join(root, 'node_modules/@dialpad/dialtone'));
  const found = source(root);
  assert.equal(found.specifier, '@dialpad/dialtone/icons/vue');
  assert.equal(found.version, '5.6.2');
});

test('a package.json above the app declares nothing for it unless it is a workspace root', t => {
  const root = makeApp(t, { dependencies: { '@dialpad/dialtone-icons': '^5' } });
  write(root, 'web/package.json', { dependencies: { '@dialpad/dialtone': '^10' } });
  const found = () => iconSource(path.join(root, 'web/src/App.vue'), '@dialpad/dialtone/vue', '').specifier;
  assert.equal(found(), '@dialpad/dialtone/icons/vue');
  write(root, 'pnpm-workspace.yaml', 'packages: [web]\n');
  assert.equal(found(), ICONS);
});

test('a bundle that copies the icons is another copy', t => {
  const root = makeApp(t, { dependencies: { '@dialpad/dialtone': '^10' } });
  write(root, 'node_modules/@dialpad/dialtone/dist/icons/index.mjs', 'export const DtIconClose = {};\n');
  assert.match(source(root).problem, /no import path/);
});

test('when the declared copy differs from DtIcon\'s, the bundle path reaches the same one', t => {
  const root = makeApp(t);
  iconsPackage(root, 'node_modules/@dialpad/dialtone/node_modules/@dialpad/dialtone-icons', { version: '5.0.0' });
  const found = source(root);
  assert.equal(found.specifier, '@dialpad/dialtone/icons/vue');
  assert.equal(found.version, '5.0.0');
});

test('two copies with no bundle path are a problem naming both versions', t => {
  const root = makeApp(t, { dependencies: { '@dialpad/dialtone-vue': '^3', '@dialpad/dialtone-icons': '^5' } });
  write(root, 'node_modules/@dialpad/dialtone-vue/package.json', { version: '3.0.0', exports: { '.': './index.js' } });
  iconsPackage(root, 'node_modules/@dialpad/dialtone-vue/node_modules/@dialpad/dialtone-icons', { version: '4.57.0' });
  assert.match(source(root, '', '@dialpad/dialtone-vue').problem, /4\.57\.0.*5\.6\.2/);
});

test('an icons package with only /vue3 asks for an upgrade', t => {
  const root = makeApp(t, { install: false });
  dialtonePackage(root, 'node_modules/@dialpad/dialtone', { entry: 'vue3' });
  iconsPackage(root, 'node_modules/@dialpad/dialtone-icons', { version: '4.52.0', entry: 'vue3' });
  const found = source(root);
  assert.match(found.problem, /4\.52\.0.*no \/vue/);
  assert.match(found.action, /Upgrade/);
});

test('nothing installed is a problem', t => {
  assert.match(source(makeApp(t, { install: false })).problem, /installed/);
});

test('the DtIcon import picks which Dialtone package is read', t => {
  const root = makeApp(t, { dependencies: { '@dialpad/dialtone': '^9', '@dialpad/dialtone-next': 'npm:@dialpad/dialtone@^10' } });
  dialtonePackage(root, 'node_modules/@dialpad/dialtone-next');
  iconsPackage(root, 'node_modules/@dialpad/dialtone-next/node_modules/@dialpad/dialtone-icons', { version: '5.7.0' });
  const found = source(root, '', '@dialpad/dialtone-next/vue');
  assert.equal(found.specifier, '@dialpad/dialtone-next/icons/vue');
  assert.equal(found.version, '5.7.0');
});

test('a path the app already imports icon components from wins', t => {
  const root = makeApp(t);
  write(root, 'src/Other.vue', '<script setup>\nimport { DtIconBell } from \'@dialpad/dialtone/icons/vue\';\n</script>\n');
  assert.equal(source(root).specifier, '@dialpad/dialtone/icons/vue');
});

// ── transformContent ─────────────────────────────────────────────────────────

const BUNDLE = '@dialpad/dialtone/vue';
const IMPORT = `import { DtIcon } from '${BUNDLE}';`;
const icons = names => `import { ${names} } from '${ICONS}';`;

const setup = (template, script = IMPORT) => `<template>
${template}
</template>

<script setup>
${script}
</script>
`;

const options = (template, script) => `<template>
${template}
</template>

<script>
${script}
</script>
`;

const migrate = (t, content, extra = {}) => {
  const root = makeApp(t);
  return transformContent(content, { filePath: path.join(root, 'src/App.vue'), ...extra });
};

// Converts to exactly `expected`, and a second run has nothing left to do.
function converts (t, input, expected, count) {
  const result = migrate(t, input);
  assert.equal(result.transformed, expected);
  assert.equal(result.count, count);
  assert.deepEqual(result.diagnostics, []);
  const again = migrate(t, result.transformed);
  assert.equal(again.transformed, expected);
  assert.equal(again.count, 0);
  assert.deepEqual(again.diagnostics, []);
}

// Byte for byte, and listed with a reason matching `reason`, on both runs.
function leaves (t, input, reason, expected = input) {
  const result = migrate(t, input);
  assert.equal(result.transformed, expected);
  assert.match(result.diagnostics.map(found => found.reason).join('\n'), reason);
  const again = migrate(t, result.transformed);
  assert.equal(again.transformed, expected);
  assert.deepEqual(again.diagnostics.map(found => found.reason), result.diagnostics.map(found => found.reason));
}

test('a kebab tag becomes the icon component, and the DtIcon import goes', t => {
  converts(t,
    setup('  <dt-icon name="close" size="200" class="d-mie-50" @click="shut" />'),
    setup('  <dt-icon-close size="200" class="d-mie-50" @click="shut" />', icons('DtIconClose')),
    1);
});

test('PascalCase, paired tags, a multi-line name and repeats', t => {
  converts(t,
    setup(`  <DtIcon
    name="bell"
    :size="100"
  ></DtIcon>
  <DtIcon name="close">x</DtIcon>
  <DtIcon name="close" />`),
    setup(`  <DtIconBell
    :size="100"
  ></DtIconBell>
  <DtIconClose>x</DtIconClose>
  <DtIconClose />`, icons('DtIconBell, DtIconClose')),
    3);
});

test('an existing import from the same specifier is merged into, and one already imported is reused', t => {
  converts(t,
    setup('  <dt-icon name="close" />\n  <dt-icon name="bell" v-if="a" />\n  <dt-icon name="arrow-up" v-else />',
      `import { DtButton, DtIcon } from '${BUNDLE}';\nimport {\n  DtIconClose,\n} from '${ICONS}';`),
    setup('  <dt-icon-close />\n  <dt-icon-bell v-if="a" />\n  <dt-icon-arrow-up v-else />',
      `import { DtButton } from '${BUNDLE}';\nimport {\n  DtIconClose,\n  DtIconArrowUp,\n  DtIconBell,\n} from '${ICONS}';`),
    3);
});

test('the Options API registers the component in place of DtIcon', t => {
  converts(t,
    options('  <dt-icon name="close" />', `${IMPORT}

export default {
  components: { DtIcon },
};`),
    options('  <dt-icon-close />', `${icons('DtIconClose')}

export default {
  components: { DtIconClose },
};`),
    1);
});

test('the Options API keeps a multi-line components list, and DtIcon while it is still needed', t => {
  const input = options('  <dt-icon name="close" />\n  <dt-icon :name="other" />', `${IMPORT}

export default defineComponent({
  components: {
    DtIcon,
  },
});`);
  leaves(t, input, /bound/, options('  <dt-icon-close />\n  <dt-icon :name="other" />', `${IMPORT}
${icons('DtIconClose')}

export default defineComponent({
  components: {
    DtIcon,
    DtIconClose,
  },
});`));
});

test('CRLF files keep their line endings', t => {
  const input = setup('  <dt-icon name="close" />').replaceAll('\n', '\r\n');
  converts(t, input, setup('  <dt-icon-close />', icons('DtIconClose')).replaceAll('\n', '\r\n'), 1);
});

test('a tag that is left keeps the DtIcon import', t => {
  leaves(t,
    setup('  <dt-icon name="close" />\n  <dt-icon :name="other" />'),
    /bound/,
    setup('  <dt-icon-close />\n  <dt-icon :name="other" />', `${IMPORT}\n${icons('DtIconClose')}`));
});

for (const [label, extra] of [
  ['a quoted tag name', '  <component :is="\'dt-icon\'" name="close" />'],
  ['a comment mention', '  <!-- <dt-icon name="bell" /> -->'],
]) {
  test(`${label} keeps the DtIcon import`, t => {
    leaves(t,
      setup(`  <dt-icon name="close" />\n${extra}`),
      /DtIcon|comment/,
      setup(`  <dt-icon-close />\n${extra}`, `${IMPORT}\n${icons('DtIconClose')}`));
  });
}

test('an Options API <component :is> that could name DtIcon keeps it', t => {
  const script = `${IMPORT}
export default {
  components: { DtIcon },
};`;
  leaves(t,
    options('  <dt-icon name="close" />\n  <component :is="kind" />', script),
    /component/,
    options('  <dt-icon-close />\n  <component :is="kind" />', `${IMPORT}
${icons('DtIconClose')}
export default {
  components: { DtIcon, DtIconClose },
};`));
});

for (const [label, input, reason] of [
  ['an app\'s own dt-icon registration', options('  <dt-icon name="close" />',
    `${IMPORT}\nimport Local from './Local.vue';\nexport default {\n  components: { DtIcon, 'dt-icon': Local },\n};`), /registers its own/],
  ['a spread in components', options('  <dt-icon name="close" />',
    `${IMPORT}\nexport default {\n  components: { DtIcon, ...shared },\n};`), /spread/],
  ['an Options API file without a components literal', options('  <dt-icon name="close" />',
    `${IMPORT}\nexport default { data: () => ({}) };`), /components/],
  ['a globally registered icon component already in use', setup('  <dt-icon name="close" />\n  <dt-icon-close />'), /global/],
  ['a local binding with the component\'s name', setup('  <dt-icon name="close" />',
    `${IMPORT}\nimport DtIconClose from './Mine.vue';`), /already/],
  ['a textarea', setup('  <textarea><dt-icon name="close" /></textarea>'), /textarea/],
  ['v-pre', setup('  <template v-pre><dt-icon name="close" /></template>'), /v-pre/],
  ['a dynamic argument', setup('  <dt-icon name="close" :[field]="x" />'), /dynamic/],
  ['object v-bind', setup('  <dt-icon name="close" v-bind="$attrs" />'), /v-bind/],
  ['a bound literal name', setup('  <dt-icon :name="\'close\'" />'), /bound/],
  ['no name', setup('  <dt-icon size="200" />'), /no name/],
  ['an unknown name', setup('  <dt-icon name="closed" />'), /closed.*5\.6\.2/],
  ['no Dialtone import', setup('  <dt-icon name="close" />', ''), /no DtIcon import/],
  ['an aliased import', setup('  <dt-icon name="close" />', `import { DtIcon as Glyph } from '${BUNDLE}';`), /alias/],
  ['another package\'s DtIcon', setup('  <dt-icon name="close" />', 'import { DtIcon } from \'other-ui/vue\';'), /no DtIcon import/],
  ['a DtIcon from another Dialtone entry', setup('  <dt-icon name="close" />',
    'import { DtIcon } from \'@dialpad/dialtone/composables\';'), /no DtIcon import/],
  ['an aliased import used only from script', setup('  <p />',
    `import { DtIcon as Glyph } from '${BUNDLE}';\nconst render = () => h(Glyph);`), /alias/],
  ['v-pre on the tag', setup('  <dt-icon v-pre name="close" />'), /v-pre/],
  ['a tag outside the template', `${setup('  <p />')}<docs><dt-icon name="close" /></docs>\n`, /outside the template/],
  ['a repeated name', setup('  <dt-icon name="close" name="bell" />'), /more than one name/],
  ['a tag whose attributes can\'t be read', setup('  <dt-icon name="close" title="x />'), /couldn't read/],
  ['a $refs lookup by variable', setup('  <dt-icon ref="glyph" name="close" />\n  <p>{{ $refs[which].name }}</p>'), /ref/],
  ['a kebab registration of the icon component\'s name', options('  <dt-icon name="close" />',
    `${IMPORT}\nimport Local from './Local.vue';\nexport default {\n  components: { DtIcon, 'dt-icon-close': Local },\n};`), /already registered/],
  ['DtIcon imported but not registered', options('  <dt-icon name="close" />',
    `${IMPORT}\nexport default { components: { DtButton } };`), /not registered/],
  ['an import of the name that can\'t be confirmed', setup('  <dt-icon name="close" />',
    `${IMPORT}\nconst example = \`\nimport DtIconClose from './Old.vue';\n\`;`), /couldn't confirm/],
  ['a pug template', `<template lang="pug">\ndt-icon(name="close")\n</template>\n<script setup>\n${IMPORT}\n</script>\n`, /pug/],
  ['a tag in a script string', setup('  <p />', `${IMPORT}\nconst example = '<dt-icon name="close" />';`), /script/],
  // Vue resolves a component's own `name` before its registrations, so this would render itself.
  ['a component named like the icon component', options('  <dt-icon name="close" />',
    `${IMPORT}\nexport default {\n  name: 'DtIconClose',\n  components: { DtIcon },\n};`), /own name/],
  ['a computed registration', options('  <dt-icon name="close" />',
    `${IMPORT}\nexport default {\n  components: { DtIcon, [tag]: Local },\n};`), /computed/],
  ['a script sample quoted in an attribute', setup(
    `  <Sample code="<script setup>\n${IMPORT}\n</script>" />\n  <dt-icon name="close" />`,
    'import DtIcon from \'./Local.vue\';'), /quoted/],
]) {
  test(`${label} is left and listed`, t => leaves(t, input, reason));
}

test('an npm alias of Dialtone is read as Dialtone', t => {
  const root = makeApp(t, { dependencies: { '@dialpad/dialtone-icons': '^5', dt10: 'npm:@dialpad/dialtone@^10' } });
  dialtonePackage(root, 'node_modules/dt10');
  const input = setup('  <dt-icon name="close" />', 'import { DtIcon } from \'dt10/vue\';');
  const result = transformContent(input, { filePath: path.join(root, 'src/App.vue') });
  assert.equal(result.transformed, setup('  <dt-icon-close />', icons('DtIconClose')));
});

test('an icon component already imported and registered is not added again', t => {
  converts(t,
    options('  <dt-icon name="close" />',
      `${IMPORT}\n${icons('DtIconClose')}\nexport default {\n  components: { DtIcon, DtIconClose },\n};`),
    options('  <dt-icon-close />', `${icons('DtIconClose')}\nexport default {\n  components: { DtIconClose },\n};`),
    1);
});

test('a file whose icons can\'t be reached is left and listed', t => {
  const input = setup('  <dt-icon name="close" />');
  const root = makeApp(t, { install: false });
  const result = transformContent(input, { filePath: path.join(root, 'src/App.vue') });
  assert.equal(result.transformed, input);
  assert.match(result.diagnostics[0].reason, /installed/);
});

test('h(DtIcon) and <component :is="DtIcon"> are listed', t => {
  leaves(t, setup('  <component :is="DtIcon" name="close" />'), /still used/);
  leaves(t, setup('  <p />', `${IMPORT}\nconst render = () => h(DtIcon, { name: 'close' });`), /still used/);
});

test('a type-only import is not merged into', t => {
  const script = `${IMPORT}\nimport type { DtIconBell } from '${ICONS}';\nimport { type DtIconProps } from './types';`;
  converts(t,
    setup('  <dt-icon name="close" />', script),
    setup('  <dt-icon-close />', `${icons('DtIconClose')}\nimport type { DtIconBell } from '${ICONS}';\nimport { type DtIconProps } from './types';`),
    1);
});

const REF = '  <dt-icon ref="glyph" name="close" />';
const CONVERTED_REF = '  <dt-icon-close ref="glyph" />';

for (const [label, script] of [
  ['unread', 'const glyph = ref(null);'],
  ['read only through $el', 'const glyph = ref(null);\nconst width = () => glyph.value?.$el.clientWidth;'],
  ['read through useTemplateRef().value.$el', 'const el = useTemplateRef(\'glyph\');\nconst node = () => el.value.$el;'],
]) {
  test(`a ref that is ${label} carries over`, t => {
    converts(t,
      setup(REF, `${IMPORT}\n${script}`),
      setup(CONVERTED_REF, `${icons('DtIconClose')}\n${script}`),
      1);
  });
}

for (const [label, template, script, reason = /used for more than its \$el/] of [
  ['read for .name', REF, 'const glyph = ref(null);\nconst name = () => glyph.value.name;'],
  ['read through useTemplateRef for .name', REF, 'const el = useTemplateRef(\'glyph\');\nconst name = () => el.value.name;'],
  ['read in the template', `${REF}\n  <p>{{ $refs.glyph.name }}</p>`, ''],
  ['a callback', '  <dt-icon :ref="keep" name="close" />', 'const keep = () => {};', /bound ref/],
]) {
  test(`a ref ${label} is left and listed`, t => {
    leaves(t, setup(template, `${IMPORT}\n${script}`), reason);
  });
}

test('--no-import writes nothing and lists the file', t => {
  const input = setup('  <dt-icon name="close" />');
  const result = migrate(t, input, { noImport: true });
  assert.equal(result.transformed, input);
  assert.equal(result.count, 0);
  assert.match(result.diagnostics[0].reason, /--no-import/);
});

test('a script file that imports DtIcon gets one diagnostic', t => {
  const root = makeApp(t);
  const content = `${IMPORT}\nexport const a = () => h(DtIcon, { name: 'close' });\nexport const b = () => h(DtIcon);\n`;
  const result = transformContent(content, { filePath: path.join(root, 'src/a.stories.ts') });
  assert.equal(result.transformed, content);
  assert.equal(result.diagnostics.length, 1);
  assert.equal(result.diagnostics[0].line, 1);
});

// ── Shapes that must not be rewritten ────────────────────────────────────────

const CLOSE = '  <dt-icon name="close" />';
const lines = result => result.diagnostics.map(found => found.line);

test('an import written in a template literal or a commented-out script is neither edited nor evidence', t => {
  const sample = `const example = \`\nimport { DtIconBell } from '${ICONS}';\n\`;`;
  converts(t,
    setup(CLOSE, `${IMPORT}\n${sample}`),
    setup('  <dt-icon-close />', `${icons('DtIconClose')}\n${sample}`),
    1);
  const old = `<!--\n<script setup>\n${IMPORT}\n</script>\n-->\n`;
  // The mention in the comment keeps the real import.
  leaves(t, old + setup(CLOSE), /still used/, old + setup('  <dt-icon-close />', `${IMPORT}\n${icons('DtIconClose')}`));
});

test('DtIcon registered in a plain script beside <script setup> leaves the file', t => {
  const plain = `<script>\n${IMPORT}\nexport default { components: { DtIcon } };\n</script>\n`;
  const after = '<script setup>\nconst a = 1;\n</script>\n';
  const template = `<template>\n${CLOSE}\n</template>\n`;
  leaves(t, plain + after + template, /both/);
  leaves(t, after + plain + template, /both/);
});

for (const [label, input] of [
  ['the DtIcon import clause', setup(CLOSE, `import { DtIcon, /* keep me */ DtButton } from '${BUNDLE}';`)],
  ['an icon import clause', setup(CLOSE, `${IMPORT}\nimport {\n  DtIconBell, // bell\n} from '${ICONS}';`)],
  ['the components list', options(CLOSE,
    `${IMPORT}\nexport default {\n  components: {\n    DtIcon /* old */,\n    DtButton,\n  },\n};`)],
]) {
  test(`a comment inside ${label} leaves the file`, t => leaves(t, input, /comment/));
}

for (const [label, script] of [
  ['another icon under its name', `import { DtIconBell as DtIconClose } from '${ICONS}';`],
  ['a default import of its name', `import DtIconClose from '${ICONS}/bell.vue';`],
  ['its name from another package', 'import { DtIconClose } from \'other-icons\';'],
  ['its camelCase name', 'import dtIconClose from \'./Mine.vue\';'],
  ['dtIcon, which Vue reads for <dt-icon>', 'import dtIcon from \'./Mine.vue\';'],
]) {
  test(`a local binding of ${label} leaves the file`, t => {
    leaves(t, setup(CLOSE, `${IMPORT}\n${script}`), /already/);
  });
}

test('an icon component imported from another installed copy leaves the file', t => {
  const root = makeApp(t);
  iconsPackage(root, 'node_modules/@dialpad/dialtone/node_modules/@dialpad/dialtone-icons', { version: '5.0.0' });
  const input = setup(CLOSE, `${IMPORT}\n${icons('DtIconClose')}`);
  const result = transformContent(input, { filePath: path.join(root, 'src/App.vue') });
  assert.equal(result.transformed, input);
  assert.match(result.diagnostics[0].reason, /already/);
});

for (const [label, script] of [
  ['a barrel re-export', `export { DtIcon } from '${BUNDLE}';`],
  ['a namespace import', `import * as Dt from '${BUNDLE}';\nexport const a = () => h(Dt.DtIcon);`],
  ['a dynamic import', `export const load = async () => (await import('${BUNDLE}')).DtIcon;`],
  ['the standalone /lib/icon entry', 'import { DtIcon } from \'@dialpad/dialtone-vue/lib/icon\';'],
  ['an import behind a BOM', `\uFEFF${IMPORT}`],
]) {
  test(`a script file with ${label} is listed`, t => {
    const content = `${script}\n`;
    const result = transformContent(content, { filePath: path.join(makeApp(t), 'src/a.ts') });
    assert.equal(result.transformed, content);
    assert.deepEqual(lines(result), [label === 'a namespace import' ? 2 : 1]);
  });
}

test('a .vue file that reaches DtIcon only through <component :is> is listed', t => {
  leaves(t, setup('  <component :is="DtIcon" />', 'import { DtIcon } from \'./barrel\';'), /component/);
  leaves(t, setup('  <component :is="\'dt-icon\'" />', ''), /component/);
});

test('<dtIcon> keeps the import and is listed', t => {
  const extra = '  <dtIcon name="bell" />';
  leaves(t, setup(`${CLOSE}\n${extra}`), /still used/,
    setup(`  <dt-icon-close />\n${extra}`, `${IMPORT}\n${icons('DtIconClose')}`));
  leaves(t, setup(extra, ''), /no DtIcon import/);
});

test('is="vue:dt-icon" keeps the import and is listed', t => {
  const extra = '  <i is="vue:dt-icon" name="bell" />';
  leaves(t, setup(`${CLOSE}\n${extra}`), /still used/,
    setup(`  <dt-icon-close />\n${extra}`, `${IMPORT}\n${icons('DtIconClose')}`));
});

test('<Component :is> keeps the registration', t => {
  const input = options(`${CLOSE}\n  <Component :is="kind" />`, `${IMPORT}\nexport default {\n  components: { DtIcon },\n};`);
  assert.match(migrate(t, input).transformed, /components: \{ DtIcon, DtIconClose \}/);
});

for (const shorthand of [':glyph', 'v-bind:glyph', ':glyph.prop']) {
  test(`a ref forwarded by ${shorthand} is left and listed`, t => {
    leaves(t, setup(`${REF}\n  <Inspector ${shorthand} />`, `${IMPORT}\nconst glyph = ref(null);`), /more than its \$el/);
  });
}

for (const [label, template, extra] of [
  ['--no-import', `${CLOSE}\n${CLOSE}`, { noImport: true }],
  ['a file-wide reason', `${CLOSE}\n  <dt-icon name="bell" />`, {}],
]) {
  test(`${label} is listed once for each tag`, t => {
    const script = extra.noImport ? IMPORT : `${IMPORT}\nimport dtIcon from './Mine.vue';`;
    assert.deepEqual(lines(migrate(t, setup(template, script), extra)), [2, 3]);
  });
}

test('a commented-out icon import does not choose the path', t => {
  const root = makeApp(t);
  write(root, 'src/Other.ts', '// import { DtIconBell } from \'@dialpad/dialtone/icons/vue\';\n' +
    'const s = `\nimport { DtIconBell } from \'@dialpad/dialtone/icons/vue\';\n`;\n');
  assert.equal(source(root).specifier, ICONS);
});

// ── CLI ──────────────────────────────────────────────────────────────────────

const MASTER = fileURLToPath(new URL('../dialtone_migrate/index.mjs', import.meta.url));

function appWithFiles (t) {
  const root = makeApp(t);
  write(root, 'src/App.vue', setup('  <dt-icon name="close" />'));
  write(root, 'src/a.stories.ts', `${IMPORT}\nexport const a = () => h(DtIcon);\n`);
  write(root, 'src/example.ts', 'export const example = \'<dt-icon name="close" />\';\n');
  return root;
}

const run = (root, ...args) => execFileSync(process.execPath, [MASTER, '--cwd', root, ...args], { encoding: 'utf8' });
const app = root => fs.readFileSync(path.join(root, 'src/App.vue'), 'utf8');

test('--only icon-components converts through the master tool, and --dry-run writes nothing', t => {
  const root = appWithFiles(t);
  const before = app(root);
  const dry = run(root, '--only', 'icon-components', '--dry-run', '--yes');
  assert.match(dry, /1 tag\(s\) to convert in 1 file\(s\), 1 left/);
  assert.equal(app(root), before);
  const applied = run(root, '--only', 'icon-components', '--yes');
  assert.match(app(root), /<dt-icon-close \/>/);
  assert.match(applied, /a\.stories\.ts:1:1: /);
  assert.match(run(root, '--only', 'icon-components', '--yes'), /a\.stories\.ts:1:1: /);
});

test('build output, git-ignored files and nested repositories are not touched', t => {
  const root = appWithFiles(t);
  execFileSync('git', ['init', '-q'], { cwd: root });
  write(root, '.gitignore', 'generated/\n');
  write(root, 'nested/.git/HEAD', 'ref: refs/heads/main\n');
  const tag = setup('  <dt-icon name="close" />');
  const skipped = ['dist/A.vue', 'generated/A.vue', 'nested/A.vue'];
  for (const file of skipped) write(root, file, tag);
  run(root, '--only', 'icon-components', '--yes');
  assert.match(app(root), /<dt-icon-close \/>/);
  for (const file of skipped) assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), tag, file);
});

test('--dry-run names each file it would change, and module files are listed', t => {
  const root = appWithFiles(t);
  write(root, 'src/b.mjs', `${IMPORT}\nexport const a = () => h(DtIcon);\n`);
  const dry = run(root, '--only', 'icon-components', '--dry-run', '--yes');
  assert.match(dry, /Would change src[/\\]App\.vue/);
  assert.match(dry, /src[/\\]b\.mjs:1:1: /);
});

test('a file saved while the prompt waits is not overwritten', async t => {
  const root = appWithFiles(t);
  const script = fileURLToPath(new URL('./index.mjs', import.meta.url));
  const child = spawn(process.execPath, [script, '--cwd', root]);
  const edited = `${setup(CLOSE)}<!-- saved meanwhile -->\n`;
  let output = '';
  child.stdout.on('data', chunk => {
    output += chunk;
    if (!output.includes('(y/N)') || child.stdin.writableEnded) return;
    write(root, 'src/App.vue', edited);
    child.stdin.end('y\n');
  });
  await once(child, 'close');
  assert.equal(app(root), edited);
  assert.match(output, /App\.vue: changed/);
});

test('the master tool says it ignores --package here, and the help says which flags apply', t => {
  const root = appWithFiles(t);
  assert.match(run(root, '--only', 'icon-components', '--package', 'x', '--dry-run'), /icon-components ignores --package/);
  const help = run(root, '--help');
  assert.match(help, /--package <path>[\s\S]*flex-to-stack, typography/);
  assert.match(help, /--no-import /);
});

test('--all does not select icon-components', t => {
  const root = appWithFiles(t);
  assert.doesNotMatch(run(root, '--all', '--dry-run'), /DtIcon to Icon Components/);
});

test('the health check counts real uses, not a tag quoted in a script', t => {
  const report = run(appWithFiles(t), '--health-check');
  assert.match(report, /DtIcon to Icon Components \(icon-components\)\n.*\n.*2 pattern match\(es\) in 2 file\(s\)/);
});
