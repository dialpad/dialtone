import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { test } from 'vitest';

import { parseSourceMarkdown } from './lib/parse-source-markdown.mjs';
import { setUtilityClassDocs } from './lib/transform-utility-class-table.mjs';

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

const dataFile = (file) => JSON.parse(readFileSync(`${dataDir}${file}`, 'utf8'));

// The pages build their "Deprecated" badges from these sources; CLI/MCP lookup flags them in dialtone-css.
test('lookup flags the physical direction classes the docs badge, and no others', () => {
  // The margin and padding pages build one row per direction and stop, plus negative (margin), auto (margin) and unset.
  const { directions, values } = dataFile('spacing.json');
  const stops = values.map(({ value }) => value);
  const sideClasses = directions.filter(direction => direction.deprecated).flatMap(({ suffix }) => [
    ...[...stops, ...stops.slice(1).map(stop => `n${stop}`), 'auto', 'unset'].map(stop => `d-m${suffix}-${stop}`),
    ...[...stops, 'unset'].map(stop => `d-p${suffix}-${stop}`),
  ]);
  const textAlign = dataFile('type.json').align.filter(row => row.deprecated).map(row => `d-ta-${row.class}`);
  const resize = dataFile('interactivity.json').resize.filter(row => row.deprecated).map(row => row.class);
  const grid = [['ji', 'justify-items'], ['js', 'justify-self']].flatMap(([prefix, page]) => {
    const source = readFileSync(fileURLToPath(new URL(`../docs/utilities/grid/${page}.md`, import.meta.url)), 'utf8');
    return [...source.matchAll(/class: '([\w-]+)', deprecated: true/g)].map(match => `d-${prefix}-${match[1]}`);
  });
  for (const group of [sideClasses, textAlign, resize, grid]) assert.notEqual(group.length, 0);

  const flagged = Object.keys(builtDocs).filter(name => builtDocs[name].metadata?.category === 'logical-naming');
  assert.deepEqual(flagged.sort(), [...sideClasses, ...textAlign, ...resize, ...grid].sort());
});

test('the resize and overflow tables show what the built CSS declares', () => {
  const declared = (name) => builtDocs[name].values.map(({ prop, value }) => `${prop}: ${value}`).join('; ');
  const shown = [
    ...dataFile('interactivity.json').resize.map(row => [row.class, row.output.replace(/;$/, '')]),
    ...dataFile('overflow.json').map(row => [`d-of-${row.class}`, row.output]),
  ];
  assert.deepEqual(shown, shown.map(([name]) => [name, declared(name)]));
});

test('a page with two utility tables lists each table\'s own classes in its markdown', () => {
  setUtilityClassDocs(builtDocs);
  const utilitiesDir = fileURLToPath(new URL('../docs/utilities/', import.meta.url));
  const filePath = `${utilitiesDir}grid/layouts.md`;
  const markdown = parseSourceMarkdown(readFileSync(filePath, 'utf8'), { dataDir, filePath, utilitiesDir });
  const [numbered, autoColumns] = markdown.split('## Auto-fit and auto-fill columns');
  const listed = section => [...section.matchAll(/^\|[^|]*?(d-g-cols[\w-]*)/gm)].map(match => match[1]);
  assert.equal(listed(numbered).length, 12);
  assert.ok(listed(numbered).every(name => /^d-g-cols\d+$/.test(name)));
  assert.equal(listed(autoColumns).length, 34);
  assert.ok(listed(autoColumns).every(name => /^d-g-cols-(?:fit|fill)-/.test(name)));
});
