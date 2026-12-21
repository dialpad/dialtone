import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { test } from 'vitest';

import {
  componentPageChanges,
  isBranchSync,
  navProblems,
  newPageProblem,
  pageProblems,
  PAGE_STATUSES,
  promotionProblem,
} from './frontmatter-rules.mjs';

const DOCS = 'apps/dialtone-documentation/docs';
const page = name => `${DOCS}/${name}`;
const messages = (file, data) => pageProblems(file, data).map(problem => problem.message);
const card = { status: 'ready', description: 'Compact marker for status.' };

test('a status must be exactly one of the allowed values; null or empty counts as absent', () => {
  for (const status of PAGE_STATUSES) assert.deepEqual(messages(page('guides/a.md'), { status }), []);
  for (const status of [null, '']) assert.deepEqual(messages(page('guides/a.md'), { status }), []);
  assert.match(messages(page('guides/a.md'), { status: 'beat' })[0], /status "beat" isn't allowed\. Use one of: ready, planned/);
  assert.match(messages(page('guides/a.md'), { status: 'Ready' })[0], /"Ready" isn't allowed/);
  assert.match(messages(page('guides/a.md'), { status: ['ready'] })[0], /must be a string/);
});

test('component pages need a status and a description; index, status and other pages don\'t', () => {
  for (const file of ['components/foo.md', 'components/foo/index.md']) {
    assert.deepEqual(messages(page(file), {}), [
      'component page has no status. Add one of: ready, planned, deprecated, beta.',
      'component page has no description.',
    ], file);
  }
  assert.match(messages(page('components/foo.md'), { ...card, description: 42 })[0], /must be text/);
  for (const file of ['components/index.md', 'components/status/index.md', 'guides/foo.md']) {
    assert.deepEqual(messages(page(file), {}), [], file);
  }
});

test('a card description is measured as displayed and allows 90 characters', () => {
  const file = page('components/foo.md');
  assert.deepEqual(messages(file, { ...card, description: 'a'.repeat(90) }), []);
  assert.match(messages(file, { ...card, description: 'a'.repeat(91) })[0], /description is 91 characters/);
  assert.deepEqual(messages(file, { ...card, description: `${'a'.repeat(44)}\n  ${'b'.repeat(45)}\n` }), []);
  assert.deepEqual(messages(file, { ...card, description: `${'a'.repeat(89)}👩‍💻` }), []);
});

test('component changes retain base paths for edits and renames within the section', () => {
  const diff = [
    'A', page('components/new.md'),
    'R100', page('components/old.md'), page('components/renamed.md'),
    'R090', page('recipes/motion.md'), page('components/motion.md'),
    'M', page('components/planned.md'),
    'A', page('guides/new.md'),
  ].join('\0') + '\0';

  assert.deepEqual(componentPageChanges(diff), [
    { file: page('components/new.md'), baseFile: null },
    { file: page('components/renamed.md'), baseFile: page('components/old.md') },
    { file: page('components/motion.md'), baseFile: null },
    { file: page('components/planned.md'), baseFile: page('components/planned.md') },
  ]);
});

test('only ready pages with an entry in new-items.json or unlisted beta pages can be added', () => {
  assert.equal(newPageProblem(card, true), null);
  assert.match(newPageProblem(card, false), /new-items.json/);
  assert.equal(newPageProblem({ status: 'beta' }, false), null);
  assert.match(newPageProblem({ status: 'beta' }, true), /without one/);
  assert.match(newPageProblem({ status: 'planned' }, false), /ready/);
});

test('only a beta to ready promotion requires an active entry on an existing page', () => {
  assert.match(promotionProblem('beta', 'ready', false), /promoted from beta to ready.*new-items\.json/);
  assert.equal(promotionProblem('beta', 'ready', true), null);
  assert.equal(promotionProblem('beta', 'beta', false), null);
  assert.equal(promotionProblem('ready', 'ready', false), null);
  assert.equal(promotionProblem('planned', 'ready', false), null);
});

test('authored New on any page or nav item points authors to the component list', () => {
  const newStatus = { ...card, status: 'new' };
  const hint = /docs\/_data\/new-items\.json/;
  for (const file of ['components/foo.md', 'downloads/index.md']) {
    assert.match(messages(page(file), newStatus)[0], hint);
  }
  assert.match(navProblems({ nav: [{ text: 'Tooling', status: 'new' }] })[0].message, hint);
});

test('only a same-repo long-lived branch skips the PR base checks', () => {
  const repo = 'dialpad/dialtone';
  assert.equal(isBranchSync({ headRef: 'next', headRepo: repo, baseRepo: repo }), true);
  assert.equal(isBranchSync({ headRef: 'feat/DLT-1-x', headRepo: repo, baseRepo: repo }), false);
  assert.equal(isBranchSync({ headRef: 'next', headRepo: 'someone/dialtone', baseRepo: repo }), false);
});

test('a site-nav item status must be allowed', () => {
  const nav = { '/guides/': [{ text: 'Guides', children: [{ text: 'MCP', link: '/guides/mcp-server/', status: 'nw' }] }] };

  assert.deepEqual(navProblems(nav), [{
    link: '/guides/mcp-server/',
    message: 'item "/guides/mcp-server/" status "nw" isn\'t allowed. Use one of: ready, planned, deprecated, beta.',
  }]);
});

test('the CLI reports every finding with repo-relative paths, and compares against a PR base', () => {
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '../lint-frontmatter.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontmatter-'));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  // A git hook sets GIT_DIR and GIT_INDEX_FILE, which would point these git calls at the outer repo.
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  // Keep Git from discovering the outer checkout if TMPDIR is inside it.
  cleanEnv.GIT_CEILING_DIRECTORIES = path.dirname(root);
  const run = (args = [], env = {}) => spawnSync(process.execPath, [cli, '--root', root, ...args], {
    encoding: 'utf8', env: { ...cleanEnv, GITHUB_ACTIONS: '', ...env },
  });
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'ignore', env: cleanEnv });
  try {
    const marker = path.join(root, 'ran.txt');
    write(`${DOCS}/_data/site-nav.json`, '{}');
    write(`${DOCS}/_data/new-items.json`, '[]');
    write(`${DOCS}/guides/broken.md`, '---\nkeywords: [a\n---\n');
    write(`${DOCS}/guides/typo.md`, '---\ntitle: Typo\nstatus: beat\n---\n');
    const script = `(require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran'), { title: 'Script' })`;
    write(`${DOCS}/guides/script.md`, `---js\n${script}\n---\n`);
    write(`${DOCS}/guides/bom-script.md`, `\uFEFF---javascript\n${script}\n---\n`);
    write(`${DOCS}/guides/bom-yaml.md`, '\uFEFF---\ntitle: BOM\n---\n');
    write(`${DOCS}/guides/named-yaml.md`, '---yaml\ntitle: Named\n---\n');

    const local = run();
    assert.equal(local.status, 1);
    assert.match(local.stderr, /^apps\/dialtone-documentation\/docs\/guides\/broken\.md:1 {2}Invalid frontmatter/m);
    assert.match(local.stderr, /^apps\/dialtone-documentation\/docs\/guides\/typo\.md:3 {2}status "beat" isn't/m);
    assert.match(local.stderr, /guides\/script\.md:1 {2}frontmatter names a language \("js"\)/);
    assert.match(local.stderr, /guides\/bom-script\.md:1 {2}frontmatter names a language \("javascript"\)/);
    assert.doesNotMatch(local.stderr, /bom-yaml\.md|named-yaml\.md/);
    assert.equal(fs.existsSync(marker), false, 'JavaScript frontmatter must not run');
    assert.match(run([], { GITHUB_ACTIONS: 'true' }).stdout,
      /^::error file=apps\/dialtone-documentation\/docs\/guides\/typo\.md,line=3,title=Page frontmatter::status/m);

    // An unusable base still reports what was checked, then exits 2.
    const noRepo = run(['--base', 'HEAD^1']);
    assert.equal(noRepo.status, 2);
    assert.match(noRepo.stderr, /typo\.md:3 {2}status "beat"/);
    assert.match(noRepo.stderr, /PR base unavailable; no comparison was made/);

    for (const file of ['script.md', 'bom-script.md']) fs.rmSync(path.join(root, DOCS, 'guides', file));
    write(`${DOCS}/guides/broken.md`, '---\ntitle: Fixed\n---\n');
    write(`${DOCS}/guides/typo.md`, '---\ntitle: Typo\n---\n');
    git('init', '-q');
    const promotedPage = status => `---\ntitle: Promoted\ndescription: Promoted page.\nstatus: ${status}\n---\n`;
    write(`${DOCS}/components/broken.md`, '---\nstatus: [\n---\n');
    write(`${DOCS}/components/promoted.md`, promotedPage('beta'));
    git('add', `${DOCS}/components`);
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'base');
    write(`${DOCS}/components/broken.md`, '---\nstatus: ready\ndescription: Fixed page.\n---\n');
    write(`${DOCS}/components/promoted.md`, promotedPage('ready'));
    write(`${DOCS}/components/zz-planted.md`, '---\ntitle: Planted\ndescription: Planted page.\nstatus: ready\n---\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'add and promote pages');

    // Repairing invalid base YAML must not prevent the later promotion check.
    const added = run(['--base', 'HEAD^1']);
    assert.equal(added.status, 1);
    assert.match(added.stderr, /components\/zz-planted\.md:4 {2}new component page has status "ready"/);
    assert.match(added.stderr, /components\/promoted\.md:4 {2}component page was promoted from beta to ready/);
    assert.equal(run(['--base', 'HEAD']).status, 0);
    assert.equal(run(['--base', 'HEAD^1', '--head-ref', 'next', '--head-repo', 'a/b', '--base-repo', 'a/b']).status, 0);
    // Both pages only need active entries, even when nine others already outrank them.
    const entries = Array.from({ length: 9 }, (_, i) => {
      write(`${DOCS}/components/card-${i}.md`, '---\nstatus: ready\ndescription: Another page.\n---\n');
      return { page: `/components/card-${i}.html`, date: '2026-12-02' };
    });
    const planted = { page: '/components/zz-planted.html', date: '2026-12-01' };
    const promoted = { page: '/components/promoted.html', date: '2026-12-01' };
    entries.push(planted, promoted);
    write(`${DOCS}/_data/new-items.json`, JSON.stringify(entries));
    assert.equal(run(['--base', 'HEAD^1']).status, 0);
    promoted.withdrawn = true;
    write(`${DOCS}/_data/new-items.json`, JSON.stringify(entries));
    const withdrawnPromotion = run(['--base', 'HEAD^1']);
    assert.equal(withdrawnPromotion.status, 1);
    assert.match(withdrawnPromotion.stderr, /promoted\.md:4 .*promoted from beta to ready/);
    promoted.withdrawn = false;
    planted.withdrawn = true;
    write(`${DOCS}/_data/new-items.json`, JSON.stringify(entries));
    const withdrawn = run(['--base', 'HEAD^1']);
    assert.equal(withdrawn.status, 1);
    assert.match(withdrawn.stderr, /zz-planted\.md:4 .*new component page/);

    write(`${DOCS}/_data/new-items.json`, `[
      { "page": "/components/card-0.html", "date": "2026-12-01" },
      { "page": "/components/missing.html", "date": "2026-12-02" },
      { "page": "/components/card-0.html", "date": "2026-12-03" }
    ]`);
    const errors = run().stderr;
    assert.match(errors, /new-items\.json:3 .*missing\.html/);
    assert.match(errors, /new-items\.json:4 .*duplicate/);
    assert.match(errors, /new-items\.json:3 .*newest first/);
    assert.equal(errors.match(/newest first/g).length, 1);
    write(`${DOCS}/_data/new-items.json`, '[]');
    const missing = run(['--base', 'no-such-commit']);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /PR base unavailable; no comparison was made/);

    write(`${DOCS}/components/promoted/index.md`, promotedPage('ready'));
    const duplicate = run();
    assert.equal(duplicate.status, 1);
    assert.match(duplicate.stderr, /components\/promoted\/index\.md:1 .*components\/promoted\.md/);

    // A malformed site-nav.json is reported with the page findings, not instead of them.
    write(`${DOCS}/_data/site-nav.json`, '{');
    write(`${DOCS}/guides/typo.md`, '---\ntitle: Typo\nstatus: beat\n---\n');
    const nav = run();
    assert.equal(nav.status, 1);
    assert.match(nav.stderr, /_data\/site-nav\.json:1 {2}Invalid JSON/);
    assert.match(nav.stderr, /typo\.md:3 {2}status "beat"/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
