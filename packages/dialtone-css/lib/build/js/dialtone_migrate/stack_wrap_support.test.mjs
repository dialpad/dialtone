import { after, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stackWrapSupport } from './stack_wrap_support.mjs';

const roots = [];
after(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

function project (manifests) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-stack-wrap-'));
  roots.push(root);
  for (const [file, manifest] of Object.entries(manifests)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), JSON.stringify(manifest));
  }
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  return root;
}

const installed = (name, version) => ({ [`node_modules/${name}/package.json`]: { name, version } });

it('supports wrap from the first DtStack releases that have the prop', () => {
  for (const [name, version, supported] of [
    ['@dialpad/dialtone', '10.6.0', true],
    ['@dialpad/dialtone', '10.19.0', true],
    ['@dialpad/dialtone', '10.5.9', false],
    ['@dialpad/dialtone', '10.6.0-next.1', false],
    ['@dialpad/dialtone', '9.190.0', false],
    ['@dialpad/dialtone-vue', '4.4.0', true],
    ['@dialpad/dialtone-vue', '4.3.1', false],
  ]) {
    const result = stackWrapSupport(path.join(project(installed(name, version)), 'src'));
    assert.equal(result.supported, supported, `${name}@${version}`);
    if (!supported) assert.match(result.reason, new RegExp(`${name} ${version.replace(/\./g, '\\.')}`));
  }
});

it('treats a declared range without an install as unknown', () => {
  const root = project({ 'package.json': { name: 'app', dependencies: { '@dialpad/dialtone': '^10.16.0' } } });
  const result = stackWrapSupport(path.join(root, 'src'));
  assert.equal(result.supported, false);
  assert.match(result.reason, /no installed @dialpad\/dialtone or @dialpad\/dialtone-vue/);
});

it('needs every installed DtStack package to have wrap, nearest install first', () => {
  const mixed = project({ ...installed('@dialpad/dialtone', '10.19.0'), ...installed('@dialpad/dialtone-vue', '3.150.0') });
  assert.equal(stackWrapSupport(path.join(mixed, 'src')).supported, false);
  const nested = project({
    ...installed('@dialpad/dialtone', '9.190.0'),
    'src/node_modules/@dialpad/dialtone/package.json': { name: '@dialpad/dialtone', version: '10.16.0' },
  });
  assert.equal(stackWrapSupport(path.join(nested, 'src')).supported, true);
  assert.equal(stackWrapSupport(nested).supported, false);
  const aliased = project({
    ...installed('@dialpad/dialtone', '10.19.0'),
    'node_modules/@dialpad/dialtone-next/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(stackWrapSupport(path.join(aliased, 'src')).reason, /@dialpad\/dialtone-next.*9\.190\.0/);
});

it('reads npm aliases of a DtStack package from package.json, keeping the class when one is unknown', () => {
  const dependencies = { '@dialpad/dialtone': '^10.19.0', 'dialtone-legacy': 'npm:@dialpad/dialtone@^9.190.0' };
  const legacy = project({
    'package.json': { name: 'app', dependencies },
    ...installed('@dialpad/dialtone', '10.19.0'),
    'node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(stackWrapSupport(path.join(legacy, 'src')).reason, /dialtone-legacy \(@dialpad\/dialtone\) 9\.190\.0/);
  // An alias declared at the root resolves to the nearest install, as Node does.
  const nearest = project({
    'package.json': { name: 'app', dependencies },
    'node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '10.19.0' },
    'src/node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(stackWrapSupport(path.join(nearest, 'src')).reason, /dialtone-legacy \(@dialpad\/dialtone\) 9\.190\.0/);
  const missing = project({ 'package.json': { name: 'app', dependencies }, ...installed('@dialpad/dialtone', '10.19.0') });
  const result = stackWrapSupport(path.join(missing, 'src'));
  assert.equal(result.supported, false);
  assert.match(result.reason, /dialtone-legacy .*not installed/);
});

it('stops at the repository root, so an install outside the project never counts', () => {
  const outer = project(installed('@dialpad/dialtone', '10.19.0'));
  fs.mkdirSync(path.join(outer, 'src', '.git'));
  assert.equal(stackWrapSupport(path.join(outer, 'src')).supported, false);
});

it('reads a DtStack package\'s own manifest when run inside its source', () => {
  const root = project({ 'package.json': { name: '@dialpad/dialtone-vue', version: '4.13.0' } });
  assert.equal(stackWrapSupport(path.join(root, 'src')).supported, true);
});
