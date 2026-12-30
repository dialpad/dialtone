/**
 * Checks docs page frontmatter. Runs before the docs build (`dialtone-documentation:lint-frontmatter`).
 *
 * - (a) `status` is an allowed value, on every page and `site-nav.json` item;
 * - (b) component pages have a `status` and a `description`;
 * - (c) component card descriptions are 90 characters or fewer;
 * - (d) with `--base`, added components start at `ready` with an active entry in `new-items.json` or `beta` without one.
 *   Promotions from `beta` to `ready` also require an active entry.
 * - Check every entry in `new-items.json`, for components and guides, on every run.
 *
 * Usage: node apps/dialtone-documentation/scripts/lint-frontmatter.mjs
 *   [--base <commit>] [--head-ref <ref>] [--head-repo <owner/repo>] [--base-repo <owner/repo>] [--root <repo root>]
 *
 * Exit codes: 0 no findings; 1 findings; 2 the PR base couldn't be compared.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import matter from 'gray-matter';
import { LineCounter, parseDocument } from 'yaml';
import { validateNewItems } from '../docs/.vuepress/theme/utils/newItems.js';
import {
  componentPageChanges,
  componentPageLink,
  frontmatterLanguage,
  guidePageLink,
  isBranchSync,
  navProblems,
  newPageProblem,
  pageProblems,
  promotionProblem,
} from './lib/frontmatter-rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS = 'apps/dialtone-documentation/docs';

// YAML only: every other gray-matter engine (its JavaScript engine evaluates the block) throws before
// it runs, in case a block reaches the parser despite `frontmatterLanguage`.
const refuse = { parse () { throw new Error('only YAML frontmatter is allowed'); } };
const YAML_ONLY = Object.fromEntries(
  [...Object.keys(matter.engines), 'js'].filter(name => name !== 'yaml').map(name => [name, refuse]),
);

function parseFrontmatter (source, file) {
  const language = frontmatterLanguage(source);
  if (language) throw new Error(`frontmatter names a language ("${language}"); only YAML frontmatter is allowed.`);
  try {
    return matter(source, { engines: YAML_ONLY }).data;
  } catch (error) {
    throw new Error(`Invalid frontmatter in ${file}: ${error.message}`, { cause: error });
  }
}
const NEW_ITEMS = `${DOCS}/_data/new-items.json`;
const NAV = `${DOCS}/_data/site-nav.json`;

const { values: args } = parseArgs({
  options: {
    base: { type: 'string' },
    'head-ref': { type: 'string' },
    'head-repo': { type: 'string' },
    'base-repo': { type: 'string' },
    root: { type: 'string', default: path.join(__dirname, '../../..') },
  },
});
const root = path.resolve(args.root);

function markdownFiles (dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const relative = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === '.vuepress' ? [] : markdownFiles(relative);
    return entry.name.endsWith('.md') ? [relative] : [];
  });
}

// The frontmatter line that sets a key; line 1 when it isn't found.
function keyLine (source, key) {
  const lines = source.split('\n');
  const end = lines.indexOf('---', 1);
  const index = lines.slice(0, end < 0 ? lines.length : end).findIndex(line => line.startsWith(`${key}:`));
  return index < 0 ? 1 : index + 1;
}

function git (...gitArgs) {
  return execFileSync('git', ['-C', root, ...gitArgs], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const findings = [];
const pages = new Map();
const components = new Map();
const componentFiles = new Map();
const guides = new Map();

for (const file of markdownFiles(DOCS).sort()) {
  const link = componentPageLink(file);
  if (link) {
    const first = componentFiles.get(link);
    if (first) findings.push({ file, line: 1, message: `Duplicate component link ${link} already used by ${first}.` });
    else componentFiles.set(link, file);
  }
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  try {
    const data = parseFrontmatter(source, file);
    pages.set(file, { source, data });
    if (link) components.set(link, data);
    const guide = guidePageLink(file);
    if (guide) guides.set(guide, data);
    for (const { key, message } of pageProblems(file, data)) {
      findings.push({ file, line: keyLine(source, key), message });
    }
  } catch (error) {
    findings.push({ file, line: 1, message: error.message });
  }
}

const navSource = fs.readFileSync(path.join(root, NAV), 'utf8');
let nav = null;
try {
  nav = JSON.parse(navSource);
} catch (error) {
  findings.push({ file: NAV, line: 1, message: `Invalid JSON: ${error.message}` });
}
for (const { link, message } of nav ? navProblems(nav) : []) {
  const index = navSource.indexOf(JSON.stringify(link));
  findings.push({ file: NAV, line: index < 0 ? 1 : navSource.slice(0, index).split('\n').length, message });
}

const activePages = new Set();
try {
  const source = fs.readFileSync(path.join(root, NEW_ITEMS), 'utf8');
  const entries = JSON.parse(source);
  const problems = validateNewItems(entries, new Map([...components, ...guides]));
  if (problems.length) {
    // JSON.parse enforces strict JSON. Use source ranges to distinguish duplicate entries.
    const lineCounter = new LineCounter();
    const { contents } = parseDocument(source, { lineCounter });
    for (const { index, message } of problems) {
      const offset = contents?.items?.[index]?.range[0] ?? 0;
      findings.push({ file: NEW_ITEMS, line: lineCounter.linePos(offset).line, message });
    }
  }
  if (Array.isArray(entries)) {
    for (const entry of entries) {
      if (!entry?.withdrawn) activePages.add(entry?.page);
    }
  }
} catch (error) {
  findings.push({ file: NEW_ITEMS, line: 1, message: `Cannot read new-items.json: ${error.message}` });
}

let baseError = null;
if (args.base) {
  const pr = { headRef: args['head-ref'], headRepo: args['head-repo'], baseRepo: args['base-repo'] };
  if (isBranchSync(pr)) {
    console.info(`Skipping the addition and promotion checks: ${pr.headRef} is a branch-sync PR.`);
  } else {
    try {
      const base = git('rev-parse', '--verify', '--end-of-options', `${args.base}^{commit}`).trim();
      const diff = git('diff', '--name-status', '-z', '--find-renames', base, 'HEAD', '--', `${DOCS}/`);
      for (const { file, baseFile } of componentPageChanges(diff)) {
        const page = pages.get(file);
        if (!page) continue;
        const listed = activePages.has(componentPageLink(file));
        let problem;
        if (baseFile) {
          const source = git('show', `${base}:${baseFile}`);
          let previous;
          try {
            previous = parseFrontmatter(source, baseFile);
          } catch {
            // An unparseable base page has no status to compare. The head was linted above.
            continue;
          }
          problem = promotionProblem(previous.status, page.data.status, listed);
        } else {
          problem = newPageProblem(page.data, listed);
        }
        if (problem) findings.push({ file, line: keyLine(page.source, 'status'), message: problem });
      }
    } catch (error) {
      baseError = `PR base unavailable; no comparison was made. ${error.stderr?.toString().trim() ?? error.message}`;
    }
  }
}

// GitHub workflow-command escaping, as in packages/dialtone-docs/src/generators/build-public-docs.mjs.
const data = value => String(value).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
const property = value => data(value).replaceAll(':', '%3A').replaceAll(',', '%2C');

for (const { file, line, message } of findings) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.info(`::error file=${property(file)},line=${line},title=Page frontmatter::${data(message)}`);
  } else {
    console.error(`${file}:${line}  ${message}`);
  }
}
if (baseError) {
  console.error(baseError);
  process.exitCode = 2;
} else if (findings.length) {
  process.exitCode = 1;
} else {
  console.info('Page frontmatter: no findings.');
}
