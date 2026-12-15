#!/usr/bin/env node
// Runs every check on a finished build in out/, headless, and exits 1 if any fails:
//   check.mjs --run         sampled token values in bundle.css and in tokens.json, against the source JSON
//   check-cards.mjs --run   every card loads in both themes with no console error
//   a11y-check.mjs          names, ids, focus, contrast and the nested theme fixture on every card
//   role-check.mjs          the cards pass (Dialtone's known issues listed as upstream), and each fixture still fails
//                           with exactly the findings it was written to produce
//   scrub.mjs               nothing private in what the build emits
//   coverage floor          the build has at least as many cards, rendered examples, presets, state frames, API tables,
//                           class maps, colors and text styles as COVERAGE_FLOOR
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// The findings each fixture must produce, by rule and severity: a rule that stops catching its case fails here even
// when another rule's count happens to rise. A list of line numbers pins each finding to its case, so a case that
// starts passing can't hide behind one that starts failing.
const FIXTURES = {
  'accessibility.dc.html': {
    'base-color error': 1, 'component-first error': 1, 'contrast error': 1, 'deprecated error': 2, 'focus error': 1,
    'font-shorthand warning': 1, 'ids error': 3, 'name error': 1, 'role error': 1, 'unknown-class error': 1,
  },
  'bound-classes.dc.html': { 'component-first error': 1, 'legacy-class error': 2 },
  // Stylesheet findings carry the <style> element's line (7).
  'chart-marks.dc.html': { 'role error': [7, 7, 32, 35, 41, 43, 45, 48, 49, 52, 54] },
  'markup-rules.dc.html': {
    'component-first error': 5, 'component-override error': 1, 'frame-text warning': 1, 'legacy-class error': 3,
    'logical warning': 1, 'name error': 4, 'unknown-class warning': 1,
  },
  'settings-artboard.dc.html': {
    'base-color error': 1, 'component-first error': 4, 'contrast error': 1, 'font-shorthand warning': 16,
    'frame-text warning': 1, 'raw-size error': 2, 'role error': 13,
  },
};

// What a build must still contain: a Dialtone change that loses a card, an example or a state frame fails here instead
// of shipping a thinner system. Raise a number when the system grows; lower one only on purpose, in the same PR as the
// change that loses it.
const COVERAGE_FLOOR = [
  ['cards', 59, (c) => c.components.cards],
  ['rendered docs examples', 370, (c) => c.components.examplesRendered],
  ['rendered presets', 269, (c) => c.components.presets.rendered],
  ['state frame pairs', 21, (c) => c.components.states.pairs],
  ['API tables', 63, (c) => c.components.step3.apiTables],
  ['class maps', 45, (c) => c.components.step3.classMaps],
  ['colors', 420, (c) => c.colors],
  ['text styles', 29, (c) => c.textStyles],
];

const run = (args) => spawnSync(process.execPath, args, { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const failures = [];
const steps = [
  ['check.mjs', '--run'],
  ['check-cards.mjs', '--run'],
  ['a11y-check.mjs'],
  ['role-check.mjs', '--upstream', 'out/project/components'],
  ['scrub.mjs', 'out/project', 'out/manifest.json'],
];
for (const args of steps) {
  const r = run(args);
  console.log(`${args.join(' ')}: exit ${r.status}`);
  if (r.status !== 0) failures.push(`${args.join(' ')} exited ${r.status}:\n${r.stdout.slice(-2000)}`);
}
for (const [file, want] of Object.entries(FIXTURES)) {
  const r = run(['role-check.mjs', '--json', path.join('fixtures', file)]);
  const lines = {};
  if (r.status === 1) {
    for (const f of JSON.parse(r.stdout).findings) (lines[`${f.rule} ${f.severity}`] ??= []).push(Number(/:(\d+)/.exec(f.where)?.[1]));
  }
  const got = Object.fromEntries(Object.entries(lines).map(([k, l]) => [k, Array.isArray(want[k]) ? l.sort((a, b) => a - b).join(',') : l.length]));
  for (const k of Object.keys(want)) if (Array.isArray(want[k])) want[k] = want[k].join(',');
  const differ = [...new Set([...Object.keys(want), ...Object.keys(got)])].filter(k => want[k] !== got[k]);
  console.log(`role-check fixtures/${file}: ${differ.length ? 'differs' : 'as expected'}`);
  if (r.status !== 1 || differ.length) {
    failures.push(`fixtures/${file}: ${differ.map(k => `${k}: want ${want[k] ?? 0}, got ${got[k] ?? 0}`).join('; ') || `exit ${r.status}`}`);
  }
}
const counts = JSON.parse(fs.readFileSync(path.join(HERE, 'out/report.json'), 'utf8')).counts;
for (const [label, floor, count] of COVERAGE_FLOOR) {
  if (count(counts) < floor) failures.push(`coverage: ${count(counts)} ${label}, the floor is ${floor}`);
}
console.log(`coverage floor: ${COVERAGE_FLOOR.map(([label, , count]) => `${count(counts)} ${label}`).join(', ')}`);
for (const f of failures) console.error(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
