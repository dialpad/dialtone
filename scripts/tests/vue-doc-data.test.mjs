import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findNearMissTags, findValueOnlyDeprecations } from '../lib/vue-doc-checks.mjs';

// Runs over the built docs data. CI builds it first; locally, run `pnpm nx run dialtone-vue:build`.
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const docsPath = join(repoRoot, 'packages/dialtone-vue/dist/component-documentation.json');
const built = fs.existsSync(docsPath);

if (!built && process.env.CI) {
  throw new Error(`${docsPath} is missing. Build it with pnpm nx run dialtone-vue:build before this test.`);
}

const docs = built ? JSON.parse(fs.readFileSync(docsPath, 'utf8')) : [];
const skip = built ? false : 'component-documentation.json is not built';

test('no component docs use a near-miss of a meaningful tag', { skip }, () => {
  assert.deepEqual(docs.flatMap(doc => findNearMissTags(doc, { repoRoot })), []);
});

test('no prop @deprecated note deprecates only values', { skip }, () => {
  assert.deepEqual(docs.flatMap(doc => findValueOnlyDeprecations(doc, { repoRoot })), []);
});
