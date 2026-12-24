import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export function readAssetManifest(directory, profile = 'pilot') {
  assert.ok(['pilot', 'percy'].includes(profile), 'Unknown asset profile');
  const base = path.join(directory, 'external-assets.json');
  const manifest = existsSync(base)
    ? JSON.parse(readFileSync(base, 'utf8'))
    : {};
  if (profile === 'percy') {
    const extra = JSON.parse(
      readFileSync(path.join(directory, 'percy-external-assets.json'), 'utf8'),
    );
    for (const [url, asset] of Object.entries(extra)) {
      assert.ok(
        !Object.hasOwn(manifest, url),
        'Percy fixtures cannot override pilot fixtures',
      );
      manifest[url] = asset;
    }
  }
  return manifest;
}
