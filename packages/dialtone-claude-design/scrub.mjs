#!/usr/bin/env node
// Scrub check: the Claude Design system is generated for a private claude.ai account from this public repo, so nothing
// private may reach the package, its guide page or the system the build writes (out/project, out/manifest.json): no local path, private link, artifact or
// account identifier, credential, or email address other than the team's and reserved example ones. A finding prints
// its file, line and pattern, never the matched text, so a CI log doesn't repeat what it caught.
//
//   node scrub.mjs [file or folder…]   the files given, or everything in SCOPE
//   --terms <file>                     more strings to refuse, one per line (names, for example), from a file kept
//                                      outside the repo; DIALTONE_SCRUB_TERMS names the same file
//
// Exits 1 on any finding.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');

// Repo-relative paths this check covers at commit and in CI. `check` also runs it on the build's output.
const SCOPE = [
  'packages/dialtone-claude-design/',
  'packages/dialtone-docs/src/content/workflows/workflow-claude-design.md',
  '.github/workflows/claude-design.yml',
];
const SKIP_DIRS = new Set(['node_modules', '.work', '.work-b', 'out', 'out-b', 'release', '.build']);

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
  { id: 'credential', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|npm_[A-Za-z0-9]{36}|AIza[0-9A-Za-z_-]{35}|sk-(?:ant|proj)-[A-Za-z0-9-]{10,}|xox[abprs]-[A-Za-z0-9-]{10,}|xapp-\d-[A-Za-z0-9-]{10,}|(?:AKIA|ASIA)[0-9A-Z]{16})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { id: 'private link', re: /\b(?:figma\.com\/(?:file|design|proto|board|make)\/|loom\.com\/share\/|notes\.granola\.ai\/|meet\.google\.com\/|[a-z0-9-]+\.glean\.com\b)/i },
  // Dialpad hosts other than the public ones the system links to (dialtone.dialpad.com, www.dialpad.com, dialpad.com).
  { id: 'internal host', re: /\b[a-z0-9.-]+\.(?:corp|internal)\b|(?<![\w.-])(?!(?:dialtone|www)\.dialpad\.com\b)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.dialpad(?:app)?\.com\b/i },
  // An address written with an encoded @, allowed on the same terms as a plain one.
  { id: 'encoded email', re: /[A-Za-z0-9._%+-]+(?:&#0*64;|&#x0*40;|%40|\\u0040|&commat;)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/i, allow: /^dialtone(?:&#0*64;|&#x0*40;|%40|\\u0040|&commat;)dialpad\.com$|(?:&#0*64;|&#x0*40;|%40|\\u0040|&commat;)example\.(?:com|org|net)$/i },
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

function filesUnder (p) {
  if (!fs.existsSync(p)) return [];
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().filter(f => !SKIP_DIRS.has(f)).flatMap(f => filesUnder(path.join(p, f)));
}

function readTerms (argv) {
  const i = argv.indexOf('--terms');
  if (i >= 0 && (i === argv.length - 1 || argv[i + 1].startsWith('--'))) {
    console.error('scrub: --terms needs a file');
    process.exit(2);
  }
  const file = i >= 0 ? argv.splice(i, 2)[1] : process.env.DIALTONE_SCRUB_TERMS;
  if (!file) return [];
  return fs.readFileSync(file, 'utf8').split('\n').map(t => t.trim()).filter(t => t && !t.startsWith('#'));
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  const argv = process.argv.slice(2);
  const terms = readTerms(argv);
  const roots = argv.length ? argv.map(a => path.resolve(a)) : SCOPE.map(s => path.join(REPO_ROOT, s));
  // A path that isn't there scrubs nothing, whether it was given or is in SCOPE: say so rather than pass.
  const absent = roots.filter(r => !fs.existsSync(r));
  if (absent.length) {
    console.error(`scrub: ${absent.length} path(s) to scrub don't exist`);
    process.exit(2);
  }
  const files = roots.flatMap(filesUnder);
  const targets = files.map(f => ({ name: path.relative(process.cwd(), f), text: fs.readFileSync(f, 'utf8') }));
  // File names count too: a fixture or receipt named after a person is a leak.
  targets.push({ name: 'file names', text: files.map(f => path.relative(REPO_ROOT, f)).join('\n') });
  // A name that is itself a finding is reported by number, so the log doesn't repeat it.
  const label = (t, i) => (scrubText(t.name, { terms }).length ? `file #${i + 1} (its name has a finding)` : t.name);
  const findings = targets.flatMap((t, i) => scrubText(t.text, { terms }).map(f => `${label(t, i)}:${f.line}: ${f.pattern}`));
  for (const f of findings) console.error(`scrub: ${f}`);
  if (findings.length) {
    console.error(`scrub: ${findings.length} finding(s). Remove them; the matched text isn't printed.`);
    process.exit(1);
  }
}
