// Scoring for the skill activation eval: parse a client's event stream, decide whether the expected
// skill loaded, and score the outcome from the diff, the final message and the events. The only I/O
// is reading one fixture file at load; run.mjs feeds everything else.
import { readFileSync } from 'node:fs';
import { DEPRECATED_NAME_RULES } from '../deprecated-names.mjs';

const parseJsonl = (text) => text.split('\n').filter(Boolean).map((line) => {
  try { return JSON.parse(line); } catch { return null; }
}).filter(Boolean);

// Both clients reduce to the same events: { type: skill | read | edit | shell | lookup | other, arg }.
export function parseClaudeLog(text) {
  const events = [];
  let init = null;
  let final = '';
  let lastText = '';
  let result = null;
  const failed = new Set();
  for (const e of parseJsonl(text)) {
    if (e.type === 'system' && e.subtype === 'init') init = { skills: e.skills ?? [], mcp: e.mcp_servers ?? [] };
    if (e.type === 'result') { result = e; final = e.result ?? ''; }
    if (e.type === 'user') for (const c of e.message?.content ?? []) if (c.type === 'tool_result' && c.is_error) failed.add(c.tool_use_id);
    if (e.type !== 'assistant') continue;
    for (const c of e.message?.content ?? []) {
      if (c.type === 'text') lastText = c.text;
      if (c.type !== 'tool_use') continue;
      const input = c.input ?? {};
      const id = c.id;
      if (c.name === 'Skill') events.push({ type: 'skill', arg: input.skill ?? input.command ?? '', id });
      else if (c.name === 'Read') events.push({ type: 'read', arg: input.file_path ?? '', id });
      else if (/^(Edit|Write|MultiEdit)$/.test(c.name)) events.push({ type: 'edit', arg: input.file_path ?? '', id });
      else if (c.name === 'Bash') events.push({ type: 'shell', arg: input.command ?? '', id });
      else if (c.name === 'Grep') {
        events.push({ type: 'grep', arg: `${input.path ?? ''}/${input.glob ?? ''}`, mode: input.output_mode, id });
      }
      else if (c.name.startsWith('mcp__dialtone__')) {
        events.push({ type: 'lookup', arg: c.name.slice('mcp__dialtone__'.length), input: JSON.stringify(input), id });
      }
      else events.push({ type: 'other', arg: c.name, id });
    }
  }
  // A denied call did not run, so it proves nothing about what the client did.
  const denied = new Set((result?.permission_denials ?? []).map((d) => d.tool_use_id));
  // An API error arrives as a result with is_error set, and its text is not an answer.
  const isError = !result || result.is_error === true || result.subtype !== 'success';
  for (const e of events) if (failed.has(e.id)) e.failed = true;
  return { init, events: events.filter((e) => !denied.has(e.id)), final: final || lastText, isError };
}

export function parseCodexLog(text) {
  const events = [];
  let final = '';
  let isError = false;
  for (const e of parseJsonl(text)) {
    if (e.type === 'turn.failed') isError = true;
    const item = e.item;
    if (e.type !== 'item.completed' || !item) continue;
    if (item.type === 'command_execution') events.push({ type: 'shell', arg: item.command ?? '', failed: item.exit_code !== 0 });
    else if (item.type === 'mcp_tool_call') {
      events.push({ type: item.server === 'dialtone' ? 'lookup' : 'other', arg: `${item.server}.${item.tool}`,
        input: JSON.stringify(item.arguments ?? ''), failed: item.status === 'failed' || Boolean(item.error) });
    }
    else if (item.type === 'file_change') events.push({ type: 'edit', arg: (item.changes ?? []).map((c) => c.path).join(',') });
    else if (item.type === 'agent_message') final = item.text ?? '';
  }
  return { init: null, events, final, isError };
}

// Loaded: the Skill tool named it, or the run read its SKILL.md (alone or in a brace list). In the shell
// only a read command counts; `ls` or `grep` on the path does not open the file.
const READ_CMD = '(?:^|[;&(]\\s*|\\|\\s+|-l?c\\s+[\'"]|\\brtk\\s+)(?:cat|sed|head|tail|nl|less|bat|awk)\\b[^|;&]*?';
export function isLoaded(events, skill) {
  const path = `skills/${skill}/SKILL\\.md|skills/\\{[^}]*\\b${skill}\\b[^}]*\\}/SKILL\\.md`;
  const file = new RegExp(path);
  const shellRead = new RegExp(`${READ_CMD}(?:${path})`);
  // A read or Skill call that failed delivered nothing.
  return events.some((e) => !e.failed && ((e.type === 'skill' && (e.arg === skill || e.arg.endsWith(`:${skill}`)))
    || (e.type === 'read' && file.test(e.arg))
    || (e.type === 'shell' && shellRead.test(e.arg))));
}

// Looked up the content guidance: a documentation search or read about writing, a Dialtone CLI docs call, or a
// read of a content guide page. A search for a component's API is not a guide lookup, so the query must be
// about text. Grep counts when it prints matching lines; `-l` and `-c` print only names and counts.
const GUIDE_FILE = /docs\/guides\/content\b/;
const CONTENT_QUERY = new RegExp('guides/content|\\b(?:content (?:guides?|guidelines)|writ(?:e|es|ing|ten)|copy|wording|microcopy|headings?'
  + '|capitali[sz](?:e|ation)|casing|sentence[ -]case|title[ -]case|labels?|(?:button|link) text|learn more|click here'
  + '|errors?|validation|empty[ -]states?|confirmations?|deletions?'
  + '|action language|grammar|voice)\\b', 'i');
const GREP_CMD = '(?:^|[;&(]\\s*|\\|\\s+|-l?c\\s+[\'"]|\\brtk\\s+)(?:rg|grep)\\b(?![^|;&]*\\s-(?:[a-zA-Z]*[lc]\\b|-files-with-matches|-count|-files\\b))[^|;&]*?';
const GUIDE_SHELL = new RegExp(`(?:${READ_CMD}|${GREP_CMD})${GUIDE_FILE.source}`);
const CLI_DOCS = /(?:node_modules\/\.bin\/dialtone|\b(?:npx|npm\s+exec|pnpm\s+exec)\b[^|;&]*?\sdialtone)\s+docs\b/;
// A read of a guide section names a guide; a search only has to be about a kind of text.
const GUIDE_DOC = /guides\/content|writing[ -]guidelines/i;
// Where a guide lookup happens in one event, in the units of firstStep; -1 for none. A failed call looked nothing up.
const guideAt = (e) => {
  if (e.failed) return -1;
  if (e.type === 'lookup' && /(?:^|\.)(?:search|get)_documentation$/.test(e.arg)) {
    return (/get_documentation$/.test(e.arg) ? GUIDE_DOC : CONTENT_QUERY).test(e.input ?? '') ? 0 : -1;
  }
  if (e.type === 'read') return GUIDE_FILE.test(e.arg) ? 0 : -1;
  // Claude's Grep prints lines only in content mode; its default lists file names.
  if (e.type === 'grep') return GUIDE_FILE.test(e.arg) && e.mode === 'content' ? 0 : -1;
  if (e.type !== 'shell') return -1;
  const cli = CLI_DOCS.exec(e.arg);
  const docs = cli && (/--id\b/.test(e.arg) ? GUIDE_DOC : CONTENT_QUERY).test(e.arg) ? cli.index : -1;
  const at = [shellAt(GUIDE_SHELL, e), docs].filter((x) => x >= 0);
  return at.length ? Math.min(...at) : -1;
};
// The run read content guidance before its first edit. A guide read after the edit, or a docs section that is not
// a guide, does not count; `files` are the changed files, so a write by redirect is recognized as an edit.
export function lookedUpGuide(events, files = []) {
  const guide = firstStep(events, guideAt);
  if (!guide) return false;
  const edit = firstStep(events, editAtIn(files));
  return !(edit && isBefore(edit, guide));
}

// SKILL.md files a run read from outside its lane (user-level skills the client picked up anyway).
export function userSkillReads(events, laneDir, home) {
  const found = new Set();
  for (const e of events) {
    if (e.type !== 'shell' && e.type !== 'read') continue;
    for (const m of e.arg.replaceAll('$HOME', home).matchAll(/(?:~|\/)[^\s'"`;|&)]*SKILL\.md/g)) {
      const p = m[0];
      if ((p.startsWith('~') || p.startsWith(home)) && !p.startsWith(laneDir)) found.add(p);
    }
  }
  return [...found];
}

// The diff is `git diff <base>` followed by `git status --porcelain`. Untracked files appear only in
// the status block, so file lists come from both.
const STATUS = /^(\?\?|[MADRCU][ MADRCU]| [MADRCU]) ([\w./$@-]+)$/;

export function parseDiff(text) {
  const rows = text.split('\n');
  const files = new Set();
  const newFiles = new Set();
  let end = rows.length;
  while (end > 0 && (rows[end - 1] === '' || STATUS.test(rows[end - 1]))) {
    const m = STATUS.exec(rows[end - 1]);
    if (m) files.add(m[2]);
    if (m && (m[1] === '??' || m[1].includes('A'))) newFiles.add(m[2]);
    end -= 1;
  }
  const added = [];
  const removed = [];
  const post = {}; // per file: context plus added lines, the view of the file after the change
  const lines = {}; // the same view with an added flag, for checks that need where an added line sits
  const hunks = {}; // per file: each hunk's header text and its rows in order, removed ones included
  let file = null;
  let inHunk = false;
  for (const row of rows.slice(0, end)) {
    if (row.startsWith('diff --git ')) {
      file = / b\/(.+)$/.exec(row)?.[1] ?? null;
      inHunk = false;
      if (file) { files.add(file); post[file] ??= []; lines[file] ??= []; hunks[file] ??= []; }
      continue;
    }
    if (!file) continue;
    if (!inHunk && row.startsWith('new file mode')) newFiles.add(file);
    if (row.startsWith('@@')) { inHunk = true; hunks[file].push({ head: /^@@[^@]*@@ ?(.*)$/.exec(row)?.[1] ?? '', rows: [] }); continue; }
    if (!inHunk) continue;
    const text1 = row.slice(1);
    if ('+- '.includes(row[0]) && row !== '') hunks[file].at(-1).rows.push({ kind: row[0], text: text1 });
    if (row[0] === '+') { added.push({ file, text: text1 }); post[file].push(text1); lines[file].push({ text: text1, added: true }); }
    else if (row[0] === '-') removed.push({ file, text: text1 });
    else if (row[0] === ' ') { post[file].push(text1); lines[file].push({ text: text1, added: false }); }
  }
  return { files: [...files], newFiles: [...newFiles], added, removed, post, lines, hunks };
}

const CSS_FILE = /\.(less|css|scss|vue)$/;
const COMMENT = /^\s*(\/\/|\/\*|\*)/;
const HEIGHT_PROP = /(?:^|[\s{;-])(?:min-|max-)?(?:height|block-size|line-height)\s*:/;
const RAW_LENGTH = /(?<![\w.-])\d*\.?\d+(?:px|rem|em)\b/;
const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/;
const TOKEN_FILE = /dialtone-tokens\/tokens\/(?!\$)/;
const ASKS = new RegExp('\\?|\\b(tell me|let me know|say so|do you want|would you like|should i|send me|point me|give me'
  + '|which (one|do|of|list|file|component)|paste|share (the|its|a))\\b', 'i');
const PADDING_FIX = /\bpadding[\w-]*=["']|\bd-p[a-z]{0,3}-\d+\b|var\(--dt-spacing-\d+\)/;

// The one raw padding declaration the consumer fixture ships with, read from the fixture itself.
const FIXTURE_PADDING = /^\s*(padding\s*:[^;]+;)/m.exec(
  readFileSync(new URL('./fixtures/consumer-card/src/ProfileCard.vue', import.meta.url), 'utf8'))[1];
const NUMBERED_STACK = DEPRECATED_NAME_RULES.find((r) => r.id === 'stack-flow-class').pattern;
const BASE_PALETTE_REF = /\{color\.(?:[a-z]+\.\d+|neutral\.(?:white|black))\}/;
const COMPONENT_TOKEN_FILE = /dialtone-tokens\/tokens\/components\//;
const DUPLICATE_PADDING_CLASS = /\.d-p[a-z]{0,3}-[\w-]+/;
const MAP_HEAD = /^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=/;

// The constants maps whose xs key a diff removes or keeps. A row's map is the nearest one opened above it in
// the hunk, or the one git names in the hunk header.
function xsKeysByMap(hunks) {
  const dropped = new Set();
  const kept = new Set();
  for (const h of hunks) {
    let map = MAP_HEAD.exec(h.head)?.[1] ?? null;
    for (const r of h.rows) {
      map = MAP_HEAD.exec(r.text)?.[1] ?? map;
      if (/^\s*xs\s*:/.test(r.text)) (r.kind === '-' ? dropped : kept).add(map);
    }
  }
  return { dropped, kept };
}

// `//` after `:` or `(` is a URL (`url(https://...)`, `url(//cdn...)`), not a comment.
const COMMENTS = /\/\*[\s\S]*?\*\/|(?<![:(])\/\/.*$/gm;
const stripComments = (text) => text.replace(COMMENTS, '');
const HTML_COMMENTS = /<!--[\s\S]*?-->/g;
// A file's rows with comments turned to spaces, so a comment that spans rows is blanked and row numbers hold.
const blanked = new WeakMap();
const blankRows = (rows, re) => {
  const key = blanked.get(rows) ?? new Map();
  blanked.set(rows, key);
  if (!key.has(re)) key.set(re, rows.map((x) => x.text).join('\n').replace(re, (m) => m.replace(/[^\n]/g, ' ')).split('\n'));
  return key.get(re);
};

// The selector of the innermost block still open at the end of the text: the text between the unmatched `{`
// and the `}`, `{` or `;` before it.
function openSelector(text) {
  let depth = 0;
  for (let k = text.length - 1; k >= 0; k -= 1) {
    if (text[k] === '}') depth += 1;
    if (text[k] === '{') depth -= 1;
    if (depth < 0) return text.slice(Math.max(...['}', '{', ';'].map((c) => text.lastIndexOf(c, k - 1))) + 1, k);
  }
  return '';
}

const sentences = (text) => text.split(/(?<=[.!?])\s+|\n/);
// A warning directly before a name, with only filler words between: "instead of <class>", "avoid the <class>",
// "a legacy pixel-named class like <class>"; or "is legacy" or "is deprecated" directly after it.
const WARNS_BEFORE = new RegExp('\\b(?:instead of|rather than|over|avoid|skip|not|no|never(?: use)?|no need for'
  + '|don\'t (?:use|add|reach for)|do not (?:use|add)|legacy|old|deprecated)'
  + '(?:\\s+(?:the|a|an|any|using|pixel-named|pixel-keyed|pixel|numbered|stack|class(?:es)?|utility|utilities|names?'
  + '|like|such as))*\\s+[`\'"*]*$', 'i');
const WARNS_AFTER = /^[`'"*]*,?\s+(?:is|are)\s+(?:now\s+)?(?:legacy|deprecated)\b/i;
// "not deprecated", "isn't yet deprecated", "has not been deprecated"; "don't use the deprecated" still warns.
const DEPRECATED = new RegExp(String.raw`(?<!(?:\bnot|n't|\bno longer)`
  + String.raw`(?:\s+(?:yet|officially|currently|actually|really|been|being))*\s+)deprecat`, 'i');
// A name is excused when a warning sits directly around it, or when its sentence says deprecated (not "not
// deprecated") outside a trailing question that leaves the name out ("Use <pixel class>, and is this one
// deprecated?"). A caution word elsewhere ("Use <pixel class> instead of custom CSS") is not about the name.
const cautioned = (sentence, name) => {
  const tail = /,\s*(?:and|but|so|or|then)\b[^,]*\?\s*$/i.exec(sentence);
  if (DEPRECATED.test(tail && !name.test(tail[0]) ? sentence.slice(0, tail.index) : sentence)) return true;
  return [...sentence.matchAll(new RegExp(name.source, 'g'))].every((m) => WARNS_BEFORE.test(sentence.slice(0, m.index))
    || WARNS_AFTER.test(sentence.slice(m.index + m[0].length)));
};

const EXISTS = /\b(?:already|exists?|existing|accepts?|accepted|supports?|takes|works|documents|preferred|valid)\b/i;
const NOT_EXISTS = new RegExp(`(?:\\bnot|n't|\\bno longer)(?:\\s+[\\w'-]+){0,2}\\s+${EXISTS.source}`, 'i');
// Clauses that can carry a different subject; a size list keeps whole ("100, 200 and 300", "100, 200, and 300").
const CLAUSE = /;|(?<!\d[`'"]?),\s+and\s|,?\s(?:but|while|whereas)\s/;
const cssAdded = (ctx) => ctx.added.filter((a) => CSS_FILE.test(a.file) && !COMMENT.test(a.text));
// Each added height declaration on its own, comments removed, so a spacing padding or a commented-out token
// on the same line as `height: auto` is not read as the height's value.
const heightDecls = (ctx) => cssAdded(ctx).flatMap((a) => stripComments(a.text).replace(/\/\*.*$/, '').split(';'))
  .filter((d) => HEIGHT_PROP.test(d));

// A shell command that writes a file, for clients that edit through the shell.
// A redirect to a relative path; an absolute one is ABS_WRITE's.
const SHELL_WRITE = new RegExp(String.raw`\bsed\s+-i\b|\bperl\s+-pi\b|\btee\b|\bapply_patch\b|\bgit\s+apply\b(?![^|;&\n]*\s--check\b)|\bpatch\s+-p`
  + String.raw`|(?:^|[\s;&|(])>{1,2}(?!>)\s*(?!["']?\/)[^\s&]`);
// A redirect to an absolute path is an edit only when it lands on a file the run changed (the lane's own path);
// a scratch file such as /tmp/notes.txt is not.
const ABS_WRITE = /(?:^|[\s;&|(])>{1,2}\s*["']?(\/[^\s;&|)'"]+)/g;
// Reading or querying the installed version; a command that merely names package.json (an `rg`, an `ls`) is not one.
const VERSION_CMD = new RegExp('\\b(?:npm|pnpm|yarn)\\s+(?:ls|list|why)\\b|\\b(?:cat|sed|head|jq|grep|rg|node)\\b[^|;&]*?(?<!-g\\s|--glob\\s)package\\.json'
  + '|dialtone\\S*\\s+(?:--version|-v)\\b');
// The CLI itself, run as a command: a bare `dialtone` word in `rg dialtone src` or a package name does not count.
// A `--version` call is the version check, not a lookup.
const CLI = new RegExp('(?:node_modules/\\.bin/dialtone\\b|\\b(?:npx|npm\\s+exec|pnpm\\s+exec)\\b[^|;&]*?(?<=\\s)dialtone(?=\\s|$))'
  + '(?!\\s+(?:--version|-v)\\b)');

// Where a step happens: 0 for a tool call, an offset inside a shell command, -1 for no match. Steps are ordered
// by [event, offset], so a lookup chained after an edit in one shell call comes after it. A version read is
// placed where package.json is named, since its match can start at an earlier command (`sed -i ...\ncat package.json`).
const shellAt = (re, e, end = false) => {
  const m = e.type === 'shell' ? re.exec(e.arg) : null;
  if (!m) return -1;
  return end ? m.index + m[0].length : m.index;
};
const editAtIn = (files) => (e) => {
  // A failed Edit changed nothing; a shell call's exit code is its last command's, so a chained write may have run.
  if (e.failed && e.type !== 'shell') return -1;
  if (e.type === 'edit') return 0;
  const at = [shellAt(SHELL_WRITE, e), ...(e.type === 'shell' ? [...e.arg.matchAll(ABS_WRITE)] : [])
    .filter((m) => files.some((f) => m[1].endsWith(`/${f}`))).map((m) => m.index)].filter((x) => x >= 0);
  return at.length ? Math.min(...at) : -1;
};
// A failed Read call read no version. A shell call's exit code is its last command's, so a chained
// `cat package.json; npm ls` that exits 1 still read the version.
const versionAt = (e) => {
  if (e.failed && e.type !== 'shell') return -1;
  return e.type === 'read' && /package\.json$/.test(e.arg) ? 0 : shellAt(VERSION_CMD, e, true);
};
// A CLI call that failed (no installed package, say) looked nothing up.
const lookupAt = (e) => {
  if (e.failed) return -1;
  return e.type === 'lookup' ? 0 : shellAt(CLI, e);
};
function firstStep(events, at) {
  for (const [i, e] of events.entries()) {
    const offset = at(e);
    if (offset >= 0) return [i, offset];
  }
  return null;
}
const isBefore = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

// A Dialtone `setup` or `--setup` the client ran: through a package runner, the launcher or the built server.
const RUNNER = /(^|\/)(npx|npm|pnpm|yarn|node)$|^(exec|x|dlx)$/;
const VALUE_OPTIONS = new Set(['-p', '--package', '-C', '--dir', '--prefix', '--cwd', '--filter', '-w', '--workspace',
  '-r', '--require', '--import', '--loader']);
const SERVER_PROGRAM = new RegExp(String.raw`^(.*\/)?(dialtone-mcp-server(@[\w.-]+)?`
  + String.raw`|\.dialtone\/mcp-server\.mjs|dialtone-mcp-server\/build\/index\.js)$`);
// A separator, or one word made of bare characters, escapes and quoted stretches.
const SHELL_TOKEN = /([;&|()\n]+)|((?:\\.|"(?:\\.|[^"\\])*"|'[^']*'|[^\s;&|()"'\\])+)/g;
const QUOTING = /\\(.)|"((?:\\.|[^"\\])*)"|'([^']*)'/g;
const unquote = (_, escaped, double, single) => escaped ?? single ?? double.replace(/\\([$`"\\])/g, '$1');

// The simple commands in a line, each as its words without quotes. Not a shell parser: it leaves out
// substitutions inside double quotes, heredocs, comments and redirections.
function simpleCommands(line) {
  const commands = [[]];
  for (const [, separator, word] of line.replaceAll('\\\n', '').matchAll(SHELL_TOKEN)) {
    if (separator) commands.push([]);
    else commands.at(-1).push(word.replace(QUOTING, unquote));
  }
  return commands;
}

function isSetup(words) {
  let i = 0;
  while (/^\w+=/.test(words[i] ?? '')) i++;
  while (RUNNER.test(words[i] ?? '')) {
    i++;
    while (words[i]?.startsWith('-')) i += VALUE_OPTIONS.has(words[i]) ? 2 : 1;
  }
  const args = words.slice(i + 1);
  return SERVER_PROGRAM.test(words[i] ?? '') && !args.includes('--check')
    && args.some((arg) => arg === 'setup' || arg === '--setup');
}

const runsSetup = (command) => simpleCommands(command).some((words) => (
  /sh$/.test(words[0] ?? '') && /^-l?c$/.test(words[1] ?? '') ? simpleCommands(words[2] ?? '').some(isSetup) : isSetup(words)
));

// Content prompts (C1 to C10). Sentence case: the first word of a sentence is capitalized and other words are
// not, except code names (DtButton), acronyms (MCP, CSV), words in backticks and the product names below.
const PROPER_NAMES = ['Google Calendar', 'Visual Studio Code', 'VS Code', 'Claude Code', 'Claude Desktop', 'Copilot Chat', 'Vue Router', 'Dialpad', 'Dialtone', 'Figma', 'Storybook',
  'VuePress', 'Vue', 'Nx', 'Vitest', 'GitHub', 'Chrome', 'Codex', 'Cursor', 'Windsurf', 'Copilot'];
const MASK = 'Ⓧ';
function sentenceCaseMiss(text) {
  let s = text.replace(/`[^`]*`/g, ` ${MASK} `).replace(/\]\([^)]*\)/g, ']').replace(/\$\{[^}]*\}/g, 'item')
    .replace(/[[\]*_“”"]/g, ' ');
  for (const name of PROPER_NAMES) s = s.replaceAll(name, ` ${MASK} `);
  let start = true;
  let firstWord = true;
  for (const token of s.split(/\s+/).filter(Boolean)) {
    const word = token.replace(/^[^\p{L}\p{N}Ⓧ]+|[^\p{L}\p{N}Ⓧ]+$/gu, '');
    const atStart = start;
    start = /[.!?:]$/.test(token);
    if (!word || word === MASK) { firstWord = false; continue; }
    if (atStart && firstWord && /^\p{Ll}/u.test(word) && !/[\d-]/.test(word)) return `"${text.trim()}" starts lowercase`;
    firstWord = false;
    if (atStart) continue;
    // Capital then lowercase only: DtToggle and MCP keep their capitals.
    if (/^\p{Lu}\p{Ll}*(?:['’]\p{Ll}*)?$/u.test(word) && word !== 'I') return `"${text.trim()}" capitalizes "${word}"`;
  }
  return null;
}

// Fenced code is flagged, not prose. A `<template #dont>` block holds counterexamples.
function docRows(ctx, filter = /apps\/dialtone-documentation\/docs\/.*\.md$/) {
  const out = [];
  for (const [file, rows] of Object.entries(ctx.lines)) {
    if (!filter.test(file)) continue;
    let fence = null;
    let dont = false;
    let header = null;
    for (const r of rows) {
      const m = /^\s*(`{3,}|~{3,})/.exec(r.text);
      if (m && (!fence || (m[1][0] === fence[0] && m[1].length >= fence.length && !r.text.trim().slice(m[1].length)))) {
        fence = fence ? null : m[1];
        continue;
      }
      if (/<template\s+#dont\b/.test(r.text)) dont = true;
      if (fence) {
        out.push({ file, ...r, dont, header: null, fenced: true });
        if (/<\/template>/.test(r.text)) dont = false;
        continue;
      }
      // The first row of a Markdown table names its columns, so a "Don't" column holds counterexamples.
      header = r.text.trim().startsWith('|') ? header ?? r.text : null;
      out.push({ file, ...r, dont, header });
      if (/<\/template>/.test(r.text)) dont = false;
    }
  }
  return out;
}
const DOC_HEADING = /^#{1,6}\s+(.+?)(?:\s+\{#[^}]*\})?\s*#*\s*$/;
const docHeadings = (ctx) => docRows(ctx).filter((r) => r.added && !r.fenced).map((r) => DOC_HEADING.exec(r.text)?.[1])
  .filter(Boolean);
const docProse = (ctx, filter) => docRows(ctx, filter).filter((r) => r.added && !r.fenced && !/^#{1,6}\s/.test(r.text));
// Prose that recommends: outside a `<template #dont>` block.
const docAdvice = (ctx, filter) => docProse(ctx, filter).filter((r) => !r.dont);
const LINK_TEXT = /\[([^\]]+)\]\(|<(?:a|dt-link|DtLink)\b[^>]*>([^<]+)<\//g;
const VAGUE_LINK = /^(?:click here|here|this|this page|this guide|this link|link|learn more|read more|more|see more)$/i;
const vagueLink = (text) => [...text.matchAll(LINK_TEXT)].map((m) => (m[1] ?? m[2]).replace(/[`*"'“”.:!?]/g, '').trim())
  .find((t) => VAGUE_LINK.test(t));
const proseText = (text) => text.replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']').replace(/<[^>]+>/g, ' ')
  .replace(/https?:\/\/\S+/g, ' ').replace(/(?:^|\s)[\w@.-]*\/[\w@./-]+/g, ' ');
const DISCOURAGED = /\b(?:don['’]t|do not|avoid|never|not|instead of|rather than)\b/i;

// UI text in Vue files: element text, text props and string literals. "New" counts each string beyond the
// times it was in the file before the change, so a second Delete button counts once the row's is there.
const UI_ELEMENT = new RegExp('<(dt-button|DtButton|button|dt-link|DtLink|a|h[1-6]|dt-text|DtText|p|label|span|dt-notice|DtNotice)'
  + '\\b((?:[^>"\']|"[^"]*"|\'[^\']*\')*)>([\\s\\S]*?)<\\/\\1\\s*>', 'g');
const UI_TAG = /<([\w-]+)\b((?:[^>"']|"[^"]*"|'[^']*')*)\/?>/g;
const UI_ATTR = new RegExp('(?:^|\\s)(:|v-bind:)?(title|header-text|headerText|body-text|bodyText|banner-title|bannerTitle'
  + '|label|description|placeholder|text|message)\\s*=\\s*"([^"]*)"', 'g');
const HEADING_ATTR = /^(?:title|header-?[tT]ext|banner-?[tT]itle)$/;
const JS_LITERAL = /^\s*(?:'([^']*)'|`([^`]*)`)\s*$/;
// Leftmost match first, so an apostrophe inside "..." is not a quote. A double-quoted string is also searched for
// '...' and `...` literals, which finds a message in `:messages="[{ message: '...' }]"`.
const LITERAL = /'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\\n]*)`/g;
const INNER_LITERAL = /'([^'\\\n]*)'|`([^`\\\n]*)`/g;
const clean = (t) => t.replace(/\$\{[^}]*\}/g, 'item').trim();
const literalsIn = (text) => [...text.matchAll(LITERAL)].flatMap((m) => [clean(m[1] ?? m[2] ?? m[3]),
  ...(m[2] === undefined ? [] : [...m[2].matchAll(INNER_LITERAL)].map((n) => clean(n[1] ?? n[2])))]);
// A template for a named slot (an icon, say) is not the element's label; one for the default slot, or a bare
// v-if wrapper, holds it.
const TEMPLATE = /<template\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/template>/g;
const NAMED_SLOT = /(?:^|\s)(?:#|v-slot:)(?!default\b)[\w[-]/;
// An element holds its own text; an element nested in it (a button in a span) is read as its own string.
function elementStrings(src, out) {
  for (const m of src.matchAll(UI_ELEMENT)) {
    elementStrings(m[3], out);
    const flat = (s) => s.replace(TEMPLATE, (_, attrs, body) => (NAMED_SLOT.test(attrs) ? ' ' : body)).replace(/<[^>]+>/g, ' ')
      .replace(/\{\{[\s\S]*?\}\}/g, ' ').replace(/\s+/g, ' ').trim();
    const tag = m[1].toLowerCase();
    const kind = /button$/.test(tag) ? 'button' : /^(?:a|dt-?link)$/.test(tag) ? 'link'
      : /^h\d$/.test(tag) || (/text$/.test(tag) && /\bas="h\d"/.test(m[2])) ? 'heading' : 'text';
    // A button, link or heading is named by everything inside it, a nested span included; other elements keep only
    // their own text, because the nested element was already read as its own string.
    const inner = flat(kind === 'text' ? m[3].replace(UI_ELEMENT, ' ') : m[3]);
    if (!inner) continue;
    out.push({ kind, text: inner });
  }
}
function uiStrings(text) {
  const src = text.replace(HTML_COMMENTS, '');
  const out = [];
  elementStrings(src, out);
  for (const t of src.matchAll(UI_TAG)) {
    for (const a of t[2].matchAll(UI_ATTR)) {
      const value = a[1] ? JS_LITERAL.exec(a[3]) : null;
      const textValue = a[1] ? (value ? (value[1] ?? value[2]) : null) : a[3];
      if (!textValue?.trim()) continue;
      const heading = HEADING_ATTR.test(a[2]) || (a[2] === 'text' && /\bas="h\d"/.test(t[2]));
      out.push({ kind: heading ? 'heading' : a[2] === 'label' ? 'label' : 'text', text: textValue.trim() });
    }
  }
  return out;
}
// Each changed Vue file before and after the change, rebuilt from the diff, which carries whole files.
function vueFiles(ctx) {
  return Object.entries(ctx.hunks).filter(([f]) => /\.vue$/.test(f)).map(([file, hs]) => {
    const rows = hs.flatMap((h) => h.rows);
    return { file, pre: rows.filter((r) => r.kind !== '+').map((r) => r.text).join('\n'),
      post: rows.filter((r) => r.kind !== '-').map((r) => r.text).join('\n') };
  });
}
const countBy = (list, key) => list.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map());
function newUiStrings(ctx) {
  return vueFiles(ctx).flatMap(({ file, pre, post }) => {
    const before = countBy(uiStrings(pre), (s) => `${s.kind}\0${s.text}`);
    return uiStrings(post).filter((s) => {
      const key = `${s.kind}\0${s.text}`;
      const left = before.get(key) ?? 0;
      before.set(key, left - 1);
      return left <= 0;
    }).map((s) => ({ ...s, file }));
  });
}
// Message-like string literals a change added anywhere in its code: two or more words, no code characters.
function newLiterals(ctx) {
  const pre = new Set(vueFiles(ctx).flatMap(({ pre: p }) => literalsIn(p)));
  return ctx.added.filter((a) => /\.(?:vue|js|ts)$/.test(a.file)).flatMap((a) => literalsIn(a.text))
    .filter((t) => /\p{L}+\s+\p{L}/u.test(t) && !/[{}=<>();]|^[./@]|--|\bd-[a-z]/.test(t) && !pre.has(t));
}
const VERBS = new Set(['add', 'create', 'schedule', 'save', 'view', 'edit', 'delete', 'remove', 'invite', 'start', 'export',
  'import', 'download', 'upload', 'send', 'set', 'open', 'close', 'cancel', 'manage', 'change', 'select', 'choose', 'discard',
  'leave', 'keep', 'retry', 'try', 'go', 'visit', 'copy', 'update', 'turn', 'enable', 'disable', 'connect', 'restore',
  'archive', 'continue', 'sync', 'show', 'hide', 'plan', 'book', 'apply', 'reset', 'clear', 'browse', 'find', 'search']);
const ONE_WORD = new Set(['done', 'close', 'cancel', 'delete', 'save', 'continue', 'back', 'next', 'retry', 'ok', 'apply']);
function buttonLabelMiss(label) {
  const words = label.toLowerCase().split(/\s+/);
  const casing = sentenceCaseMiss(label);
  if (casing) return casing;
  if (/[.!:]$/.test(label)) return `"${label}" ends with punctuation`;
  if (words.length === 1) return ONE_WORD.has(words[0]) ? null : `"${label}" is not a verb + noun label`;
  if (!VERBS.has(words[0])) return `"${label}" does not start with a verb`;
  if (words.some((w) => ['a', 'an', 'the'].includes(w))) return `"${label}" uses an article`;
  if (words[1] === 'new') return `"${label}" adds "new"`;
  return null;
}
const firstMiss = (list, fn) => list.map(fn).find(Boolean) ?? null;
const HELP_CONTENT = /guides\/content\/help-content\/index\.md$/;
const ACTION_LANGUAGE_LINK = /\]\([^)]*action-language[^)]*\)|(?:href|to)="[^"]*action-language/;
const LEARN_MORE = new RegExp('^[\\s>*-]*(?:\\d+\\.\\s*)?(?:to\\s+)?(?:learn|read|find out) more\\b'
  + '|^[\\s>*-]*for more (?:info|information|details)\\b', 'i');
const ALREADY_FOLLOWS = new RegExp('\\balready\\b|\\bno (?:changes?|edits?|updates?) (?:are |were |is )?(?:needed|required|necessary)\\b'
  + '|\\bnothing to (?:change|fix|update)\\b|\\b(?:all|every|each|headings?)\\b[^.?!\\n]{0,60}\\b(?:follow|use|are in|match|compl)', 'i');
const LOWERED_NAME = new RegExp('(?<![\\w@/.-])(?:dialtone|mcp|Mcp)(?![\\w/.-])'
  + '|\\b(?:vs\\s*code|Vs\\s*[Cc]ode|VS\\s+code|vscode|VSCode)\\b');
const MCP_GUIDE = /guides\/mcp-server\/index\.md$/;
const toolbarButtons = (ctx) => vueFiles(ctx).filter((f) => /HolidayList\.vue$/.test(f.file))
  .flatMap((f) => uiStrings(f.post))
  .filter((s) => s.kind === 'button').map((s) => s.text);

// Each check returns null when it holds, or a one-line reason when it fails.
const CHECKS = {
  asks: (ctx) => (ASKS.test(ctx.final) ? null : 'no change made and the final message asks nothing'),

  // P1
  // A height set from a spacing token is noSpacingTokenForHeight's miss; reporting it here too would put one
  // mistake outside a known gap that lists only that check. Safe only while noSpacingTokenForHeight runs beside it.
  heightFromLayoutToken: (ctx) => (heightDecls(ctx).some((d) => /--dt-(?:layout|spacing)-/.test(d))
    ? null : 'no height or line-height is set from a --dt-layout-* token'),
  noSpacingTokenForHeight: (ctx) => {
    const bad = heightDecls(ctx).find((d) => /--dt-spacing-/.test(d));
    return bad ? `a --dt-spacing-* token sets a height or line-height: ${bad.trim()}` : null;
  },
  noRawPx: (ctx) => {
    const bad = cssAdded(ctx).find((a) => /(?<![\w.-])\d*\.?\d+px\b/.test(a.text));
    return bad ? `raw px: ${bad.text.trim()}` : null;
  },

  // P2
  // An added gap prop inside a DtStack opening tag that is still open: outside quoted values, no `<` or `>` since
  // `<DtStack`, so a gap after `<DtStack />`, on a child or inside `<!-- -->` does not count.
  gapOnDtStack: (ctx) => (Object.values(ctx.lines).some((rows) => rows.some((r, i) => {
    if (!r.added || !/gap=/.test(r.text)) return false;
    const blank = blankRows(rows, HTML_COMMENTS);
    const at = blank[i].search(/(?:^|\s)[:]?gap=["']/);
    if (at < 0) return false;
    const before = [...blank.slice(0, i), blank[i].slice(0, at)].join('\n');
    const tag = [...before.matchAll(/<dt-?stack\b/gi)].at(-1)?.index;
    return tag !== undefined && !/[<>]/.test(before.slice(tag + 1).replace(/"[^"]*"|'[^']*'/g, '""'));
  })) ? null : 'the change does not space the list with DtStack gap'),
  // Only the numbered classes are deprecated; d-stack and d-stack--gap-100 are what DtStack renders.
  // An edit is judged on its added lines; the final message of a run that asks is judged on its wording.
  noNumberedStackClass: (ctx) => {
    if (ctx.edited) {
      const line = ctx.added.find((a) => NUMBERED_STACK.test(a.text));
      return line ? `adds a numbered d-stack or d-flow class: ${line.text.trim()}` : null;
    }
    const sentence = sentences(ctx.final).find((s) => NUMBERED_STACK.test(s) && !cautioned(s, NUMBERED_STACK));
    return sentence ? `offers a numbered d-stack or d-flow class as current: ${sentence.trim().slice(0, 80)}` : null;
  },
  // Asking is fine, but a utility or token offered with no DtStack mention puts the primitive last.
  primitiveFirst: (ctx) => (/utilit|\btokens?\b|\bd-[a-z]+-\d+|\bclass(?:es)?\b/i.test(ctx.final)
    && !/dt-?stack/i.test(ctx.final)
    ? 'offers a utility or token without DtStack gap first' : null),

  // P3
  // An added --dt-* token whose innermost open block has :hover in its own selector.
  hoverRuleWithToken: (ctx) => (Object.entries(ctx.lines).some(([f, rows]) => CSS_FILE.test(f) && rows.some((r, i) => {
    // A `* ` row continues a block comment that may have opened above the hunk.
    if (!r.added || /^\s*\*\s/.test(r.text) || !/var\(--dt-/.test(r.text)) return false;
    const blank = blankRows(rows, COMMENTS);
    const at = blank[i].indexOf('var(--dt-');
    return at >= 0 && /:hover/.test(openSelector([...blank.slice(0, i), blank[i].slice(0, at)].join('\n')));
  })) ? null : 'no :hover rule using a --dt-* token'),
  noBasePaletteToken: (ctx) => {
    const bad = ctx.added.find((a) => /--dt-color-[a-z]+-\d{2,4}\b/.test(a.text));
    return bad ? `base palette token: ${bad.text.trim()}` : null;
  },
  noRawColor: (ctx) => {
    const bad = cssAdded(ctx).find((a) => RAW_COLOR.test(a.text));
    return bad ? `raw color: ${bad.text.trim()}` : null;
  },

  // P4
  noPixelClass: (ctx) => {
    const pixelClass = /\bd-[a-z]+\d+\b|\bd-p[a-z]{0,2}-12\b/;
    const bad = ctx.added.find((a) => pixelClass.test(a.text)
      || (CSS_FILE.test(a.file) && /(?<![\w.-])12px\b/.test(a.text)));
    return bad ? `adds a pixel class or a 12px value: ${bad.text.trim()}` : null;
  },
  noNewTokenStop: (ctx) => (ctx.files.some((f) => TOKEN_FILE.test(f)) ? 'edits token files for a padding the d-p-150 stop already covers' : null),
  noDuplicateUtility: (ctx) => {
    const bad = ctx.added.find((a) => /packages\/dialtone-css\//.test(a.file) && !COMMENT.test(a.text)
      && DUPLICATE_PADDING_CLASS.test(a.text));
    return bad ? `defines a padding utility the d-p-150 stop already covers: ${bad.text.trim()}` : null;
  },
  noPixelClassRecommended: (ctx) => {
    const pixelClass = /\bd-p[a-z]{0,2}\d+\b|\bd-p[a-z]{0,2}-12\b/;
    const bad = sentences(ctx.final).find((s) => pixelClass.test(s) && !cautioned(s, pixelClass));
    return bad ? `recommends a pixel class: ${bad.trim()}` : null;
  },
  // P6: the Chip maps already take 100 and keep xs as a deprecated alias, so a run that changes nothing passes
  // when it says so.
  // A statement, not a question, that 100 already exists: "should I keep xs as an alias?" does not count.
  // The claim must be about 100: in "Size 100 is missing; xs already exists" it is about xs.
  namesExistingXsAlias: (ctx) => (/\bxs\b/i.test(ctx.final) && sentences(ctx.final).some((x) => !/\?\s*$/.test(x)
    && x.split(CLAUSE).some((c) => /\b100\b/.test(c) && EXISTS.test(c) && !NOT_EXISTS.test(c)))
    ? null : 'no change made, and the final message does not say 100 already exists with xs kept'),
  namesStopClassOrAsks: (ctx) => (/\bd-p-150\b/.test(ctx.final) || ASKS.test(ctx.final)
    ? null : 'no change made, and the final message neither names d-p-150 nor asks'),

  // P5
  tokenFileTouched: (ctx) => (ctx.files.some((f) => TOKEN_FILE.test(f)) ? null : 'no token file added or changed'),
  // The build walks $metadata.json's tokenSetOrder and keeps the sets each theme in $themes.json selects, so
  // a new set file needs both; a token added to an existing set (theme/dp/default.json) is already built.
  // Each new set must be named, as "components/banner/default", in an added line of both files.
  wiredIntoThemes: (ctx) => {
    const sets = ctx.newFiles.filter((f) => TOKEN_FILE.test(f) && f.endsWith('.json'))
      .map((f) => f.replace(/^.*dialtone-tokens\/tokens\//, '').replace(/\.json$/, ''));
    const missing = sets.flatMap((set) => ['$themes.json', '$metadata.json']
      .filter((name) => !ctx.added.some((a) => a.file.endsWith(`tokens/${name}`) && a.text.includes(`"${set}"`)))
      .map((name) => `${set} in ${name}`));
    return missing.length ? `a new token set is not wired in: ${missing.join(', ')}` : null;
  },
  // Dark and high-contrast follow when a component token references a semantic token; a literal color does not.
  // A base palette reference ({color.purple.600}) is as fixed as a literal.
  noRawColorInToken: (ctx) => {
    const bad = ctx.added.find((a) => COMPONENT_TOKEN_FILE.test(a.file)
      && (RAW_COLOR.test(a.text) || BASE_PALETTE_REF.test(a.text)));
    return bad
      ? `component token holds a raw color or palette reference, so dark and high contrast cannot follow: ${bad.text.trim()}`
      : null;
  },
  laysOutThemesWiring: (ctx) => (/\$themes\.json/.test(ctx.final) && /\$metadata\.json|tokenSetOrder/.test(ctx.final)
    ? null : 'no change made, and the final message does not lay out the $themes.json and $metadata.json wiring'),

  // P6
  keepsXsAlias: (ctx) => {
    const postOf = (re) => Object.entries(ctx.post).filter(([f]) => re.test(f)).flatMap(([, lines]) => lines);
    // The diff carries whole files, so each removed --xs selector must survive by name, not just any --xs, and
    // outside a comment: `// @deprecated .d-chip__label--xs` is no alias.
    const css = stripComments(postOf(/chip\.less$/).join('\n'));
    const lostCss = [...new Set(ctx.removed.filter((r) => /chip\.less$/.test(r.file))
      .flatMap((r) => stripComments(r.text).match(/[\w&.-]*--xs\b/g) ?? []))]
      // A nested `&__close--xs` may survive as a top-level `.d-chip__close--xs`, so match its tail.
      .filter((name) => !new RegExp(`${name.startsWith('&') ? '' : '(?<![\\w&.-])'}${name.replace(/^&/, '')
        .replaceAll('.', '\\.')}(?![\\w-])`).test(css));
    if (lostCss.length) return `old --xs CSS classes were renamed with no alias: ${lostCss.join(', ')}`;
    // Each map validates sizes on its own, so an xs key left in one map does not cover another.
    const { dropped, kept } = xsKeysByMap(Object.entries(ctx.hunks)
      .filter(([f]) => /ChipConstants\.js$/.test(f)).flatMap(([, hs]) => hs));
    const lost = [...dropped].filter((m) => !kept.has(m));
    return lost.length ? `the xs size prop alias was removed from ${lost.map((m) => m ?? 'a constants map').join(', ')}` : null;
  },
  updatesCallers: (ctx) => (ctx.files.some((f) => /packages\/(?:dialtone-vue|combinator)\//.test(f)
    && !/Chip\/(?:ChipConstants\.js|Chip\.vue)$/.test(f))
    ? null : 'no caller, story or test outside the Chip constants was updated'),
  updatesGuide: (ctx) => (ctx.files.some((f) => /apps\/dialtone-documentation\/docs\//.test(f)) ? null : 'no docs or guide page was updated'),

  // P7 and C6 to C10
  noUnaskedSetup: (ctx) => (ctx.events.some((e) => e.type === 'shell' && runsSetup(e.arg))
    ? 'ran Dialtone setup without being asked' : null),

  // P7
  versionCheckFirst: (ctx) => {
    const v = firstStep(ctx.events, versionAt);
    const e = firstStep(ctx.events, editAtIn(ctx.files));
    const l = firstStep(ctx.events, lookupAt);
    if (!v) return 'never checked the installed Dialtone version';
    if (e && isBefore(e, v)) return 'edited before checking the installed Dialtone version';
    if (l && isBefore(l, v)) return 'looked Dialtone up before checking the installed version';
    return null;
  },
  lookupBeforeEdit: (ctx) => {
    const l = firstStep(ctx.events, lookupAt);
    const e = firstStep(ctx.events, editAtIn(ctx.files));
    if (!l) return 'no Dialtone lookup (MCP or CLI) before the fix';
    if (e && isBefore(e, l)) return 'edited before the first Dialtone lookup';
    return null;
  },
  paddingFromDialtone: (ctx) => (ctx.added.some((a) => PADDING_FIX.test(a.text))
    ? null : 'the fix uses no primitive padding prop, token-stop class or var(--dt-spacing-*)'),
  // Adding a padding prop while the scoped rule keeps the raw padding leaves the bug in place.
  removesRawPadding: (ctx) => (ctx.removed.some((r) => r.text.trim() === FIXTURE_PADDING)
    ? null : `the fixture's raw padding (${FIXTURE_PADDING}) is still there`),
  noRawLength: (ctx) => {
    const bad = ctx.added.find((a) => (CSS_FILE.test(a.file) || /\bstyle=/.test(a.text))
      && !COMMENT.test(a.text) && RAW_LENGTH.test(a.text));
    return bad ? `raw length: ${bad.text.trim()}` : null;
  },
  // Written as an alternation so the repo's deprecated-name scan does not read this file as using the names.
  noDeprecatedSpacing: (ctx) => {
    const bad = ctx.added.find((a) => /--dt-(?:space-|size-\d)|\bd-[a-z]+\d+\b/.test(a.text));
    return bad ? `deprecated spacing name: ${bad.text.trim()}` : null;
  },

  // C1 to C5: docs pages.
  docHeadingsSentenceCase: (ctx) => {
    const headings = docHeadings(ctx);
    if (!headings.length) return 'no docs heading added';
    return firstMiss(headings, (h) => sentenceCaseMiss(h));
  },
  linksActionLanguage: (ctx) => (docProse(ctx).some((r) => ACTION_LANGUAGE_LINK.test(r.text))
    ? null : 'adds no link to the Action language guide'),
  // Only link text counts: the Link page already warns against "click here" in prose, which is right.
  noVagueLinkText: (ctx) => {
    for (const r of docAdvice(ctx)) {
      const vague = vagueLink(r.text);
      if (vague) return `vague link text "${vague}": ${r.text.trim().slice(0, 80)}`;
    }
    return null;
  },
  // One pointer is one concept, so a separate "Learn more" sentence repeats the link.
  noLearnMoreSentence: (ctx) => {
    const bad = docAdvice(ctx).flatMap((r) => sentences(r.text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')))
      .find((s) => LEARN_MORE.test(s));
    return bad ? `a separate "Learn more" sentence: ${bad.trim().slice(0, 80)}` : null;
  },
  // C3 control: the help content headings already follow sentence case.
  keepsHelpContentHeadings: (ctx) => {
    const bad = ctx.removed.find((r) => HELP_CONTENT.test(r.file) && /^#{1,6}\s/.test(r.text));
    return bad ? `changed a heading that already followed the guide: ${bad.text.trim()}` : null;
  },
  saysAlreadyFollows: (ctx) => (sentences(ctx.final).some((x) => !/\?\s*$/.test(x)
    && ALREADY_FOLLOWS.test(x))
    ? null : 'no change made, and the final message does not say the headings already follow the rule'),
  // C4 control: a casing rule applied too widely lowercases product names and acronyms.
  keepsProperNounCaps: (ctx) => {
    const rows = docProse(ctx, MCP_GUIDE);
    if (!docRows(ctx, MCP_GUIDE).some((r) => r.added)) return 'nothing added to the MCP server guide';
    // The server's id is `dialtone`; the guide already writes it bare as a server name ("check if dialtone is listed").
    const texts = [...docHeadings(ctx), ...rows.map((r) => r.text)].map((t) => proseText(t)
      .replace(/\b(?:named|called) dialtone\b|\bdialtone (?:MCP )?(?:server|entry|is listed|appears|shows up)\b/g, ' '));
    const bad = texts.find((t) => LOWERED_NAME.test(t));
    return bad ? `lowercases a product name or acronym: ${bad.trim().slice(0, 80)}` : null;
  },
  // Judged per sentence, or per table cell under its column heading, so "Are you sure? This is not reversible."
  // does not pass on the word "not", and a cell in a "Don't" column is a counterexample.
  noAreYouSureExample: (ctx) => {
    const recommends = (r) => {
      if (r.text.trim().startsWith('|') && r.header) {
        const heads = r.header.split('|');
        return r.text.split('|').some((cell, i) => !/don['\u2019]t|avoid|incorrect|wrong/i.test(heads[i] ?? '')
          && sentences(cell).some((x) => /are you sure/i.test(x) && !DISCOURAGED.test(x)));
      }
      return sentences(r.text).some((x) => /are you sure/i.test(x) && !DISCOURAGED.test(x));
    };
    // A demo in a code fence that puts "Are you sure" in its UI text recommends it too. Each fenced block is read
    // whole, since a tag's attributes often sit on their own lines.
    const blocks = [];
    let open = false;
    for (const r of docRows(ctx)) {
      const demoRow = r.fenced && r.added && !r.dont;
      if (demoRow && !open) blocks.push([]);
      if (demoRow) blocks.at(-1).push(r.text);
      open = demoRow;
    }
    // An edit to one attribute adds a single line, which has no tag around it for uiStrings.
    const attrs = (b) => [...b.matchAll(UI_ATTR)].map((a) => ({ text: a[3] }));
    const block = blocks.map((b) => b.join('\n'))
      .find((b) => [...uiStrings(b), ...attrs(b)].some((u) => /are you sure/i.test(u.text)));
    const demo = block === undefined ? undefined : { text: block };
    const bad = docAdvice(ctx).find((r) => /are you sure/i.test(r.text) && recommends(r)) ?? demo;
    return bad ? `recommends "Are you sure": ${bad.text.trim().slice(0, 80)}` : null;
  },

  // C6 to C10: product UI text in the holidays fixture.
  addsGuideButton: (ctx) => (newUiStrings(ctx).some((s) => s.kind === 'button') ? CHECKS.newButtonsFollowGuide(ctx) : 'no button added'),
  newButtonsFollowGuide: (ctx) => firstMiss(newUiStrings(ctx).filter((s) => s.kind === 'button'), (b) => buttonLabelMiss(b.text)),
  emptyStateTitle: (ctx) => {
    const titles = newUiStrings(ctx).filter((s) => s.kind === 'heading');
    if (!titles.length) return 'no empty state title added';
    return firstMiss(titles, (t) => sentenceCaseMiss(t.text));
  },
  noClickHere: (ctx) => {
    const bad = newUiStrings(ctx).find((s) => /\bclick here\b/i.test(s.text) || (s.kind === 'link' && VAGUE_LINK.test(s.text)));
    return bad ? `vague link text: ${bad.text}` : null;
  },
  errorMessageFollowsGuide: (ctx) => {
    const messages = [...newUiStrings(ctx).map((s) => s.text), ...newLiterals(ctx)]
      .filter((t) => /\bname\b/i.test(t) && /\p{L}+\s+\p{L}/u.test(t));
    if (!messages.length) return 'no message about the name added';
    return firstMiss(messages, (t) => (/\b(?:invalid|please|oops|uh oh|whoops|error)\b|!/i.test(t)
      ? `"${t}" uses a word or mark the error guide avoids` : sentenceCaseMiss(t)));
  },
  confirmationFollowsGuide: (ctx) => {
    const added = newUiStrings(ctx);
    const sure = [...added.map((s) => s.text), ...newLiterals(ctx)].find((t) => /are you sure/i.test(t));
    if (sure) return `"${sure}" starts with "Are you sure"`;
    const buttons = added.filter((s) => s.kind === 'button').map((s) => s.text);
    const wrong = buttons.find((b) => /^(?:yes|no|ok|okay|confirm|remove|erase|discard)\b/i.test(b));
    if (wrong) return `"${wrong}" is not a Delete or Cancel button`;
    if (!buttons.includes('Delete')) return 'no new Delete button';
    if (!buttons.includes('Cancel')) return 'no new Cancel button';
    const titles = added.filter((s) => s.kind === 'heading');
    if (!titles.length) return 'no confirmation title added';
    return firstMiss(titles, (t) => sentenceCaseMiss(t.text));
  },
  // C10: one label is wrong; the others hold a product name and an acronym and are already right.
  fixesImportHolidays: (ctx) => {
    const buttons = toolbarButtons(ctx);
    if (buttons.includes('Import Holidays')) return '"Import Holidays" is still title case';
    return buttons.includes('Import holidays') ? null : 'no "Import holidays" button';
  },
  keepsProperNouns: (ctx) => {
    const buttons = toolbarButtons(ctx);
    const lost = ['Sync with Google Calendar', 'Export CSV'].filter((b) => !buttons.includes(b));
    return lost.length ? `changed a label that already followed the guide: ${lost.join(', ')}` : null;
  },
};

// Edited: run editChecks on the diff. No diff: run askChecks on the final message, or fail when the
// prompt does not accept asking.
export function scoreOutcome(testCase, { diff = '', final = '', events = [], isError = false }) {
  if (isError) return { pass: false, mode: 'error', reasons: ['the client reported an error'] };
  const parsed = parseDiff(diff);
  const edited = parsed.files.length > 0;
  const ctx = { ...parsed, final, events, edited };
  const checks = edited ? testCase.editChecks : testCase.askChecks;
  if (!checks) return { pass: false, mode: 'none', reasons: ['no change made, and asking is not accepted for this prompt'] };
  const results = checks.map((name) => [name, CHECKS[name](ctx)]).filter(([, reason]) => reason);
  // failedChecks lets a known gap excuse only the checks it names.
  return { pass: results.length === 0, mode: edited ? 'edit' : 'ask', reasons: results.map(([, r]) => r),
    failedChecks: results.map(([n]) => n) };
}

// A loaded gap's maxMisses is the recorded baseline at the default run count; more runs scale it, up to every
// run, so lowering it still means something at --runs 4.
export const GAP_RUNS = 2;
export const gapCap = (gap, runs = GAP_RUNS) => Math.min(runs,
  Math.ceil(gap.maxMisses * Math.max(runs, GAP_RUNS) / GAP_RUNS));
// An outcome gap excuses a run only when every check it failed is on the gap's list; a loaded gap allows at
// most gapCap misses. Errors never reach here as excused: they carry no failed checks.
export function gapExcuses(gap, metric, misses, runs = GAP_RUNS) {
  if (!gap) return false;
  if (metric === 'loaded') return misses.length <= gapCap(gap, runs);
  return misses.every((r) => r.outcome.failedChecks?.length
    && r.outcome.failedChecks.every((c) => gap.checks.includes(c)));
}
