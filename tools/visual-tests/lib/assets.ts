import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { readAssetManifest } from './asset-manifest.mjs';

const allowedHosts = new Set(['static.dialpadcdn.com', 'github.githubassets.com']);
type Asset = { file: string; contentType: string; sha256: string };

export async function fixtureAssets(page: Page, directory = path.resolve('fixtures'), profile: 'pilot' | 'percy' = 'pilot') {
  const manifestPath = path.join(directory, 'external-assets.json');
  const manifest: Record<string, Asset> = readAssetManifest(directory, profile);
  const failures: string[] = [];
  let active = 0;
  const waiting: (() => void)[] = [];
  const fetchLimited = async (route: import('@playwright/test').Route) => {
    if (active >= 8) await new Promise<void>((resolve) => waiting.push(resolve));
    active++;
    try {
      return await route.fetch({ timeout: 30_000, maxRedirects: 0 });
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (['localhost', '127.0.0.1'].includes(url.hostname) || !url.protocol.startsWith('http')) {
      return route.fallback();
    }
    let asset = manifest[url.href];
    if (
      profile === 'pilot' &&
      !asset &&
      process.env.VISUAL_RECORD_ASSETS === '1' &&
      url.protocol === 'https:' &&
      allowedHosts.has(url.hostname) &&
      ['image', 'font'].includes(request.resourceType())
    ) {
      const response = await fetchLimited(route);
      if (!response.ok()) throw new Error(`Asset fetch failed: ${url.href} (${response.status()})`);
      const body = await response.body();
      const sha256 = createHash('sha256').update(body).digest('hex');
      asset = {
        file: `external/${sha256}${path.extname(url.pathname)}`,
        contentType: response.headers()['content-type'],
        sha256,
      };
      mkdirSync(path.dirname(path.join(directory, asset.file)), { recursive: true });
      writeFileSync(path.join(directory, asset.file), body);
      manifest[url.href] = asset;
      writeFileSync(
        manifestPath,
        JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2) +
          '\n',
      );
    }
    if (!asset) {
      failures.push(`Unfixtured external request: ${url.href}`);
      return route.abort('blockedbyclient');
    }
    if (!existsSync(path.join(directory, asset.file))) {
      const command = profile === 'percy' ? 'percy:assets' : 'assets:fetch';
      throw new Error(`Missing image cache: ${asset.file}. Run pnpm ${command} from the harness.`);
    }
    const body = readFileSync(path.join(directory, asset.file));
    if (createHash('sha256').update(body).digest('hex') !== asset.sha256) {
      throw new Error(`Fixture content changed: ${asset.file}`);
    }
    await route.fulfill({ body, contentType: asset.contentType });
  });
  return failures;
}

export async function assertAssets(page: Page) {
  return page.evaluate(async () => {
    await Promise.all(['Season Sans', 'Season Mix'].map((family) => document.fonts.load(`16px "${family}"`)));
    await document.fonts.ready;
    // Start offscreen lazy loads before decoding: screenshot settling also waits for every image.
    for (const image of document.images) {
      if (image.loading === 'lazy') image.loading = 'eager';
    }
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    const broken = [...document.images]
      .filter((image) => image.currentSrc && (!image.complete || image.naturalWidth === 0))
      .map((image) => image.currentSrc);
    const fonts = [...document.fonts]
      .filter((font) => font.status === 'error' && ['Season Sans', 'Season Mix'].includes(font.family))
      .map((font) => font.family);
    return { broken, fonts };
  });
}
