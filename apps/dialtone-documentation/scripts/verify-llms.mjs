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
  // Up to two qualifier words ("58 Vue components") may sit between the number and the noun.
  // A number right after "Vue" is a framework version ("Vue 3 components"), not a count.
  assert.doesNotMatch(header, /(?<!\bVue )\b\d+\+?\s+(?:[\w-]+\s+){0,2}(components|pages|icons|utilities|tokens|classes)\b/i, 'llms.txt header contains a hard-coded count');
  assert.ok(!/\[[ \t]*\]\(/.test(index), 'llms.txt contains an empty link label');
  assert.ok(!/^#[ \t]*$/m.test(full), 'llms-full.txt contains an empty heading');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = new URL('../docs/.vuepress/dist/', import.meta.url);
  verifyLlms(
    readFileSync(new URL('llms.txt', dist), 'utf8'),
    readFileSync(new URL('llms-full.txt', dist), 'utf8'),
  );
  console.log('Verified llms.txt and llms-full.txt');
}
