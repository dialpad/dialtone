import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, lstatSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const currentOutput = fileURLToPath(
  new URL('../test-output/current-capture/', import.meta.url),
);
export const currentInventoryFile = path.join(currentOutput, 'inventory.json');
export const currentPolicy = Object.freeze({
  version: 5,
  viewport: { width: 1280, height: 1024 },
  reducedMotion: 'no-preference',
  clock: 'native',
  gifs: 'loaded-first-frame',
  framing: 'full-height-viewport-width-tooltip-view-sheet',
  fixtures: 'guarded-galleries-rtl-and-registered-custom-emoji',
  focus: 'preserve',
  animations: 'finite-finish-infinite-first-frame',
  storySetup: 'unmounted-metadata-with-guarded-date-and-banner-repairs',
  motionText: 'looped-public-skip-to-end',
  jumpyUpload: 'complete-sequence',
  pixels: 'consecutive-identical-paints',
  random: 'focusgroup-avatar-seed-4177-during-first-mount',
  compositing: 'guarded-avatar-button-and-tabs-layers',
  customEmoji: 'registered-source-entry-local-svg',
});
export function ensureCurrentOutput(root = currentOutput) {
  const output = path.resolve(root);
  for (const directory of [path.dirname(output), output]) {
    const stat = lstatSync(directory, { throwIfNoEntry: false });
    if (stat)
      assert.ok(
        stat.isDirectory() && !stat.isSymbolicLink(),
        'Output directories must not be symlinks',
      );
    else mkdirSync(directory, { recursive: true });
  }
  const build = lstatSync(path.join(output, 'build.json'), {
    throwIfNoEntry: false,
  });
  if (build)
    assert.ok(build.isFile() && !build.isSymbolicLink(), 'Build metadata must be a regular file');
}
export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
export function benchmarkPlan(repetitions = '2') {
  assert.ok(['2', '3'].includes(String(repetitions)), 'Repetitions must be 2 or 3');
  // Interleave worker counts so later repetitions expose order/warmup effects.
  return Array.from({ length: Number(repetitions) }, (_, i) =>
    [1, 2, 4].map((workers) => ({ workers, repetition: i + 1 })),
  ).flat();
}
export function currentRunDirectory(workers, repetition, root = currentOutput) {
  assert.ok(['1', '2', '4'].includes(String(workers)), 'Workers must be 1, 2 or 4');
  assert.ok(['1', '2', '3'].includes(String(repetition)), 'Invalid repetition');
  return path.join(root, 'runs', `workers-${workers}`, `repeat-${repetition}`);
}
export function currentStateCheck(id) {
  return (
    {
      'components-popover--variants': 'closed-popover',
      'components-emoji-picker--with-popover': 'closed-emoji-picker',
      'components-tooltip--variants': 'composite-tooltips',
    }[id] ?? 'url-initial-state'
  );
}
export function currentStoryIds(index) {
  assert.ok(index?.entries && typeof index.entries === 'object', 'Missing Storybook index');
  const entries = Object.entries(index.entries).filter(([, entry]) => entry.type === 'story');
  assert.ok(entries.length, 'No Storybook stories');
  for (const [id, entry] of entries) {
    assert.equal(id, entry.id, 'Index key/ID mismatch');
    assert.match(id, /^[a-z0-9][a-z0-9-]*$/, 'Unsupported story ID');
  }
  return entries.map(([id]) => id).sort();
}
function parameterRecord(value, key) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Invalid ' + key);
}
function captureParameters(story) {
  const percy = story.percy ?? {};
  parameterRecord(percy, 'Percy parameters');
  const unsupported = Object.keys(percy).filter(
    (k) => !['args', 'globals', 'skip', 'name', 'globalShow'].includes(k),
  );
  assert.deepEqual(unsupported, [], 'Review new capture parameters');
  if (percy.skip !== undefined) assert.equal(typeof percy.skip, 'boolean');
  for (const key of ['args', 'globals'])
    if (percy[key] !== undefined) parameterRecord(percy[key], key);
  return percy;
}
export function createCurrentInventory(index, extracted, source, percyCSS) {
  const ids = currentStoryIds(index);
  assert.ok(Array.isArray(extracted), 'Missing extracted metadata');
  assert.deepEqual(extracted.map((s) => s.id).sort(), ids, 'Index/runtime inventory mismatch');
  const names = new Set();
  const entries = [...extracted]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((story) => {
      const percy = captureParameters(story);
      const name = percy.name ?? story.percyName;
      assert.ok(
        typeof name === 'string' && name.trim() && !names.has(name),
        'Missing/duplicate capture name',
      );
      names.add(name);
      return {
        id: story.id,
        name,
        percy,
        stateCheck: currentStateCheck(story.id),
        excluded: percy.skip === true,
        sourceIssue:
          story.id === 'components-emoji--custom-emoji'
            ? 'Source :shipit: is unregistered; this manual view uses registered :blinkingguy: with a local SVG fixture.'
            : null,
      };
    });
  assert.ok(
    entries.some((e) => !e.excluded),
    'No selected stories',
  );
  assert.equal(typeof percyCSS, 'string');
  return { version: 1, policy: currentPolicy, source, percyCSS, entries };
}
export function readCurrentInventory(file = currentInventoryFile) {
  const inventory = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(inventory.version, 1);
  assert.deepEqual(inventory.policy, currentPolicy, 'Capture policy changed');
  const index = {
    entries: Object.fromEntries(
      inventory.entries.map((entry) => [entry.id, { id: entry.id, type: 'story' }]),
    ),
  };
  const rebuilt = createCurrentInventory(
    index,
    inventory.entries.map((e) => ({ ...e, percyName: e.name })),
    inventory.source,
    inventory.percyCSS,
  );
  assert.deepEqual(inventory, rebuilt, 'Invalid inventory decisions');
  return inventory;
}
export function currentSelection(inventory) {
  return inventory.entries.filter((entry) => !entry.excluded);
}
