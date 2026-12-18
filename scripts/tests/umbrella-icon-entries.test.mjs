import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
const { listIconNames, writeIconEntries } = require('../lib/umbrella-icon-entries.cjs');

let app;
let umbrella;
let icons;

function write (file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

// Each component module exports an object naming its file, so a test can tell which file it got.
function writeComponent (folder, name, componentName) {
  const base = join(icons, 'vue', 'dist', 'components', folder, name);
  write(`${base}.js`, `export default { name: "${componentName}", file: '${folder}/${name}' };\n`);
  write(`${base}.cjs`, `module.exports = { name: "${componentName}", file: '${folder}/${name}' };\n`);
}

before(() => {
  app = mkdtempSync(join(tmpdir(), 'umbrella-icons-'));
  umbrella = join(app, 'node_modules', '@dialpad', 'dialtone');
  // The icons copy sits under the umbrella, as npm installs it when the app does not declare it.
  icons = join(umbrella, 'node_modules', '@dialpad', 'dialtone-icons');

  write(join(icons, 'package.json'), JSON.stringify({
    name: '@dialpad/dialtone-icons',
    exports: {
      './vue': { import: './vue/dist/index.js', require: './vue/dist/index.cjs' },
      // Like the real package: Node uses only the first target of each list.
      './vue/*': {
        import: ['./vue/dist/components/icons/*.js', './vue/dist/components/illustrations/*.js'],
        require: ['./vue/dist/components/icons/*.cjs', './vue/dist/components/illustrations/*.cjs'],
      },
    },
  }));
  writeComponent('icons', 'lock', 'DtIconLock');
  writeComponent('icons', 'dialpad-logo', 'DtIconDialpadLogo');
  writeComponent('illustrations', 'dialpad-logo', 'DtIllustrationDialpadLogo');
  writeComponent('illustrations', 'blank-space', 'DtIllustrationBlankSpace');
  write(join(icons, 'vue', 'dist', 'index.js'), [
    'export { default as DtIconLock } from \'./components/icons/lock.js\';',
    'export { default as DtIllustrationBlankSpace } from \'./components/illustrations/blank-space.js\';',
    '',
  ].join('\n'));
  write(join(icons, 'vue', 'dist', 'index.cjs'), [
    'exports.DtIconLock = require(\'./components/icons/lock.cjs\');',
    'exports.DtIllustrationBlankSpace = require(\'./components/illustrations/blank-space.cjs\');',
    '',
  ].join('\n'));

  const { exports } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  write(join(umbrella, 'package.json'), JSON.stringify({ name: '@dialpad/dialtone', exports }));
  cpSync(join(root, 'entry', 'icons'), join(umbrella, 'dist', 'icons'), { recursive: true });
  writeIconEntries(icons, join(umbrella, 'dist', 'icons', 'vue'));
});

after(() => rmSync(app, { recursive: true, force: true }));

test('lists each name once, in both component folders', () => {
  assert.deepEqual(listIconNames(icons), ['blank-space', 'dialpad-logo', 'lock']);
});

test('fails clearly when the icons package is not built', () => {
  assert.throws(() => listIconNames(join(app, 'missing')), /build @dialpad\/dialtone-icons first/);
});

test('require resolves the icons copy the umbrella depends on', () => {
  const appRequire = createRequire(join(app, 'index.cjs'));
  const lock = require(join(icons, 'vue', 'dist', 'components', 'icons', 'lock.cjs'));
  for (const subpath of ['vue', 'vue3']) {
    assert.equal(appRequire(`@dialpad/dialtone/icons/${subpath}`).DtIconLock, lock);
    assert.equal(appRequire(`@dialpad/dialtone/icons/${subpath}/lock`), lock);
  }
});

test('import resolves the icons copy the umbrella depends on', async () => {
  const lockUrl = pathToFileURL(join(icons, 'vue', 'dist', 'components', 'icons', 'lock.js'));
  const lock = (await import(lockUrl)).default;
  const entry = pathToFileURL(join(app, 'entry.mjs'));
  write(fileURLToPath(entry), [
    'export * as barrel from \'@dialpad/dialtone/icons/vue\';',
    'export { default as single } from \'@dialpad/dialtone/icons/vue3/lock\';',
    '',
  ].join('\n'));
  const { barrel, single } = await import(entry);
  assert.equal(barrel.DtIconLock, lock);
  assert.equal(single, lock);
});

test('a name in both folders resolves as the icons package resolves it', () => {
  const appRequire = createRequire(join(app, 'index.cjs'));
  assert.equal(appRequire('@dialpad/dialtone/icons/vue/dialpad-logo').file, 'icons/dialpad-logo');
});

test('an illustration resolves in Node through the icons package entry', async () => {
  const appRequire = createRequire(join(app, 'index.cjs'));
  const illustration = join(icons, 'vue', 'dist', 'components', 'illustrations', 'blank-space');
  assert.equal(appRequire('@dialpad/dialtone/icons/vue/blank-space'), require(`${illustration}.cjs`));
  const entry = join(app, 'illustration.mjs');
  write(entry, 'export { default } from \'@dialpad/dialtone/icons/vue3/blank-space\';\n');
  const { default: imported } = await import(pathToFileURL(entry));
  assert.equal(imported, (await import(pathToFileURL(`${illustration}.js`))).default);
  assert.equal(
    readFileSync(join(umbrella, 'dist', 'icons', 'vue', 'blank-space.d.ts'), 'utf8'),
    'export { DtIllustrationBlankSpace as default } from \'@dialpad/dialtone-icons/vue\';\n',
  );
});

test('type entries re-export the icons package', () => {
  assert.equal(
    readFileSync(join(umbrella, 'dist', 'icons', 'vue', 'lock.d.ts'), 'utf8'),
    'export { default } from \'@dialpad/dialtone-icons/vue/lock\';\n',
  );
  assert.equal(
    readFileSync(join(umbrella, 'dist', 'icons', 'index.d.ts'), 'utf8'),
    'export * from \'@dialpad/dialtone-icons/vue\';\n',
  );
});
