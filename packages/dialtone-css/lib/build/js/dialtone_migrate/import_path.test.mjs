import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { detectImportPath, importsComponent, planImport } from './import_path.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const made = [];
after(() => made.forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

function app (files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-import-'));
  made.push(root);
  for (const [name, content] of Object.entries({ 'package.json': '{}', ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return root;
}

// A stand-in install with the bundle's export shape.
const installed = (name = '@dialpad/dialtone') => ({
  [`node_modules/${name}/package.json`]: {
    exports: {
      './vue3': { import: './dist/vue3/index.js' },
      './vue3/lib/*': { import: './dist/vue3/lib/*/index.js' },
      './*': './dist/*',
    },
  },
  [`node_modules/${name}/dist/vue3/index.js`]: 'export { b as DtButton, s as DtStack };',
  [`node_modules/${name}/dist/vue3/lib/stack/index.js`]: 'export { r as DtStack };',
});

// The umbrella's bare entry, which exists and exports nothing.
const umbrellaRoot = name => ({
  [`node_modules/${name}/package.json`]: { exports: { '.': { import: './dist/index.mjs' } } },
  [`node_modules/${name}/dist/index.mjs`]: '// Intentional no-op.\nexport {};',
});

const script = (...imports) => `<script setup>\n${imports.join('\n')}\n</script>\n`;
const from = (specifier, name = 'DtButton') => `import { ${name} } from '${specifier}';`;

function detect (files, content = script(), component = 'DtStack', packageName) {
  const root = app({ 'src/Target.vue': content, ...files });
  return detectImportPath(content, { component, packageName, filePath: path.join(root, 'src/Target.vue') });
}

describe('import path detection', () => {
  it('follows this file\'s per-component imports', () => {
    assert.equal(detect(installed(), script(from('@dialpad/dialtone/vue3/lib/button'))), '@dialpad/dialtone/vue3/lib/stack');
  });

  it('follows this file\'s barrel import', () => {
    assert.equal(detect(installed(), script(from('@dialpad/dialtone/vue3'))), '@dialpad/dialtone/vue3');
  });

  it('follows the app when the file has no Dialtone import', () => {
    const files = { ...installed(), 'src/Other.vue': script(from('@dialpad/dialtone/vue3/lib/button')) };
    assert.equal(detect(files), '@dialpad/dialtone/vue3/lib/stack');
  });

  it('reuses how the app already imports the component, as Dialtone\'s own source does', () => {
    const files = { 'src/Other.vue': script(from('@/components/Stack', 'DtStack')) };
    assert.equal(detect(files, script(from('@/components/Button'))), '@/components/Stack');
    assert.equal(detect(files, script(), 'DtText'), null);
  });

  it('follows an npm alias', () => {
    const files = {
      ...installed('dt'),
      'package.json': { dependencies: { dt: 'npm:@dialpad/dialtone@10' } },
    };
    assert.equal(detect(files, script(from('dt/vue3/lib/button'))), 'dt/vue3/lib/stack');
  });

  it('breaks a tie the same way whichever file is read first', () => {
    for (const [first, second] of [['@/a', '@/b'], ['@/b', '@/a']]) {
      const files = { 'src/A.vue': script(from(first, 'DtStack')), 'src/B.vue': script(from(second, 'DtStack')) };
      assert.equal(detect(files), '@/a');
    }
  });

  it('reads through a barrel that re-exports everything', () => {
    const files = { ...installed(), 'node_modules/@dialpad/dialtone/dist/vue3/index.js': 'export * from "./all.js";' };
    assert.equal(detect(files, script(from('@dialpad/dialtone/vue3'))), '@dialpad/dialtone/vue3');
  });

  it('uses --package verbatim', () => {
    assert.equal(detect({}, script(), 'DtStack', '@dialpad/dialtone-next'), '@dialpad/dialtone-next');
  });

  for (const [why, files, content] of [
    ['nothing imports Dialtone', {}, script(from('@/components/button'))],
    ['only icons are imported', {}, script(from('@dialpad/dialtone-icons/vue', 'DtIconAdd'))],
    ['the package the style points at is not installed', {}, script(from('@dialpad/dialtone/vue3/lib/button'))],
    ['the installed package has no such component', installed(), script(from('@dialpad/dialtone/vue3/lib/button'))],
    ['only a type, a comment or a relative path names it', {}, script(
      'import type { DtStack } from \'@/types\';', '// import { DtStack } from \'@/old\';', from('../Stack', 'DtStack'),
    )],
    ['a barrel doesn\'t export it', { ...installed(), 'node_modules/@dialpad/dialtone/dist/vue3/index.js': '' },
      script(from('@dialpad/dialtone/vue3'))],
    ['an alias points at the umbrella\'s empty root', {
      ...umbrellaRoot('dt'), 'package.json': { dependencies: { dt: 'npm:@dialpad/dialtone@10' } },
    }, script('import * as Dialtone from \'dt\';')],
    ['only text in a template literal imports it',
      { 'src/Doc.ts': 'const example = `\nimport { DtStack } from \'@/docs\';\n`;\n' }, script()],
    ['only a <code> sample shows the import',
      { 'src/Doc.vue': `<template><code>${from('@/docs', 'DtStack')}</code></template>\n` }, script()],
    ['only a nested package imports it', { 'sub/package.json': {}, 'sub/A.vue': script(from('@/a', 'DtStack')) }, script()],
  ]) {
    it(`returns null when ${why}`, () => {
      const component = why.includes('no such component') ? 'DtText' : 'DtStack';
      assert.equal(detect(files, content, component), null);
    });
  }
});

describe('a file that already has the component', () => {
  it('counts only a binding the markup can use', () => {
    for (const source of [
      from('@/a', 'DtStack'), from('@/a', 'DtButton, DtStack'), 'import DtStack from \'@/Stack.vue\';',
      `import x from 'x'; ${from('@/a', 'DtStack')}`,
    ]) assert.equal(importsComponent(script(source), 'DtStack'), true, source);
    assert.equal(importsComponent(`<script setup>${from('@/a', 'DtStack')}</script>`, 'DtStack'), true);
    for (const source of [
      '// import { DtStack } from \'@/a\';', 'import type { DtStack } from \'@/a\';',
      from('@/a', 'type DtStack'), from('@/a', 'DtStack as Panel'), 'const doc = `\nimport { DtStack } from \'x\';\n`;',
    ]) assert.equal(importsComponent(script(source), 'DtStack'), false, source);
    assert.equal(importsComponent(`<template><code>${from('@/a', 'DtStack')}</code></template>`, 'DtStack'), false);
    const generic = `<script setup lang="ts" generic="T extends Array<string>">${from('@/a', 'DtStack')}</script>`;
    assert.equal(importsComponent(generic, 'DtStack'), true);
  });
});

describe('an import that names the component another way', () => {
  const plan = line => planImport(script(line), { component: 'DtStack', packageName: '@dialpad/dialtone-vue' });

  it('counts the local name of an aliased import', () => {
    assert.equal(importsComponent(script(from('@/components/stack', 'Stack as DtStack')), 'DtStack'), true);
  });

  for (const line of ['import { type DtStack } from \'./types\';', 'import type { DtStack } from \'./types\';']) {
    it(`adds no second binding beside ${line}`, () => assert.match(plan(line).problem, /couldn't confirm/));
  }
});

describe('a migration that can\'t tell the import path', () => {
  for (const [id, markup, component] of [
    ['flex_to_stack', '<div class="d-d-flex">x</div>', 'DtStack'],
    ['typography', '<p class="d-headline--md">x</p>', 'DtText'],
  ]) {
    const source = `${script('import Card from \'@/Card.vue\';')}<template>\n  ${markup}\n</template>\n`;
    const run = (root, ...flags) => execFileSync(process.execPath,
      [path.join(here, '..', `dialtone_migrate_${id}`, 'index.mjs'), '--cwd', root, '--yes', ...flags], { encoding: 'utf8' });
    const read = root => fs.readFileSync(path.join(root, 'src/Target.vue'), 'utf8');

    for (const [why, seen] of [
      ['a regex reads as a comment opener',
        `${script('const r = /[/*]/;', from('@/a', component), 'const s = \'*/\';')}<template>\n  ${markup}\n</template>\n`],
      ['backticks in the template and the script pair up',
        `<template>\n  <p>press \`</p>\n  ${markup}\n</template>\n${script(from('@/a', component), '// `')}`],
    ]) {
      it(`${id} adds no second import when ${why}`, () => {
        const root = app({ 'src/Target.vue': seen });
        assert.match(run(root, '--package', '@dialpad/dialtone-vue'), /couldn't confirm/);
        assert.equal(read(root), seen);
      });
    }

    it(`${id} leaves the file as it was and says what to do, on every run`, () => {
      const root = app({ 'src/Target.vue': source });
      for (const flags of [['--dry-run'], [], []]) {
        const output = run(root, ...flags);
        assert.match(output, new RegExp(`couldn't tell which path this app imports ${component}`));
        assert.equal(read(root), source);
      }
    });

    it(`${id} still adds its import beside a <code> sample of it`, () => {
      const sample = `<code>${from('@/docs', component)}</code>`;
      const root = app({ 'src/Target.vue': `${source}<template v-if="docs">${sample}</template>\n` });
      run(root, '--package', '@dialpad/dialtone-vue');
      assert.match(read(root), new RegExp(`import \\{ ${component} \\} from '@dialpad/dialtone-vue'`));
    });

    it(`${id} converts once --package or --no-import says how`, () => {
      const named = app({ 'src/Target.vue': source });
      run(named, '--package', '@dialpad/dialtone-vue');
      assert.match(read(named), new RegExp(`import \\{ ${component} \\} from '@dialpad/dialtone-vue'`));
      const global = app({ 'src/Target.vue': source });
      run(global, '--no-import');
      assert.ok(read(global).includes(`<${component === 'DtStack' ? 'dt-stack' : 'dt-text'}`));
    });
  }
});
