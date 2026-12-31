import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { test } from 'vitest';

import { parseSourceMarkdown } from './parse-source-markdown.mjs';
import { setComponentDocs } from './transform-vue-api.mjs';
import { setUtilityClassDocs } from './transform-utility-class-table.mjs';

test('unresolved API references report their source page and repair command', () => {
  setComponentDocs([]);
  assert.throws(() => parseSourceMarkdown('<component-vue-api component-name="missing_component" />', { filePath: 'docs/components/missing.md' }),
    /missing_component.*docs\/components\/missing.md.*build-dialtone-vue-docs/);
});

test('emits multiline reader metadata without navigation metadata', () => {
  const source = `---
title: Dialtone CLI
description: >-
  Search the installed Dialtone version
  from the command line.
status: ready
keywords:
  [
    "command line",
    "cli",
    "documentation search",
  ]
next:
  text: Another page
  link: /another-page/
---

Body content.
`;

  const output = parseSourceMarkdown(source, {});

  assert.equal(output, `# Dialtone CLI

Search the installed Dialtone version from the command line.

- **Status**: ready
- **Keywords**: command line, cli, documentation search

Body content.
`);
  assert.doesNotMatch(output, /Another page|\/another-page\//);
});

test('formats parsed frontmatter dates as ISO calendar dates', () => {
  const source = `---
heading: Release update
posted: 2026-08-27
---
`;

  const output = parseSourceMarkdown(source, {});

  assert.match(output, /- \*\*Posted\*\*: 2026-08-27/);
});

test('preserves demo snippets inside ClientOnly in the Markdown export', () => {
  const demo = '```vue demo\n<dt-button>Continue</dt-button>\n```';
  const source = `<ClientOnly>\n\n${demo}\n\n</ClientOnly>\n`;

  assert.equal(parseSourceMarkdown(source, {}), parseSourceMarkdown(demo, {}));
});

test('exports blur declarations and distinguishes blur-only resets from full filter resets', () => {
  const page = 'docs/utilities/effects/blur.md';
  const source = readFileSync(new URL('../../' + page, import.meta.url), 'utf8');
  setUtilityClassDocs({
    'd-blur-0': { values: [
      { prop: '--d-filter-blur', value: 'blur(var(--dt-blur-0)) !important' },
      { prop: '-webkit-filter', value: 'var(--d-filter-blur,revert-rule) !important' },
      { prop: 'filter', value: 'var(--d-filter-blur,revert-rule) !important' },
    ] },
    'd-blur-none': { values: [{ prop: '--d-filter-blur', value: 'initial !important' }] },
    'd-filter-none': { values: [
      { prop: '--d-filter-blur', value: 'initial !important' },
      { prop: 'filter', value: 'none !important' },
    ] },
    // These pass the table's prefix check, so the blur formatter must exclude them.
    'd-blur-50-extra': { values: [{ prop: 'filter', value: 'blur(4px)' }] },
    'd-bd-filter-none-extra': { values: [{ prop: 'backdrop-filter', value: 'none' }] },
    'd-bd-blur-0': { values: [
      { prop: '--d-backdrop-filter-blur', value: 'blur(var(--dt-blur-0)) !important' },
      { prop: '-webkit-backdrop-filter', value: 'var(--d-backdrop-filter-blur,revert-rule) !important' },
      { prop: 'backdrop-filter', value: 'var(--d-backdrop-filter-blur,revert-rule) !important' },
    ] },
    'd-bd-blur-50': { values: [
      { prop: '--d-backdrop-filter-blur', value: 'blur(var(--dt-blur-50)) !important' },
      { prop: 'backdrop-filter', value: 'var(--d-backdrop-filter-blur,revert-rule) !important' },
    ] },
    'd-bd-blur-100': { values: [
      { prop: '--d-backdrop-filter-blur', value: 'blur(var(--dt-blur-100)) !important' },
      { prop: 'backdrop-filter', value: 'var(--d-backdrop-filter-blur,revert-rule) !important' },
    ] },
    'd-bd-blur-none': { values: [{ prop: '--d-backdrop-filter-blur', value: 'initial !important' }] },
    'd-bd-filter-none': { values: [
      { prop: '--d-backdrop-filter-blur', value: 'initial !important' },
      { prop: 'backdrop-filter', value: 'none !important' },
    ] },
  });
  try {
    const markdown = parseSourceMarkdown(source, { filePath: '/' + page, utilitiesDir: '/docs/utilities' });
    assert.match(markdown, /src="\/assets\/images\/puffin\.jpg"/);
    assert.match(markdown, /\sbackdrop-blur-surface d-fc-primary d-bd-blur-50"/);
    const fallback = source.match(/<style scoped>\n([\s\S]*?)<\/style>/)[1];
    assert.match(fallback, /\.backdrop-blur-surface \{/);
    assert.ok(markdown.includes(fallback), 'the exported fallback CSS matches the live demo');
    assert.match(fallback, /background-color: var\(--dt-color-surface-overlay\);/);
    assert.match(fallback, /@supports \(backdrop-filter: blur\(0\)\)/);
    assert.match(fallback, /data-dt-contrast="high"/);
    assert.match(fallback, /prefers-reduced-transparency: reduce/);
    assert.match(fallback, /prefers-contrast: more/);
    assert.match(fallback, /forced-colors: active/);
    assert.deepEqual(markdown.split('\n').filter(line => line.startsWith('| `d-')), [
      '| `d-bd-blur-0` | --d-backdrop-filter-blur: blur(var(--dt-blur-0)) !important; backdrop-filter: var(--d-backdrop-filter-blur,revert-rule) !important; |',
      '| `d-bd-blur-50` | --d-backdrop-filter-blur: blur(var(--dt-blur-50)) !important; backdrop-filter: var(--d-backdrop-filter-blur,revert-rule) !important; |',
      '| `d-bd-blur-100` | --d-backdrop-filter-blur: blur(var(--dt-blur-100)) !important; backdrop-filter: var(--d-backdrop-filter-blur,revert-rule) !important; |',
      '| `d-bd-blur-none` | --d-backdrop-filter-blur: initial !important; |',
      '| `d-bd-filter-none` | --d-backdrop-filter-blur: initial !important; backdrop-filter: none !important; |',
      '| `d-blur-0` | --d-filter-blur: blur(var(--dt-blur-0)) !important; filter: var(--d-filter-blur,revert-rule) !important; |',
      '| `d-blur-none` | --d-filter-blur: initial !important; |',
      '| `d-filter-none` | --d-filter-blur: initial !important; filter: none !important; |',
    ]);
    assert.doesNotMatch(markdown, /<style\b|\sstyle=/);
  } finally {
    setUtilityClassDocs({});
  }
});
