import { describe, test, expect } from 'vitest';
import { searchComponents, formatComponentResults, formatSingleResult } from '../../src/tools/components.js';
import type { Component } from '../../src/types.js';
import { normalizeComponents, componentImportStatement } from '../../src/component-identity.js';

const component = (displayName: string, extra: Partial<Component> = {}): Component => ({
  displayName,
  description: `${displayName} component`,
  props: [],
  events: [],
  slots: [],
  ...extra,
});

// Ordered so a first-hit search would pick the wrong component.
const fixture: Component[] = [
  component('DtEmojiTextWrapper'),
  component('DtText'),
  component('DtButtonGroup'),
  component('DtButton'),
  component('DtNoticeIcon'),
  component('DtIcon', {
    description: 'Legacy glyph renderer',
    metadata: { deprecated: true, reason: 'Replaced', replacement: 'Individual icon components from @dialpad/dialtone-icons' },
  }),
  component('SplitButtonEnd'),
];

const iconNote = 'DtIcon is deprecated. Individual icon components from @dialpad/dialtone-icons';

describe('explicit directive identifiers', () => {
  test.each(['v-dt-tooltip directive', 'DtTooltipDirective', 'v-dt-unknown', 'DtUnknownDirective'])('%s never falls back to a component', (query) => {
    const incidental = [component('DtSplitButton', { description: `${query} configuration` })];
    const { results, notes, exactMatch, warning } = searchComponents(query, incidental);
    expect(results).toEqual([]);
    expect(exactMatch).toBe(false);
    expect(warning).toBeNull();
    expect(notes.join(' ')).toContain('documentation');
  });
});

describe('searchComponents exact name matching', () => {
  test.each([
    ['DtText', 'DtText'],
    ['text', 'DtText'],
    ['dt-text', 'DtText'],
    ['Button Group', 'DtButtonGroup'],
    ['buttongroup', 'DtButtonGroup'],
    ['button', 'DtButton'],
    ['splitbuttonend', 'SplitButtonEnd'],
  ])('"%s" puts %s first', (query, expected) => {
    const { results, exactMatch } = searchComponents(query, fixture);
    expect(exactMatch).toBe(true);
    expect(results[0].name).toBe(expected);
  });

  test('keeps the other matches after the exact one, without repeating it', () => {
    expect(searchComponents('text', fixture).results.map(r => r.name)).toEqual(['DtText', 'DtEmojiTextWrapper']);
  });

  test('no exact match leaves the fuzzy results as they were', () => {
    const { exactMatch, results } = searchComponents('wrapper', fixture);
    expect(exactMatch).toBe(false);
    expect(results.map(r => r.name)).toEqual(['DtEmojiTextWrapper']);
  });

  test('the "no component named" note appears only when there is no exact match', () => {
    // Both queries miss the name bucket and hit only this description.
    const withProse = [component('DtButtonGroup', { description: 'Wraps a buttongroup of related actions' })];
    expect(searchComponents('related', withProse).notes.join(' ')).toContain('No component named');
    expect(searchComponents('buttongroup', withProse).notes).toEqual([]);
  });

  describe('name collisions', () => {
    const colliding = [component('DtFooBar'), component('FooBar')];

    test('are not exact without a case-sensitive match', () => {
      expect(searchComponents('foobar', colliding).exactMatch).toBe(false);
    });

    test('are settled by a case-sensitive match', () => {
      const { results, exactMatch } = searchComponents('FooBar', colliding);
      expect(exactMatch).toBe(true);
      expect(results[0].name).toBe('FooBar');
    });
  });
});

describe('searchComponents deprecated and discouraged components', () => {
  test.each(['DtIcon', 'dt-icon', '<dt-icon>'])('"%s" returns deprecated DtIcon first with a note instead of filtering it out', (query) => {
    const { results, notes, exactMatch, warning } = searchComponents(query, fixture);
    expect(exactMatch).toBe(true);
    expect(results[0].name).toBe('DtIcon');
    expect(notes).toEqual([iconNote]);
    expect(warning).toBe(iconNote);
  });

  test('a bare word keeps a deprecated component filtered but still points to its replacement', () => {
    const { results, notes, exactMatch, warning } = searchComponents('icon', fixture);
    expect(exactMatch).toBe(false);
    expect(results.map(r => r.name)).toEqual(['DtNoticeIcon']);
    expect(notes[0]).toBe(iconNote);
    expect(warning).toBe(iconNote);
  });

  test('deprecated components are still filtered for unrelated queries, with no warning', () => {
    const { results, warning } = searchComponents('glyph', fixture);
    expect(results.map(r => r.name)).not.toContain('DtIcon');
    expect(warning).toBeNull();
  });

  test('a deprecated component with no replacement or reason gets a plain note', () => {
    const { notes } = searchComponents('DtOld', [component('DtOld', { metadata: { deprecated: true } })]);
    expect(notes).toEqual(['DtOld is deprecated.']);
  });

  describe('discouraged', () => {
    const withDiscouraged = [
      component('DtButtonLegacy', { metadata: { discouraged: true, alternatives: ['DtButton'] } }),
      component('DtButton'),
    ];

    test('the exact match is not repeated when the filter swaps it back in', () => {
      expect(searchComponents('button', withDiscouraged).results.map(r => r.name)).toEqual(['DtButton']);
    });

    test('an exact match is returned with a note naming its alternatives', () => {
      const { results, notes, exactMatch, warning } = searchComponents('DtButtonLegacy', withDiscouraged);
      expect(exactMatch).toBe(true);
      expect(results.map(r => r.name)).toEqual(['DtButtonLegacy']);
      expect(notes).toEqual(['DtButtonLegacy is discouraged. Use DtButton instead.']);
      expect(warning).toBe('DtButtonLegacy is discouraged. Use DtButton instead.');
    });
  });
});

describe('component result formatting', () => {
  test('a deprecated result without a reason shows a plain DEPRECATED warning', () => {
    const { results } = searchComponents('DtOld', [component('DtOld', { metadata: { deprecated: true } })]);
    expect(formatComponentResults(results, 'DtOld')).toContain('⚠️  **DEPRECATED**\n');
    expect(formatSingleResult(results[0], 1)).toContain('⚠️  **DEPRECATED**\n');
  });
});

describe('component identity and import safety', () => {
  const publicResizable = component('DtResizable', {
    schemaVersion: 2,
    identity: {
      canonicalName: 'DtResizable', aliases: ['Resizable', 'ResizePane'], kind: 'public',
      source: { package: '@dialpad/dialtone-vue', version: '4.3.1', path: 'components/Resizable/Resizable.vue' },
      imports: [{ name: 'DtResizable', from: '@dialpad/dialtone-vue', kind: 'root', verification: 'source-export', package: '@dialpad/dialtone-vue', version: '4.3.1' }],
    },
  });

  test('verified aliases resolve to the canonical export and preserve identity', () => {
    const result = searchComponents('ResizePane', [publicResizable]);
    expect(result.exactMatch).toBe(true);
    expect(result.results[0].name).toBe('DtResizable');
    expect(result.results[0].details.identity).toEqual(publicResizable.identity);
    expect(formatComponentResults(result.results, 'ResizePane')).toContain("import { DtResizable } from '@dialpad/dialtone-vue'");
  });

  test('bundled source-export results also name the umbrella package route, once per response', () => {
    const secondResizable = { ...publicResizable, displayName: 'DtResizableTwin', identity: { ...publicResizable.identity, canonicalName: 'DtResizableTwin', aliases: [] } };
    const results = [...searchComponents('ResizePane', [publicResizable]).results, ...searchComponents('DtResizableTwin', [secondResizable]).results];
    expect(results).toHaveLength(2);
    const output = formatComponentResults(results, 'resizable');
    expect(output).toContain("import { DtResizable } from '@dialpad/dialtone-vue'");
    expect(output).toContain('@dialpad/dialtone/vue');
    expect(output).toContain('@dialpad/dialtone/vue3');
    expect(output.match(/@dialpad\/dialtone\/vue\b/g)).toHaveLength(1);
  });

  test('installed-export results name only the installed route', () => {
    const installed = normalizeComponents([publicResizable], {
      package: '@dialpad/dialtone', version: '10.15.0', from: '@dialpad/dialtone/vue', names: ['DtResizable'],
    });
    const output = formatComponentResults(searchComponents('DtResizable', installed).results, 'DtResizable');
    expect(output).toContain("import { DtResizable } from '@dialpad/dialtone/vue'");
    expect(output).not.toContain('@dialpad/dialtone-vue');
    expect(output).not.toContain('/vue3');
  });

  test('a public name in context remains discovery without creating an exact alias', () => {
    const found = searchComponents('resizable pane', [publicResizable]);
    expect(found.results[0].name).toBe('DtResizable');
    expect(found.exactMatch).toBe(false);
    expect(found.results[0].details.identity).toEqual(publicResizable.identity);
    expect(found.notes.find(note => note.includes('Public names recognized'))).toContain('DtResizable');
  });

  test('an alias lookup imports the canonical component name within the preferred package', () => {
    const panel = component('DtPanel', {
      schemaVersion: 2,
      identity: {
        canonicalName: 'DtPanel', aliases: ['PanelAlias'], kind: 'public',
        imports: ['PanelAlias', 'DtPanel'].map(name => ({ name, from: '@dialpad/dialtone-vue', kind: 'root' as const, verification: 'source-export' as const, package: '@dialpad/dialtone-vue', version: '4.3.1' })),
      },
    });
    const { results } = searchComponents('PanelAlias', [panel]);
    const output = formatComponentResults(results, 'PanelAlias');
    expect(results[0].name).toBe('DtPanel');
    expect(componentImportStatement(results[0].details.identity, '@dialpad/dialtone-vue')).toBe("import { DtPanel } from '@dialpad/dialtone-vue'");
    expect(output).toContain("import { DtPanel } from '@dialpad/dialtone-vue'");
    expect(output).not.toContain('import { PanelAlias }');
  });

  test('internal components remain discoverable without unsupported root imports', () => {
    const internal = component('KitchenSinkView', {
      schemaVersion: 2,
      identity: { canonicalName: 'KitchenSinkView', aliases: [], kind: 'internal', imports: [] },
    });
    const { results } = searchComponents('KitchenSinkView', [internal]);
    expect(results[0].details.identity.kind).toBe('internal');
    const output = formatComponentResults(results, 'KitchenSinkView');
    expect(output).not.toContain('import {');
    expect(output).toContain('not exported');
  });

  test('legacy APIs are retained but imports remain unverified without export evidence', () => {
    const { results } = searchComponents('DtText', [component('DtText', { props: [{ name: 'size' }] })]);
    expect(results[0].details.props).toEqual([{ name: 'size' }]);
    expect(results[0].details.identity).toMatchObject({ canonicalName: 'DtText', kind: 'unknown', imports: [] });
    const output = formatComponentResults(results, 'DtText');
    expect(output).not.toContain('import {');
    expect(output).toContain('unverified');
  });

  test('partial legacy name words remain discoverable without verified imports', () => {
    const legacy = component('emoji_picker', { description: '', props: [{ name: 'searchQuery' }] });
    const { results, exactMatch } = searchComponents('picker', [legacy]);
    expect(exactMatch).toBe(false);
    expect(results.map(result => result.name)).toEqual(['emoji_picker']);
    expect(results[0].details.props).toEqual([{ name: 'searchQuery' }]);
    expect(results[0].details.identity).toMatchObject({ canonicalName: 'emoji_picker', kind: 'unknown', imports: [] });
  });

  test('reused mutable arrays reflect appended records and replacement import evidence', () => {
    const records = normalizeComponents([component('DtButton')], {
      package: '@dialpad/dialtone', version: '10.5.1', from: '@dialpad/dialtone/vue', names: ['DtButton'],
    });
    const initial = searchComponents('DtButton', records).results[0];
    expect(initial.details.identity.kind).toBe('public');
    expect(initial.details.identity.imports).toHaveLength(1);

    records.push(component('DtText'));
    records[0] = { displayName: 'DtButton', props: [] };
    const appended = searchComponents('DtText', records).results[0];
    const replaced = searchComponents('DtButton', records).results[0];
    expect({ appended: appended?.name, replacement: replaced.details.identity }).toMatchObject({
      appended: 'DtText', replacement: { kind: 'unknown', imports: [] },
    });
  });

  test('an ambiguous alias is not an exact identity', () => {
    const other = component('DtOtherResizable', {
      ...publicResizable,
      displayName: 'DtOtherResizable',
      identity: { ...publicResizable.identity!, canonicalName: 'DtOtherResizable' },
    });
    expect(searchComponents('ResizePane', [publicResizable, other]).exactMatch).toBe(false);
  });

  test('installed export verification survives subsequent searches without adding missing APIs', () => {
    const installed = { package: '@dialpad/dialtone', version: '10.5.1', from: '@dialpad/dialtone/vue', names: ['DtResizable', 'DtBreadcrumbItem'] };
    const normalized = normalizeComponents([component('Resizable', { props: [{ name: 'size' }] }), component('KitchenSinkView')], installed);
    const { results } = searchComponents('DtResizable', normalized);
    expect(results[0].name).toBe('DtResizable');
    expect(results[0].details.identity.imports).toEqual([{ name: 'DtResizable', from: '@dialpad/dialtone/vue', kind: 'subpath', verification: 'installed-export', package: '@dialpad/dialtone', version: '10.5.1' }]);
    expect(normalized.find(record => record.displayName === 'DtBreadcrumbItem')).toBeUndefined();
    expect(searchComponents('KitchenSinkView', normalized).results[0].details.identity.imports).toEqual([]);
  });

  test('unique normalized installed exports canonicalize legacy filenames and preserve recorded APIs', () => {
    const mappings = [
      ['emoji_picker', 'DtEmojiPicker'], ['empty_state', 'DtEmptyState'], ['hovercard', 'DtHovercard'],
      ['datepicker', 'DtDatepicker'], ['illustration', 'DtIllustration'], ['scroller', 'DtScroller'],
      ['resizable', 'DtResizable'], ['resizable_panel', 'DtResizablePanel'], ['resizable_handle', 'DtResizableHandle'],
    ];
    const records = mappings.map(([name]) => component(name));
    const installed = { package: '@dialpad/dialtone', version: '9.185.0', from: '@dialpad/dialtone/vue', names: mappings.map(([, name]) => name) };
    const normalized = normalizeComponents(records, installed);
    normalized.forEach((record, index) => {
      const [legacy, canonical] = mappings[index];
      expect(record.displayName).toBe(canonical);
      expect(record.identity).toMatchObject({ canonicalName: canonical, aliases: [legacy], kind: 'public', imports: [{ name: canonical, from: installed.from, verification: 'installed-export', version: installed.version }] });
      expect(record.props).toBe(records[index].props);
    });
  });

  test('colliding normalized exports remain unknown while an exact export still wins', () => {
    const installed = { package: '@dialpad/dialtone-vue', version: '3.157.0', from: '@dialpad/dialtone-vue', names: ['DtEmojiPicker', 'DtEmoji_Picker'] };
    const [ambiguous, exact] = normalizeComponents([component('emoji_picker'), component('DtEmojiPicker')], installed);
    expect(ambiguous.displayName).toBe('emoji_picker');
    expect(ambiguous.identity).toMatchObject({ kind: 'unknown', imports: [] });
    expect(exact.identity).toMatchObject({ canonicalName: 'DtEmojiPicker', kind: 'public', imports: [{ name: 'DtEmojiPicker' }] });
  });
});

describe('deprecated props and slots in the search sample', () => {
  const badge = component('DtBadge', {
    props: [
      { name: 'iconPosition', type: { name: 'string' }, tags: { deprecated: [{ description: 'Use startIcon slots instead.\nMore detail.', title: 'deprecated' }] } },
      { name: 'label', type: { name: 'string' } },
      { name: 'oldFlag', type: { name: 'boolean' }, tags: { deprecated: [{ description: '', title: 'deprecated' }] } },
      // vue-docgen emits a bare `@deprecated` tag with a boolean description.
      { name: 'headerHeight', type: { name: 'string' }, tags: { deprecated: [{ description: true, title: 'deprecated' }] } },
    ],
    slots: [
      { name: 'leading' },
      { name: 'leftIcon', tags: { deprecated: [{ description: 'Use startIcon', title: 'deprecated' }] } },
      // Data built before the generator tagged slots only carries the description prefix.
      { name: 'rightIcon', description: '@deprecated Use endIcon' },
    ],
  });
  const output = formatComponentResults(searchComponents('DtBadge', [badge]).results, 'DtBadge');

  test('marks deprecated props visibly instead of dropping them', () => {
    expect(output).toContain('`iconPosition` (string) (deprecated: Use startIcon slots instead.)');
    expect(output).toContain('`oldFlag` (boolean) (deprecated)');
    expect(output).toContain('`headerHeight` (string) (deprecated)');
    expect(output).toContain('`label` (string)\n');
    expect(output).not.toMatch(/`label` \(string\) \(deprecated/);
  });

  test('marks deprecated slots from tags or from the legacy description prefix', () => {
    expect(output).toContain('**Slots:** leading, leftIcon (deprecated: Use startIcon), rightIcon (deprecated: Use endIcon)');
  });
});

describe('deprecated prop values in search results', () => {
  // Past both prop previews (5 and 3), as the real seeds are.
  const props = ['a', 'b', 'c', 'd', 'e'].map(name => ({ name }));
  const stack = component('DtStack', { props: [...props,
    { name: 'justify', deprecatedValues: ['around', 'between', 'evenly'].map(value => ({ value, replacement: `space-${value}` })) },
    { name: 'kind', deprecatedValues: [
      { value: 'inverted', replacement: null, note: 'Use the v-dt-mode directive instead.' },
      { value: 'unusable', replacement: null },
      { value: 'muted', replacement: 'subtle' },
    ] },
  ] });
  const line = '**Deprecated values:** justify=around → space-around, justify=between → space-between, justify=evenly → space-evenly, kind=inverted: no replacement value (gap) (+1 more)';

  test('one capped line in both result formats, with unusable entries dropped', () => {
    const { results } = searchComponents('DtStack', [stack]);
    expect(formatComponentResults(results, 'DtStack')).toContain(`   ${line}\n`);
    expect(formatSingleResult(results[0], 1)).toContain(`   ${line}\n`);
  });

  test('the exported formatters clean results that skipped search', () => {
    // Past both previews, as in the search case above.
    const result = { type: 'component' as const, name: 'DtStack', metadata: null, details: { props: [...props,
      { name: 'kind', deprecatedValues: 'legacy' },
      { name: 'justify', deprecatedValues: [null, { value: 'around', replacement: 'space-around' }] },
      null,
    ] } };
    const cleaned = '   **Deprecated values:** justify=around → space-around\n';
    expect(formatComponentResults([result], 'DtStack')).toContain(cleaned);
    expect(formatSingleResult(result, 1)).toContain(cleaned);
    // Props that aren't a list skip the preview, as before, and the line.
    const unlisted = { ...result, details: { props: {} } };
    expect(formatComponentResults([unlisted], 'DtStack')).not.toContain('Deprecated values');
    expect(formatSingleResult(unlisted, 1)).not.toContain('Deprecated values');
  });

  test('no line for a component without deprecated values', () => {
    const { results } = searchComponents('DtButton', fixture);
    expect(formatComponentResults(results, 'DtButton')).not.toContain('Deprecated values');
    expect(formatSingleResult(results[0], 1)).not.toContain('Deprecated values');
  });
});
