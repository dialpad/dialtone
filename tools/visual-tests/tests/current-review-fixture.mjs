import { mkdirSync, mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import {
  createCurrentInventory, currentSelection, currentRunDirectory, sha256,
} from '../lib/current-capture.mjs';
import { readCurrentRun, summarizeCurrentRuns } from '../lib/current-report.mjs';
import { currentCoverage, reviewRoot, json } from '../lib/current-review.mjs';
import {
  currentFixtureNames,
  currentTooltipViews,
  composeCurrentViews,
} from '../lib/current-fixture-policy.mjs';
import { currentEmojiFixtureSHA256 } from '../lib/current-health.mjs';
import { currentCampaign } from '../lib/current-campaign.mjs';

function chunk(type, data) {
  const name = Buffer.from(type);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, checksum]);
}
export function image(changed = false) {
  const width = 1280, height = 1024;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  const pixels = Buffer.alloc((width * 4 + 1) * height, 255);
  for (let row = 0; row < height; row++) pixels[row * (width * 4 + 1)] = 0;
  // A black/gray/white edge gives pixelmatch a genuine anti-aliasing neighborhood.
  for (let y = 10; y < 15; y++) {
    for (let x = 10; x < 13; x++) {
      const offset = y * (width * 4 + 1) + 1 + x * 4;
      pixels.fill(x === 12 ? 127 : 0, offset, offset + 3);
    }
  }
  if (changed === true) pixels.fill(0, 1, 4);
  if (changed === 'edge') {
    const offset = 12 * (width * 4 + 1) + 1 + 12 * 4;
    pixels.fill(128, offset, offset + 3);
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
export function reviewFixture(t, campaign = 'benchmark') {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'current-review-'));
  const workspace = 'test-' + randomUUID();
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
    rmSync(path.join(reviewRoot, workspace), { recursive: true, force: true });
  });
  const source = { version: 2, sourceCommit: 'a'.repeat(40), captureCommit: 'a'.repeat(40),
    sourceFingerprint: 'b'.repeat(64), indexHash: 'c'.repeat(64), outputHash: 'd'.repeat(64) };
  const buildSource = { ...source };
  delete buildSource.captureCommit;
  const coverage = currentCoverage();
  const index = { entries: Object.fromEntries(coverage.stories.map((s) => [s.id, { id: s.id, type: 'story' }])) };
  const inventory = createCurrentInventory(index, coverage.stories.map((s) => ({
    id: s.id, percyName: s.name, percy: s.decision === 'excluded' ? { skip: true } : {},
  })), source, 'fixture-only CSS');
  const { plan } = currentCampaign(campaign);
  const version = createRequire(import.meta.url)('@playwright/test/package.json').version;
  const summary = {
    schemaVersion: 1, candidateOnly: true, fatalError: null, source, policy: inventory.policy,
    ...(campaign === 'paired-source' ? { campaign } : {}),
    harnessCommit: 'e'.repeat(40), browserVersion: '1.2.3.4', build: { source: buildSource },
    renderer: { architecture: 'amd64', playwright: version, image: `mcr.microsoft.com/playwright:v${version}-noble` },
    plan, runs: [],
  };
  const original = image(),
    changed = image(true),
    edge = image('edge');
  const tooltipSheet = composeCurrentViews(
    currentTooltipViews.map((view) => ({
      name: view.name,
      png: original,
      top: 0,
      bottom: 54,
      pixelStability: { matched: true, attempts: 2 },
    })),
  );
  const selected = currentSelection(inventory);
  function save(changedId = null, stateChangedId = null, kind = 'solid') {
    writeFileSync(path.join(root, 'inventory.json'), json(inventory));
    summary.inventorySHA256 = sha256(readFileSync(path.join(root, 'inventory.json')));
    for (const item of plan) {
      const directory = currentRunDirectory(item.workers, item.repetition, root);
      mkdirSync(path.join(directory, 'candidates'), { recursive: true });
      mkdirSync(path.join(directory, 'visual/results'), { recursive: true });
      const specs = selected.map((entry) => {
        const tooltip = entry.id === 'components-tooltip--variants';
        const png = tooltip
          ? tooltipSheet.png
          : entry.id === changedId
            ? kind === 'edge'
              ? edge
              : changed
            : original;
        const height = tooltip ? tooltipSheet.clip.height : 1024;
        const state = {
          id: entry.id,
          name: entry.name,
          source,
          policy: inventory.policy,
          ...item,
          effectiveState: {
            args: entry.id === stateChangedId ? { intentional: true } : {},
            globals: {},
          },
          browserVersion: summary.browserVersion,
          clip: { height },
          captureFixtures: currentFixtureNames(entry.id),
          ...(tooltip ? { views: tooltipSheet.views } : {}),
          png: { sha256: sha256(png), width: 1280, height },
          pixelStability: { matched: true, attempts: 2 },
          root: { attached: true, visibleElements: 1 },
          assets: { broken: [], fonts: [] },
          requests: { httpErrors: [], requestFailures: [] },
          externalFailures: [],
          errors: [],
          timings: { totalMs: 2 },
        };
        if (entry.id === 'components-emoji--custom-emoji') {
          state.story = {
            sourceValues: { code: ':shipit:' },
            url: 'http://localhost:12345/iframe.html',
          };
          state.effectiveState.args.code = ':blinkingguy:';
          state.customEmoji = {
            code: ':blinkingguy:',
            image: 'https://example.test/custom',
            sha256: currentEmojiFixtureSHA256,
          };
        }
        if (entry.id === 'components-resizable--right-to-left') {
          state.story = { sourceValues: { direction: 'row' } };
          state.effectiveState.args.direction = 'column';
        }
        writeFileSync(path.join(directory, 'candidates', entry.id + '.png'), png);
        writeFileSync(path.join(directory, 'candidates', entry.id + '.json'), json(state));
        return { title: entry.id, tests: [{ results: [{ status: 'passed', retry: 0, duration: 2 }] }] };
      });
      writeFileSync(path.join(directory, 'visual/results/results.json'), json({
        config: { workers: item.workers }, suites: [{ specs }], stats: { skipped: 0, flaky: 0 }, errors: [],
      }));
    }
    summary.runs = plan.map((item) => readCurrentRun(inventory, item, 10, 0, summary.browserVersion, root));
    summary.comparison = summarizeCurrentRuns(inventory, summary.runs, plan.length, null, campaign);
    writeFileSync(path.join(root, 'summary.json'), json(summary));
  }
  save();
  return { root, workspace, inventory, summary, save, selected, original, changed };
}
