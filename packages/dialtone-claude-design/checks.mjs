#!/usr/bin/env node
// Runs every check on a finished build in out/, headless, and exits 1 if any fails:
//   check.mjs --run         sampled token values in bundle.css and in tokens.json, against the source JSON
//   check-cards.mjs --run   every card loads in both themes with no console error
//   a11y-check.mjs          names, ids, focus, contrast and the nested theme fixture on every card
//   role-check.mjs          the cards pass (Dialtone's known issues listed as upstream), and each fixture still fails
//                           with exactly the findings it was written to produce
//   coverage floor          the build has at least as many cards, rendered examples, presets, state frames, API tables,
//                           class maps, colors and text styles as COVERAGE_FLOOR
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Errors and warnings each fixture must produce: fewer means a rule stopped catching its case.
const FIXTURES = {
  'accessibility.dc.html': { errors: 12, warnings: 1 },
  'bound-classes.dc.html': { errors: 3, warnings: 0 },
  'markup-rules.dc.html': { errors: 13, warnings: 3 },
  'settings-artboard.dc.html': { errors: 21, warnings: 17 },
};

// What a build must still contain: a Dialtone change that loses a card, an example or a state frame fails here instead
// of shipping a thinner system. Raise a number when the system grows; lower one only on purpose, in the same PR as the
// change that loses it.
const COVERAGE_FLOOR = [
  ['cards', 60, (c) => c.components.cards],
  ['rendered docs examples', 383, (c) => c.components.examplesRendered],
  ['rendered presets', 279, (c) => c.components.presets.rendered],
  ['state frame pairs', 21, (c) => c.components.states.pairs],
  ['API tables', 66, (c) => c.components.step3.apiTables],
  ['class maps', 46, (c) => c.components.step3.classMaps],
  ['colors', 422, (c) => c.colors],
  ['text styles', 29, (c) => c.textStyles],
];

const run = (args) => spawnSync(process.execPath, args, { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const failures = [];
for (const args of [['check.mjs', '--run'], ['check-cards.mjs', '--run'], ['a11y-check.mjs'], ['role-check.mjs', '--upstream', 'out/project/components']]) {
  const r = run(args);
  console.log(`${args.join(' ')}: exit ${r.status}`);
  if (r.status !== 0) failures.push(`${args.join(' ')} exited ${r.status}:\n${r.stdout.slice(-2000)}`);
}
for (const [file, want] of Object.entries(FIXTURES)) {
  const r = run(['role-check.mjs', '--json', path.join('fixtures', file)]);
  const got = r.status === 1 ? JSON.parse(r.stdout) : null;
  console.log(`role-check fixtures/${file}: ${got ? `${got.errors} errors, ${got.warnings} warnings` : `exit ${r.status}`}`);
  if (!got || got.errors !== want.errors || got.warnings !== want.warnings) failures.push(`fixtures/${file}: want ${want.errors} errors and ${want.warnings} warnings`);
}
const counts = JSON.parse(fs.readFileSync(path.join(HERE, 'out/report.json'), 'utf8')).counts;
for (const [label, floor, count] of COVERAGE_FLOOR) {
  if (count(counts) < floor) failures.push(`coverage: ${count(counts)} ${label}, the floor is ${floor}`);
}
console.log(`coverage floor: ${COVERAGE_FLOOR.map(([label, , count]) => `${count(counts)} ${label}`).join(', ')}`);
for (const f of failures) console.error(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
