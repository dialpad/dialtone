import { describe, test, expect } from 'vitest';
import { components, searchComponents } from '@dialpad/dialtone-query-core';
import type { Component, SearchResult } from '@dialpad/dialtone-query-core';
import { formatComponentOutput, formatPrompt, formatSearchOutput, slotsTable, utilityNotices } from '../src/formatters.js';
import { formatSingleProp } from '../src/commands/component.js';

describe('import hints name the given package', () => {
  // Not a real Dialtone path, so a hint hard-coded to any of them fails.
  const importFrom = '@example/ui';
  const identity = {
    canonicalName: 'DtButton', aliases: [], kind: 'public' as const,
    imports: [{ name: 'DtButton', from: importFrom, kind: 'root' as const, verification: 'installed-export' as const, package: importFrom, version: '1.0.0' }],
  };
  const button: SearchResult = { type: 'component', name: 'DtButton', details: { identity }, metadata: null };

  test('minimal component view', () => {
    expect(formatComponentOutput(button, 'minimal', undefined, { importFrom })).toBe([
      'DtButton',
      '',
      "Import: import { DtButton } from '@example/ui'",
    ].join('\n'));
  });

  test('markdown component view', () => {
    expect(formatComponentOutput(button, 'markdown', undefined, { importFrom })).toBe([
      '# DtButton',
      '',
      '## Usage',
      '',
      '```vue',
      "import { DtButton } from '@example/ui'",
      '```',
    ].join('\n'));
  });

  test('examples import the canonical binding even when a public alias appears first', () => {
    const aliased = { ...button, details: { identity: {
      ...identity, aliases: ['ButtonAlias'],
      imports: [{ ...identity.imports[0], name: 'ButtonAlias' }, ...identity.imports],
    } } };
    expect(formatComponentOutput(aliased, 'minimal', 'examples', { importFrom }))
      .toBe("import { DtButton } from '@example/ui'\n\n<DtButton />");
  });

  test('examples retain a known public tag when its import route is unverified', () => {
    const unverified = { ...button, details: { identity: { ...identity, imports: [] } } };
    const text = formatComponentOutput(unverified, 'minimal', 'examples', { importFrom });
    expect(text).toContain('unverified');
    expect(text).toContain('<DtButton />');
    expect(text).not.toContain('import {');
  });

  test('prompt text', () => {
    expect(formatPrompt({ displayName: 'DtButton', identity }, importFrom))
      .toBe("<DtButton>\nImport: import { DtButton } from '@example/ui'");
  });
});

describe('unverified import guidance', () => {
  const unknown: SearchResult = { type: 'component', name: 'KitchenSinkView', details: {}, metadata: null };
  test.each(['minimal', 'markdown'] as const)('%s component and examples withhold unverified imports', format => {
    for (const filter of [undefined, 'examples'] as const) {
      const text = formatComponentOutput(unknown, format, filter, { importFrom: '@dialpad/dialtone/vue' });
      expect(text).not.toContain('import {');
      expect(text).toContain('unverified');
      if (filter === 'examples') expect(text).not.toContain('<KitchenSinkView />');
    }
  });
  test('examples do not recommend an internal component', () => {
    const internal = { ...unknown, details: { identity: {
      canonicalName: 'KitchenSinkView', aliases: [], kind: 'internal' as const, imports: [],
    } } };
    const text = formatComponentOutput(internal, 'minimal', 'examples', { importFrom: '@dialpad/dialtone/vue' });
    expect(text).toContain('not exported');
    expect(text).not.toContain('<KitchenSinkView />');
    expect(text).not.toContain('import {');
  });
  test('prompt text withholds unverified imports', () => {
    const text = formatPrompt({ displayName: 'KitchenSinkView' }, '@dialpad/dialtone/vue');
    expect(text).not.toContain('import {');
    expect(text).toContain('unverified');
  });
});

describe('prop deprecation notices', () => {
  const result: SearchResult = {
    type: 'component', name: 'DtLink', metadata: null,
    details: { props: [
      { name: 'kind', type: { name: 'string' }, tags: { deprecated: [{ description: 'Use tone', title: 'deprecated' }] } },
      { name: 'href', type: { name: 'string' }, description: 'URL for navigation.' },
    ] },
  };
  const options = { importFrom: '@dialpad/dialtone-vue' };

  test.each([false, true])('full minimal view retains tags-only warnings with describe=%s', describe => {
    const text = formatComponentOutput(result, 'minimal', undefined, { ...options, describe });
    expect(text).toContain('kind: Deprecated: Use tone');
    expect(text).not.toMatch(/href[^\n]*Deprecated/);
  });

  test('full Markdown view escapes the note\'s first line and preserves nondeprecated descriptions', () => {
    const text = formatComponentOutput({ ...result, details: { props: [
      { name: 'kind', tags: { deprecated: [{ description: 'Use tone | variant\nfrom now on', title: 'deprecated' }] } },
      result.details.props[1],
    ] } }, 'markdown', undefined, options);
    expect(text).toContain('| kind | unknown | Deprecated: Use tone \\| variant |  |');
    expect(text).toContain('| href | string | URL for navigation. |  |');
    expect(text).not.toMatch(/href[^\n]*Deprecated/);
  });

  test('a bare generated deprecation tag renders no replacement text', () => {
    const text = formatComponentOutput({ ...result, details: { props: [
      { name: 'headerHeight', tags: { deprecated: [{ description: true, title: 'deprecated' }] } },
    ] } }, 'markdown', undefined, options);
    expect(text).toContain('| headerHeight | unknown | Deprecated |  |');
  });

  test('a prop with two tags shows the first note only, as search_components does', () => {
    const shortcut = searchComponents('DtKeyboardShortcut', components).results[0];
    const text = formatComponentOutput(shortcut, 'minimal', undefined, options);
    expect(text).toMatch(/^inverted: Deprecated: Use v-dt-mode instead\.$/m);
    expect(text).not.toContain('If true, applies inverted styles.');
  });
});

describe('slot deprecation notices', () => {
  const options = { importFrom: '@dialpad/dialtone-vue' };
  const button = () => searchComponents('DtButton', components).results[0];
  const notice = 'icon: Deprecated: Use startIcon, endIcon, blockStartIcon or blockEndIcon';

  test('the bundled DtButton icon slot shows its replacement in every slot view', () => {
    expect(slotsTable(button().details.slots)).toContain(notice);
    expect(formatComponentOutput(button(), 'minimal', undefined, options)).toContain(notice);
    const markdown = formatComponentOutput(button(), 'markdown', undefined, options);
    expect(markdown).toContain('- `icon`: Deprecated: Use startIcon, endIcon, blockStartIcon or blockEndIcon');
    expect(markdown).toMatch(/^- `startIcon`$/m);
    expect(formatPrompt(button().details as Component, options.importFrom)).toMatch(/^Slots: .*\bicon \(Deprecated: Use startIcon, endIcon, blockStartIcon or blockEndIcon\)/m);
  });

  test.each([
    ['a bare generated tag', { name: 'legacy', tags: { deprecated: [{ description: true, title: 'deprecated' }] } }, 'legacy: Deprecated'],
    ['older data with only the description prefix', { name: 'leftIcon', description: '@deprecated Use startIcon' }, 'leftIcon: Deprecated: Use startIcon'],
    ['a tag over two lines', { name: 'alphaIcon', tags: { deprecated: [{ description: 'Use startIcon\nfrom 10.0', title: 'deprecated' }] } }, 'alphaIcon: Deprecated: Use startIcon'],
    ['a bare tag with the description prefix', { name: 'omegaIcon', description: '@deprecated Use endIcon\nRenders the end icon.', tags: { deprecated: [{ description: true, title: 'deprecated' }] } }, 'omegaIcon: Deprecated: Use endIcon'],
    ['a bare tag before one with text', { name: 'betaIcon', tags: { deprecated: [{ description: true, title: 'deprecated' }, { description: 'Use startIcon', title: 'deprecated' }] } }, 'betaIcon: Deprecated: Use startIcon'],
  ])('%s gives one notice line', (_, slot, line) => {
    expect(slotsTable([slot]).split('\n').at(-1)).toBe(line);
  });

  test.each([
    ['a description that only mentions @deprecated later', { name: 'note', description: 'Replaces the @deprecated icon slot.' }],
    ['a tag that is not a generated list', { name: 'note', tags: { deprecated: 'Use x' } }],
  ])('%s is not a deprecation, as in search_components', (_, slot) => {
    expect(slotsTable([slot])).not.toContain('Deprecated');
  });
});

describe('deprecated prop value notices, from the bundled seeds', () => {
  const options = { importFrom: '@dialpad/dialtone-vue' };
  const result = (name: string) => searchComponents(name, components).results[0];
  const prop = (name: string, propName: string) => result(name).details.props.find((p: { name: string }) => p.name === propName);
  const gap = 'kind: deprecated value inverted: no replacement value (gap). Use the v-dt-mode directive instead.';
  const justify = ['around', 'between', 'evenly'].map(value => `justify: deprecated value ${value} → space-${value}`);

  test.each(['minimal', 'markdown'] as const)('the %s props view lists every one', format => {
    expect(formatComponentOutput(result('DtButton'), format, 'props', options)).toContain(gap);
    const stack = formatComponentOutput(result('DtStack'), format, 'props', options);
    justify.forEach(line => expect(stack).toContain(line));
  });

  test('single-prop output lists every one', () => {
    expect(formatSingleProp(prop('DtButton', 'kind'))).toContain(`  ${gap}`);
    const stack = formatSingleProp(prop('DtStack', 'justify'));
    justify.forEach(line => expect(stack).toContain(`  ${line}`));
  });
});

describe('documentation search results', () => {
  const result: SearchResult = {
    type: 'documentation', name: 'Modal / Usage', details: {}, metadata: null,
  };

  test.each([
    ['minimal', '1. [docs] Modal / Usage'],
    ['markdown', '1. **Modal / Usage** _(docs)_'],
  ] as const)('%s identifies documentation instead of a utility class', (format, expected) => {
    expect(formatSearchOutput([result], format)).toBe(expected);
  });
});

describe('utility notices', () => {
  const notices = (metadata: SearchResult['metadata']) => utilityNotices(
    { type: 'utility-class', name: 'd-fixture', details: {}, metadata } as SearchResult,
  );

  test('a deprecated class gets its reason, replacement and docs link', () => {
    expect(notices({ deprecated: true, reason: 'R', alternatives: ['d-a', 'd-b'], docs: 'https://x' }))
      .toEqual(['Deprecated: R', 'Use instead: d-a, d-b', 'Docs: https://x']);
  });

  test('a discouraged class says so', () => {
    expect(notices({ discouraged: true, reason: 'R', alternatives: [], docs: '' })).toEqual(['Discouraged: R']);
  });

  test('deprecated wins when both are set', () => {
    expect(notices({ deprecated: true, discouraged: true, reason: 'R' })).toEqual(['Deprecated: R']);
  });

  test('a deprecated class without a reason is still marked', () => {
    expect(notices({ deprecated: true })).toEqual(['Deprecated']);
  });

  test.each([null, {}, { deprecated: false, discouraged: false, reason: 'R', docs: 'https://x' }])('no notice for %j', metadata => {
    expect(notices(metadata)).toEqual([]);
  });
});

describe('utility notices in a mixed search', () => {
  const deprecated: SearchResult = {
    type: 'utility-class', name: 'd-label--md', details: { properties: [] },
    metadata: { deprecated: true, reason: 'Use *DtText*.', alternatives: ['DtText'], docs: 'https://x' },
  };
  const plain: SearchResult = { type: 'utility-class', name: 'd-p-100', details: { properties: [] }, metadata: null };
  const discouraged: SearchResult = {
    type: 'utility-class', name: 'd-link', details: { properties: [] },
    metadata: { discouraged: true, reason: 'A component class.', alternatives: ['DtLink'] },
  };

  test.each([
    ['minimal', [
      '1. [class] d-label--md',
      '   Deprecated: Use *DtText*.',
      '   Use instead: DtText',
      '   Docs: https://x',
      '2. [class] d-p-100',
      '3. [class] d-link',
      '   Discouraged: A component class.',
      '   Use instead: DtLink',
    ]],
    ['markdown', [
      '1. **d-label--md** _(class)_',
      '   - Deprecated: Use \\*DtText\\*.',
      '   - Use instead: DtText',
      '   - Docs: https://x',
      '2. **d-p-100** _(class)_',
      '3. **d-link** _(class)_',
      '   - Discouraged: A component class.',
      '   - Use instead: DtLink',
    ]],
  ] as const)('%s prints the notice lines under a deprecated or discouraged class, and json keeps the metadata', (format, lines) => {
    expect(formatSearchOutput([deprecated, plain, discouraged], format)).toBe(lines.join('\n'));
    expect(JSON.parse(formatSearchOutput([deprecated], 'json'))[0].metadata).toEqual(deprecated.metadata);
  });
});
