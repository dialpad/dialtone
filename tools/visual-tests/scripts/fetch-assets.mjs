import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAssetManifest } from '../lib/asset-manifest.mjs';

const directory = fileURLToPath(new URL('../fixtures/', import.meta.url));
const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--percy')) throw new Error('Unsupported asset fetch argument');
const profile = args.length ? 'percy' : 'pilot';
if (!existsSync(path.join(directory, 'external-assets.json'))) throw new Error('Missing asset fixture manifest');
const manifest = readAssetManifest(directory, profile);
const allowedHosts = new Set(['static.dialpadcdn.com', 'github.githubassets.com', ...(profile === 'percy' ? ['placehold.co'] : [])]);
let fetched = 0;
for (const [url, asset] of Object.entries(manifest)) {
  const parsed = new URL(url);
  if (
    parsed.protocol !== 'https:' ||
    !allowedHosts.has(parsed.hostname) ||
    !/^external\/[a-f0-9]{64}\.[a-z0-9]+$/.test(asset.file)
  ) {
    throw new Error(`Invalid fixture source: ${url}`);
  }
  const file = path.join(directory, asset.file);
  let body = existsSync(file) ? readFileSync(file) : undefined;
  if (!body) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'error' });
    if (!response.ok) throw new Error(`Fixture fetch failed: ${url} (${response.status})`);
    body = Buffer.from(await response.arrayBuffer());
    fetched++;
  }
  if (createHash('sha256').update(body).digest('hex') !== asset.sha256) {
    throw new Error(`Fixture integrity mismatch: ${url}. Review and record the asset change explicitly.`);
  }
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
}
console.log(`Verified ${Object.keys(manifest).length} asset fixtures; downloaded ${fetched}`);
