import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { test } from 'vitest';
import { getPageStatusBadge, getStatusBadge } from '../../docs/.vuepress/theme/constants/statusBadges.js';
import { getNewestComponents, selectNewItems, validateNewItems } from '../../docs/.vuepress/theme/utils/newItems.js';
import { dialtoneVuepressTheme } from '../../docs/.vuepress/theme/index.js';
import { componentPageLink, frontmatterLanguage, guidePageLink } from './frontmatter-rules.mjs';

const read = file => readFileSync(new URL(`../../docs/${file}`, import.meta.url), 'utf8');
const entry = (slug, date = '2026-01-01') => ({ page: `/components/${slug}.html`, date });
const nine = Array.from({ length: 9 }, (_, i) => entry(`card-${i}`));

function project (entries, components) {
  const indexes = [
    '/components/', '/components/status/', '/dialtone/whats-new/',
    '/guides/', '/guides/content/', '/foundations/', '/foundations/colors/',
  ];
  const pages = indexes.map(path => ({ path, frontmatter: {}, data: {} }));
  pages[0].headers = [{ slug: 'newest-components' }, { slug: 'all-components' }];
  const children = [];
  for (const [path, data] of components) {
    pages.push({ path, frontmatter: { ...data }, data: {} });
    children.push({ link: path.replace(/\.html$/, '/') });
  }
  const sidebar = { nav: [{ link: '/components/', children }] };
  const theme = dialtoneVuepressTheme({ sidebar }, entries);
  pages.forEach(theme.extendsPage);
  theme.onInitialized({ pages });
  const { newestComponents, enhancedFrontmatter } = pages[0].data;
  const slugs = pages[0].data.headers.map(header => header.slug);
  assert.deepEqual(slugs, newestComponents.length ? ['newest-components', 'all-components'] : ['all-components']);
  const expected = newestComponents.map(card => card.link).sort();
  const isNew = status => getPageStatusBadge(status)?.text === 'New';
  assert.deepEqual(pages.filter(p => isNew(p.frontmatter.status)).map(p => p.path).sort(), expected);
  const badged = children.filter(c => getStatusBadge(c.status)?.text === 'New');
  assert.deepEqual(badged.map(c => c.link.replace(/\/$/, '.html')).sort(), expected);
  assert.deepEqual(enhancedFrontmatter.filter(c => isNew(c.status)).map(c => c.link).sort(), expected);
  assert.deepEqual(enhancedFrontmatter.map(c => c.link), [...components.keys()]);
  assert.ok(pages[1].data.componentsStatus.every(row => row.css === 'Ready'));
  return newestComponents;
}

test('card labels prefer the entry label, then the Combinator name, then the title', () => {
  const entries = [{ ...entry('one'), label: 'Override' }, entry('two'), entry('three')];
  const cards = project(entries, new Map([
    [entries[0].page, { status: 'ready', title: 'One', combinator: 'DtOne' }],
    [entries[1].page, { status: 'ready', title: 'Two', combinator: 'DtTwo' }],
    [entries[2].page, { status: 'ready', title: 'Three', description: 'Third card.' }],
  ]));
  assert.deepEqual(cards.map(card => card.label), ['Override', 'DtTwo', 'Three']);
  assert.equal(cards[2].description, 'Third card.');
});

test('selection ignores null entries while validation reports them', () => {
  assert.deepEqual(selectNewItems([null, ...nine]), nine.slice(0, 8));
  // A one-element array passes the path regex by string coercion.
  assert.deepEqual(selectNewItems([{ page: [nine[0].page], date: '2026-01-01' }, ...nine]), nine.slice(0, 8));
  assert.match(validateNewItems([null], new Map())[0].message, /component page/);
});

test('only components can be selected and Planned stays out of page headers', () => {
  assert.deepEqual(selectNewItems([{ page: '/downloads/' }]), []);
  assert.equal(getPageStatusBadge('planned'), undefined);
});

test('live entries in new-items.json are valid and select at most nine components newest first', () => {
  const entries = JSON.parse(read('_data/new-items.json'));
  const pages = new Map();
  for (const section of ['components', 'guides']) {
    for (const file of readdirSync(new URL(`../../docs/${section}/`, import.meta.url), { recursive: true })) {
      const path = `apps/dialtone-documentation/docs/${section}/${file}`;
      const link = componentPageLink(path) ?? guidePageLink(path);
      if (!link) continue;
      const source = read(`${section}/${file}`);
      assert.equal(frontmatterLanguage(source), null, file);
      pages.set(link, matter(source).data);
    }
  }
  assert.deepEqual(validateNewItems(entries, pages), []);
  const selected = selectNewItems(entries);
  assert.ok(selected.filter(item => item.page.startsWith('/components/')).length <= 9);
  const dates = selected.map(item => item.date);
  assert.deepEqual(dates, dates.toSorted().reverse());
});

test('a listed guide gets New without taking a component place or joining the component grid', () => {
  const guide = { page: '/guides/agent-setup/', date: '2026-01-02' };
  const older = entry('tenth', '2025-12-31');
  const entries = [guide, ...nine, older];
  assert.deepEqual(validateNewItems(entries, new Map(entries.map(({ page }) => [page, { status: 'ready' }]))), []);
  assert.deepEqual(selectNewItems(entries), [guide, ...nine]);
  // A guide older than all nine components still has its badge.
  assert.deepEqual(selectNewItems([...nine, older, guide]), [...nine, guide]);
  assert.deepEqual(selectNewItems([{ ...guide, withdrawn: true }, ...nine]), nine);

  const page = { path: guide.page, frontmatter: { status: 'ready' }, data: {} };
  dialtoneVuepressTheme({}, entries).extendsPage(page);
  assert.equal(page.frontmatter.status, 'new');
  assert.deepEqual(getNewestComponents([guide], [page]), []);
});

test('recreating a listed page restores New without rerunning initialization', () => {
  const theme = dialtoneVuepressTheme({}, nine);
  const page = { path: '/components/card-0/', frontmatter: { status: 'ready' }, data: {} };
  theme.extendsPage(page);
  assert.equal(page.frontmatter.status, 'new');
  const beta = { ...page, frontmatter: { status: 'beta' } };
  theme.extendsPage(beta);
  assert.equal(beta.frontmatter.status, 'beta');
});

test('a newer or same-day addition displaces number nine on every surface without changing the source', () => {
  const added = entry('latest');
  const pages = new Map([...nine, added].map(({ page }) => [page, { status: 'ready', title: page }]));
  const links = entries => project(entries, pages).map(card => card.link);
  assert.deepEqual(links(nine), nine.map(item => item.page));
  for (const date of ['2026-01-02', added.date]) {
    const entries = [{ ...added, date }, ...nine];
    assert.deepEqual(validateNewItems(entries, pages), []);
    assert.deepEqual(links(entries), [added.page, ...nine.slice(0, 8).map(item => item.page)]);
  }
});

test('withdrawal keeps its rank even when an older component could fill the gap', () => {
  const entries = [{ ...entry('withdrawn'), withdrawn: true }, ...nine];
  const pages = new Map(entries.map(({ page }) => [page, { status: 'ready', title: page }]));
  assert.deepEqual(project(entries, pages).map(card => card.link), nine.slice(0, 8).map(item => item.page));
  assert.deepEqual(project(entries.slice(0, 1), pages), []);
});

test('withdrawn entries can reference deprecated or missing pages', () => {
  const entries = [entry('deprecated'), entry('missing')];
  const pages = new Map([[entries[0].page, { status: 'deprecated' }]]);
  assert.deepEqual(validateNewItems(entries.map(item => ({ ...item, withdrawn: true })), pages), []);
});

test('validation checks the whole history, including dates, targets and optional fields', () => {
  const pages = new Map(nine.map(({ page }) => [page, { status: 'ready' }]));
  const invalid = item => validateNewItems([...nine, item], pages).map(problem => problem.message).join('\n');
  const recovery = /If you renamed it, update `page`\. If you removed or deprecated it, set `"withdrawn": true`\./;
  assert.match(invalid(entry('absent')), /missing/);
  assert.match(invalid(entry('absent')), recovery);
  assert.match(invalid({ ...entry('other'), widthdrawn: true }), /widthdrawn/);
  assert.match(invalid(nine[0]), /duplicate/);
  assert.match(invalid({ page: '/downloads/', date: '2026-01-01' }), /component page/);
  assert.match(invalid(entry('later', '2026-01-02')), /newest first/);
  assert.match(invalid(entry('invalid', '2025-02-29')), /YYYY-MM-DD/);
  assert.match(invalid({ ...nine[0], label: 42 }), /label must/);
  assert.match(invalid({ ...nine[0], withdrawn: 'yes' }), /withdrawn must/);
  for (const status of ['beta', 'planned', 'deprecated', 'wip']) {
    const item = entry('other');
    const frontmatter = { status };
    pages.set(item.page, frontmatter);
    assert.match(invalid(item), /ready/);
    assert.match(invalid(item), recovery);
    assert.deepEqual(getNewestComponents([item], [{ path: item.page, frontmatter }]), []);
  }
});
