#!/usr/bin/env node
// Scrub check: the Claude Design system is generated for a private claude.ai account from this public repo, so nothing
// private may reach the package, its guide page or anything the build emits: no local path, private link, artifact or
// account identifier, credential, or email address other than the team's and reserved example ones. A finding prints
// its file, line and pattern, never the matched text, so a CI log doesn't repeat what it caught.
//
//   node scrub.mjs [file or folder…]   the files given, or everything in SCOPE
//   node scrub.mjs --pre-push [remote] git's pre-push input on stdin: each outgoing commit that touches SCOPE, its
//                                      files as it wrote them, their names and its message (nothing to check: exits
//                                      at once)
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

// Repo-relative paths this check covers at commit, before push and in CI. `check` also runs it on the build's output.
const SCOPE = [
  'packages/dialtone-claude-design/',
  'packages/dialtone-docs/src/content/workflows/workflow-claude-design.md',
];
const SKIP_DIRS = new Set(['node_modules', '.work', 'out', '.build']);

const PATTERNS = [
  { id: 'local path', re: /(?:\/Users\/|\/home\/(?!runner\/)|[A-Za-z]:\\Users\\)[A-Za-z0-9._-]+/ },
  { id: 'home path', re: /(?:^|[\s'"`(=])~\/[A-Za-z.]/ },
  { id: 'scratch folder', re: /(?:^|[\s/'"`(])\.temp\// },
  { id: 'claude.ai link', re: /claude\.ai\/[A-Za-z]/ },
  { id: 'artifact version id', re: /\b\d{10}-[0-9a-f]{4}\b/ },
  { id: 'uuid', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i },
  // The team address, and reserved example addresses (the generator turns docs examples' addresses into these).
  { id: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/, allow: /^dialtone@dialpad\.com$|@example\.(?:com|org|net)$/ },
  { id: 'private host', re: /\b(?:[a-z0-9-]+\.atlassian\.net|(?:docs|drive)\.google\.com|[a-z0-9-]+\.slack\.com|app\.glean\.com|[a-z0-9-]+\.notion\.so)\b/i },
  { id: 'credential', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|sk-ant-[A-Za-z0-9-]{10,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/ },
];

// Findings in one text: [{ line, pattern }]. `terms` are extra strings to refuse, matched without regard to case.
export function scrubText (text, { terms = [] } = {}) {
  const findings = [];
  const lowered = terms.map(t => t.toLowerCase());
  text.split('\n').forEach((line, i) => {
    for (const p of PATTERNS) {
      const matches = line.match(new RegExp(p.re.source, `${p.re.flags}g`)) ?? [];
      if (matches.some(x => !p.allow?.test(x))) findings.push({ line: i + 1, pattern: p.id });
    }
    if (lowered.some(t => line.toLowerCase().includes(t))) findings.push({ line: i + 1, pattern: 'private term' });
  });
  return findings;
}

const inScope = (rel) => SCOPE.some(s => (s.endsWith('/') ? rel.startsWith(s) : rel === s));

function filesUnder (p) {
  if (!fs.existsSync(p)) return [];
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().filter(f => !SKIP_DIRS.has(f)).flatMap(f => filesUnder(path.join(p, f)));
}

// What a push sends that touches SCOPE, commit by commit: each file as that commit wrote it (a string added and removed
// again later is still in the history being pushed), the paths and the message. Merges count against each parent.
// Commits the remote already has are skipped: `remote` is the name git passes the hook, all remotes without it.
export function prePushTargets (stdin, { repo = REPO_ROOT, remote } = {}) {
  const run = (args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const lines = (args) => run(args).split('\n').filter(Boolean);
  const targets = [];
  for (const line of stdin.split('\n').filter(Boolean)) {
    const [, localSha] = line.split(' ');
    if (/^0+$/.test(localSha)) continue; // a deleted ref sends nothing
    // Only the commits that touch SCOPE, so any other push costs one git call. --full-history keeps merges that do.
    const outgoing = ['rev-list', '--full-history', localSha, '--not', remote ? `--remotes=${remote}` : '--remotes'];
    for (const sha of lines([...outgoing, '--', ...SCOPE])) {
      // A path and its status against each parent: a deletion (D) sends the path's name but no content.
      const entries = lines(['diff-tree', '-m', '-r', '--root', '--no-commit-id', '--no-renames', '--name-status', sha])
        .map(entry => entry.split('\t')).filter(([, rel]) => inScope(rel));
      const short = sha.slice(0, 9);
      targets.push({ name: `commit ${short} message`, text: run(['show', '-s', '--format=%B', sha]) });
      targets.push({ name: `commit ${short} file names`, text: [...new Set(entries.map(([, rel]) => rel))].join('\n') });
      for (const rel of new Set(entries.filter(([status]) => status !== 'D').map(([, rel]) => rel))) {
        targets.push({ name: `${rel} (${short})`, text: run(['show', `${sha}:${rel}`]) });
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
  const prePush = argv.indexOf('--pre-push');
  if (prePush >= 0) {
    targets = prePushTargets(fs.readFileSync(0, 'utf8'), { remote: argv[prePush + 1] });
  } else {
    const roots = argv.length ? argv.map(a => path.resolve(a)) : SCOPE.map(s => path.join(REPO_ROOT, s));
    const files = roots.flatMap(filesUnder);
    targets = files.map(f => ({ name: path.relative(process.cwd(), f), text: fs.readFileSync(f, 'utf8') }));
    // File names count too: a fixture or receipt named after a person is a leak.
    targets.push({ name: 'file names', text: files.map(f => path.relative(REPO_ROOT, f)).join('\n') });
  }
  // A name that is itself a finding is reported by number, so the log doesn't repeat it.
  const label = (t, i) => (scrubText(t.name, { terms }).length ? `file #${i + 1} (its name has a finding)` : t.name);
  const findings = targets.flatMap((t, i) => scrubText(t.text, { terms }).map(f => `${label(t, i)}:${f.line}: ${f.pattern}`));
  for (const f of findings) console.error(`scrub: ${f}`);
  if (findings.length) {
    console.error(`scrub: ${findings.length} finding(s). Remove them; the matched text isn't printed.`);
    process.exit(1);
  }
}
