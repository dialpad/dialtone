import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { request } from '@playwright/test';
import { fixtureAssets } from '../lib/assets.ts';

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
