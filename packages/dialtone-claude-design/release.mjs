#!/usr/bin/env node
// Builds the release asset: the system built twice from cold, compared byte for byte, every check run on it and the
// scrub run on what it emits. Only a build that passes all of that is written to release/:
//
//   release/claude-design.tar.gz         project/, the system's files
//   release/claude-design-manifest.json  the release and generator it came from, each file's ownership class, size and
//                                        sha256, and the payload digest over them
//
//   node release.mjs [--tag dialtone/vX.Y.Z]
//
// --tag must be a stable release tag pointing at HEAD; CI passes the tag it was started for. Without it, the same
// steps run on HEAD as a local dry run (the manifest's release.tag is null). Each build fetches the published packages
// for HEAD's versions (generate.mjs). Nothing here uploads anything: the workflow's attach job does, after this exits 0.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ownershipOf } from './lib/ownership.mjs';
import { deterministicTarGz } from './lib/tar.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RELEASE_DIR = path.join(HERE, 'release');
const STABLE_TAG = /^dialtone\/v(\d+\.\d+\.\d+)$/;
const git = (...args) => execFileSync('git', ['-C', HERE, ...args], { encoding: 'utf8' }).trim();
const fail = (msg) => { console.error(`release: ${msg}`); process.exit(1); };
// Nothing or exactly --tag <tag>: anything else (a bare or empty --tag, --tag=…) would otherwise read as a dry run and
// clear the output folders.
const argv = process.argv.slice(2);
if (argv.length && !(argv.length === 2 && argv[0] === '--tag' && argv[1])) fail('usage: node release.mjs [--tag dialtone/vX.Y.Z]');
const tag = argv.length ? argv[1] : null;
const step = (label, args) => {
  console.log(`release: ${label}`);
  const r = spawnSync(process.execPath, args, { cwd: HERE, stdio: 'inherit' });
  if (r.status !== 0) fail(`${label} failed (exit ${r.status})`);
};
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

const head = git('rev-parse', 'HEAD');
if (tag) {
  if (!STABLE_TAG.test(tag)) fail(`${tag} isn't a stable release tag (dialtone/vX.Y.Z)`);
  let tagged = '';
  try { tagged = git('rev-parse', '-q', '--verify', `refs/tags/${tag}^{commit}`); } catch { fail(`there's no tag ${tag}`); }
  if (tagged !== head) fail(`${tag} doesn't point at HEAD; check it out first`);
  // The generator renders the root package's version: the tag has to name the same one.
  const version = JSON.parse(git('show', 'HEAD:package.json')).version;
  if (STABLE_TAG.exec(tag)[1] !== version) fail(`${tag} is on a commit whose @dialpad/dialtone is ${version}`);
  // The manifest names the committed generator, so a release runs it unmodified.
  if (git('status', '--porcelain', '--', '.')) fail('packages/dialtone-claude-design has uncommitted changes');
}

// Two builds, each from an empty work folder, so a cached extraction or render can't hide a difference. The output
// folders aren't cleared here: generate.mjs replaces an earlier output and refuses a folder that isn't one.
for (const dir of ['.work', '.work-b', 'render/.build', 'release']) {
  fs.rmSync(path.join(HERE, dir), { recursive: true, force: true });
}
step('build 1', ['generate.mjs', '--out', 'out', '--work', '.work']);
step('build 2', ['generate.mjs', '--out', 'out-b', '--work', '.work-b']);
const [first, second] = ['out', 'out-b'].map(d => fs.readFileSync(path.join(HERE, d, 'manifest.json'), 'utf8'));
if (first !== second) {
  const files = (m) => new Map(JSON.parse(m).files.map(f => [f.path, f.sha256]));
  const [a, b] = [files(first), files(second)];
  const differ = [...new Set([...a.keys(), ...b.keys()])].filter(p => a.get(p) !== b.get(p));
  fail(`the two builds differ:\n${differ.map(p => `  ${p}`).join('\n') || '  (manifest source fields)'}`);
}
// The tarball is packed from each build too, with fixed metadata, so the released archive is as reproducible as its files.
const mtime = Number(git('show', '-s', '--format=%ct', head));
const [tarball, tarballB] = ['out', 'out-b'].map(d => deterministicTarGz(path.join(HERE, d), 'project', mtime));
if (!tarball.equals(tarballB)) fail('the two builds\' archives differ');
console.log('release: the two builds are byte-identical');

step('checks', ['checks.mjs']);

const built = JSON.parse(first);
const { published } = JSON.parse(fs.readFileSync(path.join(HERE, 'out/report.json'), 'utf8'));
const files = built.files.map(f => ({ path: f.path, class: ownershipOf(f.path), size: f.size, sha256: f.sha256 }));
const manifest = {
  schema: 1,
  system: 'Dialtone Product Design System',
  release: {
    tag,
    version: tag ? STABLE_TAG.exec(tag)[1] : built.source.dialtone,
    commit: head,
    date: built.source.date,
  },
  // The generator's committed tree and the lockfile that pinned its tools (git object ids at the release commit).
  generator: {
    path: 'packages/dialtone-claude-design',
    tree: git('rev-parse', `${head}:packages/dialtone-claude-design`),
    lockfile: git('rev-parse', `${head}:pnpm-lock.yaml`),
  },
  // The published tarballs the system was rendered from, with the registry's integrity for each.
  inputs: published,
  // The digest a publish checks a downloaded payload against: sha256 of "<sha256>  <path>\n" for every file, in order.
  payload: { files: files.length, digest: sha256(files.map(f => `${f.sha256}  ${f.path}\n`).join('')) },
  files,
};
fs.mkdirSync(RELEASE_DIR, { recursive: true });
fs.writeFileSync(path.join(RELEASE_DIR, 'claude-design-manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
fs.writeFileSync(path.join(RELEASE_DIR, 'claude-design.tar.gz'), tarball);

// checks.mjs scrubbed out/; the release manifest is the one new file.
step('scrub', ['scrub.mjs', 'release/claude-design-manifest.json']);
console.log(`release: ${files.length} files, payload ${manifest.payload.digest} (${tag ?? 'dry run on HEAD'})`);
