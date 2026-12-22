import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createPageUrlResolver, rewriteLinks } from './lib/llms-links.mjs';

const DIST_MD = fileURLToPath(new URL('../docs/.vuepress/dist/md', import.meta.url));

export function verifyLlms (index, full, mdBase = DIST_MD) {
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

  const pageUrl = createPageUrlResolver(mdBase);
  const records = full.split(/^---\nfile: (.+)\nurl: .+\n---\n/m);
  const relative = [];
  for (let i = 1; i < records.length; i += 2) {
    rewriteLinks(records[i + 1], href => {
      if (pageUrl(href, records[i])) relative.push(`${records[i]}: ${href}`);
      return null;
    });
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
