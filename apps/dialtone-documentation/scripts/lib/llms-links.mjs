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

    const route = siteRoute(path);
    return route ? `${BASE_URL}${route}${search}${hash}` : null;
  }

  /** The address the site serves for a path, or null when it has no such page or file. */
  function siteRoute (path) {
    if (/\.(?!md$|html$)\w+$/.test(path)) return existsSync(resolve(outputRoot, `.${path}`)) ? path : null;
    const page = path.replace(/(?:\/index)?\.(?:md|html)$|\/$/, '');
    if (existsSync(resolve(docsRoot, `.${page}.md`))) return `${page}.html`;
    return existsSync(resolve(docsRoot, `.${page}/index.md`)) ? `${page}/` : null;
  }

  return (href, fileRef) => {
    if (!isRelativeLink(href)) return null;

    // Authored links are relative to the page's address: `x.md` is served beside its
    // siblings, `x/index.md` as the folder `x/`. `.md` links are tried beside the
    // Markdown file first, because the per-page step writes root links that way.
    const page = existsSync(resolve(docsRoot, fileRef)) ? fileRef : fileRef.replace(/(\/index)?\.md$/, '/');
    const fromPage = new URL(href, `${BASE_URL}/${page}`);
    const fromFile = new URL(href, `${BASE_URL}/md/${fileRef}`);
    const [first, second] = fromFile.pathname.endsWith('.md') ? [fromFile, fromPage] : [fromPage, fromFile];
    return publicUrl(first) ?? publicUrl(second);
  };
}
