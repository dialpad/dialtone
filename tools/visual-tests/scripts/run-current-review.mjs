import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { prepareComparison, writeComparison } from '../lib/current-comparison.mjs';
import { approveComparison } from '../lib/current-approval.mjs';

const help = `Current-source image review (maintainer-run, no rendering or automatic approval)
Compare: current:compare --capture /absolute/current-capture --set reviewed --review run-name
  [--workspace default] [--workers 4] [--repetition 1]
Update: current:update --review run-name --ids-file /absolute/selected-ids.json
  --reviewer maintainer --reason "Reviewed intentional change" [--workspace default]
The IDs file is a nonempty JSON array of individual story IDs; wildcards are forbidden.
All expected images and reports live in ignored test-output/current-review/<workspace>.
Exit: 0 unchanged/approved, 1 missing or changed images/state, 2 invalid/incomplete evidence.
`;
try {
  const command = process.argv[2];
  assert.ok(['compare', 'update'].includes(command), 'Choose compare or update');
  const compare = command === 'compare';
  const definitions = Object.fromEntries(
    (compare ? ['capture', 'set', 'review', 'workspace', 'workers', 'repetition']
      : ['review', 'ids-file', 'reviewer', 'reason', 'workspace']).map((name) => [name, { type: 'string' }]),
  );
  const { values } = parseArgs({ args: process.argv.slice(3),
    options: { ...definitions, help: { type: 'boolean' } }, strict: true });
  if (values.help) console.log(help);
  else if (compare) {
    assert.ok(values.capture, 'A capture bundle is required');
    const { root } = prepareComparison({
      capture: values.capture, set: values.set, review: values.review,
      workspace: values.workspace ?? 'default', workers: values.workers ?? '4', repetition: values.repetition ?? '1',
    });
    const require = createRequire(import.meta.url);
    const env = { ...process.env, VISUAL_REVIEW_WORKSPACE: values.workspace ?? 'default', VISUAL_REVIEW_NAME: values.review };
    delete env.PW_BLOB;
    const code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath,
        [require.resolve('@playwright/test/cli'), 'test', '--config', 'playwright.current-review.config.ts'],
        { cwd: fileURLToPath(new URL('..', import.meta.url)), env, stdio: 'inherit' });
      let stopped = false;
      const stop = () => { stopped = true; child.kill('SIGTERM'); };
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
      const cleanup = () => {
        process.removeListener('SIGINT', stop);
        process.removeListener('SIGTERM', stop);
      };
      child.once('error', (error) => { cleanup(); reject(error); });
      child.once('exit', (status, signal) => { cleanup(); resolve(signal || stopped ? 2 : status ?? 2); });
    });
    const result = writeComparison(root, code);
    const counts = Object.fromEntries(['unchanged', 'missing', 'changed', 'state-changed', 'error']
      .map((status) => [status, result.entries.filter((e) => e.status === status).length]));
    console.log(JSON.stringify({ report: root + '/index.html', ...counts }, null, 2));
    process.exitCode = result.exitCode;
  } else {
    assert.ok(values['ids-file'], 'An explicit IDs file is required');
    console.log(JSON.stringify(approveComparison({
      workspace: values.workspace ?? 'default', review: values.review,
      ids: JSON.parse(readFileSync(values['ids-file'], 'utf8')),
      reviewer: values.reviewer, reason: values.reason,
    }), null, 2));
  }
} catch (error) {
  console.error(String(error));
  process.exitCode = 2;
}
