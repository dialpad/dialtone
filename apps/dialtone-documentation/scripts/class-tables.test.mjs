import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { test } from 'vitest';

// The class tables on component docs pages (<component-class-table>) come from these files.
const dataDir = fileURLToPath(new URL('../docs/_data/', import.meta.url));
// Built by dialtone-css:build, which this project's test target depends on.
const builtCss = readFileSync(
  fileURLToPath(new URL('../../../packages/dialtone-css/lib/dist/dialtone.css', import.meta.url)),
  'utf8',
);
const builtClasses = new Set([...builtCss.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m => m[1]));

const tables = readdirSync(dataDir)
  .filter(file => file.endsWith('.json'))
  .map(file => ({ file, classes: JSON.parse(readFileSync(`${dataDir}${file}`, 'utf8')).classes }))
  .filter(table => Array.isArray(table.classes));

// A name like d-badge--decorate-{$color} documents a family: some built class must start with its prefix.
const isBuilt = (name) => {
  const pattern = /^([^{]+)\{/.exec(name);
  return pattern ? [...builtClasses].some(c => c.startsWith(pattern[1])) : builtClasses.has(name);
};

test('every class a docs class table names is in the built dialtone-css', () => {
  const missing = tables.flatMap(({ file, classes }) => classes
    // Avatar's table documents data attributes (data-avatar-family="[1-12]"), not classes.
    .filter(row => !row.class.startsWith('data-') && !isBuilt(row.class))
    .map(row => `${file}: ${row.class}`));

  assert.deepEqual(missing, []);
});

test('every class a docs class table\'s "Applies to" names is in the built dialtone-css', () => {
  const missing = tables.flatMap(({ file, classes }) => classes.flatMap(row => [
    ...String(row.applies).matchAll(/\.(d-[\w-]*\w)(?![{\w-])/g),
  ]
    .filter(([, name]) => !builtClasses.has(name))
    .map(([, name]) => `${file}: ${row.class} applies to .${name}`)));

  assert.deepEqual(missing, []);
});
