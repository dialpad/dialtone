/**
 * Rules for docs page frontmatter, checked by `lint-frontmatter.mjs` in the docs build.
 *
 * The allowed statuses come from `.claude/rules/documentation-site.md` (and its peer in
 * `.agents/resources/rules/`). Keep these related sets consistent with them:
 * - `docs/.vuepress/theme/constants/statusBadges.js` (which statuses get a badge);
 * - `NON_READY_STATUSES` in `packages/dialtone-docs/src/generators/source-sections.mjs`
 *   (which statuses CLI/MCP lookup leaves out).
 */

export const PAGE_STATUSES = ['ready', 'planned', 'deprecated', 'new', 'beta'];

// `beta` keeps a page out of CLI/MCP lookup until it's promoted, so `new` is the default.
export const NEW_PAGE_STATUSES = ['new', 'beta'];

export const MAX_DESCRIPTION_LENGTH = 90;

// Branches whose sync PRs bring in the other side's pages, which would all read as added.
export const LONG_LIVED_BRANCHES = ['staging', 'next', 'alpha', 'beta', 'production'];

const DOCS_DIR = 'apps/dialtone-documentation/docs/';
const ALLOWED = `Use one of: ${PAGE_STATUSES.join(', ')}.`;

/**
 * A component page has a card on the components wall: `components/<name>.md` or
 * `components/<name>/index.md`. The components index and the status page have no card.
 *
 * @param {string} path - Repo-relative path.
 * @returns {boolean}
 */
export function isComponentPage (path) {
  const match = new RegExp(`^${DOCS_DIR}components/(?:([^/]+)\\.md|([^/]+)/index\\.md)$`).exec(path);
  if (!match) return false;
  return match[1] !== 'index' && match[2] !== 'status';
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
export function statusProblem (status) {
  if (isAbsent(status)) return null;
  if (typeof status !== 'string') return `status must be a string. ${ALLOWED}`;
  return PAGE_STATUSES.includes(status) ? null : `status "${status}" isn't allowed. ${ALLOWED}`;
}

/**
 * The description as the component card shows it: trimmed, with whitespace runs
 * collapsed to one space, counted in grapheme clusters so an emoji counts as one.
 *
 * @param {string} description
 * @returns {number}
 */
export function displayedLength (description) {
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
  if (!isComponentPage(path)) return problems;

  if (isAbsent(data.status)) problems.push({ key: 'status', message: `component page has no status. Add one of: ${PAGE_STATUSES.join(', ')}.` });
  const { description } = data;
  if (isAbsent(description) || (typeof description === 'string' && !description.trim())) {
    problems.push({ key: 'description', message: 'component page has no description.' });
  } else if (typeof description !== 'string') {
    problems.push({ key: 'description', message: 'description must be text.' });
  } else if (displayedLength(description) > MAX_DESCRIPTION_LENGTH) {
    problems.push({
      key: 'description',
      message: `description is ${displayedLength(description)} characters. Component card descriptions are ${MAX_DESCRIPTION_LENGTH} or fewer.`,
    });
  }
  return problems;
}

/**
 * Check (d): a component page this change adds starts at `new` or `beta`.
 *
 * @param {object} data - Parsed frontmatter.
 * @returns {string|null} The problem, or null.
 */
export function newPageProblem (data) {
  if (NEW_PAGE_STATUSES.includes(data.status)) return null;
  const status = isAbsent(data.status) ? 'no status' : `status "${data.status}"`;
  return `new component page has ${status}. Start it at "new" (or "beta" to keep it out of CLI/MCP lookup until it's promoted).` +
    ' If this is a rename, land it in its own PR first.';
}

/**
 * Component pages a diff adds, after rename detection: an added page, or a page moved in
 * from outside the components section. A move within components is a rename.
 *
 * @param {string} nameStatus - Output of `git diff --name-status -z --find-renames`.
 * @returns {string[]} Repo-relative paths.
 */
export function addedComponentPages (nameStatus) {
  const fields = nameStatus.split('\0').filter(Boolean);
  const added = [];
  for (let index = 0; index < fields.length;) {
    const status = fields[index];
    if (/^[RC]/.test(status)) {
      const [from, to] = fields.slice(index + 1, index + 3);
      if (isComponentPage(to) && (status.startsWith('C') || !from.startsWith(`${DOCS_DIR}components/`))) added.push(to);
      index += 3;
    } else {
      if (status === 'A' && isComponentPage(fields[index + 1])) added.push(fields[index + 1]);
      index += 2;
    }
  }
  return added;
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
    const problem = 'status' in node ? statusProblem(node.status) : null;
    if (problem) problems.push({ link: node.link ?? key, message: `item "${node.link ?? node.text ?? key}" ${problem}` });
    Object.entries(node).forEach(([childKey, child]) => visit(child, key ?? childKey));
  };
  visit(nav);
  return problems;
}
