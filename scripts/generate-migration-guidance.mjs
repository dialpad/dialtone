// Derive search/lint data from the unchanged preferred migration-helper configs, and
// write each deprecated size, space and success token's $deprecated text and
// $extensions.dt.deprecation record into the token source.
// The extractors accept only bounded flat maps and sets: numeric/identifier keys,
// single-quoted string values, commas and line comments. Other syntax fails closed;
// update scripts/lib/migration-guidance.mjs deliberately if a source changes shape.
// Never evaluate the configs.
// Run with --check to verify all committed outputs without writing them.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyDeprecations, computeDeprecations, extractMap, GATED_MIGRATIONS, HELPER_ROOT, HELPER_VERSION, readDeprecationInputs, renderMigrationCommand, TOKEN_ROOT } from './lib/migration-guidance.mjs';

const dataFile = 'packages/dialtone-css/postcss/migration-guidance.json';
// The token records also read success-to-positive.mjs and the token files; those
// inputs feed only the token files, so they are not listed in _sources.
const sources = {
  space: `${HELPER_ROOT}/configs/space-to-spacing.mjs`,
  utility: `${HELPER_ROOT}/configs/utility-class-to-token-stops.mjs`,
  size: `${HELPER_ROOT}/configs/size-to-layout.mjs`,
  flex: 'packages/dialtone-css/lib/build/less/utilities/flex.less',
};
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const inputs = readDeprecationInputs(read);
const { maps } = inputs;
const deprecations = computeDeprecations(inputs);
const utility = read(sources.utility);
const guidance = {
  SPACE_TOKEN_MAP: maps.SPACE_TOKEN_MAP,
  ...Object.fromEntries(['SIZING_MAP', 'SPACING_MAP', 'NEGATIVE_SPACING_MAP', 'SPACING_LAYOUT_MAP', 'RADIUS_MAP', 'RADIUS_PAIR_PREFIX_MAP'].map(name => [name, extractMap(utility, name)])),
  SIZE_SPACING_MAP: maps.SIZE_SPACING_MAP,
  SIZE_LAYOUT_MAP: maps.SIZE_LAYOUT_MAP,
  SIZE_BEYOND_LAYOUT_SCALE: maps.SIZE_BEYOND_LAYOUT_SCALE,
};

// Search/lint advice must account for this shipped legacy declaration's 1px value.
// It is an observed exception, not a change to any automatic migration config.
const flexRules = [...read(sources.flex).matchAll(/\.d-flg2\s*>\s*\*\s*\{([^}]+)\}/g)];
if (flexRules.length !== 1 || !/--fl-gap:\s*var\(--dt-spacing-1\)/.test(flexRules[0][1])) {
  throw new Error('Recheck the d-flg2 recommendation against its source declaration');
}
guidance.UTILITY_REVIEW_REQUIRED = {
  'd-flg2': 'Legacy d-flg2 resolves to 1px; its suffix does not identify its value. Manual layout review required.',
};

function writeOrCheck (path, content) {
  const file = new URL(`../${path}`, import.meta.url);
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== content) throw new Error(`Stale migration data: ${fileURLToPath(file)}; run node scripts/generate-migration-guidance.mjs`);
  } else {
    mkdirSync(dirname(fileURLToPath(file)), { recursive: true });
    writeFileSync(file, content);
  }
}

const outputs = [
  [dataFile, `${JSON.stringify({ _generated: 'node scripts/generate-migration-guidance.mjs; do not edit.', _sources: Object.values(sources), ...guidance }, null, 2)}\n`],
];

const projections = {
  'eslint-plugin-dialtone': ['SIZING_MAP', 'SPACING_MAP', 'NEGATIVE_SPACING_MAP', 'SPACING_LAYOUT_MAP', 'RADIUS_MAP', 'RADIUS_PAIR_PREFIX_MAP', 'UTILITY_REVIEW_REQUIRED'],
  'stylelint-plugin-dialtone': ['SPACE_TOKEN_MAP'],
};
for (const [pkg, keys] of Object.entries(projections)) {
  outputs.push([`packages/${pkg}/lib/generated/migration-guidance.json`, `${JSON.stringify(Object.fromEntries(keys.map(key => [key, guidance[key]])), null, 2)}\n`]);
}
// CLI and MCP render the migration command from this committed projection, never from
// installed data. Every command is null until HELPER_VERSION is set.
outputs.push(['packages/dialtone-query-core/src/migration-commands.json', `${JSON.stringify({
  _generated: 'node scripts/generate-migration-guidance.mjs; do not edit.',
  helperVersion: HELPER_VERSION,
  commands: Object.fromEntries(GATED_MIGRATIONS.map(id => [id, renderMigrationCommand(id)])),
}, null, 2)}\n`]);
for (const [set, records] of deprecations) {
  outputs.push([`${TOKEN_ROOT}/${set}.json`, applyDeprecations(inputs.files[set], records)]);
}

// Every output is rendered before the first write, so a failure leaves them all as they were.
for (const [path, content] of outputs) writeOrCheck(path, content);
