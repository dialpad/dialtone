import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { currentRunDirectory, currentSelection, readCurrentInventory, sha256 } from './current-capture.mjs';
import { readCurrentRun, summarizeCurrentRuns } from './current-report.mjs';
import { currentCampaign } from './current-campaign.mjs';

const require = createRequire(import.meta.url);
export const reviewRoot = fileURLToPath(new URL('../test-output/current-review/', import.meta.url));
export const coverageFile = fileURLToPath(new URL('../coverage.json', import.meta.url));
export const json = (value) => JSON.stringify(value, null, 2) + '\n';
export function reviewName(value) {
  assert.match(value ?? '', /^[a-z0-9][a-z0-9-]{0,79}$/, 'Use a bounded lowercase review/set/workspace name');
  return value;
}
// All writes live beneath this ignored root. Walk each component before creating it.
export function reviewDirectory(...parts) {
  let directory = path.dirname(path.dirname(reviewRoot));
  for (const part of ['test-output', 'current-review', ...parts]) {
    reviewName(part);
    directory = path.join(directory, part);
    const stat = lstatSync(directory, { throwIfNoEntry: false });
    if (stat) assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Unsafe review directory');
    else mkdirSync(directory);
  }
  return directory;
}
export function reviewPaths(workspace, review) {
  reviewName(workspace);
  const root = path.join(reviewRoot, workspace);
  return {
    root,
    sets: path.join(root, 'sets'),
    report: path.join(root, 'reports', reviewName(review)),
  };
}
export function readRegular(root, relative) {
  const file = path.resolve(root, relative);
  const rel = path.relative(root, file);
  assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), 'Path escapes review evidence');
  let cursor = path.resolve(root);
  const parts = rel.split(path.sep);
  for (const [i, part] of ['', ...parts].entries()) {
    if (part) cursor = path.join(cursor, part);
    const stat = lstatSync(cursor);
    assert.ok(!stat.isSymbolicLink(), 'Symlinked evidence is forbidden');
    assert.ok(i === parts.length ? stat.isFile() : stat.isDirectory(), 'Invalid evidence path');
  }
  return readFileSync(file);
}
export function readJSON(root, relative) {
  return JSON.parse(readRegular(root, relative).toString('utf8'));
}
export function checkSource(source) {
  assert.equal(source?.version, 2, 'Missing source/build provenance');
  assert.match(source.sourceCommit ?? '', /^[a-f0-9]{40}$/);
  assert.equal(source.captureCommit, source.sourceCommit);
  for (const key of ['sourceFingerprint', 'indexHash', 'outputHash'])
    assert.match(source[key] ?? '', /^[a-f0-9]{64}$/, 'Missing source/build hash');
}
export function currentCoverage() {
  const bytes = readFileSync(coverageFile);
  const coverage = JSON.parse(bytes);
  assert.ok(Array.isArray(coverage.stories) && coverage.stories.length);
  const ids = new Set();
  for (const story of coverage.stories) {
    reviewName(story.id);
    assert.ok(!ids.has(story.id), 'Duplicate coverage ID');
    ids.add(story.id);
    assert.ok(['pilot', 'pending', 'excluded'].includes(story.decision), 'Unknown coverage decision');
  }
  return { hash: sha256(bytes), stories: coverage.stories };
}
export function assertReviewCoverage(inventory, coverage = currentCoverage()) {
  const selected = coverage.stories.filter((s) => s.decision !== 'excluded').map((s) => s.id).sort();
  const excluded = coverage.stories.filter((s) => s.decision === 'excluded').map((s) => s.id).sort();
  assert.deepEqual(currentSelection(inventory).map((s) => s.id).sort(), selected,
    'Capture selection does not match current coverage; capture every selected story');
  assert.deepEqual(inventory.entries.filter((s) => s.excluded).map((s) => s.id).sort(), excluded,
    'Capture exclusions do not match reviewed coverage');
}
function captureSummary(root, inventory) {
  const summary = readJSON(root, 'summary.json');
  assert.equal(summary.schemaVersion, 1);
  assert.equal(summary.candidateOnly, true);
  assert.equal(summary.fatalError, null);
  assert.deepEqual(summary.source, inventory.source);
  assert.deepEqual(summary.policy, inventory.policy);
  assert.equal(summary.inventorySHA256, sha256(readRegular(root, 'inventory.json')));
  assert.match(summary.harnessCommit ?? '', /^[a-f0-9]{40}$/);
  const version = require('@playwright/test/package.json').version;
  assert.equal(summary.renderer?.architecture, 'amd64', 'Only native AMD64 candidates can be reviewed');
  assert.equal(summary.renderer.playwright, version, 'Renderer version changed');
  assert.equal(summary.renderer.image, `mcr.microsoft.com/playwright:v${version}-noble`);
  assert.match(summary.browserVersion ?? '', /^\d+\.\d+\.\d+\.\d+$/);
  // captureCommit is added after the build stamp; all stamped fields must still match.
  const buildSource = { ...inventory.source };
  delete buildSource.captureCommit;
  assert.deepEqual(summary.build?.source, buildSource, 'Build provenance differs from captured source');
  const { plan } = currentCampaign(summary.campaign ?? 'benchmark', summary.plan?.length === 9 ? '3' : '2');
  assert.deepEqual(summary.plan, plan, 'Incomplete repeatability plan');
  assert.equal(summary.runs?.length, plan.length);
  return { summary, plan };
}
export function loadReviewCapture(root, workers = '4', repetition = '1') {
  root = path.resolve(root);
  readRegular(root, 'inventory.json');
  const inventory = readCurrentInventory(path.join(root, 'inventory.json'));
  assertReviewCoverage(inventory);
  checkSource(inventory.source);
  const { summary, plan } = captureSummary(root, inventory);
  const files = currentSelection(inventory).flatMap((e) => [e.id + '.json', e.id + '.png']).sort();
  const runs = plan.map((item, i) => {
    const directory = currentRunDirectory(item.workers, item.repetition, root);
    for (const file of files) readRegular(root, path.relative(root, path.join(directory, 'candidates', file)));
    assert.deepEqual(readdirSync(path.join(directory, 'candidates')).sort(), files, 'Unexpected candidate files');
    readRegular(root, path.relative(root, path.join(directory, 'visual/results/results.json')));
    assert.deepEqual({ workers: summary.runs[i].workers, repetition: summary.runs[i].repetition }, item);
    const run = readCurrentRun(inventory, item, summary.runs[i].wallMs,
      summary.runs[i].exitCode, summary.browserVersion, root);
    assert.deepEqual(run, summary.runs[i], 'Retained run/report evidence changed');
    return run;
  });
  const comparison = summarizeCurrentRuns(inventory, runs, plan.length, summary.fatalError, summary.campaign ?? 'benchmark');
  assert.deepEqual(comparison, summary.comparison, 'Retained repeatability report changed');
  assert.ok(comparison.qualityPassed, 'Capture health/repeatability gate failed');
  const directory = currentRunDirectory(workers, repetition, root);
  assert.ok(plan.some((p) => p.workers === Number(workers) && p.repetition === Number(repetition)));
  return { root, inventory, summary, directory, summaryHash: sha256(readRegular(root, 'summary.json')) };
}
export function rendererContract(capture) {
  return {
    policy: capture.inventory.policy,
    percyCSS: capture.inventory.percyCSS,
    renderer: {
      architecture: capture.summary.renderer.architecture,
      playwright: capture.summary.renderer.playwright,
      image: capture.summary.renderer.image,
      browserVersion: capture.summary.browserVersion,
    },
  };
}
export function storyContract(entry, state) {
  return { entry, effectiveState: state.effectiveState };
}
export function loadReviewSet(workspace, name) {
  const root = reviewDirectory(reviewName(workspace), 'sets', reviewName(name));
  const file = path.join(root, 'manifest.json');
  if (!lstatSync(file, { throwIfNoEntry: false })) return { root, hash: null, manifest: null };
  const bytes = readRegular(root, 'manifest.json');
  const manifest = JSON.parse(bytes);
  assert.equal(manifest.version, 1);
  assert.equal(manifest.set, name);
  assert.ok(Array.isArray(manifest.entries));
  const ids = new Set();
  for (const entry of manifest.entries) {
    reviewName(entry.id);
    assert.ok(!ids.has(entry.id), 'Duplicate approved ID');
    ids.add(entry.id);
    assert.match(entry.pngHash ?? '', /^[a-f0-9]{64}$/);
    assert.equal(sha256(readRegular(root, `images/${entry.pngHash}.png`)), entry.pngHash, 'Approved image changed');
    checkSource(entry.source);
    assert.equal(entry.contract.entry.id, entry.id);
    assert.ok(entry.approval?.reviewer && entry.approval?.reason, 'Missing approval provenance');
  }
  return { root, hash: sha256(bytes), manifest };
}
