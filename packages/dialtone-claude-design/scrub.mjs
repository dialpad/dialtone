#!/usr/bin/env node
// Scrub check: the Claude Design system is generated for a private claude.ai account from this public repo, so nothing
// private may reach the package, its workflow, its guide page or anything the build emits: no local path, private
// link, artifact or account identifier, email address or credential. A finding prints its file, line and pattern, never
// the matched text, so a CI log doesn't repeat what it caught.
//
//   node scrub.mjs [file or folder…]   the files given, or everything in SCOPE
//   node scrub.mjs --pre-push          git's pre-push input on stdin: the outgoing commits that touch SCOPE, their
//                                      changed files, file names and messages (nothing to check: exits at once)
//   --terms <file>                     more strings to refuse, one per line (names, for example), from a file kept
//                                      outside the repo; DIALTONE_SCRUB_TERMS names the same file
//
// Exits 1 on any finding.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');

// Repo-relative paths this check covers. Commits and pushes check only these; the release build also checks its output.
export const SCOPE = [
  'packages/dialtone-claude-design/',
  'packages/dialtone-docs/src/content/workflows/workflow-claude-design.md',
];
const SKIP_DIRS = new Set(['node_modules', '.work', 'out', '.build']);

export const PATTERNS = [
  { id: 'local path', re: /(?:\/Users\/|\/home\/(?!runner\/)|[A-Za-z]:\\Users\\)[A-Za-z0-9._-]+/ },
  { id: 'home path', re: /(?:^|[\s'"`(=])~\/[A-Za-z.]/ },
  { id: 'scratch folder', re: /(?:^|[\s/'"`(])\.temp\// },
  { id: 'claude.ai link', re: /claude\.ai\/[A-Za-z]/ },
  { id: 'artifact version id', re: /\b\d{10}-[0-9a-f]{4}\b/ },
  { id: 'uuid', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, publicOk: true },
  { id: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/, allow: /^dialtone@dialpad\.com$|@example\.(?:com|org|net)$/, publicOk: true },
  { id: 'private host', re: /\b(?:[a-z0-9-]+\.atlassian\.net|(?:docs|drive)\.google\.com|[a-z0-9-]+\.slack\.com|app\.glean\.com|[a-z0-9-]+\.notion\.so)\b/i },
  { id: 'credential', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|sk-ant-[A-Za-z0-9-]{10,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/ },
];

// Findings in one text: [{ line, pattern }]. `terms` are extra strings to refuse, matched without regard to case.
// `isPublic(match)` exempts an email address or uuid that is already public: the generated system copies Dialtone's
// docs examples, whose sample data (an email address in a description list) isn't a leak. Paths, links and
// credentials are never exempt.
export function scrubText (text, { terms = [], isPublic = () => false } = {}) {
  const findings = [];
  const lowered = terms.map(t => t.toLowerCase());
  text.split('\n').forEach((line, i) => {
    for (const p of PATTERNS) {
      const matches = line.match(new RegExp(p.re.source, `${p.re.flags}g`)) ?? [];
      const exempt = (x) => p.allow?.test(x.trim()) || (p.publicOk && isPublic(x));
      if (matches.some(x => !exempt(x))) findings.push({ line: i + 1, pattern: p.id });
    }
    if (lowered.some(t => line.toLowerCase().includes(t))) findings.push({ line: i + 1, pattern: 'private term' });
  });
  return findings;
}

export const inScope = (rel) => SCOPE.some(s => (s.endsWith('/') ? rel.startsWith(s) : rel === s));

function filesUnder (p) {
  if (!fs.existsSync(p)) return [];
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().filter(f => !SKIP_DIRS.has(f)).flatMap(f => filesUnder(path.join(p, f)));
}

const git = (args) => execFileSync('git', ['-C', REPO_ROOT, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Already public: the exact text is in a file this repo tracks at HEAD, outside SCOPE.
const publicCache = new Map();
function isPublic (text) {
  if (!publicCache.has(text)) {
    try {
      git(['grep', '-q', '-F', '-e', text, 'HEAD', '--', '.', ...SCOPE.map(s => `:(exclude)${s}`)]);
      publicCache.set(text, true);
    } catch {
      publicCache.set(text, false);
    }
  }
  return publicCache.get(text);
}

// The outgoing commits of a push that touch SCOPE: what each changed in SCOPE (as of the pushed commit) and its message.
function prePushTargets (stdin) {
  const targets = [];
  for (const line of stdin.split('\n').filter(Boolean)) {
    const [, localSha] = line.split(' ');
    if (/^0+$/.test(localSha)) continue; // a deleted ref sends nothing
    const commits = git(['rev-list', localSha, '--not', '--remotes']).split('\n').filter(Boolean);
    for (const sha of commits) {
      const changed = git(['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', sha]).split('\n').filter(Boolean).filter(inScope);
      if (!changed.length) continue;
      targets.push({ name: `commit ${sha.slice(0, 9)} message`, text: git(['show', '-s', '--format=%B', sha]) });
      targets.push({ name: `commit ${sha.slice(0, 9)} file names`, text: changed.join('\n') });
      for (const rel of changed) {
        const exists = git(['ls-tree', '--name-only', localSha, '--', rel]).trim();
        if (exists) targets.push({ name: `${rel} (${localSha.slice(0, 9)})`, text: git(['show', `${localSha}:${rel}`]) });
      }
    }
  }
  return targets;
}

function readTerms (argv) {
  const i = argv.indexOf('--terms');
  const file = i >= 0 ? argv.splice(i, 2)[1] : process.env.DIALTONE_SCRUB_TERMS;
  if (!file) return [];
  return fs.readFileSync(file, 'utf8').split('\n').map(t => t.trim()).filter(t => t && !t.startsWith('#'));
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  const argv = process.argv.slice(2);
  const terms = readTerms(argv);
  let targets;
  if (argv.includes('--pre-push')) {
    targets = prePushTargets(fs.readFileSync(0, 'utf8'));
  } else {
    const roots = argv.length ? argv.map(a => path.resolve(a)) : SCOPE.map(s => path.join(REPO_ROOT, s));
    targets = roots.flatMap(filesUnder).map(f => ({ name: path.relative(process.cwd(), f), text: fs.readFileSync(f, 'utf8') }));
    // File names count too: a fixture or receipt named after a person is a leak.
    targets.push({ name: 'file names', text: roots.flatMap(filesUnder).map(f => path.relative(REPO_ROOT, f)).join('\n') });
  }
  const findings = targets.flatMap(t => scrubText(t.text, { terms, isPublic }).map(f => `${t.name}:${f.line}: ${f.pattern}`));
  for (const f of findings) console.error(`scrub: ${f}`);
  if (findings.length) {
    console.error(`scrub: ${findings.length} finding(s). Remove them; the matched text isn't printed.`);
    process.exit(1);
  }
}
