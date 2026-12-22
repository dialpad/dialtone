/**
 * Turn page-relative links into full URLs, for llms-full.txt, where no page folder exists.
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { resolveRawLink } from './utils.mjs';

export const BASE_URL = 'https://dialtone.dialpad.com';

// Code, comments and images come before links so their contents are never read as links.
const TOKENS = new RegExp([
  // Fenced code, also inside lists and quotes
  /^[ \t>]*(?<fence>`{3,}|~{3,})[^\n]*(?:\n[\s\S]*?(?:\n[ \t>]*\k<fence>[`~]*[ \t]*$|(?![\s\S])))/,
  // Inline code
  /(?<tick>`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\k<tick>(?!`)/,
  /<!--[\s\S]*?-->/,
  // [text](href), not ![alt](src); the text may hold one level of brackets or an image
  /(?<link>(?<!!)\[(?:[^[\]\n]|\[[^[\]\n]*\](?:\([^()\s]*\))?)*\]\()(?<linkHref>[^()\s]+)/,
  // [label]: href
  /(?<ref>^[ \t]{0,3}\[[^\]^\n][^\]\n]*\]:[ \t]+)(?<refHref>\S+)/,
  // <a href="…">, and the Dialtone tags that stay in page text
  /(?<a><(?:a|dt-link|dt-button)\s(?:[^<>]*?\s)?href=["'])[^"'<>]*/,
].map(pattern => pattern.source).join('|'), 'gm');

/** A link with no scheme or host that isn't just a section of the current page. */
export function isRelativeLink (href) {
  return !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href);
}

/**
 * Replace each link destination outside code with what `toUrl` returns; null keeps it.
 */
export function rewriteLinks (markdown, toUrl) {
  return markdown.replace(TOKENS, (match, ...args) => {
    const groups = args.at(-1);
    const prefix = groups.link ?? groups.ref ?? groups.a;
    if (!prefix) return match;
    return prefix + (toUrl(match.slice(prefix.length)) ?? match.slice(prefix.length));
  });
}

/**
 * Build the URL lookup for one docs output. `mdBase` is `<docs>/.vuepress/{public,dist}/md`.
 *
 * Returns null for links that need no change and for links to pages that don't exist.
 */
export function createPageUrlResolver (mdBase) {
  const outputRoot = resolve(mdBase, '..');
  const docsRoot = resolve(outputRoot, '../..');

  function publicUrl ({ pathname, search, hash }) {
    const path = pathname.replace(/^\/md\//, '/');
    const raw = resolveRawLink(path, '');
    if (raw.startsWith('./') && existsSync(resolve(mdBase, raw))) {
      return `${BASE_URL}/md/${raw.slice(2)}${search}${hash}`;
    }

    const route = path.replace(/\/index\.(?:md|html)$/, '/').replace(/\.md$/, '.html');
    const page = `.${route.replace(/\.html$|\/$/, '')}`;
    const exists = /\.(?!html$)\w+$/.test(route)
      ? existsSync(resolve(outputRoot, `.${route}`))
      : [`${page}.md`, `${page}/index.md`].some(source => existsSync(resolve(docsRoot, source)));
    return exists ? `${BASE_URL}${route}${search}${hash}` : null;
  }

  return (href, fileRef) => {
    if (!isRelativeLink(href)) return null;

    // Generated links are relative to the Markdown file. Authored links are relative
    // to the page's address, which for an index source is a folder named after the file.
    const fromFile = new URL(href, `${BASE_URL}/md/${fileRef}`);
    const fromPage = new URL(href, `${BASE_URL}/${fileRef.replace(/(\/index)?\.md$/, '/')}`);
    const candidates = fromFile.pathname.endsWith('.md') ? [fromFile, fromPage] : [fromPage, fromFile];
    return publicUrl(candidates[0]) ?? publicUrl(candidates[1]);
  };
}
