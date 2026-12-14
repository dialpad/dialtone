import assert from 'node:assert/strict';

import { test } from 'vitest';

import {
  cleanupOutput,
  resolveRawLink,
  rewriteAbsoluteLinks,
  stripHtmlTags,
} from './utils.mjs';

test('resolveRawLink points an .html or .md docs link at the raw .md file and keeps its anchor', () => {
  assert.equal(resolveRawLink('/components/text.html#tone', 'dialtone'), '../components/text.md#tone');
  assert.equal(resolveRawLink('/components/text.md', 'dialtone'), '../components/text.md');
});

test('resolveRawLink computes the path relative to the current raw folder', () => {
  assert.equal(resolveRawLink('/components/text.html', 'components'), './text.md');
  assert.equal(resolveRawLink('/components/button/index.html', 'components/button'), '../button.md');
});

test('resolveRawLink collapses index pages into their parent page', () => {
  assert.equal(resolveRawLink('/components/button/index.html', 'dialtone'), '../components/button.md');
  assert.equal(resolveRawLink('/foundations/typography/index.md#styles', 'dialtone'), '../foundations/typography.md#styles');
  assert.equal(resolveRawLink('/components/button/', 'dialtone'), '../components/button.md');
  assert.equal(resolveRawLink('/components/', 'dialtone'), '../components/index.md');
});

test('resolveRawLink leaves links that are not raw docs pages unchanged', () => {
  assert.equal(resolveRawLink('components/text.html', 'dialtone'), 'components/text.html');
  assert.equal(resolveRawLink('/about/team.html', 'dialtone'), '/about/team.html');
  assert.equal(resolveRawLink('/components/diagram.png', 'dialtone'), '/components/diagram.png');
});

test('rewriteAbsoluteLinks rewrites every absolute docs link and leaves other links as written', () => {
  const markdown = 'See [Text](/components/text.html#tone), [Button](/components/button/) and [About](/about/team.html).';

  assert.equal(
    rewriteAbsoluteLinks(markdown, 'dialtone'),
    'See [Text](../components/text.md#tone), [Button](../components/button.md) and [About](/about/team.html).',
  );
});

test('cleanupOutput trims trailing whitespace from every line but keeps indentation', () => {
  assert.equal(cleanupOutput('a  \n  b\t\n'), 'a\n  b\n');
});

test('cleanupOutput collapses runs of blank lines into one and keeps a single blank line', () => {
  assert.equal(cleanupOutput('a\n\nb'), 'a\n\nb\n');
  assert.equal(cleanupOutput('a\n\n\nb'), 'a\n\nb\n');
});

test('cleanupOutput counts whitespace-only lines as blank', () => {
  assert.equal(cleanupOutput('a\n  \n\t\n\nb'), 'a\n\nb\n');
});

test('cleanupOutput drops leading and trailing blank lines and ends with one newline', () => {
  assert.equal(cleanupOutput('\n\na\n\n\n'), 'a\n');
});

test('stripHtmlTags removes tags and attributes, keeps the text and trims the result', () => {
  assert.equal(
    stripHtmlTags('  <p class="note">Hello <b>big</b> <a\nhref="/world">world</a></p>  '),
    'Hello big world',
  );
});

test('stripHtmlTags returns an empty string for missing input', () => {
  assert.equal(stripHtmlTags(undefined), '');
  assert.equal(stripHtmlTags(null), '');
});
