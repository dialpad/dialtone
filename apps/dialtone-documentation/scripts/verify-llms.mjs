import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import MarkdownIt from 'markdown-it';

import { isRelativeLink } from './lib/llms-links.mjs';

// Links to pages that don't exist, broken on the docs site too. Remove one when its page is fixed.
const KNOWN_BROKEN = new Set([
  'utilities/backgrounds/color.md: /design/colors/palette/#surface',
  'utilities/borders/color.md: /design/colors/palette/#borders',
  'utilities/flex/columns-layouts.md: ../stack.md',
  'utilities/index.md: /design/colors/index.md#borders',
  'utilities/index.md: ./typography/color.md',
  'guides/migration/component-props.md: ../../components/message-input.md',
  'guides/migration/component-props.md: ../../components/contact-centers-row.md',
  'guides/migration/component-props.md: ../../components/feed-item-pill.md',
  'guides/migration/component-sizes.md: ../../components/tab-group.md',
  'guides/migration/logical-naming.md: ../../components/tab-group.md',
  'dialtone/whats-new/posts/2026-4-22.md: components/scrollbar.md',
]);

const markdown = new MarkdownIt({ html: true });
// Keep destinations as written, so they match the list above.
markdown.normalizeLink = url => url;
markdown.validateLink = () => true;

/** Page link destinations, found by a Markdown parser rather than the generator's own scanner. */
function linkHrefs (tokens) {
  return tokens.flatMap(token => {
    if (token.type === 'link_open') return [token.attrGet('href')];
    // An image's alt text renders as plain text, links and all.
    if (token.type === 'image') return [];
    // Tags the parser rejects, such as ones with `@click`, stay in text tokens.
    if (['text', 'html_inline', 'html_block'].includes(token.type)) {
      const html = token.content.replace(/<!--[\s\S]*?-->/g, '');
      return [...html.matchAll(/<(?:a|dt-link|dt-button)\s(?:[^<>]*?\s)?href=["']([^"'<>]*)/g)].map(match => match[1]);
    }
    return linkHrefs(token.children ?? []);
  });
}

export function verifyLlms (index, full) {
  assert.ok(index.trim(), 'llms.txt is empty');
  assert.ok(full.trim(), 'llms-full.txt is empty');

  const [header] = index.split(/^## /m, 1);
  const [heading, summary, details] = header.trimEnd().split(/\r?\n[ \t]*\r?\n/);
  assert.match(heading, /^# \S.*$/, 'llms.txt must start with a heading');
  assert.match(summary ?? '', /^> \S/, 'llms.txt needs a > summary');
  assert.match(details ?? '', /^Site: \S/, 'llms.txt needs a separate details paragraph');
  assert.doesNotMatch(header.replace(/\bVue 3\b/g, ''), /\d/, 'llms.txt header contains a number; counts go stale');

  assert.doesNotMatch(index, /^- \[\s*\]\(|^- \[[^\]]+\]\(\s*\)/m, 'llms.txt contains an empty link label or URL');
  assert.match(index, /^- \[[^\]]+\]\(https:\/\/dialtone\.dialpad\.com\/md\/guides\/cli\.md\)/m, 'llms.txt must link the CLI guide');
  assert.doesNotMatch(full, /^url: .*\n---\n\n#[ \t]*$/m, 'llms-full.txt contains an empty heading');

  const records = full.split(/^---\nfile: (.+)\nurl: .+\n---\n/m);
  const relative = [];
  for (let i = 1; i < records.length; i += 2) {
    for (const href of linkHrefs(markdown.parse(records[i + 1], {}))) {
      const link = `${records[i]}: ${href}`;
      if (isRelativeLink(href) && !KNOWN_BROKEN.has(link)) relative.push(link);
    }
  }
  assert.deepEqual(relative, [], `llms-full.txt has a relative page link:\n${relative.join('\n')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = new URL('../docs/.vuepress/dist/', import.meta.url);
  verifyLlms(
    readFileSync(new URL('llms.txt', dist), 'utf8'),
    readFileSync(new URL('llms-full.txt', dist), 'utf8'),
  );
  console.log('Verified llms.txt and llms-full.txt');
}
