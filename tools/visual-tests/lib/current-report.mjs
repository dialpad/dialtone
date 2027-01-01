import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { assertCurrentHealth } from './current-health.mjs';
import { currentCampaign } from './current-campaign.mjs';
import { assertCurrentViewPixels } from './current-fixture-policy.mjs';
import { currentSelection, currentRunDirectory, sha256 } from './current-capture.mjs';

function specs(suites) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...specs(suite.suites ?? [])]);
}
function assertCaptureEvidence(state, png, inventory, entry, plan, browserVersion) {
  assert.deepEqual(
    {
      id: state.id,
      name: state.name,
      workers: state.workers,
      repetition: state.repetition,
      source: state.source,
      policy: state.policy,
    },
    {
      id: entry.id,
      name: entry.name,
      ...plan,
      source: inventory.source,
      policy: inventory.policy,
    },
    'Capture identity/provenance mismatch',
  );
  assert.equal(state.browserVersion, browserVersion, 'Browser version changed');
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG');
  assert.ok(png.length >= 24, 'Truncated PNG');
  assert.equal(png.readUInt32BE(16), 1280, 'Unexpected PNG width');
  assert.equal(png.readUInt32BE(20), state.clip.height, 'Unexpected PNG height');
  assert.ok(state.clip.height >= 1024, 'Truncated capture framing');
  assert.deepEqual(
    state.png,
    { sha256: sha256(png), width: 1280, height: state.clip.height },
    'Changed PNG bytes',
  );
  assertCurrentHealth(state);
  assertCurrentViewPixels(png, state);
  assert.equal(typeof state.effectiveState.args, 'object', 'Missing effective args');
  assert.equal(typeof state.effectiveState.globals, 'object', 'Missing effective globals');
  assert.ok(state.timings && Object.keys(state.timings).length > 0, 'Missing timings');
  assert.ok(
    Object.values(state.timings).every(
      (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0,
    ),
    'Invalid timings',
  );
}
function oneAttempt(spec) {
  let result = { status: 'missing', duration: null };
  const errors = [];
  try {
    assert.equal(spec.tests.length, 1);
    assert.equal(spec.tests[0].results.length, 1);
    assert.ok(spec.tests[0].results[0]);
    result = spec.tests[0].results[0];
    assert.equal(result.retry, 0);
    assert.equal(result.status, 'passed');
  } catch {
    errors.push('Case did not pass in one attempt');
  }
  return { status: result.status, durationMs: result.duration, errors };
}
function candidateEvidence(inventory, entry, plan, directory, browserVersion) {
  const relative = path.join(
    'runs',
    `workers-${plan.workers}`,
    `repeat-${plan.repetition}`,
    'candidates',
    entry.id,
  );
  const errors = [];
  let state, png;
  try {
    state = JSON.parse(
      readFileSync(path.join(directory, 'candidates', entry.id + '.json'), 'utf8'),
    );
    png = readFileSync(path.join(directory, 'candidates', entry.id + '.png'));
    assertCaptureEvidence(state, png, inventory, entry, plan, browserVersion);
  } catch (error) {
    errors.push('Capture evidence: ' + String(error));
  }
  const details = state ?? {};
  return {
    errors,
    image: png ? relative + '.png' : null,
    state: state ? relative + '.json' : null,
    sha256: png ? sha256(png) : null,
    effectiveState: details.effectiveState ?? null,
    timings: details.timings ?? null,
  };
}
function readCurrentCase(inventory, entry, plan, directory, found, browserVersion) {
  const result = oneAttempt(found.find((s) => s.title === entry.id));
  const evidence = candidateEvidence(inventory, entry, plan, directory, browserVersion);
  return {
    id: entry.id,
    name: entry.name,
    ...result,
    ...evidence,
    errors: [...result.errors, ...evidence.errors],
  };
}
export function readCurrentRun(inventory, plan, wallMs, exitCode, browserVersion, root) {
  const directory = currentRunDirectory(plan.workers, plan.repetition, root);
  const issues = [];
  let found = [];
  try {
    const report = JSON.parse(
      readFileSync(path.join(directory, 'visual/results/results.json'), 'utf8'),
    );
    found = specs(report.suites);
    assert.equal(report.config.workers, plan.workers, 'Playwright worker count changed');
    assert.equal(report.stats.skipped, 0, 'Skipped cases');
    assert.equal(report.stats.flaky, 0, 'Flaky cases');
    assert.equal(report.errors?.length ?? 0, 0, 'Reporter errors');
  } catch (error) {
    issues.push('Playwright report: ' + String(error));
  }
  const selected = currentSelection(inventory);
  if (!isDeepStrictEqual(found.map((s) => s.title).sort(), selected.map((s) => s.id).sort()))
    issues.push('Incomplete or duplicated Playwright selection');
  if (exitCode !== 0) issues.push('Capture process exited ' + exitCode);
  const cases = selected.map((entry) =>
    readCurrentCase(inventory, entry, plan, directory, found, browserVersion),
  );
  return {
    ...plan,
    wallMs,
    exitCode,
    issues,
    cases,
    report: path.join(
      'runs',
      `workers-${plan.workers}`,
      `repeat-${plan.repetition}`,
      'visual/reports/index.html',
    ),
    healthy: issues.length === 0 && cases.every((c) => c.errors.length === 0),
  };
}
function scalingRatio(qualified, base, row) {
  if (!qualified || !(base > 0) || !(row.medianMs > 0)) return null;
  return base / row.medianMs;
}
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
export function summarizeCurrentRuns(inventory, runs, expectedRuns, fatalError = null, campaign = 'benchmark') {
  const { controlWorkers } = currentCampaign(campaign);
  const control = runs.find((r) => r.workers === controlWorkers && r.repetition === 1);
  const images = currentSelection(inventory).map((entry) => {
    const first = control?.cases.find((c) => c.id === entry.id);
    const initial = first?.sha256;
    const observations = runs.map((r) => ({
      workers: r.workers,
      repetition: r.repetition,
      ...r.cases.find((c) => c.id === entry.id),
    }));
    return {
      id: entry.id,
      name: entry.name,
      sourceIssue: entry.sourceIssue,
      stable:
        Boolean(initial) &&
        runs.length === expectedRuns &&
        observations.every(
          (c) => c.sha256 === initial && isDeepStrictEqual(c.effectiveState, first.effectiveState),
        ),
      observations,
    };
  });
  const healthy = !fatalError && runs.length === expectedRuns && runs.every((r) => r.healthy);
  const stable = images.every((image) => image.stable);
  const timing = [1, 2, 4].map((workers) => {
    const selected = runs.filter((r) => r.workers === workers),
      values = selected.map((r) => r.wallMs);
    return {
      workers,
      runs: selected.length,
      allHealthy: selected.length > 0 && selected.every((r) => r.healthy),
      medianMs: values.length ? median(values) : null,
      minMs: values.length ? Math.min(...values) : null,
      maxMs: values.length ? Math.max(...values) : null,
    };
  });
  const qualified = healthy && stable;
  for (const row of timing) row.speedup = scalingRatio(qualified, timing[0].medianMs, row);
  return {
    selected: images.length,
    excluded: inventory.entries.filter((e) => e.excluded),
    healthy,
    stable,
    qualityPassed: healthy && stable,
    timing,
    images,
  };
}
const html = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        38: '&amp;',
        60: '&lt;',
        62: '&gt;',
        34: '&quot;',
        39: '&#39;',
      })[c.charCodeAt(0)],
  );
function timingRow(row) {
  const seconds = (value) => (value === null ? 'n/a' : (value / 1000).toFixed(2));
  const speedup = row.speedup === null ? 'unvalidated' : row.speedup.toFixed(2) + '×';
  return `<tr><td>${row.workers}</td><td>${row.runs}</td><td>${row.allHealthy}</td>
    <td>${seconds(row.medianMs)}</td><td>${seconds(row.minMs)}–${seconds(row.maxMs)}</td><td>${speedup}</td></tr>`;
}
function observationHTML(capture, name) {
  const image = capture.image
    ? `<a href="${html(capture.image)}"><img loading="lazy" src="${html(capture.image)}" alt="${html(name)}"></a>`
    : '<p>No image</p>';
  const state = capture.state
    ? `<p><a href="${html(capture.state)}">State and stage timings</a></p>`
    : '';
  return `<section><p>${capture.workers} workers / repetition ${capture.repetition}: ${html(capture.status)}<br>
    ${html(capture.errors?.join('; ') ?? '')}</p>${image}${state}</section>`;
}
function storyHTML(story) {
  return `<details><summary>${html(story.id)} — ${story.stable ? 'byte/state-stable' : 'missing/different'}</summary>
    ${story.sourceIssue ? `<p>Known source issue: ${html(story.sourceIssue)}</p>` : ''}
    <div class="images">${story.observations.map((capture) => observationHTML(capture, story.name)).join('')}</div></details>`;
}
export function currentReportHTML(report) {
  const title = report.campaign === 'paired-source' ? 'Current-source paired capture' : 'Current-source capture benchmark';
  const summary = report.comparison ?? {
    timing: [],
    images: [],
    excluded: [],
    selected: 0,
    qualityPassed: false,
  };
  const sourceIssues = summary.images.filter((story) => story.sourceIssue);
  const runs = (report.runs ?? [])
    .map(
      (run) =>
        `<li><a href="${html(run.report)}">${run.workers} workers / repetition ${run.repetition}</a>: healthy=${run.healthy}; ${html(run.issues.join('; '))}</li>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<style>body{font:16px system-ui;margin:2rem}td,th{padding:.5rem;border:1px solid #ccc;text-align:left}
table{border-collapse:collapse}.images{display:flex;gap:1rem;overflow:auto}
.images section{min-width:280px;max-width:420px}.images img{max-width:100%;max-height:600px;object-fit:contain;object-position:top}
summary{padding:.5rem;cursor:pointer}pre{white-space:pre-wrap}</style>
<h1>${title}</h1>
<p>Candidate captures only. No baseline approvals, Percy comparisons or validated regression-detection speedup.</p>
<p>Source: ${html(report.source?.sourceCommit ?? 'unavailable')}. Capture contracts and byte/state stability passed: ${summary.qualityPassed && !report.fatalError}.</p>
<p>Known source issues: ${sourceIssues.length}. ${sourceIssues.map((story) => `${html(story.id)}: ${html(story.sourceIssue)}`).join('; ')}</p>
<p><a href="summary.json">Complete JSON evidence and preparation timings</a>.
Each run includes browser startup and capture/reporting; excludes shared build, inventory and source audits.
Full CI time, queue and cleanup are separate.</p><pre>${html(report.fatalError ?? '')}</pre>
<table><tr><th>Workers</th><th>Runs</th><th>Healthy</th><th>Median seconds</th><th>Range seconds</th><th>Validated capture scaling</th></tr>
${summary.timing.map(timingRow).join('')}</table>
<p>Selected: ${summary.selected}; excluded by explicit story skip: ${summary.excluded.length}.
Capture failures remain failures, even when images match. Missing/unstable/unhealthy results suppress speedup claims.</p>
<ul>${runs}</ul>${summary.images.map(storyHTML).join('')}</html>`;
}
