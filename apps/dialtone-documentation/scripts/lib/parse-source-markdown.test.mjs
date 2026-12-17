import assert from 'node:assert/strict';

import { test } from 'vitest';

import { parseSourceMarkdown } from './parse-source-markdown.mjs';
import { setComponentDocs } from './transform-vue-api.mjs';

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
