import { describe, test, expect } from 'vitest';
import { searchDocumentation, formatDocumentationResults } from '../../src/tools/docs.js';
import { documentation } from '../../src/data.js';
import type { DocumentationRecord } from '../../src/types.js';

// Minimal in-memory corpus for unit tests — keeps tests fast and isolated.
const fixture: DocumentationRecord[] = [
  {
    id: 'button#usage',
    docId: 'button',
    docTitle: 'Button',
    category: 'components',
    headingPath: ['Usage'],
    content: 'A button conveys an action. Use DtButton importance="primary" for the main call to action. Use kind="critical" for destructive actions.',
    frontmatter: {
      title: 'Button',
      description: 'Interactive button component',
      status: 'ready',
      figmaUrl: 'https://figma.com/button',
      storybook: 'https://dialtone.dialpad.com/vue/?path=/story/button',
    },
    filePath: 'apps/dialtone-documentation/docs/components/button.md',
  },
  {
    id: 'button#variants',
    docId: 'button',
    docTitle: 'Button',
    category: 'components',
    headingPath: ['Variants'],
    content: 'Button variants pair importance values such as primary and clear with kinds such as critical and muted. The loading prop shows a spinner.',
    frontmatter: {
      title: 'Button',
      description: 'Interactive button component',
      status: 'ready',
      figmaUrl: 'https://figma.com/button',
      storybook: 'https://dialtone.dialpad.com/vue/?path=/story/button',
    },
    filePath: 'apps/dialtone-documentation/docs/components/button.md',
  },
  {
    id: 'modal#usage',
    docId: 'modal',
    docTitle: 'Modal',
    category: 'components',
    headingPath: ['Usage'],
    content: 'Modals disable underlying content. Clicking the backdrop closes the modal by default. Set close-on-click to false to require an explicit close action.',
    frontmatter: {
      title: 'Modal',
      description: 'Dialog that focuses user attention',
      status: 'ready',
    },
    filePath: 'apps/dialtone-documentation/docs/components/modal.md',
  },
  {
    id: 'accessibility#tooltip',
    docId: 'accessibility',
    docTitle: 'Accessibility and inclusive design',
    category: 'guides',
    headingPath: ['Tooltip and disabled elements'],
    content: 'When placing DtTooltip on a disabled DtButton, use a focusable wrapper such as a <span> with tabindex="0" as the tooltip anchor so it can respond to hover and keyboard focus. Native disabled buttons are skipped during keyboard navigation, and browsers may suppress mouse events on them. Set tabindex="0" on the wrapper only while the button is disabled. An always-focusable wrapper adds a second tab stop when the button is enabled.',
    frontmatter: {
      title: 'Accessibility',
      description: 'Guidance on building products for everyone',
    },
    filePath: 'apps/dialtone-documentation/docs/guides/accessibility/index.md',
  },
  {
    id: 'about/whats-new/posts/changelog#release-notes',
    docId: 'about/whats-new/posts/changelog',
    docTitle: 'about/whats-new/posts/changelog',
    category: 'about',
    headingPath: ['Release notes'],
    content: 'This release includes the new loading prop for buttons. zythxqwpvnm.',
    frontmatter: {},
    filePath: 'apps/dialtone-documentation/docs/about/whats-new/posts/changelog.md',
  },
];

// ─── Basic search behavior ───────────────────────────────────────────────────

describe('explicit directive documentation routing', () => {
  test.each([
    ['v-dt-mode', 'mode', ['@dialpad/dialtone-vue', 'app.use(DtModeDirective)']],
    ['v-dt-mode mode', 'mode', ['app.use(DtModeDirective)']],
    ['DtScrollbarDirective registration', 'scrollbar', ['app.use(DtScrollbarDirective)', 'single child']],
    ['v-dt-mode:dark', 'mode', ['<section v-dt-mode:dark>', '<section v-dt-mode:light>']],
    ['v-dt-focusgroup.horizontal', 'focusgroup', ['horizontal', 'Left/Right', 'bound value', 'ignores arguments and modifiers']],
    ['DtFocustrapDirective', 'focustrap', ['app.use(DtFocustrapDirective)', 'accessible name']],
    ['DtTooltipDirective modifiers', 'tooltip', ['no-delay', 'no-transition']],
    ['v-dt-tooltip options', 'tooltip', ['message', 'showArrow']],
  ])('%s selects its requested public contract facts', (query, name, facts) => {
    const { results } = searchDocumentation(query, documentation);
    expect(results.map(result => result.details.docId)).toEqual([`directives/${name}`]);
    const text = formatDocumentationResults(results, query).replace(/\s+/g, ' ');
    for (const fact of facts) expect(text).toContain(fact);
  });

  test('a directive excerpt qualifies its source and links the authoritative Storybook contract', () => {
    const { results } = searchDocumentation('DtTooltipDirective', documentation);
    const text = formatDocumentationResults(results, 'DtTooltipDirective');
    expect(text).toContain('Source reference: @dialpad/dialtone-vue@');
    expect(text).toContain('installed compatibility not checked');
    expect(text).toContain('[Storybook](https://dialtone.dialpad.com/vue/?path=/docs/directives-tooltip--docs)');
  });

  test.each(['v-dt-unknown directive', 'v-dt-focus-group'])('%s does not return incidental directive or component prose', (query) => {
    const { results, notes } = searchDocumentation(query, documentation);
    expect(results).toEqual([]);
    expect(notes.join(' ')).toContain('No directive documentation');
  });

  test('reports every missing directive while retaining the known contract', () => {
    const { results, notes } = searchDocumentation(
      'v-dt-tooltip and v-dt-unknown and DtMissingDirective', documentation,
    );
    expect(results.map(result => result.details.docId)).toEqual(['directives/tooltip']);
    expect(notes).toEqual([
      'No directive documentation found for "unknown".',
      'No directive documentation found for "missing".',
    ]);
  });

  test.each([
    ['v-dt-focusgroup versus DtFocustrapDirective', ['directives/focusgroup', 'directives/focustrap']],
    ['DtModeIsland versus v-dt-mode', ['components/mode-island', 'directives/mode']],
    ['DtModal and DtFocustrapDirective', ['components/modal', 'directives/focustrap']],
  ])('%s retains both specifically named contracts', (query, expected) => {
    const { results } = searchDocumentation(query, documentation);
    expect(results.map(result => result.details.docId).sort()).toEqual(expected);
  });
});

describe('searchDocumentation', () => {
  test('returns empty results for empty query', () => {
    const { results, notes } = searchDocumentation('', fixture);
    expect(results).toHaveLength(0);
    expect(notes).toEqual([]);
  });

  test('finds records matching a single keyword', () => {
    const { results } = searchDocumentation('modal', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect(results.some(r => r.details.docId === 'modal')).toBe(true);
  });

  test('returns no results when no query term matches anything', () => {
    const { results } = searchDocumentation('xyzzy', fixture);
    expect(results).toHaveLength(0);
  });

  test('result has correct SearchResult shape', () => {
    const { results } = searchDocumentation('button', fixture);
    expect(results.length).toBeGreaterThan(0);
    const r = results[0];
    expect(r.type).toBe('documentation');
    expect(r.name).toBeTruthy();
    expect(r.details).toBeDefined();
    expect(r.metadata).toBeNull();
  });

  test('section matching more query terms ranks above section matching fewer', () => {
    // button#variants has both 'primary' and 'loading' (2/2)
    // button#usage has 'primary' but not 'loading' (1/2)
    // button#variants must rank first
    const { results } = searchDocumentation('primary loading', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].details.id).toBe('button#variants');
  });

  test('returns results even when not all query terms match any section', () => {
    // 'xyzzy' matches nothing; 'button' matches sections
    // OR logic: should still return results for the matching term
    const { results } = searchDocumentation('button xyzzy', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r: any) => r.details.docId === 'button')).toBe(true);
  });

  test('search is case-insensitive', () => {
    const lower = searchDocumentation('button', fixture).results;
    const upper = searchDocumentation('BUTTON', fixture).results;
    const mixed = searchDocumentation('Button', fixture).results;
    expect(lower.length).toBe(upper.length);
    expect(lower.length).toBe(mixed.length);
  });

  test('returns notes as empty array', () => {
    const { notes } = searchDocumentation('button', fixture);
    expect(notes).toEqual([]);
  });

  test('truncates very long queries and emits a note', () => {
    const longQuery = 'button '.repeat(100); // > 256 chars
    const { results, notes } = searchDocumentation(longQuery, fixture);
    expect(results.length).toBeGreaterThan(0);
    expect(notes.some(n => n.includes('256 characters'))).toBe(true);
  });

  test('caps term count and emits a note', () => {
    // 20 distinct meaningful terms, only first 12 should be used
    const terms = ['button', 'modal', 'primary', 'danger', 'muted', 'clear', 'loading', 'spinner', 'variants', 'usage', 'figma', 'storybook', 'extra1', 'extra2', 'extra3'];
    const { notes } = searchDocumentation(terms.join(' '), fixture);
    expect(notes.some(n => n.includes('12 terms'))).toBe(true);
  });

  test('whats-new sections rank after non-whats-new sections', () => {
    // 'loading' matches button#variants (non-news) and the whats-new fixture section.
    // The whats-new section must never rank above a non-news section.
    const { results } = searchDocumentation('loading', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect((results[0].details as any).docId.startsWith('about/whats-new')).toBe(false);
  });

  test('whats-new sections surface when no non-whats-new section matches', () => {
    // 'zythxqwpvnm' exists only in the whats-new fixture section.
    // Burial is demotion, not exclusion — the section must still be returned.
    const { results } = searchDocumentation('zythxqwpvnm', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect((results[0].details as any).docId).toBe('about/whats-new/posts/changelog');
  });

  test('each docId appears at most once in results', () => {
    // button#usage and button#variants share docId 'button'.
    // Dedup must keep only the highest-scoring section per docId.
    const { results } = searchDocumentation('button', fixture);
    const docIds = results.map((r: any) => r.details.docId);
    expect(new Set(docIds).size).toBe(docIds.length);
  });

  test('docTitle match ranks above higher matchCount without title match', () => {
    // 'modal critical': modal#usage has title match ('modal'==='modal'), matchCount 1.
    // button#usage has no title match, matchCount 1 (only 'critical' matches).
    // Title match is evaluated before matchCount — modal must rank first.
    const { results } = searchDocumentation('modal critical', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect((results[0].details as any).docId).toBe('modal');
  });

  test('Dt-prefixed component name resolves to docTitle via prefix stripping', () => {
    // 'dtbutton' → strip 'dt' → 'button' === 'Button'.toLowerCase() → title match on Button sections.
    const { results } = searchDocumentation('dtbutton', fixture);
    expect(results.length).toBeGreaterThan(0);
    expect((results[0].details as any).docTitle).toBe('Button');
  });
});

// ─── formatDocumentationResults ─────────────────────────────────────────────

describe('formatDocumentationResults', () => {
  test('returns a non-empty markdown string', () => {
    const { results } = searchDocumentation('modal', fixture);
    const formatted = formatDocumentationResults(results, 'modal');
    expect(typeof formatted).toBe('string');
    expect(formatted.length).toBeGreaterThan(0);
  });

  test('includes the section heading in output', () => {
    const { results } = searchDocumentation('modal', fixture);
    const formatted = formatDocumentationResults(results, 'modal');
    expect(formatted).toContain('Modal');
    expect(formatted).toContain('Usage');
  });

  test('includes content excerpt', () => {
    const { results } = searchDocumentation('modal', fixture);
    const formatted = formatDocumentationResults(results, 'modal');
    expect(formatted).toContain('Modals disable');
  });

  test('includes Storybook link when present', () => {
    const { results } = searchDocumentation('button', fixture);
    const formatted = formatDocumentationResults(results, 'button');
    expect(formatted).toContain('dialtone.dialpad.com');
  });

  test.each(['`', '~'])('closes a truncated directive %s fence before its links', marker => {
    const result = searchDocumentation('button', fixture).results[0];
    const fence = marker.repeat(4);
    const content = `${fence}html\n${marker.repeat(3)}\n${'example\n'.repeat(100)}${fence}`;
    const details = { ...result.details, docId: 'directives/example', content };
    const formatted = formatDocumentationResults([{ ...result, details }], 'example');
    expect(formatted).toContain(`...\n${fence}\n[Storybook]`);
    const ordinary = formatDocumentationResults([{ ...result, details: { ...details, docId: 'example' } }], 'example');
    expect(ordinary).toContain('...\n[Storybook]');
  });

  test('reports the unmatched documentation query explicitly', () => {
    const output = formatDocumentationResults([], 'nothing');
    expect(output).toMatch(/no documentation/i);
    expect(output).toContain('nothing');
  });
});

// ─── Acceptance scenarios (real corpus) ─────────────────────────────────────
// These are the 10 questions from project_mcp_search_documentation_scenarios.md.
// Pass bar: ≥ 8 of 10 must return a relevant top-3 result.
// If a scenario fails here, add the missing vocabulary to the doc page (not the engine).

describe('Acceptance scenarios — real queries against the full corpus', () => {
  // allowlist: expected docTitles that should appear in top-3 results.
  // Using docTitle (stable human name) not docId (file-path format that can change).
  type Scenario = { query: string; allowlist: string[]; id: string };

  const scenarios: Scenario[] = [
    {
      id: 'TS-002',
      query: "What component do I use for a search box with autocomplete?",
      allowlist: ['Combobox'],
    },
    {
      id: 'TS-003',
      query: 'How do I set DtButton importance to primary and kind to critical?',
      allowlist: ['Button'],
    },
    {
      id: 'TS-004',
      query: "Why isn't my DtModal closing on outside click — is that correct behavior?",
      allowlist: ['Modal'],
    },
    {
      id: 'TS-005',
      query: 'How do I migrate DtPopover hideOnClick to closeOnClick?',
      allowlist: ['Migrating Component Props, Events, and Slots'],
    },
    {
      id: 'TS-006',
      query: 'Which Dialtone component should I use for a multi-select user picker?',
      allowlist: ['Combobox Multi-Select'],
    },
    {
      id: 'TS-007',
      query: "How do I wire DtSelectMenu v-model to a Vuex store?",
      allowlist: ['Select menu'],
    },
    {
      id: 'TS-008',
      query: "Can I put DtTooltip on a disabled DtButton?",
      allowlist: ['Tooltip', 'Button'],
    },
    {
      id: 'TS-009',
      query: "List all components that support dark mode.",
      allowlist: [],
    },
    {
      id: 'TS-010',
      query: "How do I make DtButton show a loading spinner during async submit?",
      allowlist: ['Button'],
    },
    {
      id: 'TS-011',
      query: "Why does DtInput show a red border?",
      allowlist: ['Input'],
    },
  ];

  test('corpus is loaded and non-empty', () => {
    expect(documentation.length).toBeGreaterThan(0);
  });

  for (const { id, query, allowlist } of scenarios) {
    test(`${id}: "${query.slice(0, 55)}..."`, () => {
      const { results: hits } = searchDocumentation(query, documentation);
      const top3Titles = hits.slice(0, 3).map(r => (r.details as DocumentationRecord).docTitle);
      if (allowlist.length > 0) {
        expect(
          allowlist.some(t => top3Titles.includes(t)),
          `Expected one of [${allowlist}] in top-3 titles [${top3Titles}] for "${query}"`,
        ).toBe(true);
      } else {
        expect(top3Titles.length, `Expected at least one result for "${query}"`).toBeGreaterThan(0);
      }
    });
  }

  test('OR logic: an unmatched term still returns matching migration guidance', () => {
    const { results } = searchDocumentation('hideOnClick xyzzy', documentation);
    expect(results.map(r => (r.details as DocumentationRecord).docTitle)).toContain('Migrating Component Props, Events, and Slots');
  });
});
