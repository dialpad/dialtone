import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { test } from 'vitest';
import { getPageStatusBadge, getStatusBadge } from '../../docs/.vuepress/theme/constants/statusBadges.js';
import { getNewestComponents, validateNewItems } from '../../docs/.vuepress/theme/utils/newItems.js';
import { initializePages } from '../../docs/.vuepress/theme/index.js';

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
  initializePages({ pages }, { sidebar }, entries);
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

test('the original announcements produce three rows in release order using real page metadata', () => {
  const slugs = ['avatar-group', 'choice-card', 'progress-bar', 'slider', 'text-list', 'box',
    'segmented-control', 'mode-island', 'progress-circle', 'text', 'motion-text', 'filter-pill'];
  const pages = new Map(slugs.map(slug => [entry(slug).page, matter(read(`components/${slug}.md`)).data]));
  // Later announcements should not require rewriting this seed check.
  const entries = JSON.parse(read('_data/new-items.json')).filter(item => pages.has(item.page));
  assert.deepEqual(entries.map(item => item.page), [...pages.keys()]);
  assert.deepEqual(validateNewItems(entries, pages), []);
  const cards = project(entries, pages);
  assert.deepEqual(cards.map(card => card.label), [
    'DtAvatarGroup', 'DtChoiceCard', 'DtProgressBar',
    'DtSlider', 'DtTextList', 'DtBox',
    'DtSegmentedControl', 'Mode directive', 'DtProgressCircle',
  ]);
  assert.deepEqual(cards.map(card => card.description), [...pages.values()].slice(0, 9).map(page => page.description));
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
