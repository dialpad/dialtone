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

const installed = (name, version, at = '') =>
  ({ [path.join(at, `node_modules/${name}/package.json`)]: { name, version } });
const declaring = (dependencies, at = '', field = 'dependencies') =>
  ({ [path.join(at, 'package.json')]: { name: 'app', [field]: dependencies } });
const supportIn = (root, dir = 'src') => stackWrapSupport(path.join(root, dir));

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
    const result = supportIn(project({ ...declaring({ [name]: version }), ...installed(name, version) }));
    assert.equal(result.supported, supported, `${name}@${version}`);
    if (!supported) assert.match(result.reason, new RegExp(`${name} ${version.replace(/\./g, '\\.')}`));
  }
});

it('keeps the class when nothing declares DtStack, or the declared package is not installed', () => {
  const undeclared = supportIn(project(installed('@dialpad/dialtone', '10.19.0')));
  assert.equal(undeclared.supported, false);
  assert.match(undeclared.reason, /no package\.json .* declares @dialpad\/dialtone or @dialpad\/dialtone-vue/);
  const missing = supportIn(project(declaring({ '@dialpad/dialtone': '^10.16.0' })));
  assert.equal(missing.supported, false);
  assert.match(missing.reason, /@dialpad\/dialtone is declared as \^10\.16\.0 in .*package\.json but not installed/);
});

it('lets the nearest package.json that declares DtStack decide, counting a farther install only on the same major', () => {
  const parent = { ...declaring({ '@dialpad/dialtone': '^10.16.0' }), ...installed('@dialpad/dialtone', '10.16.0') };
  const nested = project({ ...parent, ...declaring({ '@dialpad/dialtone': '^9.92.0' }, 'src') });
  assert.equal(supportIn(nested).supported, false);
  assert.match(supportIn(nested).reason, /declared as \^9\.92\.0 in .*src.*10\.16\.0/);
  // A hoisted workspace install of the declared major counts.
  const hoisted = project({ ...parent, ...declaring({ '@dialpad/dialtone': '^10.6.0' }, 'src') });
  assert.equal(supportIn(hoisted).supported, true);
  // A range the migration can't read can't be matched to a farther install.
  for (const range of ['workspace:*', 'latest', '>=10.6.0']) {
    const unread = project({ ...parent, ...declaring({ '@dialpad/dialtone': range }, 'src') });
    assert.equal(supportIn(unread).supported, false, range);
  }
  // An install beside the declaration counts whatever the range says.
  const local = project({ ...declaring({ '@dialpad/dialtone': 'workspace:*' }), ...installed('@dialpad/dialtone', '10.19.0') });
  assert.equal(supportIn(local).supported, true);
});

it('needs every DtStack package a file could import to have wrap, nearest install first', () => {
  const both = { '@dialpad/dialtone': '^10.19.0', '@dialpad/dialtone-vue': '^3.150.0' };
  const mixed = project({ ...declaring(both), ...installed('@dialpad/dialtone', '10.19.0'), ...installed('@dialpad/dialtone-vue', '3.150.0') });
  assert.equal(supportIn(mixed).supported, false);
  const nested = project({
    ...declaring({ '@dialpad/dialtone': '^9.190.0' }),
    ...installed('@dialpad/dialtone', '9.190.0'),
    ...installed('@dialpad/dialtone', '10.16.0', 'src'),
  });
  assert.equal(supportIn(nested).supported, true);
  assert.equal(supportIn(nested, '').supported, false);
  const aliased = project({
    ...declaring({ '@dialpad/dialtone': '^10.19.0' }),
    ...installed('@dialpad/dialtone', '10.19.0'),
    'node_modules/@dialpad/dialtone-next/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(supportIn(aliased).reason, /@dialpad\/dialtone-next.*9\.190\.0/);
});

it('looks past a git worktree root to the installs Node would resolve', () => {
  const outer = project({
    ...declaring({ '@dialpad/dialtone-vue': '^4.3.0' }),
    ...installed('@dialpad/dialtone-vue', '4.3.1'),
    ...declaring({ '@dialpad/dialtone': '^10.19.0' }, 'src'),
    ...installed('@dialpad/dialtone', '10.19.0', 'src'),
  });
  fs.writeFileSync(path.join(outer, 'src', '.git'), 'gitdir: ../.git/worktrees/src\n');
  const result = supportIn(outer);
  assert.equal(result.supported, false);
  assert.match(result.reason, /@dialpad\/dialtone-vue 4\.3\.1/);
});

it('reads npm aliases of a DtStack package from every dependency field, keeping the class when one is unknown', () => {
  const dependencies = { '@dialpad/dialtone': '^10.19.0', 'dialtone-legacy': 'npm:@dialpad/dialtone@^9.190.0' };
  const current = installed('@dialpad/dialtone', '10.19.0');
  const legacy = project({
    ...declaring(dependencies),
    ...current,
    'node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(supportIn(legacy).reason, /dialtone-legacy \(@dialpad\/dialtone\) 9\.190\.0/);
  // An alias declared at the root resolves to the nearest install, as Node does.
  const nearest = project({
    ...declaring(dependencies),
    ...current,
    'node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '10.19.0' },
    'src/node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(supportIn(nearest).reason, /dialtone-legacy \(@dialpad\/dialtone\) 9\.190\.0/);
  const missing = supportIn(project({ ...declaring(dependencies), ...current }));
  assert.equal(missing.supported, false);
  assert.match(missing.reason, /dialtone-legacy .*not installed/);
  const peer = project({
    ...declaring({ 'dialtone-legacy': 'npm:@dialpad/dialtone@^9.190.0' }, '', 'peerDependencies'),
    'node_modules/dialtone-legacy/package.json': { name: '@dialpad/dialtone', version: '9.190.0' },
  });
  assert.match(supportIn(peer).reason, /dialtone-legacy \(@dialpad\/dialtone\) 9\.190\.0/);
  const rangeless = project({
    ...declaring({ 'dt-old': 'npm:@dialpad/dialtone' }),
    'node_modules/dt-old/package.json': { name: '@dialpad/dialtone', version: '10.19.0' },
  });
  assert.equal(supportIn(rangeless).supported, false);
  assert.match(supportIn(rangeless).reason, /dt-old .*no version range/);
});

it('reads a DtStack package\'s own manifest when run inside its source', () => {
  const root = project({ 'package.json': { name: '@dialpad/dialtone-vue', version: '4.13.0' } });
  assert.equal(supportIn(root).supported, true);
});
