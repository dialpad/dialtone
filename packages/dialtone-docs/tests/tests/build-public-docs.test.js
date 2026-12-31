import { describe, test, expect, beforeAll } from 'vitest';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { globSync } from 'glob';
import { getNewestComponents, selectNewItems } from '../../../../apps/dialtone-documentation/docs/.vuepress/theme/utils/newItems.js';
import { buildRecords, chunkSections, buildReadyComponentPage, formatBuildError, newestComponentsProse } from '@src/generators/build-public-docs.mjs';
import { readKeywords } from '@src/utils/keywords.mjs';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtureDir = resolve(__dirname, '../fixtures/public-docs');
const directiveRoot = resolve(__dirname, '../../../dialtone-vue/directives');
const docsRoot = resolve(__dirname, '../../../../apps/dialtone-documentation/docs');
describe('authored usage guidance', () => {
  test('makes source ambiguity a clickable, escaped CI diagnostic', () => {
    const error = Object.assign(new Error('Two demos\nAdd a key: 100% source metadata'), {
      code: 'AMBIGUOUS_EXAMPLE_ID', filePath: 'docs/components/example.md', sourceLine: 12,
    });
    const annotation = formatBuildError(error, true);
    expect(annotation).toContain('::error file=docs/components/example.md,line=12,');
    expect(annotation).toContain('%0A');
    expect(annotation).toContain('100%25');
    expect(annotation).not.toContain('\n');
    expect(formatBuildError(error, false)).toContain('Two demos\nAdd a key');
  });

  test('Modal keeps recommendations distinct from discouraged uses', () => {
    const record = buildRecords(resolve(docsRoot, 'components/modal.md'))
      .find(record => record.id === 'components/modal#usage');
    expect(record.content.match(/^(?:Do|Don't):$/gm)).toEqual(['Do:', 'Don\'t:']);
    const [, doText, dontText] = record.content.split(/(?:^|\n)(?:Do|Don't):\n/);
    expect(doText).toContain('Confirming a destructive action');
    expect(doText).not.toContain('Form-related critical, positive, or warning messages');
    expect(dontText).toContain('Form-related critical, positive, or warning messages');
    expect(dontText).not.toContain('Confirming a destructive action');
  });
});

describe('public directive MDX records', () => {
  test.each(['tooltip', 'scrollbar', 'mode', 'focusgroup', 'focustrap'])('%s retains its public contract and source reference', (name) => {
    const records = buildRecords(resolve(directiveRoot, `${name}_directive/${name}.mdx`));
    expect(records[0].docId).toBe(`directives/${name}`);
    expect(records[0].category).toBe('directives');
    const content = records.map(record => record.content).join(' ');
    expect(content).toContain(`v-dt-${name}`);
    expect(content).toContain(`Dt${name[0].toUpperCase()}${name.slice(1)}Directive`);
    expect(content).toContain('app.use');
    expect(content).toContain('```js\nimport {');
    expect(content).not.toMatch(/import \*|<Meta|<Canvas|Stories|addon-docs/);
    for (const record of records) expect(record.content.trim()).not.toBe('');
  });

  test('source qualification and Storybook identity are derived for a public directive', () => {
    const { frontmatter } = buildRecords(resolve(directiveRoot, 'tooltip_directive/tooltip.mdx'))[0];
    expect(frontmatter.sourcePackage).toBe('@dialpad/dialtone-vue');
    expect(frontmatter.sourceVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(frontmatter.storybook).toBe('https://dialtone.dialpad.com/vue/?path=/docs/directives-tooltip--docs');
  });
});

// ─── chunkSections unit tests ────────────────────────────────────────────────

describe('chunkSections', () => {
  test('body with no headings emits one section with empty headingPath', () => {
    const body = 'Just some plain text.\n\nAnother paragraph.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(1);
    expect(sections[0].headingPath).toEqual([]);
    expect(sections[0].raw).toContain('plain text');
  });

  test('splits on H2 boundaries', () => {
    const body = '## Usage\nContent A.\n## Variants\nContent B.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(2);
    expect(sections[0].headingPath).toEqual(['Usage']);
    expect(sections[1].headingPath).toEqual(['Variants']);
  });

  test('H3 nests under the current H2', () => {
    const body = '## Section A\nIntro.\n### Subsection 1\nDetail.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(2);
    expect(sections[0].headingPath).toEqual(['Section A']);
    expect(sections[1].headingPath).toEqual(['Section A', 'Subsection 1']);
  });

  test('heading inside a fenced code block does NOT split', () => {
    const body = '## Real Section\nSome content.\n```js\n## Fake Heading\nconst x = 1;\n```\nMore content.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(1);
    expect(sections[0].raw).toContain('Fake Heading');
    expect(sections[0].raw).toContain('More content');
  });

  test('fence line with info text inside an open fence does not close it', () => {
    const body = '## Real\n```\n```js\n## Fake\n```\nAfter.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(1);
    expect(sections[0].headingPath).toEqual(['Real']);
    expect(sections[0].raw).toContain('After.');
  });

  test('shorter closing fence does not close a longer opening fence', () => {
    const body = '## Real\nIntro.\n````js\n## Fake\nconst x = 1;\n```\nstill inside\n````\nAfter.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(1);
    expect(sections[0].headingPath).toEqual(['Real']);
    expect(sections[0].raw).toContain('After.');
  });

  test('second H2 resets H3 context', () => {
    // ## A has content before ### A1, so 3 sections are produced: [A], [A,A1], [B]
    const body = '## A\nContent A.\n### A1\nContent A1.\n## B\nContent B.';
    const sections = chunkSections(body);
    expect(sections).toHaveLength(3);
    expect(sections[0].headingPath).toEqual(['A']);
    expect(sections[1].headingPath).toEqual(['A', 'A1']);
    expect(sections[2].headingPath).toEqual(['B']);
  });
});

// ─── buildRecords integration tests ─────────────────────────────────────────

describe('buildRecords — complete.md', () => {
  let records;

  beforeAll(() => {
    records = buildRecords(resolve(fixtureDir, 'complete.md'));
  });

  test('produces records from a status:ready file', () => {
    expect(records.length).toBeGreaterThanOrEqual(2);
  });

  test('record has expected shape', () => {
    const r = records[0];
    expect(r).toHaveProperty('id');
    expect(r).toHaveProperty('docId', 'complete');
    expect(r).toHaveProperty('docTitle', 'Complete Component');
    expect(r).toHaveProperty('category');
    expect(r).toHaveProperty('headingPath');
    expect(r).toHaveProperty('content');
    expect(r).toHaveProperty('frontmatter');
    expect(r).toHaveProperty('filePath');
  });

  test('preserves frontmatter figmaUrl and storybook', () => {
    expect(records[0].frontmatter.figmaUrl).toBe('https://www.figma.com/design/example');
    expect(records[0].frontmatter.storybook).toContain('dialtone.dialpad.com');
  });

  test('preserves validated keywords on every section record', () => {
    expect(records.map(r => r.frontmatter.keywords)).toEqual(records.map(() => ['spinner', 'activity indicator']));
  });

  test('inner text inside <dialtone-usage> is preserved in content', () => {
    const usageRecord = records.find(r => r.headingPath.includes('Usage'));
    expect(usageRecord).toBeDefined();
    expect(usageRecord.content).toContain('Conveying that an action that will occur when invoked');
  });

  test('content has no raw VuePress directive tags', () => {
    for (const r of records) {
      expect(r.content).not.toMatch(/<dialtone-usage/);
      expect(r.content).not.toMatch(/<code-well-header/);
      expect(r.content).not.toMatch(/<template/);
    }
  });

  test('heading inside code block does not create a new section', () => {
    // complete.md has: preamble (before ## Usage), ## Usage, ## Variants, ### Sizes = 4 sections.
    // Plus a ## inside a fenced code block that must NOT produce a 5th section.
    expect(records).toHaveLength(4);
    // No record for the fake heading
    const fakeRecord = records.find(r => r.headingPath.some(h => h.includes('Fake Heading')));
    expect(fakeRecord).toBeUndefined();
    // The Sizes subsection contains 'More variant content' (after the code block)
    const sizesRecord = records.find(r => r.headingPath.includes('Sizes'));
    expect(sizesRecord).toBeDefined();
    expect(sizesRecord.content).toContain('More variant content');
  });

  test('section ids are unique within a doc', () => {
    const ids = records.map(r => r.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });
});

// ─── Status filter tests ─────────────────────────────────────────────────────

describe('buildRecords — status filter (blacklist)', () => {
  test.each([
    ['excluded page', 'planned', '', undefined],
    ['excluded retained ID', 'planned', '<!-- @example {"id":"examples/retained"} -->\n\n', /explicit example ID.*examples\/retained/],
    ['published page', 'ready', '', /Invalid keywords/],
  ])('validates only published record metadata while preserving coverage: %s', (_, status, annotation, error) => {
    const directory = mkdtempSync(resolve(tmpdir(), 'source-keywords-'));
    try {
      const file = resolve(directory, 'example.md');
      writeFileSync(file, `---\nstatus: ${status}\nkeywords: []\n---\n\n## Default\n${annotation}\`\`\`vue demo\n<dt-button>Save</dt-button>\n\`\`\``);
      if (error) expect(() => buildRecords(file)).toThrow(error);
      else expect(buildRecords(file)).toEqual([]);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  test('status:beta file produces zero records', () => {
    expect(buildRecords(resolve(fixtureDir, 'beta.md'))).toHaveLength(0);
  });

  test('status:planned file produces zero records', () => {
    expect(buildRecords(resolve(fixtureDir, 'planned.md'))).toHaveLength(0);
  });

  test('file with no status field is included', () => {
    expect(buildRecords(resolve(fixtureDir, 'no-status.md'))).toHaveLength(1);
  });

  test('status:experimental file is included (not in blacklist)', () => {
    expect(buildRecords(resolve(fixtureDir, 'unknown-status.md'))).toHaveLength(1);
  });

  test('uppercase status (e.g. "WIP") is normalized and excluded', () => {
    expect(buildRecords(resolve(fixtureDir, 'uppercase-status.md'))).toHaveLength(0);
  });
});

// ─── Edge case tests ─────────────────────────────────────────────────────────

describe('buildRecords — edge cases', () => {
  test('a missing active component identifies the stale entry and its source', () => {
    const page = '/components/missing-lookup-fixture.html';
    expect(() => newestComponentsProse([{ page, date: '2026-01-01' }]))
      .toThrow(/docs\/_data\/new-items\.json.*\/components\/missing-lookup-fixture\.html/);
  });

  test('the component index opens with the live Newest components in site order', () => {
    const entries = JSON.parse(readFileSync(resolve(docsRoot, '_data/new-items.json'), 'utf8'));
    const selected = selectNewItems(entries);
    // A guide can be New too, but only components belong in this list.
    const pages = selected.filter(({ page }) => page.startsWith('/components/')).map(({ page }) => {
      const pattern = page.slice(1).replace(/\.html$/, '{.md,/index.md}');
      const [file] = globSync(pattern, { cwd: docsRoot, absolute: true });
      return { path: page, frontmatter: matter.read(file).data };
    });
    const cards = getNewestComponents(selected, pages);
    const [newest] = buildRecords(resolve(docsRoot, 'components/index.md'));
    expect(newest.id).toBe('components/index#newest-components');
    expect(newest.content).toBe(cards.map(card => `${card.label} — ${card.description}`).join('\n')
      || 'No new components are currently listed.');
    expect(newest.content).not.toContain('{{');
  });

  test('Tooltip prose keeps the literal wrapper independently of examples and source identity', () => {
    const tooltip = resolve(__dirname, '../../../../apps/dialtone-documentation/docs/components/tooltip.md');
    const record = buildRecords(tooltip).find(r => r.headingPath.includes('Tooltip as a component'));
    expect(record.content).toContain('DtButton is disabled, anchor the tooltip to a wrapper such as a `<span>`');
    expect(record.content).toContain('browsers may suppress mouse events');
    expect(record.content).toContain('respond to hover and keyboard focus');
    expect(record.content).toContain('Give the wrapper a Tab stop only while disabled');
    expect(record.content).toContain('tabindex="0", role="button", an accessible name matching the action');
    expect(record.content).toContain('remove those attributes so the button is the only Tab stop');
    expect(record.content).toContain('remove aria-hidden="true" from it before moving focus to it');
    expect(record.content).toContain('For tooltips needed in both states, anchor to the keyboard focus target');
    expect(record.content).toContain('DtTooltip binds its anchor on mount. Replace the instance if the anchor changes');
    expect(record.content).toContain('move focus to the new target only if the previous one held it');
    expect(record.content).toContain('checks :focus-visible on the anchor itself');
    expect(record.content).not.toContain('<dt-tooltip');
    expect(record.filePath).toBe('apps/dialtone-documentation/docs/components/tooltip.md');
    expect(record.frontmatter.storybook).toContain('components-tooltip');
  });

  test('file with no H2/H3 emits one record with empty headingPath', () => {
    const records = buildRecords(resolve(fixtureDir, 'no-headings.md'));
    expect(records).toHaveLength(1);
    expect(records[0].headingPath).toEqual([]);
  });

  test('multi-line VuePress directive does not leak attribute text into content', () => {
    const records = buildRecords(resolve(fixtureDir, 'multiline-directive.md'));
    expect(records.length).toBeGreaterThan(0);
    for (const r of records) {
      expect(r.content).not.toMatch(/<some-component/);
      expect(r.content).not.toMatch(/:items=/);
    }
  });

  test('nested H3 produces headingPath with parent H2 and child H3', () => {
    const records = buildRecords(resolve(fixtureDir, 'nested-headings.md'));
    const nested = records.find(r => r.headingPath.length === 2);
    expect(nested).toBeDefined();
    expect(nested.headingPath[1]).toBe('Subsection 1');
  });

  test('fence line with info text does not close an open fence', () => {
    // info-text-fence.md: ``` opens, ```js inside must NOT close (has info text), ``` closes.
    const records = buildRecords(resolve(fixtureDir, 'info-text-fence.md'));
    const fakeRecord = records.find(r => r.headingPath.some(h => h.includes('Fake Heading')));
    expect(fakeRecord).toBeUndefined();
    const usage = records.find(r => r.headingPath.includes('Usage'));
    expect(usage).toBeDefined();
    expect(usage.content).toContain('More content after the fence');
  });

  test('shorter closing fence does not close a longer opening fence', () => {
    // long-fence.md opens with ```` (4 backticks); the ``` inside must NOT close it.
    const records = buildRecords(resolve(fixtureDir, 'long-fence.md'));
    const fakeRecord = records.find(r => r.headingPath.some(h => h.includes('Fake Heading')));
    expect(fakeRecord).toBeUndefined();
    const usage = records.find(r => r.headingPath.includes('Usage'));
    expect(usage).toBeDefined();
    expect(usage.content).toContain('More content after the fence');
  });

  test('heading inside an indented fenced code block does not split', () => {
    // indented-fence.md has only one ## Usage section; the indented ```js block
    // contains a fake ## heading that must NOT produce a separate record.
    const records = buildRecords(resolve(fixtureDir, 'indented-fence.md'));
    const fakeRecord = records.find(r => r.headingPath.some(h => h.includes('Fake Heading')));
    expect(fakeRecord).toBeUndefined();
    const usage = records.find(r => r.headingPath.includes('Usage'));
    expect(usage).toBeDefined();
    expect(usage.content).toContain('More content after the fence');
  });
});

// Public source keywords must reach both lookup adapters without a Vue rebuild.
describe('readKeywords', () => {
  test('trims authored keywords and keeps them optional', () => {
    expect(readKeywords([' spinner ', 'activity indicator'], 'loader.md')).toEqual(['spinner', 'activity indicator']);
    expect(readKeywords(undefined, 'loader.md')).toBeUndefined();
  });

  test.each([['spinner'], [['spinner', 42]], [[' ']], [[]]])('rejects malformed keywords %j', (keywords) => {
    expect(() => readKeywords(keywords, 'loader.md')).toThrow(/Invalid keywords in loader\.md: expected an array of nonempty strings/);
  });
});

describe('component associations for published examples', () => {
  const identities = [{ identity: { canonicalName: 'DtButton', aliases: [], kind: 'public' } }];
  const unresolved = '<component-vue-api component-name="missing" />';

  test.each(['planned', ' BETA ', 'WIP'])('does not resolve references in a %s page', async (status) => {
    const raw = `---\nstatus: ${JSON.stringify(status)}\n---\n${unresolved}`;
    await expect(buildReadyComponentPage('components/preview.md', raw, identities)).resolves.toBeUndefined();
  });

  test.each([[undefined], ['experimental'], [['beta']]])('still rejects unresolved references for published status %s', async (status) => {
    const raw = status === undefined ? unresolved : `---\nstatus: ${JSON.stringify(status)}\n---\n${unresolved}`;
    await expect(buildReadyComponentPage('components/preview.md', raw, identities)).rejects.toThrow(/Unresolved/);
  });

  test('resolves a valid ready page for example association', async () => {
    const page = await buildReadyComponentPage('components/button.md', '<component-vue-api component-name="button" />', identities);
    expect(page.components.map(reference => [reference.canonicalName, reference.relation])).toEqual([['DtButton', 'api']]);
  });
});
