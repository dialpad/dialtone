import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { test } from 'vitest';

// The class tables on component docs pages (<component-class-table>, <component-accessible-table>) come from these files.
const dataDir = fileURLToPath(new URL('../docs/_data/', import.meta.url));
// Built by dialtone-css:build, which this project's test target depends on.
const built = (file) => readFileSync(
  fileURLToPath(new URL(`../../../packages/dialtone-css/lib/dist/${file}`, import.meta.url)),
  'utf8',
);
const builtClasses = new Set([...built('dialtone.css').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m => m[1]));
// dialtone-css's lookup data: classes its Less marks @deprecated and legacy Dialtone 9 utilities carry metadata.deprecated.
const builtDocs = JSON.parse(built('dialtone-docs.json'));

const tables = readdirSync(dataDir)
  .filter(file => file.endsWith('.json'))
  .map(file => ({ file, ...JSON.parse(readFileSync(`${dataDir}${file}`, 'utf8')) }))
  .filter(table => Array.isArray(table.classes));

// d-progress-bar--size-{100|200|300|400} lists its classes: each one must be built. A range like
// d-progress-circle--size-{100-800} needs both ends. A family like d-badge--decorate-{$color} can't be listed: some
// built class must have its prefix.
const isBuilt = (name) => {
  const [, prefix, values] = /^([^{]+)\{([^}]*)\}$/.exec(name) ?? [];
  if (!prefix) return builtClasses.has(name);
  if (values.includes('|')) return values.split('|').every(value => builtClasses.has(`${prefix}${value}`));
  const range = /^(\d+)-(\d+)$/.exec(values);
  if (range) return builtClasses.has(`${prefix}${range[1]}`) && builtClasses.has(`${prefix}${range[2]}`);
  return [...builtClasses].some(c => c.startsWith(prefix));
};

test('every class a docs class table names is in the built dialtone-css', () => {
  const missing = tables.flatMap(({ file, classes }) => classes
    // Avatar's table documents data attributes (data-avatar-family="[1-12]"), not classes.
    .filter(row => !row.class.startsWith('data-') && !isBuilt(row.class))
    .map(row => `${file}: ${row.class}`));

  assert.notEqual(tables.length, 0);
  assert.deepEqual(missing, []);
});

test('every class a docs class or accessibility table\'s "Applies to" names is in the built dialtone-css', () => {
  const missing = tables.flatMap(({ file, classes, accessible = [] }) => [...classes, ...accessible].flatMap(row => [
    ...String(row.applies).matchAll(/\.(d-[\w-]*\w)(?![{\w-])/g),
  ]
    .filter(([, name]) => !builtClasses.has(name))
    .map(([, name]) => `${file}: ${row.class ?? row.item} applies to .${name}`)));

  assert.deepEqual(missing, []);
});

test('a class table row for a class dialtone-css deprecates is marked legacy', () => {
  const unmarked = tables.flatMap(({ file, classes }) => classes
    .filter(row => builtDocs[row.class]?.metadata?.deprecated && row.legacy !== true)
    .map(row => `${file}: ${row.class}`));

  assert.deepEqual(unmarked, []);
});
