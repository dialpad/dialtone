/**
 * Command-line tests for running the link-rendering script directly.
 * Run: node --test packages/dialtone-css/lib/build/js/dialtone_migrate_link_rendering/cli.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.mjs');

describe('link-rendering: transform list options', () => {
  it('rejects the removed --only=<list> spelling, alone or next to --link-transforms', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-link-rendering-cli-'));
    const quiet = path.join(tmp, 'Quiet.vue');
    const source = '<template><dt-link href="/x" class="d-td-none">Go</dt-link></template>';
    const runDirect = (...args) => execFileSync(process.execPath, [script, '--cwd', tmp, '--yes', ...args],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      fs.writeFileSync(quiet, source);
      const removed = /--only=<list> was removed; use --link-transforms <list>/;
      // Ignored, --only=button-nav would run every transform, underline included.
      assert.throws(() => runDirect('--only=button-nav'), removed);
      assert.throws(() => runDirect('--link-transforms', 'button-nav', '--only=underline'), removed);
      assert.equal(fs.readFileSync(quiet, 'utf8'), source);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
