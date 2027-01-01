import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const script = join(root, 'scripts/sync-translations.sh');
const realGit = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
export const localization = 'packages/dialtone-vue/localization';
export const locales = ['de-DE', 'es-LA', 'fr-FR', 'it-IT', 'ja-JP', 'ko-KR', 'nl-NL', 'pt-BR', 'ru-RU', 'sv-SE', 'zh-CN'];
export const french = `${localization}/fr-FR.ftl`;
export const translated = 'LABEL = Traduit\n';
const prUrl = 'https://github.com/example/dialtone/pull/42';
export const botEmail = 'github-actions[bot]@users.noreply.github.com';

export function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'translation-sync-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const cwd = join(directory, 'checkout');
  const origin = join(directory, 'origin.git');
  const bin = join(directory, 'bin');
  const configPath = join(directory, 'config.json');
  const logPath = join(directory, 'calls.jsonl');
  const statePath = join(directory, 'pr.json');
  const summaryPath = join(directory, 'summary.md');
  mkdirSync(cwd);
  mkdirSync(bin);
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      !/^(SMARTLING_|GH_|GITHUB_|GIT_)/.test(key))),
    PATH: `${bin}:${process.env.PATH}`,
    HUSKY: '0',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_TERMINAL_PROMPT: '0',
    GITHUB_REPOSITORY: 'example/dialtone',
    GITHUB_STEP_SUMMARY: summaryPath,
    USE_FTL_FLOW: 'true',
    SYNC_TEST_CONFIG: configPath,
    SYNC_TEST_LOG: logPath,
    SYNC_TEST_STATE: statePath,
    SYNC_TEST_GIT: realGit,
  };
  const git = (...args) => execFileSync(realGit, args, {
    cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  const put = (path, value) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), value);
  };
  const commit = (paths, message = 'fixture') => {
    git('add', '--', ...paths);
    git('commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '--initial-branch=staging');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'core.hooksPath', '/dev/null');
  git('init', '-q', '--bare', '--initial-branch=staging', origin);
  put(`${localization}/en-US.ftl`, 'LABEL = English\n');
  for (const locale of locales) put(`${localization}/${locale}.ftl`, 'LABEL = Before\n');
  put('README.md', 'Fixture\n');
  const base = commit([localization, 'README.md']);
  git('remote', 'add', 'origin', origin);
  git('push', '-qu', 'origin', 'staging');
  writeFileSync(configPath, '{}');
  writeFileSync(statePath, JSON.stringify({ open: false }));

  const stub = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tool = path.basename(process.argv[1]);
const args = process.argv.slice(2);
const config = JSON.parse(fs.readFileSync(process.env.SYNC_TEST_CONFIG, 'utf8'));
fs.appendFileSync(process.env.SYNC_TEST_LOG, JSON.stringify({ tool, args }) + '\\n');
if (tool === 'git') {
  if (config.gitFail?.every((value, i) => args[i] === value)) process.exit(73);
  const result = spawnSync(process.env.SYNC_TEST_GIT, args, { stdio: 'inherit', env: process.env });
  process.exit(result.status ?? 1);
}
if (tool === 'pnpm') {
  if (args[0] !== 'exec' || args[2] !== '--use-ftl-flow' || !['true', 'false'].includes(args[3])) process.exit(90);
  if (args[1] === 'should-pull') {
    process.stdout.write(config.checkOutput ?? 'Checking translations\\ntrue\\n');
    process.exit(config.checkExit ?? 0);
  }
  if (args[1] !== 'pull-translations') process.exit(91);
  for (const [file, value] of Object.entries(config.writes ?? {})) {
    const destination = path.resolve('../..', file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, value);
  }
  if (config.stageWrites) {
    const result = spawnSync(process.env.SYNC_TEST_GIT, ['add', '--', ...Object.keys(config.writes)], {
      cwd: path.resolve('../..'), env: process.env, stdio: 'inherit',
    });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
  process.exit(config.pullExit ?? 0);
}
if (tool !== 'gh' || args[0] !== 'pr') process.exit(92);
if (args[1] === 'list') {
  if (config.listExit) process.exit(config.listExit);
  const state = JSON.parse(fs.readFileSync(process.env.SYNC_TEST_STATE, 'utf8'));
  if (state.open) process.stdout.write('${prUrl}\\n');
} else if (args[1] === 'create') {
  if (config.createExit) process.exit(config.createExit);
  fs.writeFileSync(process.env.SYNC_TEST_STATE, JSON.stringify({ open: true }));
  if (!config.emptyUrl) process.stdout.write('${prUrl}\\n');
} else {
  process.exit(93);
}
`;
  for (const tool of ['git', 'pnpm', 'gh']) writeFileSync(join(bin, tool), stub, { mode: 0o755 });
  const run = (config = {}, overrides = {}) => {
    writeFileSync(configPath, JSON.stringify(config));
    return spawnSync('bash', [script], { cwd, env: { ...env, ...overrides }, encoding: 'utf8' });
  };
  const calls = () => existsSync(logPath)
    ? readFileSync(logPath, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    : [];
  const freshCheckout = () => {
    git('switch', '-q', 'staging');
    git('branch', '-D', 'translation-sync');
    git('pull', '-q', '--ff-only', 'origin', 'staging');
  };
  const remoteHead = () => git('--git-dir', origin, 'rev-parse', 'refs/heads/translation-sync');
  return { cwd, origin, git, put, commit, base, run, calls, freshCheckout, remoteHead, summaryPath };
}
