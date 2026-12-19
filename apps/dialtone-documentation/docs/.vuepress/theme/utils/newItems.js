import { getComponentCombinatorName } from './componentCombinator.js';

const LIMIT = 9;
const COMPONENT_PATH = /^\/components\/[a-z0-9-]+\.html$/;

function isReleaseDate (date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  // Reject dates that JavaScript rolls into another month, such as February 30.
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

// The lint supplies all component frontmatter keyed by the canonical .html link.
export function validateNewItems (entries, pages) {
  if (!Array.isArray(entries)) return ['Expected an array of component announcements.'];

  const problems = [];
  const seen = new Set();
  let previousDate;
  entries.forEach((entry, index) => {
    const { page, date, label, withdrawn } = entry ?? {};
    const report = message => problems.push(`Entry ${index + 1} (${page}): ${message}`);

    if (typeof page !== 'string' || !COMPONENT_PATH.test(page)) {
      report('Use a component page path like /components/button.html.');
    } else if (seen.has(page)) {
      report('Remove the duplicate page.');
    } else if (withdrawn !== true) {
      if (!pages.has(page)) report('The component page is missing.');
      else if (pages.get(page).status !== 'ready') report('Only components with status "ready" can be announced.');
    }
    seen.add(page);

    if (!isReleaseDate(date)) {
      report('Use a valid date in YYYY-MM-DD format.');
    } else {
      if (previousDate && date > previousDate) report('Order entries newest first.');
      previousDate = date;
    }
    if (label !== undefined && (typeof label !== 'string' || !label.trim())) report('label must be nonempty text.');
    if (withdrawn !== undefined && typeof withdrawn !== 'boolean') report('withdrawn must be a boolean.');
  });
  return problems;
}

// Rank before filtering so a withdrawal never brings an older badge back.
export function selectNewItems (entries) {
  return entries.slice(0, LIMIT).filter(item => !item.withdrawn && COMPONENT_PATH.test(item.page));
}

export function getNewestComponents (entries, pages) {
  const byLink = new Map(pages.map(page => [page.path.replace(/\/$/, '.html'), page]));
  return selectNewItems(entries).flatMap(({ page, label }) => {
    const target = byLink.get(page);
    if (!['ready', 'new'].includes(target?.frontmatter?.status)) return [];
    const { title, description } = target.frontmatter;
    return [{
      link: target.path,
      label: label ?? getComponentCombinatorName(target.frontmatter) ?? title,
      description,
    }];
  });
}
