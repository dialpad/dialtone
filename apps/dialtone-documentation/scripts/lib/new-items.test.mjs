import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { test } from 'vitest';
import { getPageStatusBadge, getStatusBadge } from '../../docs/.vuepress/theme/constants/statusBadges.js';
import { getNewestComponents, selectNewItems, validateNewItems } from '../../docs/.vuepress/theme/utils/newItems.js';
import { dialtoneVuepressTheme } from '../../docs/.vuepress/theme/index.js';
import { componentPageLink, frontmatterLanguage } from './frontmatter-rules.mjs';

const read = file => readFileSync(new URL(`../../docs/${file}`, import.meta.url), 'utf8');
const entry = (slug, date = '2026-01-01') => ({ page: `/components/${slug}.html`, date });
const nine = Array.from({ length: 9 }, (_, i) => entry(`card-${i}`));

function project (entries, components) {
  const indexes = [
    '/components/', '/components/status/', '/dialtone/whats-new/',
    '/guides/', '/guides/content/', '/foundations/', '/foundations/colors/',
  ];
  const pages = indexes.map(path => ({ path, frontmatter: {}, data: {} }));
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

test('the original announcements produce three rows in release order', () => {
  const seeds = [
    ['avatar-group', '2026-12-18', 'DtAvatarGroup'],
    ['choice-card', '2026-12-15', 'DtChoiceCard'],
    ['progress-bar', '2026-12-01', 'DtProgressBar'],
    ['slider', '2026-10-27', 'DtSlider'],
    ['text-list', '2026-07-13', 'DtTextList'],
    ['box', '2026-04-17', 'DtBox'],
    ['segmented-control', '2026-03-24', 'DtSegmentedControl'],
    ['mode-island', '2026-03-16', 'Mode directive'],
    ['progress-circle', '2026-03-05', 'DtProgressCircle'],
    ['text', '2026-03-02', 'DtText'],
    ['motion-text', '2025-11-14', 'DtMotionText'],
    ['filter-pill', '2025-10-08', 'DtFilterPill'],
  ];
  const entries = seeds.map(([slug, date, label]) => ({ ...entry(slug, date), label }));
  const pages = new Map(entries.map(({ page }) => [page, { status: 'ready', title: page, description: `About ${page}` }]));
  assert.deepEqual(validateNewItems(entries, pages), []);
  const cards = project(entries, pages);
  assert.deepEqual(cards.map(card => card.label), entries.slice(0, 9).map(item => item.label));
  assert.deepEqual(cards.map(card => card.description), [...pages.values()].slice(0, 9).map(page => page.description));
});

test('live announcements are valid and select at most nine components newest first', () => {
  const entries = JSON.parse(read('_data/new-items.json'));
  const pages = new Map();
  for (const file of readdirSync(new URL('../../docs/components/', import.meta.url), { recursive: true })) {
    const link = componentPageLink(`apps/dialtone-documentation/docs/components/${file}`);
    if (!link) continue;
    const source = read(`components/${file}`);
    assert.equal(frontmatterLanguage(source), null, file);
    pages.set(link, matter(source).data);
  }
  assert.deepEqual(validateNewItems(entries, pages), []);
  const dates = selectNewItems(entries).map(item => item.date);
  assert.ok(dates.length <= 9);
  assert.deepEqual(dates, dates.toSorted().reverse());
});

test('recreating an announced page restores New without rerunning initialization', () => {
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

test('withdrawn announcements can reference deprecated or missing pages', () => {
  const entries = [entry('deprecated'), entry('missing')];
  const pages = new Map([[entries[0].page, { status: 'deprecated' }]]);
  assert.deepEqual(validateNewItems(entries.map(item => ({ ...item, withdrawn: true })), pages), []);
});

test('validation checks the whole history, including dates, targets and optional fields', () => {
  const pages = new Map(nine.map(({ page }) => [page, { status: 'ready' }]));
  const invalid = item => validateNewItems([...nine, item], pages).join('\n');
  assert.match(invalid(entry('absent')), /missing/);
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
    assert.deepEqual(getNewestComponents([item], [{ path: item.page, frontmatter }]), []);
  }
});
