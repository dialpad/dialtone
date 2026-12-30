import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import config from '../configs/physical-to-logical.mjs';
import { modifyFileContents } from '../helpers.mjs';
import { applyConfigUntilStable } from '../../dialtone_migrate/config_migration.mjs';
import { applyConfig } from './helpers.mjs';

const migrate = input => applyConfig(config, input);

describe('physical-to-logical renames what Dialtone owns', () => {
  for (const [input, output] of [
    ['<dt-button><template #leftIcon="{ size }">x</template></dt-button>', '<dt-button><template #startIcon="{ size }">x</template></dt-button>'],
    ['<DtSplitButton><template #omega>x</template></DtSplitButton>', '<DtSplitButton><template #end>x</template></DtSplitButton>'],
    [
      '<dt-item-layout><AppCard><template #left>a</template></AppCard><template #left="p">b</template></dt-item-layout>',
      '<dt-item-layout><AppCard><template #left>a</template></AppCard><template #start="p">b</template></dt-item-layout>',
    ],
    ['<dt-split-button alpha-icon-position="left" :alpha-disabled="off" />', '<dt-split-button start-icon-position="start" :start-disabled="off" />'],
    ['<dt-split-button @alpha-clicked.once="go" />', '<dt-split-button @start-clicked.once="go" />'],
    ['<dt-item-layout bottom-class="d-p-100" />', '<dt-item-layout block-end-class="d-p-100" />'],
    ['<dt-root-layout sidebar-position="right" />', '<dt-root-layout sidebar-position="end" />'],
  ]) {
    it(`migrates ${input}`, () => {
      assert.equal(migrate(input), output);
      assert.equal(migrate(output), output);
    });
  }
});

describe('a shorthand keeps naming the app\'s variable', () => {
  it('expands to the old name\'s variable in a template', () => {
    assert.equal(
      migrate('<dt-item-layout :left-class /><dt-split-button :alpha-disabled />'),
      '<dt-item-layout :start-class="leftClass" /><dt-split-button :start-disabled="alphaDisabled" />',
    );
  });

  it('is left and reported in script code, where quotes could end a string', () => {
    for (const [input, filePath] of [
      ['const example = "<dt-item-layout :left-class />";', 'a.ts'],
      ['<script>\nconst example = "<dt-item-layout :left-class />";\n</script>', 'a.vue'],
    ]) {
      const { data, warnings } = applyConfigUntilStable(config, input, { filePath });
      assert.equal(data, input);
      assert.deepEqual(warnings.length, 1);
      assert.match(warnings[0], /:start-class="leftClass"/);
    }
  });

  it('counts either casing as already set', () => {
    const input = '<dt-split-button :alpha-disabled="old" :startDisabled="next" />';
    assert.equal(migrate(input), input);
  });
});

it('leaves both attributes and their values when the new name is already set, and says so', () => {
  const input = '<dt-split-button start-icon-position="end" alpha-icon-position="left" />';
  const { data, warnings } = applyConfigUntilStable(config, input);
  assert.equal(data, input);
  assert.deepEqual(warnings.length, 1);
  assert.match(warnings[0], /alpha-icon-position/);
});

it('a file with only app-owned matches is not queued', () => {
  const source = '<template>\n  <my-card>\n    <template #leftIcon />\n  </my-card>\n</template>\n';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-p2l-dry-'));
  try {
    fs.writeFileSync(path.join(tmp, 'App.vue'), source);
    const script = fileURLToPath(new URL('../../dialtone_migrate/index.mjs', import.meta.url));
    const output = execFileSync(process.execPath, [script, '--only', 'physical-to-logical', '--dry-run', '--cwd', tmp], { encoding: 'utf8' });
    assert.match(output, /No matches found/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

describe('physical-to-logical leaves what the app owns', () => {
  for (const input of [
    // a component of the app's own, alone or nested in Dialtone's
    '<my-card><template #leftIcon>x</template></my-card>',
    '<dt-modal><my-card><template #leftIcon>x</template></my-card></dt-modal>',
    '<dt-list-item /><my-card><template #right>x</template></my-card>',
    '<my-card left-class="a" @alpha-clicked="go" icon-position="left" />',
    // quoted markup and script text
    '<div data-example=\'<dt-button><template #leftIcon /></dt-button>\'></div>',
    '<dt-button :title="\'use #leftIcon or alpha-disabled\'" />',
    'const classes = { \'alpha-loading\': true };',
    // bound values are the app's variables; data attributes are not props
    '<dt-button :icon-position="left" data-omega-id="1" />',
    // the author already set the new name
    '<dt-split-button start-disabled="false" :alpha-disabled="true" />',
    '<dt-item-layout><template #left>a</template><template #start>b</template></dt-item-layout>',
  ]) {
    it(`leaves ${input}`, () => assert.equal(migrate(input), input));
  }
});

it('renames a slot that only a commented-out example already fills', () => {
  const input = '<dt-item-layout>\n  <!-- <template #start>Old</template> -->\n  <template #left>Email</template>\n</dt-item-layout>';
  assert.equal(migrate(input), input.replace('#left', '#start'));
});

describe('a Dialtone tag it can\'t read is left, and says so', () => {
  for (const [input, filePath] of [
    ['<dt-input left-class="a" onClick={() => s.replace(/{/g, "")} />', 'a.jsx'],
    ['<dt-input left-class="a" onClick={() => { // {\n go(); }} />', 'a.tsx'],
    ['const t = \'<dt-input left-class="a"\' + extra + \'>\';', 'a.js'],
    ['<dt-input left-class="a" <%= attrs %>></dt-input>', 'a.html'],
  ]) {
    it(`warns about ${filePath}`, () => {
      const { data, warnings } = applyConfigUntilStable(config, input, { filePath });
      assert.equal(data, input);
      assert.deepEqual(warnings, ['Left <dt-input> unchanged: couldn\'t read its attributes. Migrate it manually.']);
    });
  }
});

it('dialtone-migration-helper neither counts nor writes a file it leaves as it was', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-p2l-helper-'));
  const file = path.join(tmp, 'App.vue');
  const data = '<template>\n  <my-card>\n    <template #leftIcon />\n  </my-card>\n</template>\n';
  try {
    fs.writeFileSync(file, data);
    fs.utimesSync(file, 0, 0);
    const entry = { file, data, matches: 0 };
    await modifyFileContents([entry], config.expressions);
    assert.equal(entry.matches, 0);
    assert.equal(fs.statSync(file).mtimeMs, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

describe('through the runners', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const master = path.join(dir, '..', '..', 'dialtone_migrate', 'index.mjs');
  const merge = path.join(dir, '..', '..', 'dialtone_merge_migrate', 'index.mjs');
  const file = body => `<template>\n  <dt-button>\n    ${body}\n  </dt-button>\n  <my-card><template #leftIcon /></my-card>\n</template>\n`;

  it('dialtone-migrate applies the same ownership rule', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-p2l-'));
    const target = path.join(tmp, 'App.vue');
    try {
      fs.writeFileSync(target, file('<template #leftIcon />'));
      execFileSync(process.execPath, [master, '--only', 'physical-to-logical', '--yes', '--cwd', tmp], { stdio: 'ignore' });
      assert.equal(fs.readFileSync(target, 'utf8'), file('<template #startIcon />'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  // What dialtone-merge-migrate says when both branches changed App.vue.
  function mergeReport (base, source) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-p2l-merge-'));
    const git = (...args) => execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], { cwd: tmp, stdio: 'ignore' });
    const save = (content, message) => {
      fs.writeFileSync(path.join(tmp, 'App.vue'), content);
      git('add', '-A');
      git('commit', '-qm', message);
    };
    try {
      git('init', '-q', '-b', 'main');
      save(base, 'base');
      git('checkout', '-qb', 'source');
      save(source, 'source');
      git('checkout', '-q', 'main');
      save(`${base}<!-- mine -->\n`, 'mine');
      return execFileSync(process.execPath,
        [merge, '--config', 'physical-to-logical', '--merge-from', 'source', '--dry-run'], { cwd: tmp, encoding: 'utf8' });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  it('dialtone-merge-migrate still flags an added line in a file both branches changed', () => {
    assert.match(mergeReport(file('<span />'), file('<template #leftIcon />')), /1 source-added line\(s\) still need/);
  });

  it('dialtone-merge-migrate tells an added line from an identical one Dialtone owns', () => {
    const app = slot => `\n\n<template>\n  <dt-button>\n    <template #leftIcon />\n  </dt-button>\n  <my-card>\n${slot}  </my-card>\n</template>\n`;
    assert.match(mergeReport(app(''), app('    <template #leftIcon />\n')), /No pending physical-to-logical changes/);
  });
});
