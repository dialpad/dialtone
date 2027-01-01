import { expect, test } from 'vitest';
import { formatResults, searchUtilityClasses } from '../../src/tools/utility-classes.js';
import { components as bundledComponents } from '../../src/data.js';
import type { Component, Metadata, SearchResult, UtilityClassesData } from '../../src/types.js';

const result = (name: string, metadata: Metadata | null): SearchResult => ({
  type: 'utility-class', name, metadata,
  details: { properties: [{ prop: 'margin-inline-start', value: 'var(--dt-spacing-100)' }] },
});

test('a deprecated class with one replacement class shows the replacement where the Usage example sits', () => {
  const output = formatResults([result('d-ml8', { deprecated: true, reason: 'Legacy naming.', alternatives: ['d-mis-100'] })], 'd-ml8');
  expect(output).toContain('Usage (replacement): <div class="d-mis-100">...</div>');
  expect(output).not.toContain('class="d-ml8"');
});

test.each([
  ['no replacement class', undefined],
  ['several replacement classes', ['d-fc-primary', 'd-fc-secondary']],
  ['a replacement pattern', ['d-headline-*']],
])('a deprecated class with %s shows no Usage example', (_, alternatives) => {
  const output = formatResults([result('d-flow8', { deprecated: true, reason: 'Use DtStack.', alternatives })], 'd-flow8');
  expect(output).not.toContain('Usage');
});

test('a discouraged class keeps its own Usage example', () => {
  const output = formatResults([result('d-fw-bold', { discouraged: true, reason: 'Prefer type classes.', alternatives: ['d-body-base'] })], 'd-fw-bold');
  expect(output).toContain('Usage: <div class="d-fw-bold">...</div>');
});

// Declarations copied from the built catalog: d-ba sets three properties, the side classes one shorthand each.
const borders: UtilityClassesData = {
  'd-ba': { values: [
    { prop: 'border-color', value: 'var(--dt-color-border-default) !important' },
    { prop: 'border-style', value: 'solid !important' },
    { prop: 'border-width', value: 'var(--dt-size-border-100) !important' },
  ] },
  'd-bx': { values: [{ prop: 'border-inline', value: 'var(--dt-size-border-100) solid var(--dt-color-border-default) !important' }] },
  'd-by': { values: [{ prop: 'border-block', value: 'var(--dt-size-border-100) solid var(--dt-color-border-default) !important' }] },
};
const names = (query: string, data: UtilityClassesData) => searchUtilityClasses(query, data).results.map(result => result.name);

test.each(['border solid', 'border default'])('"%s" names a value, so source order decides and d-ba stays first', query => {
  expect(names(query, borders)[0]).toBe('d-ba');
});

test('a property-only query still ranks the single-property class before the one that sets three', () => {
  expect(names('border', borders).slice(0, 2)).toEqual(['d-bx', 'd-by']);
  expect(names('border', borders).at(-1)).toBe('d-ba');
});

test('a token inside a grid track function is not a token stop, so it does not outrank a literal', () => {
  const grid: UtilityClassesData = {
    'd-g-cols1': { values: [{ prop: 'grid-template-columns', value: 'repeat(1, minmax(0, 1fr)) !important' }] },
    'd-g-cols-fit-100': { values: [{ prop: 'grid-template-columns', value: 'repeat(auto-fit, minmax(min(100%, var(--dt-layout-100)), 1fr)) !important' }] },
  };
  expect(names('grid template columns', grid)).toEqual(['d-g-cols1', 'd-g-cols-fit-100']);
});

test('a query that spells out a property ranks the class that sets it before classes with those words in a value', () => {
  const grid: UtilityClassesData = {
    'd-g-cols-fit-100': { values: [{ prop: 'grid-template-columns', value: 'repeat(auto-fit, minmax(min(100%, var(--dt-layout-100)), 1fr)) !important' }] },
    'd-gl-header': { values: [{ prop: 'grid-auto-columns', value: 'minmax(min-content, auto)' }] },
  };
  expect(names('grid-auto-columns', grid)).toEqual(['d-gl-header', 'd-g-cols-fit-100']);
  expect(names('auto columns', grid)).toEqual(['d-g-cols-fit-100', 'd-gl-header']);
});

const withFontStack: UtilityClassesData = {
  ...borders,
  'd-ff-custom': { values: [{ prop: 'font-family', value: "-apple-system, BlinkMacSystemFont, 'Segoe UI'" }] },
};

// The installation's component list, in memory: the pointer reads it, not the bundled catalog.
const installedComponents: Component[] = [{ displayName: 'DtLink' }, { displayName: 'DtCard' }, { displayName: 'DtInputGroup' }];

test.each([
  ['d-link', 'DtLink'],
  ['d-card', 'DtCard'],
  ['.d-input-group', 'DtInputGroup'],
])('an exact component class name (%s) answers with a pointer to the component, not a substring match', (query, component) => {
  const { results } = searchUtilityClasses(query, withFontStack, installedComponents);
  expect(results.map(result => result.name)).toEqual([query.replace(/^\./, '')]);
  expect(results[0].metadata?.alternatives).toEqual([component]);
  const output = formatResults(results, query);
  expect(output).toContain(component);
  expect(output).not.toContain('<div class=');
  expect(results[0].metadata?.reason).not.toMatch(/bundled/);
});

test('a name that is not a component class, or a real utility, is looked up as before', () => {
  expect(names('d-notacomponent', withFontStack)).toEqual([]);
  expect(names('d-ba', withFontStack)[0]).toBe('d-ba');
  // A catalog that holds the class as a utility keeps answering with the utility.
  const real: UtilityClassesData = { ...withFontStack, 'd-link': { values: [{ prop: 'color', value: 'red' }] } };
  expect(searchUtilityClasses('d-link', real).results[0].metadata ?? null).toBeNull();
});

test('the pointer reads the components passed in: a component the installation lacks gets no pointer', () => {
  const lacking: Component[] = [{ displayName: 'DtCard' }];
  // DtLink is in the bundled catalog but not in the installation's list, so the lookup falls through as before.
  expect(bundledComponents.some(component => component.displayName === 'DtLink')).toBe(true);
  expect(names('d-link', withFontStack)).toEqual(['d-link']);
  expect(searchUtilityClasses('d-link', withFontStack, lacking).results.every(result => result.metadata?.category !== 'component-class')).toBe(true);
  expect(searchUtilityClasses('d-card', withFontStack, lacking).results[0].metadata?.alternatives).toEqual(['DtCard']);
});

test('the pointer skips a deprecated component and one the package does not export', () => {
  const list: Component[] = [
    { displayName: 'DtIcon', metadata: { deprecated: true, reason: 'Replaced by Dialtone Vue component' } },
    { displayName: 'DtDropdownList', identity: { kind: 'internal' } as Component['identity'] },
    { displayName: 'DtLink', identity: { kind: 'public' } as Component['identity'] },
  ];
  for (const query of ['d-icon', 'd-dropdown-list']) {
    expect(searchUtilityClasses(query, withFontStack, list).results.every(result => result.metadata?.category !== 'component-class')).toBe(true);
  }
  expect(searchUtilityClasses('d-link', withFontStack, list).results[0].metadata?.alternatives).toEqual(['DtLink']);
});

test('a pointer built from the bundled component list says so, so it is not presented as installed', () => {
  const metadata = searchUtilityClasses('d-link', withFontStack).results[0].metadata;
  expect(metadata?.alternatives).toEqual(['DtLink']);
  expect(metadata?.reason).toMatch(/bundled component catalog/);
  // A resolver can hand back a copy of the bundled list, so the caller says where the list came from.
  expect(searchUtilityClasses('d-link', withFontStack, [...bundledComponents], { componentsAreBundled: true }).results[0].metadata?.reason).toMatch(/bundled component catalog/);
  expect(searchUtilityClasses('d-link', withFontStack, installedComponents, { componentsAreBundled: false }).results[0].metadata?.reason).not.toMatch(/bundled/);
});

const renamed = (alternatives: string[]): Metadata => ({ deprecated: true, category: 'logical-naming', reason: 'Physical name.', alternatives });
const declare = (prop: string, value: string, metadata?: Metadata) => ({ values: [{ prop, value: `${value} !important` }], ...(metadata && { metadata }) });
const directions: UtilityClassesData = {
  'd-ta-start': declare('text-align', 'start'),
  'd-ta-left': declare('text-align', 'start', renamed(['d-ta-start'])),
  'd-ml-100': declare('margin-inline-start', 'var(--dt-spacing-100)', renamed(['d-mis-100'])),
  'd-mis-100': declare('margin-inline-start', 'var(--dt-spacing-100)'),
  'd-js-left': declare('justify-self', 'left', renamed([])),
  // Deprecated for another reason: its alternative does not keep it in results.
  'd-old-left': declare('text-align', 'left', { deprecated: true, category: 'legacy-class', reason: 'Old.', alternatives: ['d-ta-start'] }),
};

test.each([
  ['text align left', ['d-ta-start']],
  ['margin left', ['d-mis-100']],
  ['justify-self left', ['d-js-left']],
])('a broad "%s" search answers with the logical name, or the class itself when it has none', (query, expected) => {
  expect(names(query, directions)).toEqual(expected);
});

const insetOffsets = {
  '50p': '50%',
  '100p': '100%',
  '100p-calc': 'calc(100% + var(--fixed-value, 8px))',
  n50p: '-50%',
  n100p: '-100%',
  'n100p-calc': 'calc(-100% + var(--fixed-value, 8px))',
};

test.each([
  ['inset-block-start', 'ibs', 't'],
  ['inset-inline-end', 'iie', 'r'],
  ['inset-block-end', 'ibe', 'b'],
  ['inset-inline-start', 'iis', 'l'],
])('a %s search ranks logical percentage and calc offsets before their physical twins', (prop, prefix, side) => {
  for (const [suffix, value] of Object.entries(insetOffsets)) {
    const logical = `d-${prefix}${suffix}`;
    const physical = `d-${side}${suffix}`;
    // Put the physical name first so source order alone cannot satisfy the ranking check.
    const data = { [physical]: declare(prop, value), [logical]: declare(prop, value) };
    expect(names(prop, data)).toEqual([logical, physical]);
    expect(names(logical, data)[0]).toBe(logical);
    expect(names(physical, data)[0]).toBe(physical);
  }
});

test('a broad offset search shows distinct matches before physical twins', () => {
  const data = {
    'd-t50p': declare('inset-block-start', '50%'),
    'd-ibs50p': declare('inset-block-start', '50%'),
    'd-ibsn50p': declare('inset-block-start', '-50%'),
    'd-tn50p': declare('inset-block-start', '-50%'),
    'd-l50p': declare('inset-inline-start', '50%'), // No logical twin in this catalog.
    'd-w50p': declare('width', '50%'),
  };
  expect(names('50p', data)).toEqual(['d-ibs50p', 'd-ibsn50p', 'd-l50p', 'd-w50p', 'd-t50p', 'd-tn50p']);
  expect(names('d-t50p', data)[0]).toBe('d-t50p');
});

test('an exact percentage offset outranks a calc match even when the calc class comes first', () => {
  const data = {
    'd-l100p-calc': declare('inset-inline-start', insetOffsets['100p-calc']),
    'd-l100p': declare('inset-inline-start', insetOffsets['100p']),
  };
  expect(names('d-l100p', data)).toEqual(['d-l100p', 'd-l100p-calc']);
});

test('a logical name takes the rank of the physical name it stands in for', () => {
  const data = { ...directions, 'd-bgg-pattern-html': declare('background-image', 'none') };
  expect(names('d-ml', data)[0]).toBe('d-mis-100');
});

test('an exact lookup of a physical name still returns it with its replacement', () => {
  const [first] = searchUtilityClasses('d-ta-left', directions).results;
  expect(first.name).toBe('d-ta-left');
  expect(first.metadata?.alternatives).toEqual(['d-ta-start']);
});
