/**
 * color-stops and stack-gap-to-spacing change values that exist on both the old
 * and the new scale, so nothing converts without --from-9.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, 'index.mjs');
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
const BOTH = 'color-stops,stack-gap-to-spacing';
const HEADER = '# dialtone-migrate --from-9\n';

// Fixtures need more than three line breaks, or they read as minified.
const vue = (...lines) => ['<template>', '  <div>', ...lines.map(line => `    ${line}`), '  </div>', '</template>', ''].join('\n');
const css = value => `.a {\n  color: var(--dt-color-${value});\n}\n\n`;
const OLD = {
  'a.vue': vue('<dt-stack gap="625" />', '<dt-stack :gap="\'400\'" class="d-stack--md-gap-100" />', '<DtDescriptionList v-bind:gap=\'200\' />'),
  'a.css': css('purple-350') + css('purple-400'),
};
const CONVERTED = {
  'a.vue': vue('<dt-stack gap="525" />', '<dt-stack :gap="\'100\'" class="d-stack--md-gap-1" />', '<DtDescriptionList v-bind:gap=\'25\' />'),
  'a.css': css('purple-500') + css('purple-600'),
};
const SHARED = { 'a.vue': vue('<dt-stack gap="400" />'), 'a.css': css('purple-400') };

function project (t, files, { git = true } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-scale-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  if (git) execFileSync('git', ['init', '--quiet', dir], { env });
  write(dir, files);
  return dir;
}

function write (dir, files) {
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
}

const contents = (dir, files) => Object.fromEntries(Object.keys(files).map(name => [name, fs.readFileSync(path.join(dir, name), 'utf8')]));
const record = (dir, id) => {
  const file = path.join(dir, '.dialtone-migrations', id);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
};

function run (cwd, ...flags) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [cli, '--cwd', cwd, ...flags], { encoding: 'utf8', env, input: '' });
  return { status, out: stdout + stderr };
}
const migrate = (cwd, ...flags) => run(cwd, '--only', BOTH, '--yes', ...flags);

// What neither scale migration may ever say about itself.
const CLAIMS = /✓|DONE|complete|Already converted|Nothing to convert|\bclean\b/;
// The health check's lines for the two, without the other migrations' rows.
const scaleRows = out => out.split('\n\n').filter(block => /\((color-stops|stack-gap-to-spacing)\)/.test(block)).join('\n');

// Says yes to each prompt in turn, running `before` ahead of the last answer.
function answerAfter (args, questions, before) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, { env });
    const waiting = [questions].flat();
    let out = '';
    const read = data => {
      out += data;
      if (!waiting.length || !waiting[0].test(out)) return;
      waiting.shift();
      if (!waiting.length) before();
      child.stdin.write('y\n');
      if (!waiting.length) child.stdin.end();
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('close', status => resolve({ status, out }));
  });
}

describe('without --from-9', () => {
  it('changes no byte, records nothing and reports the old-only values with the command', (t) => {
    const dir = project(t, OLD);
    const { status, out } = migrate(dir);
    assert.equal(status, 0);
    assert.deepEqual(contents(dir, OLD), OLD);
    assert.equal(fs.existsSync(path.join(dir, '.dialtone-migrations')), false);
    assert.match(out, /Found 2 values only the old scale has/);
    assert.match(out, /a\.vue:3 {2}gap="625"/);
    assert.match(out, /a\.css:2 {2}var\(--dt-color-purple-350\)/);
    assert.match(out, /4 more exist on both scales/);
    const command = /npx --package @dialpad\/dialtone-css@[\d.]+ dialtone-migrate .*/.source;
    assert.match(out, new RegExp(`${command}--only ${BOTH} --yes --from-9\n`));
  });

  it('says one line for shared values only, and nothing for a clean app', (t) => {
    const { out } = migrate(project(t, SHARED));
    assert.match(out, /Left 2 values that exist on both scales/);
    assert.doesNotMatch(out, /only the old scale has/);
    assert.doesNotMatch(migrate(project(t, { 'a.vue': vue('<p>Hi</p>') })).out, /both scales|Dialtone 9/);
  });
});

describe('--from-9', () => {
  it('converts an old app once and records the folder', (t) => {
    const dir = project(t, OLD);
    assert.equal(migrate(dir, '--from-9').status, 0);
    assert.deepEqual(contents(dir, OLD), CONVERTED);
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 .\n');
    assert.equal(record(dir, 'stack-gap-to-spacing'), HEADER + 'from-9 .\n');

    migrate(dir, '--from-9');
    assert.deepEqual(contents(dir, OLD), CONVERTED);
  });

  it('changes only Dialtone\'s own gap, and lists bindings instead of converting them', (t) => {
    const untouched = vue(
      '<my-grid gap="400" />',
      '<dt-text-list gap="400" />',
      '<div data-gap="25" @gap="625" />',
      '<docs-demo code=\'<dt-stack gap="400" />\' />',
      '<dt-stack :gap="{ md: \'400\' }" />',
      '<div class="card-stack--gap-400 d-stack--md-gap-400-custom d-stack--gap-25-wide" />',
    );
    const dir = project(t, { 'a.vue': untouched });
    const { status, out } = migrate(dir, '--from-9');
    // A longer class name that holds gap-25 isn't a sign of the new scale either.
    assert.equal(status, 0);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), untouched);
    assert.match(out, /by hand[\s\S]*a\.vue:7 {2}:gap="\{ md: '400' \}"/);
  });

  it('keeps reporting a binding after the folder is recorded', (t) => {
    const dir = project(t, { 'a.vue': vue('<dt-stack gap="400" />', '<dt-stack :gap="big ? \'500\' : \'400\'" />') });
    migrate(dir, '--from-9');
    assert.match(migrate(dir).out, /by hand[\s\S]*a\.vue:4/);
  });

  for (const [name, newOnly] of [['static', '<dt-stack gap="25" />'], ['bound', '<dt-stack :gap="{ md: \'25\' }" />'], ['class', '<div class="d-stack--gap-25" />']]) {
    it(`refuses both scales when a ${name} gap is new-only`, (t) => {
      const files = { ...SHARED, 'b.vue': vue(newOnly) };
      const dir = project(t, files);
      const { status, out } = migrate(dir, '--from-9');
      assert.equal(status, 1);
      assert.match(out, /--from-9 changed no stack gaps[\s\S]*b\.vue:3/);
      assert.match(out, /--from-9 changed no colors[\s\S]*stack gaps/);
      assert.deepEqual(contents(dir, files), files);
      assert.equal(record(dir, 'stack-gap-to-spacing'), null);
      const health = run(dir, '--health-check', '--from-9').out;
      assert.match(health, /--from-9 changed no stack gaps/);
      assert.match(health, /--from-9 changed no colors/);
    });
  }

  it('refuses the colors for a new-only gap in a run that leaves stack gaps out', (t) => {
    const files = { ...SHARED, 'b.vue': vue('<dt-stack gap="25" />') };
    const dir = project(t, files);
    const { status, out } = run(dir, '--all', '--yes', '--from-9');
    assert.equal(status, 1);
    assert.match(out, /--from-9 changed no colors[\s\S]*b\.vue:3[\s\S]*already converted, --only color-stops/);
    assert.deepEqual(contents(dir, files), files);
  });

  for (const file of ['b.css', 'b.scss']) {
    it(`refuses the gaps for a new-only gap class in ${file}`, (t) => {
      const files = { ...SHARED, [file]: '.d-stack--gap-25 {\n  margin: 0;\n}\n\n' };
      const dir = project(t, files);
      const { status, out } = run(dir, '--only', 'stack-gap-to-spacing', '--yes', '--from-9');
      assert.equal(status, 1);
      assert.match(out, /--from-9 changed no stack gaps/);
      assert.deepEqual(contents(dir, files), files);
    });
  }

  it('doesn\'t take the app\'s own class names for new-only stops', (t) => {
    const files = { 'a.vue': vue('<div class="d-bgc-red-800-custom legacy-d-bgc-red-800" />'), 'a.css': css('purple-350') };
    const dir = project(t, files);
    assert.equal(run(dir, '--only', 'color-stops', '--yes', '--from-9').status, 0);
    assert.deepEqual(contents(dir, files), { ...files, 'a.css': css('purple-500') });
  });

  it('lists the old-only colors the rewrite doesn\'t match', (t) => {
    const files = { 'a.css': ':root {\n  --dt-color-gold-350: #000;\n  a: var( --dt-color-purple-350 );\n  b: var(--dt-color-red-350, #000);\n}\n' };
    const dir = project(t, files);
    const { out } = run(dir, '--only', 'color-stops', '--yes', '--from-9');
    assert.match(out, /3 color value\(s\) to convert by hand[\s\S]*a\.css:2[\s\S]*a\.css:3[\s\S]*a\.css:4/);
    assert.deepEqual(contents(dir, files), files);
  });

  it('converts the gaps after the colors, though new-only colors are there by then', (t) => {
    const dir = project(t, SHARED);
    run(dir, '--only', 'color-stops', '--yes', '--from-9');
    write(dir, { 'b.css': css('red-800') });
    assert.equal(migrate(dir, '--from-9').status, 0);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), vue('<dt-stack gap="100" />'));
  });

  it('refuses the colors for a new-only stop in a short file', (t) => {
    const files = { 'a.css': css('red-500'), 'b.css': 'a{color:var(--dt-color-red-800)}' };
    const dir = project(t, files);
    assert.equal(migrate(dir, '--from-9').status, 1);
    assert.deepEqual(contents(dir, files), files);
  });

  it('records a folder with nothing to convert, so gaps flex-to-stack writes are not converted', (t) => {
    const dir = project(t, { 'a.vue': vue('<div class="d-d-flex d-g8">x</div>') });
    const flags = ['--only', 'stack-gap-to-spacing,flex-to-stack', '--yes', '--no-import', '--from-9'];
    run(dir, ...flags);
    run(dir, ...flags);
    assert.match(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), /<dt-stack [^>]*gap="100"/);
  });

  for (const [name, file, content] of [
    ['a var() with a fallback', 'b.css', '.b {\n  color: var(--dt-color-red-800, currentColor);\n}\n\n'],
    ['a channel variable', 'b.css', '.b {\n  color: var(--dt-color-red-800-hsl);\n}\n\n'],
    ['a divider class', 'b.vue', vue('<div class="d-divide-red-800"></div>')],
    ['a property definition', 'b.css', ':root {\n  --dt-color-red-800: #000;\n}\n\n'],
    ['an SCSS file', 'b.scss', '.b {\n  color: var(--dt-color-red-800);\n}\n\n'],
  ]) {
    it(`refuses the colors for a new-only stop in ${name}`, (t) => {
      const files = { 'a.css': css('purple-400'), [file]: content };
      const dir = project(t, files);
      assert.equal(run(dir, '--only', 'color-stops', '--yes', '--from-9').status, 1);
      assert.deepEqual(contents(dir, files), files);
    });
  }

  it('records the folder under its name on disk, however --cwd is typed', (t) => {
    const dir = project(t, { 'app/a.css': css('purple-400') });
    if (!fs.existsSync(path.join(dir, 'APP'))) return t.skip('case-sensitive filesystem');
    run(path.join(dir, 'APP'), '--only', 'color-stops', '--yes', '--from-9');
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 app\n');
  });

  it('converts one package at a time, refusing a root run beside a new one', (t) => {
    const dir = project(t, { 'app/a.css': css('purple-400'), 'app-v2/a.css': css('red-800') });
    const only = ['--only', 'color-stops', '--yes', '--from-9'];
    assert.equal(run(dir, ...only).status, 1);
    assert.equal(run(path.join(dir, 'app'), ...only).status, 0);
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 app\n');
    write(dir, { 'app-v2/a.css': css('purple-400') });
    assert.equal(run(path.join(dir, 'app-v2'), ...only).status, 0);
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 app\nfrom-9 app-v2\n');
    assert.equal(fs.readFileSync(path.join(dir, 'app/a.css'), 'utf8'), css('purple-600'));
  });

  it('reads today\'s empty marker as the whole repo converted', (t) => {
    const dir = project(t, { 'app/a.css': css('purple-400'), '.dialtone-migrations/color-stops': '' });
    const { out } = run(path.join(dir, 'app'), '--only', 'color-stops', '--yes', '--from-9');
    assert.match(out, /Left 1 value\(s\) that exist on both scales[\s\S]*delete \.dialtone-migrations\/color-stops/);
    assert.equal(fs.readFileSync(path.join(dir, 'app/a.css'), 'utf8'), css('purple-400'));
  });

  it('leaves a started line when a write fails, and refuses until it is removed', { skip: process.getuid?.() === 0 }, (t) => {
    const files = { 'a.css': css('purple-400'), 'b.css': css('purple-400') };
    const dir = project(t, files);
    fs.chmodSync(path.join(dir, 'b.css'), 0o444);
    assert.equal(migrate(dir, '--from-9').status, 1);
    assert.match(record(dir, 'color-stops'), /^started \.$/m);
    fs.chmodSync(path.join(dir, 'b.css'), 0o644);
    write(dir, files);

    const plain = migrate(dir);
    assert.match(plain.out, /remove the `started \.` line/);
    assert.doesNotMatch(plain.out, /add --from-9|--yes --from-9/);
    const refused = migrate(dir, '--from-9');
    assert.equal(refused.status, 1);
    assert.deepEqual(contents(dir, files), files);
    assert.match(run(dir, '--health-check').out, /\[PENDING\].*\(color-stops\)/);

    // Do only what the message says: remove that line.
    const file = path.join(dir, '.dialtone-migrations/color-stops');
    fs.writeFileSync(file, record(dir, 'color-stops').replace('started .\n', ''));
    assert.equal(migrate(dir, '--from-9').status, 0);
    assert.deepEqual(contents(dir, files), { 'a.css': css('purple-600'), 'b.css': css('purple-600') });
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 .\n');
  });

  it('refuses outside a git repository', (t) => {
    const dir = project(t, SHARED, { git: false });
    const { status, out } = migrate(dir, '--from-9');
    assert.equal(status, 1);
    assert.match(out, /git repository/);
    assert.deepEqual(contents(dir, SHARED), SHARED);
  });

  it('rejects other --from spellings before changing anything', (t) => {
    const dir = project(t, SHARED);
    for (const flag of ['--from9', '--from-8', '--from-9=true']) {
      const { status, out } = migrate(dir, flag);
      assert.equal(status, 1, flag);
      assert.match(out, /Unknown option/, flag);
    }
    assert.deepEqual(contents(dir, SHARED), SHARED);
  });
});

describe('after a folder is recorded', () => {
  it('reports old-only values again when the run was undone, and converts once its line is removed', (t) => {
    const dir = project(t, OLD);
    migrate(dir, '--from-9');
    write(dir, OLD);

    const { out } = migrate(dir);
    assert.match(out, /a\.vue:3 {2}gap="625"/);
    assert.match(out, /If you undid that run, remove the `from-9 \.` line/);
    assert.match(run(dir, '--health-check').out, /\[PENDING\].*\(color-stops\)/);
    assert.deepEqual(contents(dir, OLD), OLD);

    for (const id of ['color-stops', 'stack-gap-to-spacing']) {
      fs.writeFileSync(path.join(dir, '.dialtone-migrations', id), record(dir, id).replace('from-9 .\n', ''));
    }
    assert.equal(migrate(dir, '--from-9').status, 0);
    assert.deepEqual(contents(dir, OLD), CONVERTED);
  });

  it('keeps listing a short file it left', (t) => {
    const short = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`s${i}.css`, 'a{color:var(--dt-color-red-500)}']));
    const dir = project(t, short);
    migrate(dir, '--from-9');
    assert.match(migrate(dir).out, /minified[\s\S]*and 1 more/);
    assert.match(run(dir, '--health-check').out, /minified/);
  });

  it('keeps a record line another run added while this one was waiting', async (t) => {
    const dir = project(t, { 'app/a.css': css('purple-400') });
    const { applyScalePlan, planScale } = await import('./scale_plan.mjs');
    const plan = planScale('color', { cwd: path.join(dir, 'app'), files: [path.join(dir, 'app/a.css')], from9: true });
    write(dir, { '.dialtone-migrations/color-stops': 'from-9 other\n' });
    applyScalePlan(plan);
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 other\nfrom-9 app\n');
  });

  it('records gaps as new-scale when a plain run has flex-to-stack write them', (t) => {
    const dir = project(t, { 'a.vue': vue('<div class="d-d-flex d-g8">x</div>') });
    const flags = ['--only', 'stack-gap-to-spacing,flex-to-stack', '--yes', '--no-import'];
    run(dir, ...flags);
    run(dir, ...flags, '--from-9');
    assert.match(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), /<dt-stack [^>]*gap="100"/);
  });

  it('records them too when flex-to-stack fails after writing a file', { skip: process.getuid?.() === 0 }, (t) => {
    const flex = vue('<div class="d-d-flex d-g8">x</div>');
    const dir = project(t, { 'a.vue': flex, 'b.vue': flex });
    fs.chmodSync(path.join(dir, 'b.vue'), 0o444);
    assert.equal(run(dir, '--only', 'flex-to-stack', '--yes', '--no-import').status, 1);
    fs.chmodSync(path.join(dir, 'b.vue'), 0o644);
    run(dir, '--only', 'stack-gap-to-spacing', '--yes', '--from-9');
    assert.match(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), /<dt-stack [^>]*gap="100"/);
  });
});

describe('refusals and messages', () => {
  it('refuses a scale when a file can\'t be read', { skip: process.getuid?.() === 0 }, (t) => {
    const files = { 'a.css': css('purple-400'), 'b.css': css('red-800') };
    const dir = project(t, files);
    fs.chmodSync(path.join(dir, 'b.css'), 0o000);
    const { status, out } = run(dir, '--only', 'color-stops', '--yes', '--from-9');
    fs.chmodSync(path.join(dir, 'b.css'), 0o644);
    assert.equal(status, 1);
    assert.match(out, /couldn't read[\s\S]*b\.css/);
    assert.deepEqual(contents(dir, files), files);
  });

  it('judges one scale alone with --only', (t) => {
    const files = { ...SHARED, 'b.vue': vue('<dt-stack gap="25" />') };
    const dir = project(t, files);
    assert.equal(run(dir, '--only', 'color-stops', '--yes', '--from-9').status, 0);
    assert.deepEqual(contents(dir, files), { ...files, 'a.css': css('purple-600') });
  });

  it('counts a refusal as pending in health', (t) => {
    const dir = project(t, { 'a.vue': vue('<dt-stack gap="25" />') });
    assert.match(run(dir, '--health-check', '--from-9').out, /\[PENDING\].*\(stack-gap-to-spacing\)/);
  });

  it('lists an unquoted bound gap without taking it as evidence', (t) => {
    const files = { 'a.vue': vue('<dt-stack :gap="wide ? 25 : 200" />', '<dt-stack gap="400" />') };
    const dir = project(t, files);
    const { status, out } = migrate(dir, '--from-9');
    assert.equal(status, 0);
    assert.match(out, /by hand[\s\S]*a\.vue:3/);
  });

  it('names this version in printed commands, with the person\'s own arguments', (t) => {
    const { version } = JSON.parse(fs.readFileSync(path.join(here, '../../../../package.json'), 'utf8'));
    const command = `npx --package @dialpad/dialtone-css@${version} dialtone-migrate`;
    const dir = project(t, { 'a.vue': vue('<dt-stack gap="625" />', '<div class="d-d-flex d-g8">x</div>') });
    const { out } = run(dir, '--only', 'stack-gap-to-spacing,flex-to-stack', '--yes', '--package', '@x/y');
    assert.ok(out.includes(`${command} --cwd ${dir} --only stack-gap-to-spacing,flex-to-stack --yes --package @x/y --from-9`), out);
    assert.ok(out.includes(`${command} --cwd ${dir} --yes --package @x/y --only flex-to-stack`), out);
  });
});

describe('health check and dry run', () => {
  it('count shared values in bound gaps, and hold flex-to-stack for them', (t) => {
    const files = { 'a.vue': vue('<dt-stack :gap="big ? \'500\' : \'400\'" />', '<div class="d-d-flex d-g8">x</div>') };
    const dir = project(t, files);
    assert.match(run(dir, '--health-check').out, /\[KEPT\].*\(stack-gap-to-spacing\)/);
    const { out } = run(dir, '--only', 'stack-gap-to-spacing,flex-to-stack', '--yes', '--no-import');
    assert.match(out, /Skipped Flex to DtStack/);
    assert.match(out, /Left 2 values that exist on both scales/);
    assert.deepEqual(contents(dir, files), files);
  });

  it('name a tag the run could not read', (t) => {
    const dir = project(t, { 'a.vue': vue('<dt-stack :foo="a<b" gap="400" =x />', '<dt-stack gap="400" ') });
    assert.match(run(dir, '--health-check').out, /a\.vue: Left <dt-stack> unchanged/);
    migrate(dir, '--from-9');
    assert.match(run(dir, '--health-check').out, /a\.vue: Left <dt-stack> unchanged/);
  });

  it('agree with the run', (t) => {
    const dir = project(t, SHARED);
    const plain = run(dir, '--health-check').out;
    assert.match(plain, /\[KEPT\].*\(color-stops\)/);
    assert.match(plain, /\[KEPT\].*\(stack-gap-to-spacing\)/);
    assert.match(run(dir, '--health-check', '--from-9').out, /\[PENDING\].*\(color-stops\)/);
    assert.match(migrate(dir, '--from-9', '--dry-run').out, /1 file\(s\) queued[\s\S]*1 file\(s\) queued/);
    assert.deepEqual(contents(dir, SHARED), SHARED);
    assert.equal(record(dir, 'color-stops'), null);
    assert.match(run(project(t, OLD), '--health-check').out, /\[PENDING\].*\(color-stops\)/);
  });
});

describe('order and dependents', () => {
  const flex = vue('<div class="d-d-flex d-ai-center">x</div>', '<dt-stack gap="400" />');
  const only = ['--only', 'base-to-semantic,flex-to-stack,stack-gap-to-spacing,color-stops', '--yes'];

  it('runs the scale migrations first and skips a dependent of values left', (t) => {
    const files = { 'a.vue': flex, 'a.css': css('purple-400') };
    const dir = project(t, files);
    const { out } = run(dir, ...only);
    assert.match(out, /\[1\/4\] (Color Stops|Stack Gap)[\s\S]*\[2\/4\] (Color Stops|Stack Gap)/);
    assert.match(out, /Skipped Base to Semantic[\s\S]*--only base-to-semantic/);
    assert.match(out, /Skipped Flex to DtStack[\s\S]*--only flex-to-stack/);
    assert.deepEqual(contents(dir, files), files);
    assert.doesNotMatch(run(dir, ...only, '--dry-run').out, /Configuration: base-to-semantic/);
  });

  for (const [dependent, file, content] of [
    ['Flex to DtStack', 'b.scss', '.d-stack--gap-625 {\n  margin: 0;\n}\n\n'],
    ['Base to Semantic', 'b.scss', css('purple-350')],
  ]) {
    it(`skips ${dependent} while a stylesheet it doesn't rewrite holds old-only values`, (t) => {
      const files = { 'a.vue': vue('<div class="d-d-flex d-ai-center">x</div>'), [file]: content };
      for (const flags of [[], ['--from-9']]) {
        const { out } = run(project(t, files), ...only, ...flags);
        assert.match(out, new RegExp(`Skipped ${dependent}`));
      }
    });
  }

  it('skips the dependents in a dry run that would convert but still leave old values', (t) => {
    const dir = project(t, {
      'a.vue': vue('<div class="d-d-flex d-ai-center">x</div>', '<dt-stack gap="400" />'),
      'b.scss': '.d-stack--gap-625 {\n  margin: 0;\n}\n\n',
    });
    const { out } = run(dir, '--only', 'stack-gap-to-spacing,flex-to-stack', '--yes', '--from-9', '--dry-run');
    assert.match(out, /1 file\(s\) queued/);
    assert.match(out, /Skipped Flex to DtStack/);
  });

  it('runs the dependents when such a stylesheet holds only values on both scales', (t) => {
    const files = { 'a.vue': flex, 'b.scss': css('purple-400') + '.d-stack--gap-400 {\n  margin: 0;\n}\n\n' };
    const { out } = run(project(t, files), ...only, '--from-9');
    assert.doesNotMatch(out, /Skipped (Base to Semantic|Flex to DtStack)/);
  });

  it('runs the dependents once the values are converted', (t) => {
    const { out } = run(project(t, { 'a.vue': flex, 'a.css': css('purple-400') }), ...only, '--from-9');
    assert.doesNotMatch(out, /Skipped (Base to Semantic|Flex to DtStack)/);
  });
});

describe('dialtone-merge-migrate', () => {
  const git = (dir, ...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=f@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, env, encoding: 'utf8' });
  const commit = (dir, files) => {
    write(dir, files);
    git(dir, 'add', ...Object.keys(files));
    git(dir, 'commit', '--quiet', '-m', 'change');
  };
  // The CLI around this needs optional peer dependencies, which CI doesn't install here.
  const merge = (dir, from9, id = 'stack-gap-to-spacing') => spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import { runMergeMigration } from ${JSON.stringify(path.join(here, '../dialtone_merge_migrate/merge-migrate.mjs'))};
    import config from ${JSON.stringify(path.join(here, `../dialtone_migration_helper/configs/${id}.mjs`))};
    await runMergeMigration({ cwd: ${JSON.stringify(dir)}, sourceBranch: 'other', force: true, from9: ${from9},
      config, configLabel: '${id}' });
  `], { encoding: 'utf8', env });

  it('needs --from-9, and then converts only Dialtone\'s own gap in the safe files', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'branch', 'other');
    git(dir, 'checkout', '--quiet', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />', '<my-grid gap="400" />') };
    commit(dir, added);
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue');

    assert.equal(merge(dir, false).status, 1);
    assert.deepEqual(contents(dir, added), added);
    const first = merge(dir, true);
    assert.equal(first.status, 0);
    assert.match(first.stdout, /Converted 1 value\(s\) in 1 file\(s\)/);
    assert.doesNotMatch(first.stdout, CLAIMS);
    const converted = { 'a.vue': vue('<dt-stack gap="100" />', '<my-grid gap="400" />') };
    assert.deepEqual(contents(dir, added), converted);

    const again = merge(dir, true);
    assert.equal(again.status, 0);
    assert.match(again.stdout, /a\.vue[\s\S]*by hand/);
    assert.doesNotMatch(again.stdout, CLAIMS);
    assert.deepEqual(contents(dir, added), converted);
  });

  it('does not call an overlap clean, and asks for a look at its bindings', (t) => {
    const dir = project(t, {});
    commit(dir, { 'a.vue': vue('<p>Hi</p>') });
    git(dir, 'branch', 'other');
    git(dir, 'checkout', '--quiet', 'other');
    commit(dir, { 'a.vue': vue('<dt-stack :gap="{ md: \'625\' }" />') });
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    commit(dir, { 'a.vue': vue('<p>Hello</p>') });

    const { stdout } = merge(dir, true);
    assert.match(stdout, /No changed lines found[\s\S]*bindings by hand/);
    assert.doesNotMatch(stdout, CLAIMS);
  });

  it('writes nothing when a file changes while the prompt is open', async (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    commit(dir, { 'a.vue': vue('<dt-stack gap="400" />') });
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue');
    const edited = vue('<dt-stack gap="400" />', '<p>new</p>');

    const script = `
      import { runMergeMigration } from ${JSON.stringify(path.join(here, '../dialtone_merge_migrate/merge-migrate.mjs'))};
      import config from ${JSON.stringify(path.join(here, '../dialtone_migration_helper/configs/stack-gap-to-spacing.mjs'))};
      await runMergeMigration({ cwd: ${JSON.stringify(dir)}, sourceBranch: 'other', from9: true,
        config, configLabel: 'stack-gap-to-spacing' });
    `;
    const { status, out } = await answerAfter(['--input-type=module', '--eval', script], /Proceed with/,
      () => write(dir, { 'a.vue': edited }));
    assert.equal(status, 1);
    assert.match(out, /changed since[\s\S]*Run again[\s\S]*a\.vue/);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), edited);
  });

  it('refuses a scale when the other has a new-only value in the files it may rewrite', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />'), 'a.css': css('red-800') };
    commit(dir, added);
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue', 'a.css');

    const { status, stdout } = merge(dir, true);
    assert.equal(status, 1);
    assert.match(stdout, /--from-9 changed no stack gaps[\s\S]*colors[\s\S]*a\.css:2/);
    assert.doesNotMatch(stdout, /--only/);
    assert.deepEqual(contents(dir, added), added);
  });

  it('refuses for a new-only color on the source branch, though that file\'s colors have changed since', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />'), 'a.css': css('red-800') };
    commit(dir, added);
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue', 'a.css');
    write(dir, { 'a.css': css('red-950') });

    const { status, stdout } = merge(dir, true);
    assert.equal(status, 1);
    assert.match(stdout, /--from-9 changed no stack gaps[\s\S]*other:a\.css:2/);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), added['a.vue']);
  });

  it('refuses for a new-only gap on the source branch, though that file\'s gap has changed since', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />'), 'b.vue': vue('<dt-stack gap="25" />') };
    commit(dir, added);
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue', 'b.vue');
    write(dir, { 'b.vue': vue('<dt-stack gap="75" />') });

    const { status, stdout } = merge(dir, true);
    assert.equal(status, 1);
    assert.match(stdout, /--from-9 changed no stack gaps[\s\S]*other:b\.vue:3/);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), added['a.vue']);
  });

  it('converts the gaps after the colors of the same merge, though new-only colors are there by then', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    commit(dir, { 'a.vue': vue('<dt-stack gap="400" />'), 'a.css': css('red-600') });
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue', 'a.css');

    assert.equal(merge(dir, true, 'color-stops').status, 0);
    assert.equal(merge(dir, true).status, 0);
    // A second run of either converts nothing, and doesn't refuse.
    assert.equal(merge(dir, true, 'color-stops').status, 0);
    assert.equal(merge(dir, true).status, 0);
    assert.deepEqual(contents(dir, { 'a.vue': 0, 'a.css': 0 }), { 'a.vue': vue('<dt-stack gap="100" />'), 'a.css': css('red-800') });
  });

  it('doesn\'t refuse for new-scale values the source branch records as converted', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />'), 'a.css': css('red-800') };
    commit(dir, { ...added, '.dialtone-migrations/color-stops': 'from-9 .\n' });
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue', 'a.css');
    assert.equal(merge(dir, true).status, 0);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), vue('<dt-stack gap="100" />'));
  });

  it('leaves files the source branch records as converted', (t) => {
    const dir = project(t, {});
    commit(dir, { 'base.txt': 'x' });
    git(dir, 'checkout', '--quiet', '-b', 'other');
    const added = { 'a.vue': vue('<dt-stack gap="400" />') };
    commit(dir, { ...added, '.dialtone-migrations/stack-gap-to-spacing': 'from-9 .\n' });
    git(dir, 'checkout', '--quiet', '-b', 'mine', 'other~1');
    git(dir, 'checkout', 'other', '--', 'a.vue');
    assert.match(merge(dir, true).stdout, /records[\s\S]*converted/);
    assert.deepEqual(contents(dir, added), added);
  });
});

describe('what a run claims', () => {
  const both = (dir, ...flags) => [migrate(dir, ...flags).out, scaleRows(run(dir, '--health-check').out)];

  it('counts what it converted and lists what it left, without calling anything done', (t) => {
    const files = { ...OLD, 's.css': 'a{color:var(--dt-color-red-500)}', 'b.vue': vue('<dt-stack :gap="{ md: \'400\' }" />') };
    const dir = project(t, files);
    const [out, health] = both(dir, '--from-9');
    assert.match(out, /Converted 2 value\(s\) in 1 file\(s\)[\s\S]*minified[\s\S]*s\.css/);
    assert.match(out, /Converted 4 value\(s\) in 1 file\(s\)[\s\S]*by hand[\s\S]*b\.vue:3/);
    for (const text of [out, health, ...both(dir, '--from-9')]) assert.doesNotMatch(text, CLAIMS);
    assert.equal(fs.readFileSync(path.join(dir, 's.css'), 'utf8'), files['s.css']);
  });

  it('says how many values a noted folder holds and how to undo the note, without converting them', (t) => {
    const dir = project(t, SHARED);
    migrate(dir, '--from-9');
    const after = contents(dir, SHARED);
    for (const flags of [[], ['--from-9']]) {
      const [out, health] = both(dir, ...flags);
      for (const id of ['color-stops', 'stack-gap-to-spacing']) {
        assert.match(out, new RegExp(`Left 1 value\\(s\\) that exist on both scales.*\\.dialtone-migrations/${id}[\\s\\S]*remove the \`from-9 \\.\` line`));
      }
      assert.doesNotMatch(out, /No old values found/);
      assert.doesNotMatch(out, CLAIMS);
      assert.match(health, /\[KEPT\].*\(color-stops\)/);
    }
    assert.deepEqual(contents(dir, SHARED), after);
  });

  it('says no old values were found only when there were none', (t) => {
    const clean = project(t, { 'a.vue': vue('<p>Hi</p>') });
    const [out, health] = both(clean, '--from-9');
    assert.match(out, /No old values found/);
    assert.match(health, /No old values found/);
    assert.doesNotMatch(out + health, CLAIMS);

    const dir = project(t, { 'a.scss': css('purple-350') });
    const scss = run(dir, '--only', 'color-stops', '--yes', '--from-9').out;
    const colorRow = run(dir, '--health-check').out.split('\n\n').find(block => block.includes('(color-stops)'));
    assert.match(scss, /doesn't rewrite[\s\S]*a\.scss:2/);
    assert.match(colorRow, /\[LISTED\]/);
    assert.doesNotMatch(scss + colorRow, /No old values found/);
  });

  it('does not call every required migration complete on the strength of color stops', (t) => {
    const { out } = run(project(t, { 'a.vue': vue('<p>Hi</p>') }), '--health-check');
    assert.match(out, /All other required migrations are complete/);
    assert.doesNotMatch(out, /All required migrations are complete/);
  });

  for (const [name, files] of [
    ['a short file', { 'b.css': 'a{color:var(--dt-color-red-500)}', 'b.vue': '<dt-stack gap="400" />' }],
    ['a binding', { 'b.vue': vue('<dt-stack :gap="wide ? 400 : 200" />'), 'b.css': 'a {\n  b: var( --dt-color-purple-350 );\n}\n\n' }],
  ]) {
    it(`skips the dependents when ${name} still holds old values after --from-9`, (t) => {
      const dir = project(t, { 'a.vue': vue('<div class="d-d-flex d-ai-center">x</div>'), ...files });
      const { out } = run(dir, '--only', 'base-to-semantic,flex-to-stack,stack-gap-to-spacing,color-stops', '--yes', '--from-9');
      assert.match(out, /Skipped Base to Semantic/);
      assert.match(out, /Skipped Flex to DtStack/);
    });
  }

  it('replaces a record instead of rewriting it in place', (t) => {
    const dir = project(t, { 'a.css': css('purple-400'), '.dialtone-migrations/color-stops': 'from-9 other\n' });
    const file = path.join(dir, '.dialtone-migrations/color-stops');
    fs.linkSync(file, path.join(dir, 'kept'));
    run(dir, '--only', 'color-stops', '--yes', '--from-9');
    assert.equal(fs.readFileSync(path.join(dir, 'kept'), 'utf8'), 'from-9 other\n');
    assert.equal(record(dir, 'color-stops'), HEADER + 'from-9 other\nfrom-9 .\n');
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['color-stops']);
  });

  it('writes nothing when a file changes while the prompt is open', async (t) => {
    const dir = project(t, { 'a.css': css('purple-400'), 'b.css': css('purple-400') });
    const edited = css('red-800');
    // The first answer is to the run's own "Proceed?"; the edit lands at the migration's prompt.
    const { status, out } = await answerAfter([cli, '--cwd', dir, '--only', 'color-stops', '--from-9'],
      [/Proceed\?/, /Apply changes/], () => write(dir, { 'b.css': edited }));
    assert.equal(status, 1);
    assert.match(out, /changed since[\s\S]*Run again[\s\S]*b\.css/);
    assert.deepEqual(contents(dir, { 'a.css': 0, 'b.css': 0 }), { 'a.css': css('purple-400'), 'b.css': edited });
    assert.equal(record(dir, 'color-stops'), null);
  });

  it('does not say an earlier run converted a short file it only noted', (t) => {
    const dir = project(t, { 'b.vue': '<dt-stack gap="400" />' });
    const flags = ['--only', 'stack-gap-to-spacing', '--yes', '--from-9'];
    run(dir, ...flags);
    const { out } = run(dir, ...flags);
    assert.match(out, /lists this folder as already covered by an earlier run[\s\S]*remove the `from-9 \.` line/);
    assert.doesNotMatch(out, /converted them/);
  });

  it('counts a shared color stop the rewrite misses, and lists it under --from-9', (t) => {
    const files = { 'a.css': css('purple-400, #000') };
    const dir = project(t, files);
    const flags = ['--only', 'color-stops', '--yes'];
    assert.match(run(dir, ...flags).out, /Left 1 values that exist on both scales/);
    assert.match(scaleRows(run(dir, '--health-check').out), /\[KEPT\].*\(color-stops\)/);
    const first = run(dir, ...flags, '--from-9').out;
    assert.match(first, /Converted 0 value[\s\S]*by hand[\s\S]*a\.css:2/);
    const second = run(dir, ...flags, '--from-9').out;
    assert.match(second, /Left 1 value\(s\) that exist on both scales/);
    assert.doesNotMatch(first + second, /No old values found/);
    assert.deepEqual(contents(dir, files), files);
  });

  it('ends the run when a file changes while the prompt is open', async (t) => {
    const both = (color, gap) => vue(`<div class="d-bgc-${color}" />`, `<dt-stack gap="${gap}" />`);
    const dir = project(t, { 'a.vue': both('purple-400', '400') });
    const edited = both('red-800', '100');
    const { status, out } = await answerAfter([cli, '--cwd', dir, '--only', BOTH, '--from-9'],
      [/Proceed\?/, /Apply changes/], () => write(dir, { 'a.vue': edited }));
    assert.equal(status, 1);
    assert.doesNotMatch(out, /\[2\/2\]|Apply changes[\s\S]*Apply changes/);
    assert.equal(fs.readFileSync(path.join(dir, 'a.vue'), 'utf8'), edited);
  });

  it('says in the summary when a conversion left values', (t) => {
    const dir = project(t, { 'a.vue': vue('<dt-stack gap="400" />', '<dt-stack :gap="{ md: \'625\' }" />'), 'a.css': css('purple-400') });
    const { out } = migrate(dir, '--from-9');
    assert.match(out, /• CONVERTED {2}Color/i);
    assert.match(out, /• CONVERTED, SOME LEFT {2}.*gap/i);
  });

  it('names both scales in the command the picker prints', (t) => {
    const dir = project(t, SHARED);
    write(dir, { 'a.css': css('purple-350') });
    const picked = spawnSync(process.execPath, [cli, '--cwd', dir], { encoding: 'utf8', env, input: '1\n' }).stdout;
    assert.match(picked, new RegExp(`--only ${BOTH} --from-9`));
  });
});
