/**
 * Rules for docs page frontmatter, checked by `lint-frontmatter.mjs` in the docs build.
 *
 * The allowed statuses come from `.claude/rules/documentation-site.md` (and its peer in
 * `.agents/resources/rules/`). Keep these related sets consistent with them:
 * - `docs/.vuepress/theme/constants/statusBadges.js` (which statuses get a badge);
 * - `NON_READY_STATUSES` in `packages/dialtone-docs/src/generators/source-sections.mjs`
 *   (which statuses CLI/MCP lookup leaves out).
 */

export const PAGE_STATUSES = ['ready', 'planned', 'deprecated', 'beta'];

const MAX_DESCRIPTION_LENGTH = 90;

// Branches whose sync PRs bring in the other side's additions and promotions.
const LONG_LIVED_BRANCHES = ['staging', 'next', 'alpha', 'beta', 'production'];

const DOCS_DIR = 'apps/dialtone-documentation/docs/';
const ALLOWED = `Use one of: ${PAGE_STATUSES.join(', ')}.`;

/**
 * A component page has a card on the components wall: `components/<name>.md` or
 * `components/<name>/index.md`. The components index and the status page have no card.
 *
 * @param {string} path - Repo-relative path.
 * @returns {string|null} Canonical page link for new-items.json, or null for non-component pages.
 */
export function componentPageLink (path) {
  const match = new RegExp(`^${DOCS_DIR}components/(?:([^/]+)\\.md|([^/]+)/index\\.md)$`).exec(path);
  if (!match || match[1] === 'index' || match[2] === 'status') return null;
  return `/components/${match[1] ?? match[2]}.html`;
}

/**
 * A guide index page, which new-items.json can also list.
 *
 * @param {string} path - Repo-relative path.
 * @returns {string|null} Page link for new-items.json, or null for other pages.
 */
export function guidePageLink (path) {
  const match = new RegExp(`^${DOCS_DIR}(guides/(?:[^/]+/)+)index\\.md$`).exec(path);
  return match ? `/${match[1]}` : null;
}

const isAbsent = value => value === null || value === undefined || value === '';

/**
 * A language other than YAML that a frontmatter block names after its opening `---`, such
 * as `js` in `---js`. gray-matter would evaluate a JavaScript block, so the lint reports one
 * instead of parsing it. A leading byte order mark is ignored, as gray-matter ignores it.
 *
 * @param {string} source - The file's text.
 * @returns {string|null}
 */
export function frontmatterLanguage (source) {
  const language = /^\uFEFF?---[ \t]*([^\s-][^\r\n]*?)[ \t]*\r?\n/.exec(source)?.[1];
  return !language || /^ya?ml$/i.test(language) ? null : language;
}

/**
 * Check (a): a status, when present, is exactly one of the allowed values.
 *
 * @param {*} status - The frontmatter value.
 * @returns {string|null} The problem, or null.
 */
function statusProblem (status) {
  if (isAbsent(status)) return null;
  if (typeof status !== 'string') return `status must be a string. ${ALLOWED}`;
  if (status === 'new') return 'New is derived. Add an entry in docs/_data/new-items.json for a ready component.';
  return PAGE_STATUSES.includes(status) ? null : `status "${status}" isn't allowed. ${ALLOWED}`;
}

/**
 * The description as the component card shows it: trimmed, with whitespace runs
 * collapsed to one space, counted in grapheme clusters so an emoji counts as one.
 *
 * @param {string} description
 * @returns {number}
 */
function displayedLength (description) {
  const shown = description.replace(/^[ \t\r\n\f]+|[ \t\r\n\f]+$/g, '').replace(/[ \t\r\n\f]+/g, ' ');
  return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(shown)].length;
}

/**
 * Checks (a)–(c) for one page.
 *
 * @param {string} path - Repo-relative path.
 * @param {object} data - Parsed frontmatter.
 * @returns {{ key: string, message: string }[]} Problems, with the frontmatter key each concerns.
 */
export function pageProblems (path, data) {
  const problems = [];
  const status = statusProblem(data.status);
  if (status) problems.push({ key: 'status', message: status });
  if (!componentPageLink(path)) return problems;

  if (isAbsent(data.status)) problems.push({ key: 'status', message: `component page has no status. Add one of: ${PAGE_STATUSES.join(', ')}.` });
  const { description } = data;
  if (description == null || (typeof description === 'string' && !description.trim())) {
    problems.push({ key: 'description', message: 'component page has no description.' });
    return problems;
  }
  if (typeof description !== 'string') {
    problems.push({ key: 'description', message: 'description must be text.' });
    return problems;
  }
  const length = displayedLength(description);
  if (length > MAX_DESCRIPTION_LENGTH) {
    problems.push({
      key: 'description',
      message: `description is ${length} characters. Component card descriptions are ${MAX_DESCRIPTION_LENGTH} or fewer.`,
    });
  }
  return problems;
}

/**
 * Check (d) against the full history, even if a newer page has displaced this one.
 *
 * @param {object} data - Parsed frontmatter.
 * @param {boolean} listed - Whether the component has a non-withdrawn entry in new-items.json.
 * @returns {string|null} The problem, or null.
 */
export function newPageProblem (data, listed) {
  if (data.status === 'ready' && listed) return null;
  if (data.status === 'beta' && !listed) return null;
  const status = isAbsent(data.status) ? 'no status' : `status "${data.status}"`;
  return `new component page has ${status}. Use "ready" with a non-withdrawn entry in docs/_data/new-items.json or "beta" without one.` +
    ' If this is a rename, land it in its own PR first.';
}

/**
 * Check (d) for existing components. Only a promotion from beta starts a new announcement.
 */
export function promotionProblem (baseStatus, status, listed) {
  if (baseStatus !== 'beta' || status !== 'ready' || listed) return null;
  return 'component page was promoted from beta to ready. Add a non-withdrawn entry for it in docs/_data/new-items.json.';
}

/**
 * Keep the original path for promotion checks. Additions, copies and moves into the
 * components section have no base component page and use the new-page rule instead.
 *
 * @param {string} nameStatus - Output of `git diff --name-status -z --find-renames`.
 * @returns {{ file: string, baseFile: string|null }[]} Repo-relative paths.
 */
export function componentPageChanges (nameStatus) {
  const fields = nameStatus.split('\0').filter(Boolean);
  const changes = [];
  for (let index = 0; index < fields.length;) {
    const status = fields[index++];
    const from = fields[index++];
    const file = /^[RC]/.test(status) ? fields[index++] : from;
    if (!componentPageLink(file) || !/^[AMRC]/.test(status)) continue;
    const existing = status === 'M' || (status.startsWith('R') && from.startsWith(`${DOCS_DIR}components/`));
    changes.push({ file, baseFile: existing ? from : null });
  }
  return changes;
}

/**
 * A branch-sync PR (same repo, long-lived head branch) brings in pages that already
 * exist on the other branch, so check (d) doesn't apply. A fork's branch is still checked.
 *
 * @param {object} pr
 * @param {string} [pr.headRef]
 * @param {string} [pr.headRepo]
 * @param {string} [pr.baseRepo]
 * @returns {boolean}
 */
export function isBranchSync ({ headRef, headRepo, baseRepo }) {
  return Boolean(headRepo) && headRepo === baseRepo && LONG_LIVED_BRANCHES.includes(headRef);
}

/**
 * Check (a) for `site-nav.json` items.
 *
 * @param {*} nav - The parsed file.
 * @returns {{ link: string, message: string }[]}
 */
export function navProblems (nav) {
  const problems = [];
  const visit = (node, key) => {
    if (Array.isArray(node)) return node.forEach(item => visit(item, key));
    if (!node || typeof node !== 'object') return;
    const problem = statusProblem(node.status);
    if (problem) problems.push({ link: node.link ?? key, message: `item "${node.link ?? node.text ?? key}" ${problem}` });
    Object.entries(node).forEach(([childKey, child]) => visit(child, key ?? childKey));
  };
  visit(nav);
  return problems;
}
