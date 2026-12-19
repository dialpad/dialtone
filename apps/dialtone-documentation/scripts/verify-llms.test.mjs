import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { test } from 'vitest';

import { generateLlmsFullTxt, generateLlmsTxt } from './lib/generate-llms.mjs';
import { verifyLlms } from './verify-llms.mjs';

const cli = 'https://dialtone.dialpad.com/md/guides/cli.md';
const index = `# Dialtone\n\n> Design system\n\nSite: https://dialtone.dialpad.com\n\n## Guides\n\n- [CLI](${cli}): 10 pages`;
const full = `---\nfile: guides/cli.md\nurl: ${cli}\n---\n\n# CLI\n\nGetting started`;

test('ignores counts and empty brackets in descriptions and # in code examples', () => {
  verifyLlms(`${index} ![](x.png) arr[](0)`, `${full}\n\n~~~sh\n#\n~~~`);
});

test('accepts a framework version in the header', () => {
  verifyLlms(index.replace('Design system', 'Vue 3 components'), full);
});

test('rejects counts in the header regardless of wording', () => {
  for (const count of [
    '58+ components',
    '58+ Vue components',
    '58+ reusable Vue 3 components',
    '58 accessible, tested components',
    '500 design tokens',
    '10 pages',
  ]) {
    assert.throws(() => verifyLlms(index.replace('Design system', count), full), /header contains a number/, count);
  }
});

test.each([
  ['missing first heading', index.slice(2), /start with a heading/],
  ['missing summary marker', index.replace('> ', ''), /> summary/],
  ['run-on details', index.replace('\n\nSite', ' Site'), /separate details/],
  ['details without a blank line', index.replace('\n\nSite', '\nSite'), /separate details/],
  ['missing CLI guide', index.replace(cli, '/cli'), /must link the CLI guide/],
  ['empty link label', `${index}\n- [\u00a0](/page)`, /empty link/],
  ['empty link URL', `${index}\n- [Page]()`, /empty link/],
])('rejects %s', (name, input, error) => {
  assert.throws(() => verifyLlms(input, full), error);
});

test('rejects empty outputs', () => {
  assert.throws(() => verifyLlms('', full), /llms.txt is empty/);
  assert.throws(() => verifyLlms(index, ''), /llms-full.txt is empty/);
});

test('rejects an empty page heading after a full-text record', () => {
  assert.throws(() => verifyLlms(index, full.replace('# CLI', '# ')), /empty heading/);
});

test('lists standalone guides before groups, labels untitled pages and skips empty pages', () => {
  const dir = mkdtempSync(join(tmpdir(), 'llms-'));
  try {
    const md = join(dir, 'md');
    mkdirSync(join(md, 'guides/migration'), { recursive: true });
    writeFileSync(join(md, 'guides/index.md'), '#   \n\nWelcome');
    writeFileSync(join(md, 'guides/empty.md'), '# Empty\n');
    writeFileSync(join(md, 'guides/cli.md'), '# CLI\n\nGetting started');
    writeFileSync(join(md, 'guides/migration/update.md'), '# Update\n\nSteps');
    const files = { guides: ['cli.md', 'empty.md', 'index.md', 'migration/update.md'] };
    generateLlmsTxt(md, files);
    generateLlmsFullTxt(md, files);
    const links = readFileSync(join(dir, 'llms.txt'), 'utf8');
    const pages = readFileSync(join(dir, 'llms-full.txt'), 'utf8');
    verifyLlms(links, pages);
    assert.match(links, /\[Home\]\(/);
    assert.match(pages, /# Home\n\nWelcome/);
    assert.doesNotMatch(links + pages, /empty\.md/);
    const [standalone, group] = links.split(/^### /m);
    assert.match(standalone, /^- \[CLI\]/m);
    assert.match(group, /^Migration\n/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
