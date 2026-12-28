import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, existsSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { request } from '@playwright/test';
import { fixtureAssets, assertAssets } from '../lib/assets.ts';

function recording(t) {
  const previous = process.env.VISUAL_RECORD_ASSETS;
  process.env.VISUAL_RECORD_ASSETS = '1';
  t.after(() => {
    if (previous === undefined) delete process.env.VISUAL_RECORD_ASSETS;
    else process.env.VISUAL_RECORD_ASSETS = previous;
  });
  const directory = mkdtempSync(path.join(tmpdir(), 'visual-assets-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  let handle;
  const page = {
    route: async (_pattern, handler) => {
      handle = handler;
    },
  };
  return { directory, page, handle: (route) => handle(route) };
}

test('recording refuses redirects without visiting the target or writing cached bytes', async (t) => {
  const f = recording(t);
  let targetRequests = 0;
  const server = createServer((req, res) => {
    if (req.url === '/asset.png') {
      res.writeHead(302, { location: '/redirect-target' });
      res.end();
    } else {
      targetRequests++;
      res.end('unexpected redirected bytes');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const client = await request.newContext();
  t.after(() => client.dispose());
  await fixtureAssets(f.page, f.directory);
  await assert.rejects(
    f.handle({
      request: () => ({
        url: () => 'https://static.dialpadcdn.com/asset.png',
        resourceType: () => 'image',
      }),
      fetch: (options) => client.get(`http://127.0.0.1:${server.address().port}/asset.png`, options),
    }),
    /Asset fetch failed:.*302/,
  );
  assert.equal(targetRequests, 0);
  assert.equal(existsSync(path.join(f.directory, 'external-assets.json')), false);
  assert.equal(existsSync(path.join(f.directory, 'external')), false);
});

test('recording blocks cleartext requests even to an approved host', async (t) => {
  const f = recording(t);
  const failures = await fixtureAssets(f.page, f.directory);
  let aborted;
  await f.handle({
    request: () => ({
      url: () => 'http://static.dialpadcdn.com/asset.png',
      resourceType: () => 'image',
    }),
    fetch: () => assert.fail('cleartext request must not be fetched'),
    abort: (reason) => {
      aborted = reason;
    },
  });
  assert.equal(aborted, 'blockedbyclient');
  assert.equal(failures.length, 1);
});

function readinessPage(t, images, failedFonts = []) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const fonts = failedFonts.map((family) => ({ family, status: 'error' }));
  fonts.load = async () => [];
  fonts.ready = Promise.resolve();
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { images, fonts } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  });
  return { evaluate: (callback) => callback() };
}

function deferredImage(url, broken = false) {
  let loading = 'lazy';
  let begin;
  const ready = new Promise((resolve) => { begin = resolve; });
  const image = {
    currentSrc: url, complete: false, naturalWidth: 0, requestsStarted: 0,
    get loading() { return loading; },
    set loading(value) {
      loading = value;
      if (value === 'eager') {
        image.requestsStarted++;
        queueMicrotask(() => {
          image.complete = true;
          image.naturalWidth = broken ? 0 : 1;
          begin();
        });
      }
    },
    // Native offscreen lazy images cannot finish decode until loading starts.
    async decode() {
      await ready;
      if (broken) throw new Error('Image failed to decode');
    },
  };
  return image;
}

test('readiness completes deferred images without changing URLs or eager images', { timeout: 1000 }, async (t) => {
  const lazy = deferredImage('https://static.dialpadcdn.com/offscreen.png');
  const eager = {
    currentSrc: 'https://static.dialpadcdn.com/eager.png',
    loading: 'eager', complete: true, naturalWidth: 1, decode: async () => {},
  };
  const page = readinessPage(t, [lazy, eager]);
  assert.equal(lazy.complete, false);
  assert.deepEqual(await assertAssets(page), { broken: [], fonts: [] });
  assert.equal(lazy.requestsStarted, 1);
  assert.equal(lazy.complete, true);
  assert.equal(lazy.naturalWidth, 1);
  assert.equal(lazy.currentSrc, 'https://static.dialpadcdn.com/offscreen.png');
  assert.equal(eager.loading, 'eager');
});

test('a failed lazy image is still reported as broken', { timeout: 1000 }, async (t) => {
  const image = deferredImage('https://static.dialpadcdn.com/broken.png', true);
  const page = readinessPage(t, [image]);
  assert.deepEqual(await assertAssets(page), { broken: [image.currentSrc], fonts: [] });
  assert.equal(image.requestsStarted, 1);
});

test('image readiness preserves required-font failure reporting', { timeout: 1000 }, async (t) => {
  const page = readinessPage(t, [], ['Season Sans', 'Season Mix', 'Segoe UI']);
  assert.deepEqual(await assertAssets(page), { broken: [], fonts: ['Season Sans', 'Season Mix'] });
});

test('the extensionless Prose URL replays a pinned SVG and rejects corrupted bytes', async (t) => {
  const f = recording(t);
  process.env.VISUAL_RECORD_ASSETS = '0';
  const url = 'https://placehold.co/600x300';
  const body = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"/>');
  const sha256 = createHash('sha256').update(body).digest('hex');
  const asset = { file: `external/${sha256}.svg`, contentType: 'image/svg+xml', sha256 };
  mkdirSync(path.join(f.directory, 'external'));
  const file = path.join(f.directory, asset.file);
  writeFileSync(file, body);
  writeFileSync(path.join(f.directory, 'external-assets.json'), '{}');
  writeFileSync(path.join(f.directory, 'percy-external-assets.json'), JSON.stringify({ [url]: asset }));
  const failures = await fixtureAssets(f.page, f.directory, 'percy');
  let response;
  const route = {
    request: () => ({ url: () => url, resourceType: () => 'image' }),
    fetch: () => assert.fail('a pinned asset must not use the network'),
    abort: () => assert.fail('a pinned asset must not be blocked'),
    fulfill: (value) => { response = value; },
  };
  await f.handle(route);
  assert.deepEqual(response, { body, contentType: asset.contentType });
  assert.deepEqual(failures, []);
  writeFileSync(file, 'changed image');
  await assert.rejects(f.handle(route), /Fixture content changed/);
  rmSync(file);
  await assert.rejects(f.handle(route), /Run pnpm percy:assets/);
});


test('the default pilot does not record or request parity-only placeholders', async (t) => {
  const f = recording(t);
  const failures = await fixtureAssets(f.page, f.directory);
  let blocked = false;
  await f.handle({
    request: () => ({ url: () => 'https://placehold.co/600x300', resourceType: () => 'image' }),
    fetch: () => assert.fail('the pilot must not fetch the parity provider'),
    abort: () => { blocked = true; },
  });
  assert.equal(blocked, true);
  assert.equal(failures.length, 1);
  assert.equal(existsSync(path.join(f.directory, 'external-assets.json')), false);
});
