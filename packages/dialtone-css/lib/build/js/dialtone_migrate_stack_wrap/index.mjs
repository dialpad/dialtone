#!/usr/bin/env node

// Report-only: lists d-fw-wrap on DtStack with what to do, and never changes files.
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitEnvironment } from '../dialtone_migrate/git_environment.mjs';
import {
  parseAttributes, SET_WRAP_BY_HAND, stackWrapSupport, wrapConflict,
} from '../dialtone_migrate/stack_wrap_support.mjs';

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
// The exact class token: d-fw-wrap-reverse and responsive md:d-fw-wrap have no prop equivalent.
const WRAP_TOKEN = /(?<=^|\s)d-fw-wrap(?=\s|$)/;
const WRAP_IN_BINDING = /(?<=['"`\s])d-fw-wrap(?=['"`\s])/;
// Any mention in the tag's text, used before parsing so a tag that fails to parse is reported.
const WRAP_MENTION = /(?<![\w:-])d-fw-wrap(?![\w-])/;

// Tokenize markup without reserializing it. Attribute values, comments, interpolation
// strings and raw-text elements must never expose their quoted examples as live tags.
function * openingTags (content, vue) {
  const tokens = new RegExp([
    /<!--[\s\S]*?(?:-->|$)/.source,
    /\{\{(?:[^'"`]|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)*?\}\}/.source,
    /<\/?([A-Za-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/.source,
  ].join('|'), 'g');
  const stack = [];
  let match;
  while ((match = tokens.exec(content))) {
    if (!match[1]) continue;
    const tag = match[1];
    const closing = match[0].startsWith('</');
    if (closing) {
      const index = stack.map(entry => entry.tag).lastIndexOf(tag);
      if (index !== -1) stack.length = index;
      continue;
    }
    const inTemplate = !vue || stack[0]?.tag === 'template';
    const attrs = parseAttributes(match[0], tag.length + 1);
    const pre = stack.some(entry => entry.pre) || attrs?.some(attr => attr.name === 'v-pre');
    if (inTemplate && !pre && (tag === 'dt-stack' || tag === 'DtStack')) {
      yield { start: match.index, text: match[0], attrs };
    }
    const preprocessed = vue && stack.length === 0 && tag === 'template' && attrs?.some(attr => attr.name === 'lang' && attr.value !== 'html');
    const raw = /^(?:script|style|textarea|title|xmp|iframe|noembed|noscript)$/i.test(tag) || (vue && stack.length === 0 && tag !== 'template') || preprocessed;
    if (raw && !match[0].endsWith('/>')) {
      const end = new RegExp(`</${tag}\\s*>`, 'gi');
      end.lastIndex = tokens.lastIndex;
      const close = end.exec(content);
      tokens.lastIndex = close ? end.lastIndex : content.length;
      continue;
    }
    if (!match[0].endsWith('/>') && !VOID_TAGS.has(tag.toLowerCase())) stack.push({ tag, pre });
  }
}

// Drops each d-fw-wrap token with one neighboring whitespace run; other spacing is kept.
export const USE_WRAP_PROP = 'Replace d-fw-wrap with the wrap prop.';

/**
 * Lists the Stacks in `content` that use d-fw-wrap, without changing anything. A static
 * d-fw-wrap with nothing competing is `ready` for the wrap prop; every other use carries
 * the reason it needs a closer look and what to do by hand.
 * @returns {{ line: number, column: number, ready: boolean, reason: string, action: string }[]}
 */
export function listCandidates (content, { vue = false } = {}) {
  const candidates = [];
  const add = (start, ready, reason, action) => {
    const before = content.slice(0, start);
    candidates.push({ line: before.split('\n').length, column: start - before.lastIndexOf('\n'), ready, reason, action });
  };
  for (const tag of openingTags(content, vue)) {
    if (!WRAP_MENTION.test(tag.text)) continue;
    if (!tag.attrs) {
      add(tag.start, false, 'Cannot parse attributes safely', SET_WRAP_BY_HAND);
      continue;
    }
    const classAttr = tag.attrs.find(attr => attr.name === 'class');
    const bindings = tag.attrs.filter(attr => /^(?::|v-bind:)class(?:\.|$)/.test(attr.name) && WRAP_IN_BINDING.test(attr.value ?? ''));
    const hasStaticWrap = WRAP_TOKEN.test(classAttr?.value ?? '');
    if (!hasStaticWrap && !bindings.length) continue;
    const problem = (hasStaticWrap && wrapConflict(tag.attrs, classAttr.value, { html: !vue })) ||
      (bindings.length && { reason: 'd-fw-wrap is in a dynamic class binding', action: SET_WRAP_BY_HAND });
    if (problem) add(tag.start, false, problem.reason, problem.action);
    else add(tag.start, true, 'Static d-fw-wrap', USE_WRAP_PROP);
  }
  return candidates;
}

// Match the master runner's health-check exclusions without changing other stages.
const IGNORE = ['node_modules', 'dist', '.git', '.vuepress/public', '.vuepress/.temp', '.vuepress/.cache', 'storybook-static', 'compiled'];

async function filesIn (dir) {
  const files = [];
  async function walk (currentDir) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch { return; }
    // Nested repositories need their own --cwd and ignore context.
    if (currentDir !== dir && entries.some(entry => entry.name === '.git')) return;
    for (const entry of entries) {
      const file = path.join(currentDir, entry.name);
      const segments = '/' + file.split(path.sep).join('/') + '/';
      if (IGNORE.some(ignored => segments.includes(`/${ignored}/`))) continue;
      if (entry.isDirectory()) await walk(file);
      // Markdown mixes prose about markup with live markup, so it is never scanned.
      else if (entry.isFile() && /\.(?:vue|html)$/.test(entry.name)) files.push(file);
    }
  }
  await walk(dir);
  if (!files.length) return files;
  try {
    const input = files.join('\0') + '\0';
    const output = execFileSync('git', ['check-ignore', '--stdin', '-z'], {
      input, cwd: dir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
      env: gitEnvironment(dir),
      maxBuffer: Math.max(1024 * 1024, Buffer.byteLength(input) + 1),
    });
    const ignored = new Set(output.split('\0'));
    return files.filter(file => !ignored.has(file));
  } catch (error) {
    const notRepository = error.status === 128 && error.stderr?.includes('not a git repository');
    if (error.status === 1 || notRepository || error.code === 'ENOENT') return files;
    throw error;
  }
}

async function main () {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: dialtone-migrate --only stack-wrap [--cwd <path>]\nLists each d-fw-wrap class on DtStack with what to do. It never changes files.\nThe wrap prop needs @dialpad/dialtone 10.6.0 or @dialpad/dialtone-vue 4.4.0; on an older or unknown\nDtStack, each use is listed as one to keep.\nScans .vue and .html files; Markdown is skipped.\nNested Git repositories are skipped; target each explicitly with --cwd.');
    return;
  }
  const cwdIndex = args.indexOf('--cwd');
  if (cwdIndex !== -1 && (!args[cwdIndex + 1] || args[cwdIndex + 1].startsWith('--'))) throw new Error('--cwd requires a path');
  const cwd = path.resolve(cwdIndex === -1 ? process.cwd() : args[cwdIndex + 1]);
  const counts = { ready: 0, review: 0, kept: 0 };
  for (const file of await filesIn(cwd)) {
    const candidates = listCandidates(await fs.readFile(file, 'utf8'), { vue: file.endsWith('.vue') });
    if (!candidates.length) continue;
    const relative = path.relative(cwd, file);
    const support = stackWrapSupport(path.dirname(file));
    for (const { line, column, ready, reason, action } of candidates) {
      // Without the prop there is nothing to change by hand either.
      const [kind, why, what] = !support.supported
        ? ['kept', `Keep d-fw-wrap: ${support.reason}`, support.action]
        : [ready ? 'ready' : 'review', reason, action];
      counts[kind]++;
      console.log(`${relative}:${line}:${column}: ${why}. ${what}`);
    }
  }
  console.log(`Stack wrap: ${counts.ready} can use the wrap prop, ${counts.review} to review by hand, ` +
    `${counts.kept} to keep (DtStack has no wrap prop, or its version is unknown). No files were changed.`);
}

try {
  if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await main();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
