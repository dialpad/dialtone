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

test('exports the Blur recipe and public effects without internal filter variables', () => {
  const page = 'docs/utilities/effects/blur.md';
  const source = readFileSync(new URL('../../' + page, import.meta.url), 'utf8');
  const displayedStyle = source.match(/^```css\n([\s\S]*?)^```/m)[1].trim();
  const demoStyle = source.match(/<style scoped>\n([\s\S]*?)<\/style>/)[1].trim();
  assert.equal(displayedStyle, demoStyle);
  setUtilityClassDocs({
    'd-blur-50': { values: [{ prop: '--d-filter-blur', value: 'blur(var(--dt-blur-50))' }] },
    'd-blur-none': { values: [{ prop: '--d-filter-blur', value: 'initial' }] },
    'd-filter-none': { values: [{ prop: 'filter', value: 'none' }] },
    'd-filter-pill': { values: [] },
    'd-bd-blur-50': { values: [{ prop: '--d-backdrop-filter-blur', value: 'blur(var(--dt-blur-50))' }] },
  });
  try {
    const markdown = parseSourceMarkdown(source, { filePath: '/' + page, utilitiesDir: '/docs/utilities' });
    assert.ok(markdown.includes(displayedStyle));
    assert.match(markdown, /url\('\/assets\/images\/puffin\.jpg'\)/);
    assert.ok(markdown.includes('| `d-blur-50` | blur(var(--dt-blur-50)) |'));
    assert.ok(markdown.includes('| `d-blur-none` | Clear element blur |'));
    assert.ok(markdown.includes('| `d-filter-none` | filter: none |'));
    assert.doesNotMatch(markdown, /--d-(?:backdrop-)?filter-blur|d-filter-pill/);
  } finally {
    setUtilityClassDocs({});
  }
});
