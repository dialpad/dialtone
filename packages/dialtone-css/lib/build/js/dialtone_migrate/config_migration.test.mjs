/**
 * Runs whole files through dialtone-migrate's file filter and apply loop. The config
 * tests in dialtone_migration_helper/tests use single lines, which this filter skips.
 * Run: node --test packages/dialtone-css/lib/build/js/dialtone_migrate/config_migration.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import sizeToLayout from '../dialtone_migration_helper/configs/size-to-layout.mjs';
import { applyConfig, SETTLE } from '../dialtone_migration_helper/tests/helpers.mjs';
import td25 from '../dialtone_migration_helper/configs/td25-to-td50.mjs';
import { applyConfigUntilStable, migrateFileContents, skippedAsMinified } from './config_migration.mjs';

describe('size-to-layout, whole files', () => {
  const fixture = [
    '.a { padding: 0 }',
    '.b { top: var(--dt-size-500); }',
    '.c { margin: var(--dt-size-500) var(--dt-size-825); }',
    '.d { width: var(--dt-size-300); transform: translateX(var(--dt-size-825)); }',
    '.e { --badge-border-width: var(--dt-size-500); border-radius: var(--dt-size-550); }',
    `const offset = 'var(--dt-size-900)';`,
    '',
  ].join('\n');
  const expected = [
    '.a { padding: 0 }',
    '.b { top: var(--dt-layout-25); }',
    '.c { margin: var(--dt-spacing-200) var(--dt-size-825); }',
    '.d { width: var(--dt-size-300); transform: translateX(var(--dt-layout-250)); }',
    '.e { --badge-border-width: var(--dt-size-500); border-radius: var(--dt-size-radius-550); }',
    `const offset = 'var(--dt-layout-400)';`,
    '',
  ].join('\n');

  it('dialtone-migrate migrates the file', () => {
    assert.equal(migrateFileContents(sizeToLayout, fixture, SETTLE), expected);
  });

  it('dialtone-migration-helper gives the same output', () => {
    assert.equal(applyConfig(sizeToLayout, fixture), expected);
  });

  it('dialtone-migrate skips a file with three line breaks or fewer', () => {
    const minified = '.a{width:var(--dt-size-500)}\n.b{}\n.c{}\n';
    assert.equal(migrateFileContents(sizeToLayout, minified, SETTLE), minified);
  });
});

describe('applyConfigUntilStable', () => {
  it('fails a config that never settles, given a pass limit', () => {
    const flipFlop = { expressions: [{ from: /a/g, to: 'b' }, { from: /b/g, to: 'a' }] };
    assert.throws(() => applyConfigUntilStable(flipFlop, 'a', { maxPasses: 20 }), /did not settle after 20 passes/);
  });
});

describe('skippedAsMinified', () => {
  it('flags a one-line file that the config would match', () => {
    assert.equal(skippedAsMinified(td25, '.a{transition-delay:var(--td25)}'), true);
  });

  it('does not flag a multiline file, or a one-line file with no match', () => {
    assert.equal(skippedAsMinified(td25, '.a {\n}\n.b {\n  transition-delay: var(--td25);\n}\n'), false);
    assert.equal(skippedAsMinified(td25, '.a{color:red}'), false);
  });
});
