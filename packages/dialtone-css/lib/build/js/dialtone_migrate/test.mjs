/**
 * dialtone-migrate (master orchestrator) tests.
 *
 * Exercises migration selection via the CLI in --dry-run against an empty temp
 * directory, asserting which categories each flag selects.
 * Run: node --test packages/dialtone-css/lib/build/js/dialtone_migrate/test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.mjs');

// Fixture subprocesses must never inherit a caller's repository/index overrides.
const gitEnv = { ...process.env };
for (const name of Object.keys(gitEnv)) {
  if (name.toUpperCase().startsWith('GIT_')) delete gitEnv[name];
}
const runGit = args => execFileSync('git', args, { encoding: 'utf8', env: gitEnv });

// Run the CLI in --dry-run against an empty temp dir and return stdout.
function runDryRun (flags) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-master-'));
  try {
    return execFileSync(
      process.execPath,
      [cli, '--dry-run', '--cwd', tmp, ...flags],
      { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] },
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function selectedCount (output) {
  const m = output.match(/Migrations to run \((\d+)\)/);
  return m ? Number(m[1]) : null;
}

describe('migration selection', () => {
  it('--all selects the required migrations only (excludes opt-in)', () => {
    const output = runDryRun(['--all']);
    assert.equal(selectedCount(output), 14);
    assert.ok(!output.includes('[OPT-IN]'), '--all must not select opt-in migrations');
  });

  it('--all --include-opt-in selects every migration', () => {
    const output = runDryRun(['--all', '--include-opt-in']);
    assert.equal(selectedCount(output), 25);
    assert.ok(output.includes('[OPT-IN]'), 'opt-in migrations should be selected');
  });

  it('--include-opt-in on its own also selects every migration', () => {
    const output = runDryRun(['--include-opt-in']);
    assert.equal(selectedCount(output), 25);
  });
});

describe('td25-to-td50 and one-line files', () => {
  it('lists a one-line file it skips and still queues a multiline file', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-td25-'));
    try {
      fs.writeFileSync(path.join(tmp, 'bundle.css'), '.a{transition-delay:var(--td25)}');
      fs.writeFileSync(path.join(tmp, 'page.css'), '.a {\n  transition-delay: var(--td25);\n}\n.b {\n  color: red;\n}\n');
      const output = execFileSync(process.execPath, [cli, '--only', 'td25-to-td50', '--dry-run', '--cwd', tmp],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] });
      assert.match(output, /1 file\(s\) look minified[^\n]*\n\s+bundle\.css\n/);
      assert.match(output, /1 file\(s\) queued for modification/);
      assert.match(output, /\n\s+page\.css\n/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('--package validation', () => {
  // Run the CLI with the given args and return { status, stderr }; never throws.
  function run (extraArgs) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-master-'));
    try {
      execFileSync(process.execPath, [cli, '--dry-run', '--cwd', tmp, ...extraArgs],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'] });
      return { status: 0, stderr: '' };
    } catch (err) {
      return { status: err.status, stderr: String(err.stderr ?? '') };
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  it('rejects --package with no value', () => {
    const { status, stderr } = run(['--all', '--package']);
    assert.equal(status, 1);
    assert.match(stderr, /--package requires a package name/);
  });

  it('rejects --package followed by another option (--package --all)', () => {
    const { status, stderr } = run(['--package', '--all']);
    assert.equal(status, 1);
    assert.match(stderr, /--package requires a package name/);
  });

  it('rejects --package=-bad before a migration runs, as it does --package -bad', () => {
    const { status, stderr } = run(['--only', 'border-radius', '--package=-bad']);
    assert.equal(status, 1);
    assert.match(stderr, /--package requires a package name/);
  });

  it('accepts a valid package name', () => {
    const { status } = run(['--all', '--package', '@dialpad/dialtone-next']);
    assert.equal(status, 0);
  });
});

describe('option values', () => {
  it('reads --cwd=, --only= and --package= like the spaced forms', () => {
    const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-master-')));
    try {
      // After `=` the value is unambiguous, so a directory may start with a dash.
      fs.mkdirSync(path.join(tmp, '-fixtures'));
      const output = execFileSync(process.execPath,
        [cli, '--cwd=-fixtures', '--only=border-radius', '--package=@dialpad/dialtone-next', '--dry-run'],
        { cwd: tmp, encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] });
      assert.ok(output.includes(`Target directory: ${path.join(tmp, '-fixtures')}\n`), output);
      assert.match(output, /Migrations to run \(1\):\n\n {4}\[REQUIRED\] Border-Radius/);
      assert.match(output, /Import package: {4}@dialpad\/dialtone-next\n/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('--health-check', () => {
  function runHealthCheck (files) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-health-'));
    try {
      for (const [name, contents] of Object.entries(files)) {
        fs.writeFileSync(path.join(tmp, name), contents);
      }
      return execFileSync(process.execPath, [cli, '--health-check', '--cwd', tmp],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  it('does not flag native v-show on non-Dialtone elements as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><div v-show="isReady">Ready</div></template>',
    });
    assert.match(output, /\[DONE\].*Component Props & Events \(component-props\)/);
  });

  it('does not flag native v-show on a Dialtone element as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-modal v-show="isOpen"></dt-modal></template>',
    });
    assert.match(output, /\[DONE\].*Component Props & Events \(component-props\)/);
  });

  it('does not flag v-show on dt-button as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-button v-show="visible">Go</dt-button></template>',
    });
    assert.match(output, /\[DONE\].*Component Props & Events \(component-props\)/);
  });

  it('does not flag data-title or v-title on a Dialtone element as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-modal data-title="tooltip" v-title="x"></dt-modal></template>',
    });
    assert.match(output, /\[DONE\].*Component Props & Events \(component-props\)/);
  });

  it('does not flag a dt-badge-group sibling as badge-api, but flags dt-badge', () => {
    const group = runHealthCheck({ 'App.vue': '<template><dt-badge-group text="x" /></template>' });
    assert.match(group, /\[DONE\].*DtBadge API Updates \(badge-api\)/);

    const badge = runHealthCheck({ 'App.vue': '<template><dt-badge text="x" /></template>' });
    assert.match(badge, /\[PENDING\].*DtBadge API Updates \(badge-api\)/);
  });

  it('flags a chip without size as chip-api, but not dt-chip-group or a chip that has a size', () => {
    const pattern = /DtChip API Updates \(chip-api\)/;
    const pending = html => runHealthCheck({ 'App.vue': `<template>${html}</template>` });

    for (const html of ['<dt-chip>Label</dt-chip>', '<DtChip />', '<dt-chip class="a"\n  >Label</dt-chip>',
      '<dt-chip :label="count > 0" />']) {
      assert.match(pending(html), new RegExp(`\\[PENDING\\].*${pattern.source}`), html);
    }
    for (const html of ['<dt-chip-group>x</dt-chip-group>', '<dt-chip size="300" show-close>x</dt-chip>',
      '<dt-chip :size="s" show-close>x</dt-chip>', '<dt-chip v-bind:size="s" show-close />',
      '<dt-chip v-bind="chipProps" />', '<dt-chip :label="count > 0" size="200" show-close />']) {
      assert.match(pending(html), new RegExp(`\\[DONE\\].*${pattern.source}`), html);
    }
  });

  it('flags a chip whose only size-like text is inside a quoted value', () => {
    const output = runHealthCheck({ 'App.vue': '<template><dt-chip label=" size=1 ">x</dt-chip></template>' });
    assert.match(output, /\[PENDING\].*DtChip API Updates \(chip-api\)/);
  });

  it('flags chip class props and legacy slot forms that earlier patterns missed', () => {
    const pending = html => runHealthCheck({ 'App.vue': `<template>${html}</template>` });
    const chip = /\[PENDING\].*DtChip API Updates \(chip-api\)/;

    assert.match(pending('<dt-chip :label="a > b" size="200" icon-class="x">Label</dt-chip>'), chip);
    assert.match(pending('<dt-chip size="200"><template v-slot:icon>i</template></dt-chip>'), chip);
    assert.match(pending('<dt-chip size="200"><span slot="avatar">a</span></dt-chip>'), chip);
    assert.match(pending('<dt-chip size="200"><span slot = "avatar">a</span></dt-chip>'), chip);
    assert.match(
      pending('<dt-chip-group icon-class="x" /><dt-chip size="200" show-close>x</dt-chip>'),
      /\[DONE\].*DtChip API Updates \(chip-api\)/,
    );
  });

  it('flags a chip that has a size but no show-close, interactive or not', () => {
    const pending = html => runHealthCheck({ 'App.vue': `<template>${html}</template>` });
    const chipPending = /\[PENDING\].*DtChip API Updates \(chip-api\)/;
    const chipDone = /\[DONE\].*DtChip API Updates \(chip-api\)/;

    for (const attrs of ['', 'interactive', 'interactive="false"', ':interactive="false"', ':interactive="isOn"',
      'interactive-label="a"']) {
      assert.match(pending(`<dt-chip size="300" ${attrs}>Label</dt-chip>`), chipPending, attrs);
    }

    for (const attrs of ['show-close', ':show-close="x"', 'showClose', 'hide-close', 'interactive show-close',
      'interactive v-bind="props"']) {
      assert.match(pending(`<dt-chip size="300" ${attrs}>Label</dt-chip>`), chipDone, attrs);
    }
  });

  it('flags a legacy badge prop that follows a quoted attribute containing >', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-badge v-if="count > 0" type="info" /></template>',
    });
    assert.match(output, /\[PENDING\].*DtBadge API Updates \(badge-api\)/);
  });

  it('still flags show= on a Dialtone component as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-modal show="isOpen"></dt-modal></template>',
    });
    assert.match(output, /\[PENDING\].*Component Props & Events \(component-props\)/);
  });

  it('still flags title= on a Dialtone component as component-props', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-modal title="isOpen"></dt-modal></template>',
    });
    assert.match(output, /\[PENDING\].*Component Props & Events \(component-props\)/);
  });

  it('still flags :show= on a Dialtone component when a quoted attribute earlier in the tag contains a literal >', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-modal :disabled="count > 0" :show="isOpen"></dt-modal></template>',
    });
    assert.match(output, /\[PENDING\].*Component Props & Events \(component-props\)/);
  });

  for (const token of ['--dt-size-300-negative', '--dt-size-50-percent']) {
    it(`flags var(${token}) for size-to-layout`, () => {
      const output = runHealthCheck({ 'app.css': `.a { margin: var(${token}); }` });
      assert.match(output, /\[PENDING\].*Size to Layout Tokens \(size-to-layout\)/);
    });
  }

  for (const token of ['--dt-badge-color-foreground-success', '--dt-inputs-color-border-success']) {
    it(`flags var(${token}) for success-to-positive`, () => {
      const output = runHealthCheck({ 'app.css': `.a { color: var(${token}); }` });
      assert.match(output, /\[PENDING\].*Success to Positive \(success-to-positive\)/);
    });
  }

  it('does not flag an already-migrated file for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack gap="100"></dt-stack><dt-stack gap="25"></dt-stack></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('still flags an unmigrated file for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack gap="625"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag an unrelated data-gap attribute for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><div data-gap="625"></div></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not let an unrelated data-gap new-scale value suppress a real ambiguous pending gap', () => {
    const output = runHealthCheck({
      'App.vue': '<template><div data-gap="25"></div><dt-stack gap="100"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag an @gap event-listener value as a pending gap prop', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack @gap="625"></dt-stack></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not let an @gap or v-on:gap event-listener value suppress a real ambiguous pending gap', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack @gap="25"></dt-stack><dt-stack v-on:gap="75"></dt-stack><dt-stack gap="100"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('still flags a bound :gap= and v-bind:gap= as pending', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack :gap="625"></dt-stack><dt-stack v-bind:gap="625"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag v-model:gap and still detects a real ambiguous gap alongside it', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack v-model:gap="someRef"></dt-stack><dt-stack gap="100"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag gap="525" for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack gap="525"></dt-stack></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag a mix of single-quoted gap=\'25\' and double-quoted gap="100" for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack gap=\'25\'></dt-stack><dt-stack gap="100"></dt-stack></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('still flags an unmigrated stop in a partially migrated (mixed) file for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack gap="25"></dt-stack><dt-stack gap="625"></dt-stack></template>',
    });
    assert.match(output, /\[PENDING\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });

  it('does not flag an old stack class alongside a bound gap="\'25\'" for stack-gap-to-spacing', () => {
    const output = runHealthCheck({
      'App.vue': '<template><dt-stack class="d-stack--gap-100" :gap="\'25\'"></dt-stack></template>',
    });
    assert.match(output, /\[DONE\].*Stack Gap to Spacing \(stack-gap-to-spacing\)/);
  });
});

describe('link-rendering options', () => {
  it('forwards --include-markdown and --link-transforms to the link-rendering script', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-link-rendering-'));
    try {
      // Only the underline transform would change Quiet.vue; only a markdown walk finds Page.md.
      fs.writeFileSync(path.join(tmp, 'Quiet.vue'), '<template><dt-link href="/x" class="d-td-none">Go</dt-link></template>');
      fs.writeFileSync(path.join(tmp, 'Page.md'), '<a class="d-btn" href="/x">Go</a>');
      const output = execFileSync(process.execPath,
        [cli, '--cwd', tmp, '--only', 'link-rendering', '--link-transforms=button-nav', '--include-markdown', '--dry-run'],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] });
      assert.match(output, /Page\.md/);
      assert.doesNotMatch(output, /Quiet\.vue/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects an unknown --link-transforms name before an earlier migration writes', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-link-rendering-'));
    const radius = path.join(tmp, 'Radius.vue');
    const source = '<template><div class="d-btr8"></div></template>';
    try {
      fs.writeFileSync(radius, source);
      assert.throws(() => execFileSync(process.execPath,
        [cli, '--cwd', tmp, '--only', 'border-radius,link-rendering', '--link-transforms', 'bogus', '--yes'],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 }),
      /Unknown --link-transforms value\(s\): bogus\. Valid: button-nav, link-nav, underline/);
      assert.equal(fs.readFileSync(radius, 'utf8'), source);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects a --link-transforms list with no transform names instead of running every transform', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-link-rendering-'));
    const quiet = path.join(tmp, 'Quiet.vue');
    const source = '<template><dt-link href="/x" class="d-td-none">Go</dt-link></template>';
    try {
      fs.writeFileSync(quiet, source);
      assert.throws(() => execFileSync(process.execPath,
        [cli, '--cwd', tmp, '--only', 'link-rendering', '--link-transforms=,', '--yes'],
        { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 }),
      /--link-transforms requires a transform list/);
      assert.equal(fs.readFileSync(quiet, 'utf8'), source);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('shows the transform list and markdown mode on the confirmation screen', () => {
    const output = runDryRun(['--only', 'link-rendering', '--link-transforms', 'button-nav', '--include-markdown']);
    assert.match(output, /Link transforms: {3}button-nav\n/);
    assert.match(output, /Markdown files: {4}included \(link-rendering\)\n/);
  });

  it('warns when the link-rendering options are given without link-rendering', () => {
    const output = runDryRun(['--only', 'border-radius', '--link-transforms', 'button-nav']);
    assert.match(output,
      /⚠ --link-transforms and --include-markdown apply only to link-rendering, which is not selected\./);
  });

  it('points a transform name passed to --only at --link-transforms', () => {
    assert.throws(() => execFileSync(process.execPath, [cli, '--only', 'button-nav', '--dry-run'],
      { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'] }),
    /"button-nav" is a link-rendering transform: use --only link-rendering --link-transforms button-nav/);
  });
});

describe('text-variant stage', () => {
  it('typography emits variants alone, text-variant converts authored pairs, dry-run writes nothing', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-text-variant-'));
    const file = path.join(tmp, 'App.vue');
    const page = path.join(tmp, 'page.html');
    const run = (...flags) => execFileSync(process.execPath, [cli, '--cwd', tmp, ...flags], { encoding: 'utf8', env: gitEnv });
    const read = () => [fs.readFileSync(file, 'utf8'), fs.readFileSync(page, 'utf8')];
    // A composed class for typography (plus a marker and an import it would add), an
    // authored legacy pair for text-variant, and an explicit variant beside a raw size.
    const source = '<script setup>\n</script>\n<template><p class="d-body--md">Copy</p><p class="d-headline--eyebrow">Eyebrow</p><DtText :kind="\'label\'" :size="200">Label</DtText><dt-text kind="body" size="sm" variant="body-md" /></template>';
    const html = '<p class="d-label--sm-plain">Label</p>\n';
    try {
      fs.writeFileSync(file, source);
      fs.writeFileSync(page, html);
      assert.match(run('--health-check'), /\[PENDING\].*Text Kind and Size to Variant \(text-variant\)/);
      assert.match(run('--only', 'typography,text-variant', '--dry-run'), /1 eligible, 1 existing-variant elements unchanged, 0 manual review/);
      assert.deepEqual(read(), [source, html]);
      assert.deepEqual(fs.readdirSync(tmp).sort(), ['App.vue', 'page.html']);

      run('--only', 'typography', '--yes');
      const [typography, typographyPage] = read();
      assert.match(typography, /<dt-text as="p" variant="body-md">Copy<\/dt-text>/);
      assert.match(typography, /<!-- dt-text-migrate: review --><p class="d-headline--eyebrow">/);
      assert.match(typography, /import \{ DtText \} from/);
      assert.match(typography, /<DtText :kind="'label'" :size="200">/, 'typography leaves authored pairs to text-variant');
      assert.equal(typographyPage, '<dt-text as="p" variant="label-xs" strength="normal">Label</dt-text>\n');

      // Fresh typography output and the explicit variant count as existing variants.
      assert.match(run('--only', 'text-variant', '--yes'), /1 eligible, 3 existing-variant elements unchanged, 0 manual review/);
      assert.deepEqual(read(), [typography.replace(`:kind="'label'" :size="200"`, 'variant="label-sm"'), typographyPage]);

      const applied = read();
      run('--only', 'typography,text-variant', '--yes');
      assert.deepEqual(read(), applied, 'reruns change nothing');
      assert.match(run('--health-check'), /\[DONE\].*Text Kind and Size to Variant \(text-variant\)/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('uses health-check scope for hidden source and Git-ignored generated files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-text-scope-'));
    const source = '<template><dt-text kind="body" size="300">Copy</dt-text></template>';
    const included = ['.storybook/Story.vue', '.Hidden.vue', '.vuepress/components/Text.vue'];
    const excluded = ['out/Generated.vue', 'out/café.vue', 'vendor/nested/Text.vue', 'vendor/nested/ignored/Generated.vue', 'dist/Bundle.vue', 'node_modules/Dependency.vue', 'compiled/Output.vue', 'storybook-static/Page.html', '.vuepress/public/Example.vue', '.vuepress/.temp/Example.vue', '.vuepress/.cache/Example.vue'];
    // Exceed Git's default child-process output buffer without a separate stress suite.
    const longDirectory = Array(8).fill('nested'.repeat(13)).join('/');
    excluded.push(...Array.from({ length: 1700 }, (_, index) => `out/${longDirectory}/Ignored-${index}.vue`));
    assert.ok(Buffer.byteLength(excluded.map(name => path.join(tmp, name)).join('\0')) > 1024 * 1024);
    const scanEnv = { ...gitEnv };
    const run = (...flags) => execFileSync(process.execPath, [cli, '--cwd', tmp, ...flags], { encoding: 'utf8', env: scanEnv });
    try {
      runGit(['init', '--quiet', tmp]);
      assert.equal(fs.realpathSync(runGit(['-C', tmp, 'rev-parse', '--absolute-git-dir']).trim()), fs.realpathSync(path.join(tmp, '.git')));
      runGit(['-C', tmp, 'config', 'core.quotePath', 'true']);
      fs.writeFileSync(path.join(tmp, '.gitignore'), 'out/\n');
      for (const name of [...included, ...excluded]) {
        fs.mkdirSync(path.dirname(path.join(tmp, name)), { recursive: true });
        fs.writeFileSync(path.join(tmp, name), source);
      }
      const nested = path.join(tmp, 'vendor/nested');
      runGit(['init', '--quiet', nested]);
      assert.equal(fs.realpathSync(runGit(['-C', nested, 'rev-parse', '--absolute-git-dir']).trim()), fs.realpathSync(path.join(nested, '.git')));
      fs.writeFileSync(path.join(nested, '.gitignore'), 'ignored/\n');
      runGit(['-C', nested, 'add', 'Text.vue', '.gitignore']);
      const hooks = path.join(tmp, 'empty-hooks');
      fs.mkdirSync(hooks);
      runGit(['-C', nested, '-c', `core.hooksPath=${hooks}`, '-c', 'commit.gpgsign=false',
        '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'fixture']);
      assert.equal(runGit(['-C', nested, 'status', '--porcelain']).trim(), '');
      const nestedHead = runGit(['-C', nested, 'rev-parse', 'HEAD']).trim();
      fs.writeFileSync(path.join(tmp, '.gitmodules'), '[submodule "vendor/nested"]\n  path = vendor/nested\n  url = ../nested-fixture\n');
      runGit(['-C', tmp, 'update-index', '--add', '--cacheinfo', `160000,${nestedHead},vendor/nested`]);
      const foreign = path.join(tmp, 'foreign-repository');
      fs.mkdirSync(path.join(foreign, 'out'), { recursive: true });
      fs.writeFileSync(path.join(foreign, 'out/Generated.vue'), source);
      runGit(['init', '--quiet', foreign]);
      assert.equal(fs.realpathSync(runGit(['-C', foreign, 'rev-parse', '--absolute-git-dir']).trim()), fs.realpathSync(path.join(foreign, '.git')));
      runGit(['-C', foreign, 'add', 'out/Generated.vue']);
      const foreignIndex = path.join(foreign, '.git/index');
      const indexBefore = fs.readFileSync(foreignIndex);
      Object.assign(scanEnv, { GIT_DIR: path.join(foreign, '.git'), GIT_WORK_TREE: tmp, GIT_INDEX_FILE: foreignIndex });
      const health = run('--health-check');
      assert.match(health, /\[PENDING\].*Text Kind and Size to Variant \(text-variant\)/);
      assert.match(run('--only', 'text-variant', '--dry-run'), /3 eligible/);
      for (const name of [...included, ...excluded]) assert.equal(fs.readFileSync(path.join(tmp, name), 'utf8'), source);
      scanEnv.GIT_WORK_TREE = foreign;
      run('--only', 'text-variant', '--yes');
      assert.equal(fs.existsSync(path.join(foreign, '.dialtone-migrations')), false);
      assert.deepEqual(fs.readFileSync(foreignIndex), indexBefore);
      for (const name of included) assert.equal(fs.readFileSync(path.join(tmp, name), 'utf8'), '<template><dt-text variant="body-md">Copy</dt-text></template>');
      for (const name of excluded) assert.equal(fs.readFileSync(path.join(tmp, name), 'utf8'), source);
      assert.match(run('--health-check'), /\[DONE\].*Text Kind and Size to Variant \(text-variant\)/);
      const nestedPreview = execFileSync(process.execPath,
        [cli, '--cwd', nested, '--only', 'text-variant', '--dry-run'], { encoding: 'utf8', env: scanEnv });
      assert.match(nestedPreview, /1 eligible/);
      const ceilingEnv = { ...scanEnv, GIT_CEILING_DIRECTORIES: fs.realpathSync(nested) };
      const ignoredDirectory = path.join(nested, 'ignored');
      execFileSync(process.execPath,
        [cli, '--cwd', ignoredDirectory, '--only', 'text-variant', '--yes'], { encoding: 'utf8', env: ceilingEnv });
      assert.equal(fs.readFileSync(path.join(ignoredDirectory, 'Generated.vue'), 'utf8'), source);
      assert.match(execFileSync(process.execPath,
        [cli, '--cwd', ignoredDirectory, '--health-check'], { encoding: 'utf8', env: ceilingEnv }), /No scannable files found/);
      const refusalConfig = path.join(tmp, 'refusal.gitconfig');
      fs.writeFileSync(refusalConfig, '[safe]\n  directory =\n');
      const refusedGit = { ...gitEnv, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1',
        GIT_CONFIG_GLOBAL: refusalConfig, GIT_CONFIG_NOSYSTEM: '1' };
      const stage = path.resolve(path.dirname(cli), '../dialtone_migrate_text_variant/index.mjs');
      for (const [script, flag] of [[cli, '--health-check'], [stage, '--yes']]) {
        assert.throws(() => execFileSync(process.execPath, [script, '--cwd', tmp, flag],
          { encoding: 'utf8', env: refusedGit, stdio: ['ignore', 'pipe', 'pipe'] }), /dubious ownership/);
      }
      for (const name of excluded) assert.equal(fs.readFileSync(path.join(tmp, name), 'utf8'), source);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

});
