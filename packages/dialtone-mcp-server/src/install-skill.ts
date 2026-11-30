import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Claude Code reads project skills from .claude/skills/, Codex from .agents/skills/.
const TARGETS = ['.claude/skills', '.agents/skills'];

// The stamp names the package version, so a stale copy is visible, and a hash of the files as written,
// so a later edit is detected and kept.
const STAMP = /<!-- Copied from @dialpad\/dialtone-mcp-server \S+ by install-skill \(([0-9a-f]{16})\); run it again after updating the package\. -->/;

const HELP = `Usage: npx -y @dialpad/dialtone-mcp-server install-skill [--force]

Copies the use-dialtone skill into .claude/skills/ (Claude Code) and .agents/skills/ (Codex)
under the current folder. Run it where you start your assistant, commit the copies, and run
it again after updating the package.

An existing copy is replaced only if this command made it and it has not been edited since,
or if it matches the shipped files. Any other copy is left alone; --force replaces it.`;

function filesUnder(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => statSync(join(root, path)).isFile())
    .sort();
}

// Git can check text out with CRLF on Windows; compare with LF so such a copy still matches.
function lf(bytes: Buffer): Buffer {
  return Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

// Hash of a skill folder's files; `skillText` stands in for SKILL.md so the stamp can be left out.
function hashFolder(root: string, skillText: string): string {
  const hash = createHash('sha256');
  for (const path of filesUnder(root)) {
    hash.update(`${path.split(sep).join('/')}\0`);
    hash.update(path === 'SKILL.md' ? lf(Buffer.from(skillText)) : lf(readFileSync(join(root, path))));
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

// SKILL.md as it was before addStamp, and the hash the stamp recorded; null when there is no stamp.
function unstamped(text: string): { text: string, digest: string } | null {
  const match = text.match(STAMP);
  if (!match || match.index === undefined) return null;
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  const original = match.index === 0 ? after.replace(/^\n\n/, '') : before.replace(/\n$/, '') + after.replace(/^\n/, '');
  return { text: original, digest: match[1] };
}

function sameFiles(a: string, b: string): boolean {
  const files = filesUnder(a);
  const other = filesUnder(b);
  return files.length === other.length &&
    files.every((path, i) => path === other[i] && lf(readFileSync(join(a, path))).equals(lf(readFileSync(join(b, path)))));
}

// Why an existing copy may be replaced, or null when it may not.
function replaceableBecause(destination: string, source: string): string | null {
  try {
    const skillFile = join(destination, 'SKILL.md');
    const stamped = existsSync(skillFile) ? unstamped(readFileSync(skillFile, 'utf8').replace(/\r\n/g, '\n')) : null;
    if (stamped) return hashFolder(destination, stamped.text) === stamped.digest ? 'made by install-skill, unedited' : null;
    return sameFiles(destination, source) ? 'matches the shipped files' : null;
  } catch {
    // An unreadable copy (a dangling link inside it, SKILL.md as a folder) is not replaced without --force.
    return null;
  }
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
  if (cwd.split(sep).some((part) => part === '.claude' || part === '.agents')) {
    console.error('Run install-skill from the project folder, not from inside .claude or .agents; nothing was changed.');
    return 1;
  }
  const shipped = readFileSync(join(source, 'SKILL.md'), 'utf8');
  const stamped = addStamp(shipped, version, hashFolder(source, shipped));
  let skipped = 0;
  for (const target of TARGETS) {
    const shown = join(target, 'use-dialtone');
    const destination = join(cwd, shown);
    // Beside the destination, so every rename stays on one filesystem; the next run clears any leftovers.
    const staging = join(cwd, target, '.use-dialtone.install-skill-new');
    const backup = join(cwd, target, '.use-dialtone.install-skill-old');
    try {
      // A linked .claude, .agents or skills folder would send the copy outside this project.
      const linked = target.split('/').map((_, i, parts) => join(cwd, ...parts.slice(0, i + 1)))
        .find((path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink());
      if (linked && !force) {
        console.log(`Skipped ${shown}: ${relative(cwd, linked)} is a symlink, so the copy would land outside this folder. Use --force to write through it.`);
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
      // lstat, not exists: a symlink there (even a dangling one) counts, and only a real folder is checked.
      const there = lstatSync(destination, { throwIfNoEntry: false });
      if (there) {
        const reason = there.isDirectory() ? replaceableBecause(destination, source) : null;
        if (!reason && !force) {
          console.log(`Skipped ${shown}: what is there was edited, was not made by install-skill, or is not a plain folder. Use --force to replace it.`);
          skipped += 1;
          continue;
        }
        note = reason ? `replaced, ${reason}` : 'replaced with --force';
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
