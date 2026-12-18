#!/usr/bin/env node
// Runs every check on a finished build in out/, headless, and exits 1 if any fails:
//   check.mjs --run         sampled token values in bundle.css and in tokens.json, against the source JSON
//   check-cards.mjs --run   every card loads in both themes with no console error
//   theme-check.mjs         a dark container in a light page and the reverse follow their own data-theme
//   host-check.mjs          mounted components inside the canvas's host wrapper compute the same styles as without it
//   role-check.mjs          the cards pass (Dialtone's known issues listed as upstream), and each fixture still fails
//                           with exactly the findings it was written to produce
//   scrub.mjs               nothing private in the system (out/project) or its manifest (out/manifest.json)
//   test/browser/           the mounted bundle and the render harness in its browser, with the published packages generate.mjs fetched
//   coverage floor          the build has at least as many cards, docs examples, presets, state frames, API tables,
//                           class maps, colors and text styles as COVERAGE_FLOOR
//   coverage gate           every docs example, state pair and card grid coverage.json lists is still there
//                           (lib/coverage.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { coverageFailures, coverageFloors } from './lib/coverage.mjs';
import { withGuide } from './lib/guide.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const COVERAGE = JSON.parse(fs.readFileSync(path.join(HERE, 'coverage.json'), 'utf8'));
// The docs examples and state pairs the build must have: coverage.json's, less those excused.
const LISTED = coverageFloors(COVERAGE);
// The findings each fixture must produce, by rule and severity: a rule that stops catching its case fails here even
// when another rule's count happens to rise. A list of line numbers pins each finding to its case, so a case that
// starts passing can't hide behind one that starts failing.
const FIXTURES = {
  'bound-classes.dc.html': { 'component-first error': 1, 'legacy-class error': 2 },
  // Stylesheet findings carry the <style> element's line (7).
  'chart-marks.dc.html': { 'role error': [7, 7, 34, 37, 43, 45, 47, 50, 51, 54, 56, 60], 'raw-color error': [59] },
  'markup-rules.dc.html': {
    'component-first error': 5, 'component-override error': 1, 'frame-text warning': 1, 'legacy-class error': 3,
    'logical warning': 1, 'unknown-class warning': 1,
  },
  // x-imports of the mounted components: props, values, booleans, icon names and an inline style.
  'mounted.dc.html': { 'mounted-props error': [20, 21, 22, 23, 24, 25], 'mounted-style warning': [26] },
  // Markup a mounted Stack, Box, Text or Button renders the same, and markup it doesn't.
  'mount-fit.dc.html': { 'mount-fit warning': [13, 14, 15, 16, 17, 27, 28] },
  // Inline gap and padding over Stack and Box classes (raw px ones are raw sizes too), and Stack's inline direction.
  'fold-back.dc.html': { 'fold-back warning': [12, 13, 14, 15, 16, 17, 18, 19], 'raw-size error': [12, 14, 15, 20, 21, 24] },
  // Eight inline flex containers Stack's classes can set, and seven it can't (one with a raw gap).
  'stack-fit.dc.html': { 'raw-size error': [21], 'stack-fit warning': [12, 13, 14, 15, 16, 17, 18, 19] },
  'settings-artboard.dc.html': {
    'base-color error': 1, 'component-first error': 4, 'font-shorthand warning': 16,
    'frame-text warning': 1, 'raw-size error': 2, 'role error': 13, 'stack-fit warning': 13,
  },
};

// What a build must still contain: a Dialtone change that loses a card, an example or a state frame fails here instead
// of shipping a thinner system. Raise a number when the system grows; lower one only on purpose, in the same PR as the
// change that loses it. Cards, API tables and class maps went down with the pages EXCLUDED_DOCS_PAGES leaves out.
const COVERAGE_FLOOR = [
  ['cards', 56, (c) => c.components.cards],
  ['docs examples in the system', LISTED.examples, (c) => c.components.examplesEmitted],
  ['rendered presets', 269, (c) => c.components.presets.rendered],
  ['state frame pairs', LISTED.statePairs, (c) => c.components.states.pairs],
  ['API tables', 62, (c) => c.components.step3.apiTables],
  ['class maps', 44, (c) => c.components.step3.classMaps],
  ['colors', 420, (c) => c.colors],
  ['text styles', 29, (c) => c.textStyles],
];

const run = (args) => spawnSync(process.execPath, args, { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const failures = [];
const steps = [
  ['check.mjs', '--run'],
  ['check-cards.mjs', '--run'],
  ['theme-check.mjs'],
  ['host-check.mjs'],
  ['role-check.mjs', '--upstream', 'out/project/components'],
  ['scrub.mjs', 'out/project', 'out/manifest.json'],
  ['--test', 'test/browser/mounted.test.mjs'],
  ['--test', 'test/browser/render.test.mjs'],
];
// The browser test renders with the packages generate.mjs fetched for this build, in .work/published, whatever the
// environment held before.
process.env.DIALTONE_PUBLISHED_DIR = path.join(HERE, '.work', 'published');
for (const args of steps) {
  const r = run(args);
  console.log(`${args.join(' ')}: exit ${r.status}`);
  if (r.status !== 0) failures.push(`${args.join(' ')} exited ${r.status}:\n${r.stdout.slice(-2000)}`);
}
for (const [file, want] of Object.entries(FIXTURES)) {
  const r = run(['role-check.mjs', '--json', path.join('fixtures', file)]);
  const lines = {};
  // role-check exits 1 when it finds an error and 0 with warnings alone (the mount-fit fixture).
  const exit = Object.keys(want).some(k => k.endsWith(' error')) ? 1 : 0;
  if (r.status === 0 || r.status === 1) {
    for (const f of JSON.parse(r.stdout).findings) (lines[`${f.rule} ${f.severity}`] ??= []).push(Number(/:(\d+)/.exec(f.where)?.[1]));
  }
  const got = Object.fromEntries(Object.entries(lines).map(([k, l]) => [k, Array.isArray(want[k]) ? l.sort((a, b) => a - b).join(',') : l.length]));
  for (const k of Object.keys(want)) if (Array.isArray(want[k])) want[k] = want[k].join(',');
  const differ = [...new Set([...Object.keys(want), ...Object.keys(got)])].filter(k => want[k] !== got[k]);
  console.log(`role-check fixtures/${file}: ${differ.length ? 'differs' : 'as expected'}`);
  if (r.status !== exit || differ.length) {
    failures.push(`fixtures/${file}: ${differ.map(k => `${k}: want ${want[k] ?? 0}, got ${got[k] ?? 0}`).join('; ') || `exit ${r.status}`}`);
  }
}
const counts = JSON.parse(fs.readFileSync(path.join(HERE, 'out/report.json'), 'utf8')).counts;
for (const [label, floor, count] of COVERAGE_FLOOR) {
  if (count(counts) < floor) failures.push(`coverage: ${count(counts)} ${label}, the floor is ${floor}`);
}
console.log(`coverage floor: ${COVERAGE_FLOOR.map(([label, , count]) => `${count(counts)} ${label}`).join(', ')}`);
const lost = coverageFailures(counts, COVERAGE);
// Each loss points at its row of the maintenance guide (README.md, "When Dialtone changes"; lib/guide.mjs).
failures.push(...withGuide(lost));
console.log(`coverage gate: ${COVERAGE.examples.length} docs examples, ${COVERAGE.statePairs.length} state pairs and ${COVERAGE.cardGrids.length} card grids listed, ${lost.length} gone`);
for (const f of failures) console.error(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
