import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Claude Code reads project skills from .claude/skills/, Codex from .agents/skills/.
const TARGETS = ['.claude/skills', '.agents/skills'];

// The stamp names the package version, so a stale copy is visible, and a hash of the files as written,
// so a later edit is detected and kept.
const STAMP = /<!-- Copied from @dialpad\/dialtone-mcp-server (\S+) by install-skill \(([0-9a-f]{16})\); run it again after updating the package\. -->/;

// Finder and Explorer files are not edits.
const OS_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

const HELP = `Usage: npx -y @dialpad/dialtone-mcp-server install-skill [--force]

Copies the use-dialtone skill into .claude/skills/ (Claude Code) and .agents/skills/ (Codex)
under the current folder. Run it where you start your assistant, commit the copies, and run
it again after updating the package.

An existing copy is replaced only if this command made it, it has not been edited since, and
it is not from a newer version; or if it matches the shipped files. Any other copy is left
alone; --force replaces it.`;

// Files and links in a skill folder; a link added inside a copy is an edit.
function filesUnder(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => {
      if (OS_FILES.has(path.split(sep).pop() ?? '')) return false;
      const entry = lstatSync(join(root, path));
      return entry.isFile() || entry.isSymbolicLink();
    })
    .sort();
}

// Git can check text out with CRLF on Windows; compare with LF so such a copy still matches.
function lf(bytes: Buffer): Buffer {
  return Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

// What a file holds for comparison: its text with LF endings, or for a link, where it points.
function contentOf(root: string, path: string): Buffer {
  const full = join(root, path);
  return lstatSync(full).isSymbolicLink() ? Buffer.from(`link:${readlinkSync(full)}`) : lf(readFileSync(full));
}

// Hash of a skill folder's files; `skillText` stands in for SKILL.md so the stamp can be left out.
function hashFolder(root: string, skillText: string): string {
  const hash = createHash('sha256');
  for (const path of filesUnder(root)) {
    hash.update(`${path.split(sep).join('/')}\0`);
    hash.update(path === 'SKILL.md' ? lf(Buffer.from(skillText)) : contentOf(root, path));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

function addStamp(text: string, version: string, digest: string): string {
  const line = `<!-- Copied from @dialpad/dialtone-mcp-server ${version} by install-skill (${digest}); run it again after updating the package. -->`;
  const frontmatter = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/);
  if (!frontmatter) return `${line}\n\n${text}`;
  return `${frontmatter[0]}\n${line}\n${text.slice(frontmatter[0].length)}`;
}

// SKILL.md as it was before addStamp, with the version and hash the stamp recorded; null without a stamp.
function unstamped(text: string): { text: string, version: string, digest: string } | null {
  const match = text.match(STAMP);
  if (!match || match.index === undefined) return null;
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  const original = match.index === 0 ? after.replace(/^\n\n/, '') : before.replace(/\n$/, '') + after.replace(/^\n/, '');
  return { text: original, version: match[1], digest: match[2] };
}

function sameFiles(a: string, b: string): boolean {
  const files = filesUnder(a);
  const other = filesUnder(b);
  return files.length === other.length &&
    files.every((path, i) => path === other[i] && contentOf(a, path).equals(contentOf(b, path)));
}

// True when version `a` is newer than `b`, by semver precedence: major.minor.patch, then a release beats a
// prerelease, then prerelease identifiers in order (numbers numerically, below words). Unparsable is never newer.
function newer(a: string, b: string): boolean {
  const parse = (v: string) => v.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) return false;
  for (let i = 1; i <= 3; i += 1) if (Number(x[i]) !== Number(y[i])) return Number(x[i]) > Number(y[i]);
  if (!x[4] || !y[4]) return !x[4] && Boolean(y[4]);
  const [p, q] = [x[4].split('.'), y[4].split('.')];
  for (let i = 0; i < Math.min(p.length, q.length); i += 1) {
    if (p[i] === q[i]) continue;
    const [m, n] = [/^\d+$/.test(p[i]), /^\d+$/.test(q[i])];
    if (m && n) return Number(p[i]) > Number(q[i]);
    if (m !== n) return n;
    return p[i] > q[i];
  }
  return p.length > q.length;
}

// Whether an existing copy may be replaced without --force, and the message when it may not.
function check(destination: string, source: string, version: string): { ok: true, note: string } | { ok: false, why: string } {
  const there = lstatSync(destination);
  if (there.isSymbolicLink()) return { ok: false, why: 'is a symlink. --force replaces the link with a folder.' };
  if (!there.isDirectory()) return { ok: false, why: 'is a file, not a folder. --force replaces it.' };
  const keep = 'Move app notes to CLAUDE.md or AGENTS.md and rerun; --force replaces the folder and drops';
  try {
    const skillFile = join(destination, 'SKILL.md');
    const stamped = existsSync(skillFile) ? unstamped(readFileSync(skillFile, 'utf8').replace(/\r\n/g, '\n')) : null;
    // SKILL.md swapped for a link after install-skill wrote it is an edit, even if the text still matches.
    if (stamped && lstatSync(skillFile).isSymbolicLink()) {
      return { ok: false, why: `edited since install-skill ${stamped.version} wrote it (SKILL.md is now a link). ${keep} the edits.` };
    }
    if (stamped) {
      if (newer(stamped.version, version)) {
        return { ok: false, why: `install-skill ${stamped.version} wrote it, newer than this ${version}. Run the newer version, or --force to replace it with ${version}.` };
      }
      if (hashFolder(destination, stamped.text) !== stamped.digest) {
        return { ok: false, why: `edited since install-skill ${stamped.version} wrote it (this is ${version}). ${keep} the edits.` };
      }
      return { ok: true, note: `replaced ${stamped.version}, unedited` };
    }
    if (sameFiles(destination, source)) return { ok: true, note: 'replaced, matches the shipped files' };
    return { ok: false, why: `not made by install-skill and different from the shipped files. ${keep} its contents.` };
  } catch (error) {
    return { ok: false, why: `could not be checked (${(error as Error).message}). --force replaces it.` };
  }
}

// The real path of `path`, through links, using its nearest existing part. A dangling link (say
// .claude/skills -> ../.agents/skills before .agents/skills exists) is followed to where it points.
function realOf(path: string, depth = 0): string {
  let existing = path;
  while (!lstatSync(existing, { throwIfNoEntry: false }) && dirname(existing) !== existing) existing = dirname(existing);
  if (depth < 40 && lstatSync(existing).isSymbolicLink() && !existsSync(existing)) {
    return join(realOf(resolve(dirname(existing), readlinkSync(existing)), depth + 1), relative(existing, path));
  }
  return join(realpathSync(existing), relative(existing, path));
}

function inside(path: string, root: string): boolean {
  const rel = relative(root, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

// True when cwd is inside a .claude or .agents folder of its own project. Only the nearest folder holding
// .git and below count, so a Claude Code worktree (.claude/worktrees/<name>, with its own .git) is fine.
function insideAgentFolder(cwd: string): boolean {
  const parts = cwd.split(sep);
  let root = parts.length - 1;
  while (root > 0 && !existsSync(join(parts.slice(0, root + 1).join(sep) || sep, '.git'))) root -= 1;
  return parts.slice(root + 1).some((part) => part === '.claude' || part === '.agents');
}

/** Runs `install-skill`; returns the process exit code (1 when a copy was left alone or nothing could be copied). */
export function installSkill(args: string[], version: string, cwd = process.cwd()): number {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  const unknown = args.find((arg) => arg !== '--force');
  if (unknown) {
    console.error(`Unknown option: ${unknown}\n\n${HELP}`);
    return 1;
  }
  const force = args.includes('--force');
  // Resolves from build/index.js (or src/) to the package's skills folder.
  const source = fileURLToPath(new URL('../skills/use-dialtone', import.meta.url));
  if (!existsSync(join(source, 'SKILL.md'))) {
    console.error(`use-dialtone isn't in this package (${source}); nothing was changed.`);
    return 1;
  }
  // Copies made inside .claude or .agents would land in a nested .claude/skills that no assistant reads.
  if (insideAgentFolder(cwd)) {
    console.error('Run install-skill from the project folder, not from inside .claude or .agents; nothing was changed.');
    return 1;
  }
  const project = realpathSync(cwd);
  const shipped = readFileSync(join(source, 'SKILL.md'), 'utf8');
  const stamped = addStamp(shipped, version, hashFolder(source, shipped));
  // A target reached through a link is handled last, so a link to the other copy finds it written.
  const linked = (target: string) => {
    try {
      return realOf(join(cwd, target, 'use-dialtone')) !== join(project, target, 'use-dialtone');
    } catch {
      return false; // e.g. ENOTDIR when .claude is a file; that target's own try below reports it
    }
  };
  const order = [...TARGETS].sort((a, b) => Number(linked(a)) - Number(linked(b)));
  const written = new Map<string, string>();
  let skipped = 0;
  for (const target of order) {
    const shown = join(target, 'use-dialtone');
    const destination = join(cwd, shown);
    // Beside the destination, so every rename stays on one filesystem; the next run clears any leftovers.
    const staging = join(cwd, target, '.use-dialtone.install-skill-new');
    const backup = join(cwd, target, '.use-dialtone.install-skill-old');
    try {
      const real = realOf(destination);
      const same = written.get(real);
      if (same) {
        console.log(`Kept ${shown} (it leads to ${same}, written above)`);
        continue;
      }
      // Its folder decides whether the copy stays in this project; a link at the copy itself gets check()'s message below.
      const folder = realOf(join(cwd, target));
      if (!inside(folder, project) && !force) {
        console.log(`Skipped ${shown}: ${target} resolves outside this folder (${folder}). --force writes there anyway.`);
        skipped += 1;
        continue;
      }
      // A run stopped mid-swap leaves the old copy at the backup path; put it back before deciding anything.
      if (!lstatSync(destination, { throwIfNoEntry: false }) && lstatSync(backup, { throwIfNoEntry: false })) {
        renameSync(backup, destination);
      }
      // Any other leftover is a half-built copy or the old copy from a finished swap; neither should stay
      // in skills/, where an assistant could load it.
      for (const leftover of [staging, backup]) rmSync(leftover, { recursive: true, force: true });
      let note = 'new';
      // lstat, not exists: a symlink there (even a dangling one) counts.
      const there = lstatSync(destination, { throwIfNoEntry: false });
      if (there) {
        const result = check(destination, source, version);
        if (!result.ok && !force) {
          console.log(`Skipped ${shown}: ${result.why}`);
          skipped += 1;
          continue;
        }
        note = result.ok ? result.note : 'replaced with --force';
      }
      // Build the new copy beside the old one and swap it in; if the swap fails, the old copy is put back.
      mkdirSync(join(cwd, target), { recursive: true });
      cpSync(source, staging, { recursive: true });
      writeFileSync(join(staging, 'SKILL.md'), stamped);
      if (there) renameSync(destination, backup);
      try {
        renameSync(staging, destination);
      } catch (error) {
        if (there) renameSync(backup, destination);
        throw error;
      }
      rmSync(backup, { recursive: true, force: true });
      written.set(realOf(destination), shown);
      console.log(`Wrote ${shown} (use-dialtone ${version}; ${note})`);
    } catch (error) {
      try {
        rmSync(staging, { recursive: true, force: true });
      } catch {
        // Older Node versions throw ENOTDIR here when a parent is a file; the first error is the one to report.
      }
      console.log(`Skipped ${shown}: ${(error as Error).message}`);
      skipped += 1;
    }
  }
  if (skipped < TARGETS.length) console.log('Commit the copies and start a new assistant session to load the skill.');
  return skipped ? 1 : 0;
}
