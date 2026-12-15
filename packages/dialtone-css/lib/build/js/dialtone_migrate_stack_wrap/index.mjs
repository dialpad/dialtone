#!/usr/bin/env node

import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { gitEnvironment } from '../dialtone_migrate/git_environment.mjs';
import { stackWrapSupport, wrapCompetitor } from '../dialtone_migrate/stack_wrap_support.mjs';

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
// The exact class token: d-fw-wrap-reverse and responsive md:d-fw-wrap have no prop equivalent.
const WRAP_TOKEN = /(?<=^|\s)d-fw-wrap(?=\s|$)/;
const WRAP_IN_BINDING = /(?<=['"`\s])d-fw-wrap(?=['"`\s])/;
// Any mention in the tag's text, used before parsing so a tag that fails to parse is reported.
const WRAP_MENTION = /(?<![\w:-])d-fw-wrap(?![\w-])/;

// Markdown inline code spans are prose about markup, not markup.
const MARKDOWN_CODE_SPAN = /(?<!`)(?<ticks>`{1,2})(?!`)[^\n]*?[^`\n]\k<ticks>(?!`)/;

// Fenced code blocks in a language other than vue or html hold no live markup.
function inertFences (content) {
  const ranges = [];
  const fenceLine = /^ {0,3}(`{3,}|~{3,})([^\n]*)$/gm;
  let open = null;
  let match;
  while ((match = fenceLine.exec(content))) {
    const [line, fence, info] = match;
    if (!open) {
      if (fence[0] === '`' && info.includes('`')) continue;
      open = { fence, start: match.index, live: /^\s*(?:vue|html)\b/.test(info) };
    } else if (fence[0] === open.fence[0] && fence.length >= open.fence.length && !info.trim()) {
      if (!open.live) ranges.push([open.start, match.index + line.length]);
      open = null;
    }
  }
  if (open && !open.live) ranges.push([open.start, content.length]);
  return ranges;
}

// Tokenize markup without reserializing it. Attribute values, comments, interpolation
// strings and raw-text elements must never expose their quoted examples as live tags.
function * openingTags (content, vue, markdown) {
  const tokens = new RegExp([
    ...(markdown ? [MARKDOWN_CODE_SPAN.source] : []),
    /<!--[\s\S]*?(?:-->|$)/.source,
    /\{\{(?:[^'"`]|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)*?\}\}/.source,
    /<\/?(?<tag>[A-Za-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/.source,
  ].join('|'), 'g');
  const inert = markdown ? inertFences(content) : [];
  const stack = [];
  let match;
  while ((match = tokens.exec(content))) {
    const fence = inert.find(([start, end]) => match.index >= start && match.index < end);
    if (fence) {
      tokens.lastIndex = fence[1];
      continue;
    }
    const tag = match.groups.tag;
    if (!tag) continue;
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

function parseAttributes (text, start) {
  const attrs = [];
  const pattern = /\s+([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/y;
  let cursor = start;
  while (!/^\s*\/?\s*>$/.test(text.slice(cursor))) {
    pattern.lastIndex = cursor;
    const match = pattern.exec(text);
    if (!match) return null;
    attrs.push({ name: match[1], value: match[2] ?? match[3] ?? match[4], start: cursor, end: pattern.lastIndex,
      prefix: match[0].slice(0, match[0].indexOf(match[1])) });
    cursor = pattern.lastIndex;
  }
  return attrs;
}

function propName (name) {
  return name.replace(/^(?::|\.|v-bind:|v-model:)/, '').split('.')[0];
}

// Drops each d-fw-wrap token with one neighboring whitespace run; other spacing is kept.
function withoutWrapClass (value) {
  return value.replace(/\s+d-fw-wrap(?=\s|$)/g, '').replace(/^d-fw-wrap(?:\s+|$)/, '');
}

const SET_BY_HAND = 'Set the wrap prop and remove d-fw-wrap manually.';

// Why the rewrite is uncertain, and what to do by hand, or null.
function uncertainty (attrs, classValue) {
  if (attrs.some(attr => attr.name === 'v-bind' || attr.name.includes('['))) {
    return { reason: 'Spread or dynamic argument may set wrap or class', action: SET_BY_HAND };
  }
  if (attrs.some(attr => propName(attr.name) === 'wrap')) {
    return { reason: 'wrap is already set alongside d-fw-wrap', action: SET_BY_HAND };
  }
  const styles = attrs.filter(attr => propName(attr.name) === 'style').map(attr => attr.value ?? '');
  return wrapCompetitor(classValue.split(/\s+/), styles);
}

export function transformContent (content, { vue = false, markdown = false } = {}) {
  const edits = [];
  const diagnostics = [];
  let count = 0;
  const report = (start, reason, action) => {
    const before = content.slice(0, start);
    diagnostics.push({ line: before.split('\n').length, column: start - before.lastIndexOf('\n'), reason, action });
  };
  for (const tag of openingTags(content, vue, markdown)) {
    if (!WRAP_MENTION.test(tag.text)) continue;
    if (!tag.attrs) {
      report(tag.start, 'Cannot parse attributes safely', SET_BY_HAND);
      continue;
    }
    const classAttr = tag.attrs.find(attr => attr.name === 'class');
    const bindings = tag.attrs.filter(attr => /^(?::|v-bind:)class$/.test(attr.name) && WRAP_IN_BINDING.test(attr.value ?? ''));
    const hasStaticWrap = WRAP_TOKEN.test(classAttr?.value ?? '');
    if (!hasStaticWrap && !bindings.length) continue;
    const problem = (hasStaticWrap && uncertainty(tag.attrs, classAttr.value)) ||
      (bindings.length && { reason: 'd-fw-wrap is in a dynamic class binding', action: SET_BY_HAND });
    if (problem) {
      report(tag.start, problem.reason, problem.action);
      continue;
    }
    const attrStart = tag.start + classAttr.start;
    const nameStart = attrStart + classAttr.prefix.length;
    const attrEnd = tag.start + classAttr.end;
    const rest = withoutWrapClass(classAttr.value);
    if (!rest.trim()) {
      edits.push({ start: nameStart, end: attrEnd, text: 'wrap' });
    } else {
      const attrText = content.slice(nameStart, attrEnd);
      const quote = /["']$/.test(attrText) ? attrText.at(-1) : '';
      const valueStart = attrEnd - quote.length - classAttr.value.length;
      edits.push({ start: valueStart, end: attrEnd - quote.length, text: rest });
      // `wrap` goes just before class, on its own line when class is on its own line.
      edits.push({ start: attrStart, end: attrStart, text: `${classAttr.prefix}wrap` });
    }
    count++;
  }
  let transformed = content;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    transformed = transformed.slice(0, edit.start) + edit.text + transformed.slice(edit.end);
  }
  return { transformed, count, diagnostics };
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
      else if (entry.isFile() && /\.(?:vue|html|md)$/.test(entry.name)) files.push(file);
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
    console.log('Usage: dialtone-migrate --only stack-wrap [--cwd <path>] [--dry-run] [--yes]\nReplace a static d-fw-wrap class on DtStack with the wrap prop, where the installed DtStack has it\n(@dialpad/dialtone 10.6.0 or @dialpad/dialtone-vue 4.4.0). Otherwise the class is kept.\nNested Git repositories are skipped; target each explicitly with --cwd.');
    return;
  }
  const cwdIndex = args.indexOf('--cwd');
  if (cwdIndex !== -1 && (!args[cwdIndex + 1] || args[cwdIndex + 1].startsWith('--'))) throw new Error('--cwd requires a path');
  const cwd = path.resolve(cwdIndex === -1 ? process.cwd() : args[cwdIndex + 1]);
  const changes = [];
  let kept = 0;
  let manual = 0;
  for (const file of await filesIn(cwd)) {
    const content = await fs.readFile(file, 'utf8');
    const result = transformContent(content, { vue: file.endsWith('.vue'), markdown: file.endsWith('.md') });
    const relative = path.relative(cwd, file);
    const found = result.count + result.diagnostics.length;
    if (!found) continue;
    const support = stackWrapSupport(path.dirname(file));
    if (!support.supported) {
      // Without the prop there is nothing to change by hand either.
      kept += found;
      console.log(`${relative}: kept ${found} d-fw-wrap: ${support.reason}. ${support.action}`);
      continue;
    }
    manual += result.diagnostics.length;
    for (const diagnostic of result.diagnostics) {
      console.log(`${relative}:${diagnostic.line}:${diagnostic.column}: ${diagnostic.reason}. ${diagnostic.action}`);
    }
    if (result.count) changes.push({ file, ...result });
  }
  const converted = changes.reduce((sum, change) => sum + change.count, 0);
  console.log(`Stack wrap: ${converted} to convert, ${kept} kept (no wrap prop in the installed DtStack), ${manual} manual review.`);
  if (args.includes('--dry-run')) {
    console.log('--dry-run: No files were modified.');
    return;
  }
  if (!changes.length) return;
  if (!args.includes('--yes')) {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question('Apply Stack wrap changes? (y/N) ');
    prompt.close();
    if (!/^y(?:es)?$/i.test(answer.trim())) return;
  }
  for (const { file, transformed } of changes) await fs.writeFile(file, transformed, 'utf8');
}

try {
  if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await main();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
