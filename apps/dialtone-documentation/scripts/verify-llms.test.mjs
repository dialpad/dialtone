import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateLlmsFullTxt, generateLlmsTxt } from './lib/generate-llms.mjs';
import { verifyLlms } from './verify-llms.mjs';

// The docs test target uses Vitest. Allow a focused run with node --test too.
const { test } = process.env.VITEST ? await import('vitest') : await import('node:test');

const index = '# Dialtone\n\n> Design system\n\nSite: https://dialtone.dialpad.com\n\n## Guides\n\n- [CLI](/cli): 10 pages';
const full = '# CLI\n\nGetting started';

test('accepts separate header blocks and ignores counts in page descriptions', () => {
  verifyLlms(index, full);
});

test('accepts a framework version in the header', () => {
  verifyLlms(index.replace('Design system', 'Vue 3 components'), full);
});

for (const [name, input, error] of [
  ['empty index', '', /llms.txt is empty/],
  ['missing first heading', index.slice(2), /start with a heading/],
  ['missing summary marker', index.replace('> ', ''), /> summary/],
  ['run-on details', index.replace('\n\nSite', ' Site'), /separate details/],
  ['details without a blank line', index.replace('\n\nSite', '\nSite'), /separate details/],
  ['component count', index.replace('Design system', '58+ components'), /hard-coded count/],
  ['page count', index.replace('Dialtone', 'Dialtone (10 pages)'), /hard-coded count/],
  ['qualified component count', index.replace('Design system', '58+ Vue components'), /hard-coded count/],
  ['token count', index.replace('Design system', '500 design tokens'), /hard-coded count/],
  ['empty link label', index.replace('[CLI]', '[]'), /empty link label/],
]) {
  test(`rejects ${name}`, () => assert.throws(() => verifyLlms(input, full), error));
}

test('rejects empty full text and an empty page heading', () => {
  assert.throws(() => verifyLlms(index, ''), /llms-full.txt is empty/);
  assert.throws(() => verifyLlms(index, `# \n\n${full}`), /empty heading/);
});

test('both files label untitled pages and skip pages without a body', () => {
  const dir = mkdtempSync(join(import.meta.dirname, 'llms-'));
  try {
    const md = join(dir, 'md');
    mkdirSync(join(md, 'guides'), { recursive: true });
    writeFileSync(join(md, 'guides/index.md'), '#   \n\nWelcome');
    writeFileSync(join(md, 'guides/empty.md'), '# Empty\n');
    const files = { guides: ['index.md', 'empty.md'] };
    generateLlmsTxt(md, files);
    generateLlmsFullTxt(md, files);
    const links = readFileSync(join(dir, 'llms.txt'), 'utf8');
    const pages = readFileSync(join(dir, 'llms-full.txt'), 'utf8');
    verifyLlms(links, pages);
    assert.match(links, /\[Home\]\(/);
    assert.match(pages, /# Home\n\nWelcome/);
    assert.doesNotMatch(links + pages, /empty\.md/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
