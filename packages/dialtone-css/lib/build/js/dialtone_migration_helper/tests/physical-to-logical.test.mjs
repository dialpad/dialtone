import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import config from '../configs/physical-to-logical.mjs';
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

  it('dialtone-merge-migrate still flags an added line in a file both branches changed', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-p2l-merge-'));
    const git = (...args) => execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], { cwd: tmp, stdio: 'ignore' });
    const save = (content, message) => {
      fs.writeFileSync(path.join(tmp, 'App.vue'), content);
      git('add', '-A');
      git('commit', '-qm', message);
    };
    try {
      git('init', '-q', '-b', 'main');
      save(file('<span />'), 'base');
      git('checkout', '-qb', 'source');
      save(file('<template #leftIcon />'), 'source');
      git('checkout', '-q', 'main');
      save(`${file('<span />')}<!-- mine -->\n`, 'mine');
      const output = execFileSync(process.execPath,
        [merge, '--config', 'physical-to-logical', '--merge-from', 'source', '--dry-run'], { cwd: tmp, encoding: 'utf8' });
      assert.match(output, /1 source-added line\(s\) still need/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
