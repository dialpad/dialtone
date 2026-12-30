// Run as TypeScript source by tests and the activation eval, so it imports no other module of this package.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 1024 * 1024;

/** `path`, unless reading it could hold up a start: throws on a named pipe or a file too big to read then. */
export function ordinary(path: string): string {
  const stat = existsSync(path) ? statSync(path) : null;
  if (stat && !(stat.isFile() && stat.size <= LIMIT)) throw new Error(`not an ordinary file: ${path}`);
  return path;
}

// Claude Code reads project skills from .claude/skills/, Codex from .agents/skills/.
const TARGETS = ['.claude/skills', '.agents/skills'];
/** The skill folders, from the repository root. */
export const SKILL_FOLDERS = TARGETS.map((target) => `${target}/use-dialtone`);

// The stamp names the package version, so a stale copy is visible, and a hash of the files as written,
// so a later edit is detected and kept.
const STAMP = /<!-- Copied from @dialpad\/dialtone-mcp-server (\S+) by install-skill \(([0-9a-f]{16})\); run it again after updating the package\. -->/;

// Finder and Explorer files are not edits.
const OS_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

const HELP = `Usage: npx -y @dialpad/dialtone-mcp-server install-skill [--force | --check]

Copies the use-dialtone skill into .claude/skills/ (Claude Code) and .agents/skills/ (Codex)
under the current folder. Run it where you start your assistant, commit the copies, and run
it again after updating the package.

An existing copy is replaced only if this command made it and it has not been edited since,
or if it matches the shipped files. An edited or hand-made copy, or a link anywhere on the
path, is left alone. --force replaces such a copy, writes through a linked .claude or skills
folder, and replaces a linked copy with a local one. --check changes nothing and exits 1 unless
both copies are exactly what this version would write.`;

// Files and links in a skill folder; a link added inside a copy is an edit. Linked folders are listed as
// links, never entered, so a check never reads outside the copy.
function filesUnder(root: string, dir = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.isFile() && OS_FILES.has(entry.name)) continue;
    const path = dir ? join(dir, entry.name) : entry.name;
    if (entry.isDirectory()) found.push(...filesUnder(root, path));
    else if (entry.isFile() || entry.isSymbolicLink()) found.push(path);
  }
  return found.sort();
}

// Git can check text out with CRLF on Windows; compare with LF so such a copy still matches.
function lf(bytes: Buffer): Buffer {
  return Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

// What a file holds for comparison: its text with LF endings, or for a link, where it points.
function contentOf(root: string, path: string): Buffer {
  const full = join(root, path);
  return lstatSync(full).isSymbolicLink() ? Buffer.from(`link:${readlinkSync(full)}`) : lf(readFileSync(ordinary(full)));
}

// Hash of a skill folder's files; `skillText` stands in for SKILL.md so the stamp can be left out.
function hashFolder(root: string, skillText: string): string {
  const hash = createHash('sha256');
  // Sorted by the /-separated name, so Windows and POSIX hash the same folder the same way.
  const paths = filesUnder(root).map((path) => [path.split(sep).join('/'), path]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [name, path] of paths) {
    hash.update(`${name}\0`);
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

/** The version that stamped the skill copy in `folder` and whether it was edited since; null without a stamp. */
export function stampedCopy(folder: string): { version: string, edited: boolean } | null {
  const skillFile = join(folder, 'SKILL.md');
  const stamped = existsSync(skillFile)
    ? unstamped(readFileSync(ordinary(skillFile), 'utf8').replace(/\r\n/g, '\n'))
    : null;
  if (!stamped) return null;
  // SKILL.md swapped for a link counts as an edit, even if the text it points to still matches.
  const edited = lstatSync(skillFile).isSymbolicLink() || hashFolder(folder, stamped.text) !== stamped.digest;
  return { version: stamped.version, edited };
}

// Whether an existing copy may be replaced without --force, and the message when it may not.
function check(destination: string, source: string, version: string, byHand: boolean): { ok: true, note: string } | { ok: false, why: string } {
  const replace = byHand ? 'To replace it, delete it and run setup again.' : '--force replaces it.';
  if (!lstatSync(destination).isDirectory()) return { ok: false, why: `is a file, not a folder. ${replace}` };
  const move = 'Move app notes to CLAUDE.md or AGENTS.md';
  const keep = (what: string) => (byHand ? `${move}, delete the folder and run setup again.`
    : `${move} and rerun; --force replaces the folder and drops ${what}.`);
  try {
    const stamped = stampedCopy(destination);
    if (stamped) {
      if (stamped.edited) return { ok: false, why: `edited since install-skill ${stamped.version} wrote it (this is ${version}). ${keep('the edits')}` };
      return { ok: true, note: `replaced ${stamped.version}, unedited` };
    }
    if (sameFiles(destination, source)) return { ok: true, note: 'replaced, matches the shipped files' };
    return { ok: false, why: `not made by install-skill and different from the shipped files. ${keep('its contents')}` };
  } catch (error) {
    return { ok: false, why: `could not be checked (${(error as Error).message}). ${replace}` };
  }
}

// True when cwd is inside a project's .claude or .agents folder. Folders below the nearest one holding .git
// count; so does a .claude or .agents between that one and an enclosing project, as with a skills folder
// kept as its own repository. A Claude Code worktree (<repo>/.claude/worktrees/<name>) is fine. With no .git
// anywhere, any .claude or .agents in the path counts, the safe guess.
function insideAgentFolder(cwd: string): boolean {
  // resolve() drops a trailing separator, so the last part is the folder itself.
  const parts = resolve(cwd).split(sep).filter((part, i) => i === 0 || part !== '');
  const agent = (part: string) => part === '.claude' || part === '.agents';
  const gitRootAt = (from: number) => {
    for (let i = from; i > 0; i -= 1) if (existsSync(join(parts.slice(0, i + 1).join(sep) || sep, '.git'))) return i;
    return -1;
  };
  const root = gitRootAt(parts.length - 1);
  if (parts.slice(root + 1).some(agent)) return true;
  const outer = root > 0 ? gitRootAt(root - 1) : -1;
  if (outer < 0) return false;
  const between = parts.slice(outer + 1, root + 1);
  const worktree = between.length === 3 && between[0] === '.claude' && between[1] === 'worktrees';
  return !worktree && between.some(agent);
}

// Resolves from build/index.js (or src/) to the package's skills folder.
const shippedSkill = () => fileURLToPath(new URL('../skills/use-dialtone', import.meta.url));

// SKILL.md as this version writes it.
function stampedSkill(source: string, version: string): string {
  const shipped = readFileSync(join(source, 'SKILL.md'), 'utf8');
  return addStamp(shipped, version, hashFolder(source, shipped));
}

/** True when `setup` would leave the copy at `destination` as it is, so writes nothing there. */
export const leftAlone = (destination: string, version: string) =>
  existsSync(destination) && !check(destination, shippedSkill(), version, true).ok;

/** Where `install-skill` writes, and whether each copy is exactly what it would write now. */
export function skillCopies(version: string, cwd: string): { path: string, files: string[], current: boolean }[] {
  const source = shippedSkill();
  const stamped = stampedSkill(source, version);
  return TARGETS.map((target) => {
    const path = `${target}/use-dialtone`;
    const destination = join(cwd, path);
    const wanted = filesUnder(source);
    const names = wanted.map((file) => `${path}/${file.split(sep).join('/')}`);
    try {
      const files = filesUnder(destination);
      const current = files.join() === wanted.join() && files.every((file) => contentOf(destination, file)
        .equals(file === 'SKILL.md' ? lf(Buffer.from(stamped)) : contentOf(source, file)));
      return { path, files: names, current };
    } catch {
      return { path, files: names, current: false };
    }
  });
}

/** Runs `install-skill`; returns the process exit code (1 when a copy was left alone or nothing could be copied). */
export function installSkill(args: string[], version: string, cwd = process.cwd(), targets = TARGETS, byHand = false): number {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  const unknown = args.find((arg) => arg !== '--force' && arg !== '--check');
  if (unknown) {
    console.error(`Unknown option: ${unknown}\n\n${HELP}`);
    return 1;
  }
  const force = args.includes('--force');
  if (force && args.includes('--check')) {
    console.error(`--check changes nothing, so it can't be used with --force.\n\n${HELP}`);
    return 1;
  }
  const source = shippedSkill();
  if (!existsSync(join(source, 'SKILL.md'))) {
    console.error(`use-dialtone isn't in this package (${source}); nothing was changed.`);
    return 1;
  }
  // Copies made inside .claude or .agents would land in a nested .claude/skills that no assistant reads.
  if (insideAgentFolder(cwd)) {
    console.error('Run install-skill from the project folder, not from inside .claude or .agents; nothing was changed.');
    return 1;
  }
  if (args.includes('--check')) {
    const stale = skillCopies(version, cwd).filter((copy) => !copy.current);
    for (const copy of stale) console.log(`Missing or stale: ${copy.path}`);
    if (!stale.length) console.log(`Both use-dialtone copies are current (${version}).`);
    return stale.length ? 1 : 0;
  }
  const stamped = stampedSkill(source, version);
  let skipped = 0;
  for (const target of targets) {
    const shown = join(target, 'use-dialtone');
    const destination = join(cwd, shown);
    try {
      // A link anywhere on the path could lead outside the project or to the other copy; only --force writes through it.
      const steps = [...target.split('/').map((_, i, parts) => join(cwd, ...parts.slice(0, i + 1))), destination];
      const link = steps.find((path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink());
      if (link && !force) {
        const what = byHand ? 'Remove the link and run setup again'
          : link === destination ? '--force replaces the link with a local copy and leaves what it points to alone' : '--force writes through it';
        console.log(`Skipped ${shown}: ${relative(cwd, link)} is a link. ${what}.`);
        skipped += 1;
        continue;
      }
      let note = 'new';
      const there = lstatSync(destination, { throwIfNoEntry: false });
      if (there) {
        const result = there.isSymbolicLink() ? { ok: false as const, why: '' } : check(destination, source, version, byHand);
        if (!result.ok && !force) {
          console.log(`Skipped ${shown}: ${result.why}`);
          skipped += 1;
          continue;
        }
        note = result.ok ? result.note : 'replaced with --force';
        // A link at the copy is removed as a link; what it points to stays.
        rmSync(destination, { recursive: true, force: true });
      }
      mkdirSync(join(cwd, target), { recursive: true });
      cpSync(source, destination, { recursive: true });
      writeFileSync(join(destination, 'SKILL.md'), stamped);
      console.log(`Wrote ${shown} (use-dialtone ${version}; ${note})`);
    } catch (error) {
      console.log(`Skipped ${shown}: ${(error as Error).message}`);
      skipped += 1;
    }
  }
  if (skipped < targets.length) console.log('Commit the copies and start a new assistant session to load the skill.');
  return skipped ? 1 : 0;
}
