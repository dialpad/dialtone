import { getComponentCombinatorName } from './componentCombinator.js';

const LIMIT = 9;
// Component pages (`.html`) and guide index pages (trailing slash).
const PAGE_PATH = /^\/(?:components\/[a-z0-9-]+\.html|guides\/(?:[a-z0-9-]+\/)+)$/;
const ENTRY_KEYS = new Set(['page', 'date', 'label', 'withdrawn']);
const RECOVERY = 'If you renamed it, update `page`. If you removed or deprecated it, set `"withdrawn": true`.';

function isReleaseDate (date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  // Reject dates that JavaScript rolls into another month, such as February 30.
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

// The lint supplies component and guide frontmatter keyed by the canonical page link.
export function validateNewItems (entries, pages) {
  if (!Array.isArray(entries)) return [{ message: 'Expected an array of entries in new-items.json.' }];

  const problems = [];
  const seen = new Set();
  let previousDate;
  let orderReported = false;
  entries.forEach((entry, index) => {
    const { page, date, label, withdrawn } = entry ?? {};
    const report = message => problems.push({ index, message: `Entry ${index + 1} (${page}): ${message}` });

    for (const key of Object.keys(entry ?? {})) {
      if (!ENTRY_KEYS.has(key)) report(`Unknown key "${key}". Use page, date, label or withdrawn.`);
    }

    if (typeof page !== 'string' || !PAGE_PATH.test(page)) {
      report('Use a component page path like /components/button.html or a guide page path like /guides/agent-setup/.');
    } else if (seen.has(page)) {
      report('Remove the duplicate page.');
    } else if (withdrawn !== true) {
      if (!pages.has(page)) report(`The component page or guide is missing. ${RECOVERY}`);
      else if (pages.get(page).status !== 'ready') report(`Only pages with status "ready" can have an active entry. ${RECOVERY}`);
    }
    seen.add(page);

    if (!isReleaseDate(date)) {
      report('Use a valid date in YYYY-MM-DD format.');
    } else {
      if (!orderReported && previousDate && date > previousDate) {
        report('Order entries newest first.');
        orderReported = true;
      }
      previousDate = date;
    }
    if (label !== undefined && (typeof label !== 'string' || !label.trim())) report('label must be nonempty text.');
    if (withdrawn !== undefined && typeof withdrawn !== 'boolean') report('withdrawn must be a boolean.');
  });
  return problems;
}

// The nine places are for components; a guide takes none and keeps its badge until it's withdrawn.
// Rank before filtering so a withdrawal never brings an older badge back.
export function selectNewItems (entries) {
  let places = 0;
  return entries
    .filter(item => String(item?.page).startsWith('/guides/') || places++ < LIMIT)
    .filter(item => typeof item?.page === 'string' && PAGE_PATH.test(item.page) && !item.withdrawn);
}

export const normalizePagePath = path => path?.replace(/\.html$/, '/');

export function getNewestComponents (selected, pages) {
  const byLink = new Map(pages.map(page => [normalizePagePath(page.path), page]));
  return selected.flatMap(({ page, label }) => {
    const target = byLink.get(normalizePagePath(page));
    // A guide can hold a New badge, but the Newest components grid lists components only.
    if (!page.startsWith('/components/') || !['ready', 'new'].includes(target?.frontmatter?.status)) return [];
    const { title, description } = target.frontmatter;
    return [{
      link: target.path,
      label: label ?? getComponentCombinatorName(target.frontmatter) ?? title,
      description,
    }];
  });
}
