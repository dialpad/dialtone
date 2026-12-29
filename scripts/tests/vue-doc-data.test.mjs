import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findNearMissTags, findValueOnlyDeprecations } from '../lib/vue-doc-checks.mjs';
import { checkTemplateApi } from '../retrieval/example-consumer.mjs';
import { baseParse, parserOptions } from '../../packages/dialtone-docs/src/generators/example-template.mjs';

// Runs over the built docs data. CI builds it first; locally, run `pnpm nx run dialtone-vue:build`.
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const docsPath = join(repoRoot, 'packages/dialtone-vue/dist/component-documentation.json');
const built = fs.existsSync(docsPath);

if (!built && process.env.CI) {
  throw new Error(`${docsPath} is missing. Build it with pnpm nx run dialtone-vue:build before this test.`);
}

const docs = built ? JSON.parse(fs.readFileSync(docsPath, 'utf8')) : [];
const skip = built ? false : 'component-documentation.json is not built';
// sourceFiles are absolute paths from the checkout that built the data, which a cache can restore elsewhere.
const readFromThisCheckout = file => fs.readFileSync(join(repoRoot, file.slice(file.lastIndexOf('packages/dialtone-vue/'))), 'utf8');

test('no component docs use a near-miss of a meaningful tag', { skip }, () => {
  assert.deepEqual(docs.flatMap(doc => findNearMissTags(doc, { repoRoot, readFile: readFromThisCheckout })), []);
});

test('no prop @deprecated note deprecates only values', { skip }, () => {
  assert.deepEqual(docs.flatMap(doc => findValueOnlyDeprecations(doc, { repoRoot })), []);
});

// An example using an undocumented attribute is left out of the CLI and MCP lookup
test('the DtInput step buttons example uses only documented API', { skip }, () => {
  const page = fs.readFileSync(join(repoRoot, 'apps/dialtone-documentation/docs/components/input.md'), 'utf8');
  const [, demo] = page.match(/## Step buttons[\s\S]*?```vue demo\n([\s\S]*?)<!-- @code -->/);
  assert.doesNotThrow(() => checkTemplateApi(baseParse(demo, parserOptions), docs, []));
});
