import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = new URL('../docs/.vuepress/dist/', import.meta.url);
  verifyLlms(
    readFileSync(new URL('llms.txt', dist), 'utf8'),
    readFileSync(new URL('llms-full.txt', dist), 'utf8'),
  );
  console.log('Verified llms.txt and llms-full.txt');
}
