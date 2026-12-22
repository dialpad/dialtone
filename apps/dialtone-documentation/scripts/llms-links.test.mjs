import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterAll, test } from 'vitest';

import { generateLlmsFullTxt } from './lib/generate-llms.mjs';
import { verifyLlms } from './verify-llms.mjs';

const site = 'https://dialtone.dialpad.com';
const docs = mkdtempSync(join(tmpdir(), 'llms-links-'));
const md = join(docs, '.vuepress/public/md');
afterAll(() => rmSync(docs, { recursive: true }));

function write (path, content = '# Page\n\nText') {
  mkdirSync(dirname(join(docs, path)), { recursive: true });
  writeFileSync(join(docs, path), content);
}

for (const page of ['components/link.md', 'guides/content.md', 'guides/content/forms.md', 'guides/content/errors.md', 'guides/migration.md', 'guides/migration/color.md', 'downloads/index.md']) {
  write(`.vuepress/public/md/${page}`);
}
// Sources: `x.md` is served as x.html, `x/index.md` as x/.
write('components/a.md');
write('components/index.md');
write('.vuepress/public/md/components/index.md');
write('design/icons/index.md');
write('downloads/index.md');
write('.vuepress/public/assets/images/sample.png', 'png');

function full (ref, body) {
  write(`.vuepress/public/md/${ref}`, `# Page\n\n${body}`);
  generateLlmsFullTxt(md, { [ref.split('/')[0]]: [ref.slice(ref.indexOf('/') + 1)] });
  return readFileSync(join(docs, '.vuepress/public/llms-full.txt'), 'utf8');
}

test.each([
  ['a sibling .md file', 'components/a.md', '[x](link.md)', `[x](${site}/md/components/link.md)`],
  ['an .html page with a section', 'components/a.md', '[x](link.html#tone)', `[x](${site}/md/components/link.md#tone)`],
  ['a folder link from an index page', 'guides/content/forms.md', '[x](../errors/#save)', `[x](${site}/md/guides/content/errors.md#save)`],
  ['a parent folder link', 'guides/content/forms.md', '[x](../)', `[x](${site}/md/guides/content.md)`],
  ['a child of a collapsed index page', 'guides/migration.md', '[x](./color/)', `[x](${site}/md/guides/migration/color.md)`],
  ['a root-relative link with a query', 'guides/content.md', '[x](/components/link.html?a=1#b)', `[x](${site}/md/components/link.md?a=1#b)`],
  ['the folder of a page served as .html', 'components/a.md', '[x](./)', `[x](${site}/md/components/index.md)`],
  ['a page without Markdown', 'guides/content.md', '[x](/design/icons/)', `[x](${site}/design/icons/)`],
  ['an .html address for a folder page', 'guides/content.md', '[x](/design/icons.html)', `[x](${site}/design/icons/)`],
  ['a section outside the raw links', 'guides/content.md', '[x](/downloads/#gradient)', `[x](${site}/downloads/#gradient)`],
  ['an HTML link to an asset', 'guides/content.md', '<a class="a" href="/assets/images/sample.png">x</a>', `<a class="a" href="${site}/assets/images/sample.png">x</a>`],
  ['a component link tag left in page text', 'guides/content.md', '<dt-link href="/assets/images/sample.png" target="_blank">x</dt-link>', `<dt-link href="${site}/assets/images/sample.png" target="_blank">x</dt-link>`],
  ['a reference definition', 'components/a.md', '[x]: ./link.md', `[x]: ${site}/md/components/link.md`],
  ['a link around an image', 'components/a.md', '[![i](/assets/images/sample.png)](link.md "T")', `[![i](/assets/images/sample.png)](${site}/md/components/link.md "T")`],
  ['link text holding code', 'components/a.md', '- [`<a>`](link.md)', `- [\`<a>\`](${site}/md/components/link.md)`],
])('rewrites %s', (name, ref, body, expected) => {
  assert.ok(full(ref, body).includes(expected), full(ref, body));
});

test.each([
  ['fenced code', '```md\n[x](link.md)\n```'],
  ['a tilde fence inside a list', '- a\n\n  ~~~html\n  <a href="link.md">x</a>\n  ~~~'],
  ['inline code', 'Write `[x](link.md)` or ``<a href="link.md">``.'],
  ['an HTML comment', '<!-- [x](link.md) -->'],
  ['an image', '![i](/assets/images/sample.png)'],
  ['full and in-page links', '[a](https://example.com/x.md) [b](#x) [c](mailto:a@b.co) [d](//example.com)'],
  ['a link to a page that does not exist', '[x](./missing.md) [y](/design/colors/palette/#a)'],
])('leaves %s unchanged', (name, body) => {
  assert.ok(full('components/a.md', body).includes(body));
});

const index = `# D\n\n> S\n\nSite: ${site}\n\n## Guides\n\n- [CLI](${site}/md/guides/cli.md)`;
const record = (ref, body) => `---\nfile: ${ref}\nurl: ${site}/md/${ref}\n---\n\n# A\n\n${body}`;

test.each([
  ['to an existing page', 'components/a.md', '[x](link.md)'],
  ['to a missing page', 'components/a.md', '[x](./missing.md)'],
  ['from the site root', 'components/a.md', '[x](/components/link.html)'],
  ['known to be broken on another page', 'components/a.md', '[x](../stack.md)'],
])('the check rejects a relative page link %s', (name, ref, body) => {
  assert.throws(() => verifyLlms(index, record(ref, body)), /relative page link.*components\/a\.md/s);
});

// The check parses the file itself, so it sees link forms the rewriter doesn't.
test.each([
  ['with spaces around the destination', '[x]( link.md )'],
  ['with text wrapped over two lines', '[long\ntext](link.md)'],
  ['in a reference definition with no space', '[x][y]\n\n[y]:link.md'],
  ['between stray backticks in two list items', '- a ` b\n- [x](link.md)\n- c ` d'],
  ['in a component link tag', '<dt-link href="link.md">x</dt-link>'],
])('the check rejects a relative page link %s', (name, body) => {
  assert.throws(() => verifyLlms(index, record('components/a.md', body)), /relative page link/);
});

test('the check accepts links shown as code, full links, images and the known broken ones', () => {
  verifyLlms(index, record('utilities/flex/columns-layouts.md', 'Text\n\n    [x](link.md)\n\n`[x](link.md)` ![i](/a.png) <!-- [x](y.md) --> [a](https://example.com) [b](#b) [c](../stack.md)'));
});
