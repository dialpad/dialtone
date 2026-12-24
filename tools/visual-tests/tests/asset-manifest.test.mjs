import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  copyFileSync,
  existsSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readAssetManifest } from '../lib/asset-manifest.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'asset-profile-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = path.join(root, 'fixtures');
  mkdirSync(directory);
  const base = {
    'https://static.dialpadcdn.com/example.svg': { file: 'external/base.svg' },
  };
  const extra = {
    'https://placehold.co/600x300': { file: 'external/parity.svg' },
  };
  const save = () => {
    writeFileSync(
      path.join(directory, 'external-assets.json'),
      JSON.stringify(base),
    );
    writeFileSync(
      path.join(directory, 'percy-external-assets.json'),
      JSON.stringify(extra),
    );
  };
  save();
  return { root, directory, base, extra, save };
}

test('only the explicitly selected Percy profile includes the placeholder', (t) => {
  const f = fixture(t);
  assert.deepEqual(readAssetManifest(f.directory), f.base);
  assert.deepEqual(readAssetManifest(f.directory, 'percy'), {
    ...f.base,
    ...f.extra,
  });
  assert.deepEqual(
    JSON.parse(readFileSync(path.join(f.directory, 'external-assets.json'))),
    f.base,
  );
  assert.throws(
    () => readAssetManifest(f.directory, 'unknown'),
    /Unknown asset profile/,
  );
});

test('Percy fixtures cannot replace an existing pilot asset', (t) => {
  const f = fixture(t);
  f.extra[Object.keys(f.base)[0]] = { file: 'external/changed.svg' };
  f.save();
  assert.throws(
    () => readAssetManifest(f.directory, 'percy'),
    /cannot override/,
  );
  assert.deepEqual(readAssetManifest(f.directory), f.base);
});

test('a cold-cache parity provider outage does not fail default asset preparation', (t) => {
  const f = fixture(t);
  const body = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
  const sha256 = createHash('sha256').update(body).digest('hex');
  const asset = {
    file: `external/${sha256}.svg`,
    sha256,
    contentType: 'image/svg+xml',
  };
  f.base[Object.keys(f.base)[0]] = asset;
  f.extra[Object.keys(f.extra)[0]] = {
    ...asset,
    file: `external/${'f'.repeat(64)}.svg`,
  };
  f.save();
  for (const dir of ['scripts', 'lib']) mkdirSync(path.join(f.root, dir));
  copyFileSync(
    new URL('../scripts/fetch-assets.mjs', import.meta.url),
    path.join(f.root, 'scripts/fetch-assets.mjs'),
  );
  copyFileSync(
    new URL('../lib/asset-manifest.mjs', import.meta.url),
    path.join(f.root, 'lib/asset-manifest.mjs'),
  );
  const shim = path.join(f.root, 'network.mjs');
  writeFileSync(
    shim,
    `globalThis.fetch = async (url) => { if (new URL(url).hostname === 'placehold.co') throw new Error('PARITY_PROVIDER_OUTAGE'); return new Response(${JSON.stringify(body)}, {status: 200}); };`,
  );
  const run = (...args) =>
    spawnSync(
      process.execPath,
      ['--import', shim, 'scripts/fetch-assets.mjs', ...args],
      { cwd: f.root, encoding: 'utf8' },
    );
  const normal = run();
  assert.equal(normal.status, 0, normal.stderr);
  assert.match(normal.stdout, /Verified 1 asset fixtures; downloaded 1/);
  assert.equal(
    existsSync(path.join(f.directory, f.extra[Object.keys(f.extra)[0]].file)),
    false,
  );
  const parity = run('--percy');
  assert.notEqual(parity.status, 0);
  assert.match(parity.stderr, /PARITY_PROVIDER_OUTAGE/);
  assert.equal(run().status, 0);
  rmSync(path.join(f.directory, 'external-assets.json'));
  const missing = run();
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing asset fixture manifest/);
});

test('the four large emoji SVGs are pinned only in the Percy profile', () => {
  const directory = fileURLToPath(new URL('../fixtures/', import.meta.url));
  const pilot = readAssetManifest(directory);
  const parity = readAssetManifest(directory, 'percy');
  for (const code of ['002a-20e3', '1f603', '1f604', '1f622']) {
    const url = `https://static.dialpadcdn.com/joypixels/svg/unicode/${code}.svg`;
    assert.equal(pilot[url], undefined);
    assert.equal(parity[url].contentType, 'image/svg+xml');
    assert.match(parity[url].sha256, /^[a-f0-9]{64}$/);
    assert.equal(parity[url].file, `external/${parity[url].sha256}.svg`);
  }
});
