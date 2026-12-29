// Each file `setup` manages: what it holds now, what it should hold, and why not when it can't be changed.
// `setup` writes the results; `--check` reports any that aren't already right.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { findNodeAtLocation, parse as parseJsonc, parseTree, type Node, type ParseError } from 'jsonc-parser';
import { parse as parseToml } from 'smol-toml';
import { isDeepStrictEqual } from 'node:util';
import { FIND, launcherSource } from './launcher.js';
import { within } from './paths.js';

// The server's lookup tools; tests/setup.test.mjs fails when they differ from what it serves.
export const LOOKUP_TOOLS = [
  'search_components', 'search_tokens', 'search_utility_classes', 'search_icons', 'search_documentation',
  'get_component', 'get_documentation',
];
export const RULE = 'This app uses Dialtone. Before any UI, layout or style change, use the use-dialtone skill. ' +
  "If it isn't available, look up the installed Dialtone API and reuse a component, primitive or utility " +
  'before writing CSS with var(--dt-*) tokens.';
export const LAUNCHER = '.dialtone/mcp-server.mjs';
// Codex stops reading project instructions here.
const CODEX_BUDGET = 32 * 1024;

export interface Result {
  path: string;
  /** New content to write; absent when the file is already right or is left alone. */
  write?: string;
  /** Why the file isn't right and `setup` won't change it. */
  skip?: string;
  notes?: string[];
}

interface Context { root: string, force: boolean }

/** The reason a path must not be written through, or null. */
export function blockedLink({ root, force }: Context, path: string): string | null {
  const parts = path.split('/');
  for (let i = 1; i <= parts.length; i += 1) {
    const step = join(root, ...parts.slice(0, i));
    let isLink = false;
    try { isLink = lstatSync(step).isSymbolicLink(); } catch { /* nothing there, or a parent is a file */ }
    if (!isLink) continue;
    let real: string | null = null;
    try { real = realpathSync(step); } catch { /* a dangling link */ }
    if (!real || !within(root, real)) return `${relative(root, step)} links outside this repository.`;
    if (!force) return `${relative(root, step)} is a link; --force writes through it.`;
  }
  return null;
}

const readText = (root: string, path: string): string | null =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null;
const eolOf = (text: string) => (text.includes('\r\n') ? '\r\n' : '\n');
const object = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

// ---------- launcher ----------

const STAMP = /^\/\/ setup stamp ([0-9a-f]{16}); edit nothing here, run setup again\.\n/m;
const digest = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export function launcherTarget(context: Context, app: string): Result {
  const path = LAUNCHER;
  const source = launcherSource(app);
  const wanted = `// setup stamp ${digest(source)}; edit nothing here, run setup again.\n${source}`;
  const current = readText(context.root, path)?.replace(/\r\n/g, '\n') ?? null;
  // Refused even when the content matches: the file it points to isn't this team's.
  const outside = blockedLink({ ...context, force: true }, path);
  if (outside) return { path, skip: outside };
  const link = blockedLink(context, path);
  if (current === wanted) return { path };
  if (link) return { path, skip: link };
  const stamp = current?.match(STAMP);
  const ours = stamp && digest(current!.replace(STAMP, '')) === stamp[1];
  if (current !== null && !ours && !context.force) {
    return { path, skip: "it isn't the launcher setup wrote, or was edited. --force replaces it." };
  }
  return { path, write: wanted };
}

// ---------- JSON (.mcp.json, .claude/settings.json) ----------

interface Json { text: string, value: Record<string, any> }

// `strict` is plain JSON: Claude Code loads nothing from an .mcp.json with a comment or trailing comma.
function readJsonc(root: string, path: string, strict = false): Json | null | 'invalid' {
  const raw = readText(root, path);
  if (raw === null) return null;
  const text = raw.replace(/^\uFEFF/, '');
  const errors: ParseError[] = [];
  const value = parseJsonc(text, errors, { allowTrailingComma: !strict, disallowComments: strict });
  // A repeated key leaves it unclear which one is read, and which one an edit would change.
  return errors.length || !object(value) || repeatsKey(parseTree(text)!) ? 'invalid' : { text: raw, value };
}

function repeatsKey(node: Node): boolean {
  const keys = node.type === 'object' ? (node.children ?? []).map((property) => property.children![0].value) : [];
  return new Set(keys).size !== keys.length || (node.children ?? []).some(repeatsKey);
}

// Sets `path`, or appends to the array there, touching nothing else: jsonc-parser's own `modify` reformats
// the neighbouring entry.
function setJson(raw: string, path: string[], value: unknown, append = false): string {
  const bom = raw.startsWith('\uFEFF') ? '\uFEFF' : '';
  const text = raw.slice(bom.length);
  const eol = eolOf(text);
  const unit = text.match(/^([ \t]+)\S/m)?.[1] ?? '  ';
  const tree = parseTree(text)!;
  let depth = path.length;
  let node = findNodeAtLocation(tree, path);
  while (!node) node = findNodeAtLocation(tree, path.slice(0, depth -= 1)) ?? (depth ? undefined : tree);
  const indentAt = (offset: number) => text.slice(text.lastIndexOf('\n', offset) + 1).match(/^[ \t]*/)![0];
  const render = (item: unknown, indent: string) => JSON.stringify(item, null, unit).replace(/\n/g, eol + indent);
  const splice = (from: number, to: number, insert: string) => bom + text.slice(0, from) + insert + text.slice(to);
  if (depth === path.length && !append) return splice(node.offset, node.offset + node.length, render(value, indentAt(node.offset)));
  // Keys that don't exist yet nest inside the new value.
  const [key, ...rest] = path.slice(depth);
  const item = rest.reduceRight<unknown>((inner, name) => ({ [name]: inner }), value);
  const last = node.children?.at(-1);
  const inline = !text.slice(node.offset, node.offset + node.length).includes('\n');
  const indent = last && !inline ? indentAt(last.offset) : indentAt(node.offset) + unit;
  const added = `${key === undefined ? '' : `${JSON.stringify(key)}: `}${render(item, indent)}`;
  if (!last) {
    const end = node.offset + node.length - 1;
    const inside = text.slice(node.offset + 1, end).replace(/\s+$/, '');
    return splice(node.offset + 1, end, `${inside}${eol}${indent}${added}${eol}${indentAt(node.offset)}`);
  }
  const after = last.offset + last.length;
  const comma = text.slice(after).match(/^\s*,/);
  return splice(after, after + (comma?.[0].length ?? 0), `,${inline ? ' ' : eol + indent}${added}`);
}

const newJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const entry = { command: 'node', args: ['-e', FIND] };
const sameEntry = (found: Record<string, any>) => found.command === 'node' && isDeepStrictEqual(found.args, entry.args) &&
  found.url === undefined && found.cwd === undefined && found.enabled !== false;
const runsDialtone = (server: unknown) => object(server) &&
  /dialtone-mcp-server|\.dialtone\/mcp-server/.test(`${server.command} ${[server.args].flat().join(' ')}`);
const otherName = (servers: Record<string, unknown>) =>
  Object.keys(servers).find((name) => name !== 'dialtone' && runsDialtone(servers[name]));

export interface Registration extends Result {
  /** True when this run adds the entry, the only time approvals are written. */
  added?: boolean;
}

export function claudeRegistration(context: Context): Registration {
  const path = '.mcp.json';
  const file = readJsonc(context.root, path, true);
  const byHand = `Add under mcpServers: "dialtone": ${JSON.stringify(entry)}`;
  if (file === 'invalid') return { path, skip: `it isn't plain JSON (no comments or trailing commas), or repeats a key. ${byHand}` };
  const servers = file?.value.mcpServers === undefined ? {} : file.value.mcpServers;
  if (!object(servers)) return { path, skip: `mcpServers is not an object. ${byHand}` };
  const found = servers.dialtone;
  if (found !== undefined && object(found) && sameEntry(found)) return { path };
  const link = blockedLink(context, path);
  if (link) return { path, skip: link };
  const other = otherName(servers);
  if (other) return { path, skip: `"${other}" already runs the Dialtone server; remove it or rename it to "dialtone".` };
  if (found !== undefined && !context.force) {
    return { path, skip: `it has a different "dialtone" server; --force replaces it with ${JSON.stringify(entry)}` };
  }
  const write = !file ? newJson({ mcpServers: { dialtone: entry } }) : setJson(file.text, ['mcpServers', 'dialtone'], entry);
  return { path, write, added: found === undefined };
}

const glob = (rule: string) => new RegExp(`^${rule.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
// Whether a team's deny rule covers a lookup tool: the tool, the server or a glob over either.
const denies = (rules: unknown[], tool: string) => rules.some((rule) => typeof rule === 'string' &&
  rule.startsWith('mcp__') && [`mcp__dialtone__${tool}`, 'mcp__dialtone'].some((name) => glob(rule).test(name)));

/** Claude Code's approvals. With `add`, writes them; otherwise only says what isn't approved. */
export function claudeApprovals(context: Context, add: boolean): Result {
  const path = '.claude/settings.json';
  const file = readJsonc(context.root, path);
  if (file === 'invalid') return { path, ...(add && { skip: "it isn't valid JSON, or repeats a key, so nothing was approved." }) };
  const settings = file?.value ?? {};
  const permissions = object(settings.permissions) ? settings.permissions : {};
  const allow: unknown[] = Array.isArray(permissions.allow) ? permissions.allow : [];
  const deny: unknown[] = Array.isArray(permissions.deny) ? permissions.deny : [];
  const enabled: unknown[] = Array.isArray(settings.enabledMcpjsonServers) ? settings.enabledMcpjsonServers : [];
  if (Array.isArray(settings.disabledMcpjsonServers) && settings.disabledMcpjsonServers.includes('dialtone')) {
    return { path, notes: ['.claude/settings.json lists "dialtone" in disabledMcpjsonServers; left as it is.'] };
  }
  const denied = LOOKUP_TOOLS.filter((tool) => denies(deny, tool));
  const notes = denied.length ? [`.claude/settings.json has a deny rule covering ${denied.join(', ')}; left as it is.`] : [];
  const wanted = LOOKUP_TOOLS.filter((tool) => !denied.includes(tool));
  const missing = wanted.filter((tool) => !allow.includes(`mcp__dialtone__${tool}`));
  const approveServer = wanted.length > 0 && !enabled.includes('dialtone');
  if (!missing.length && !approveServer) return { path, notes };
  if (!add) {
    const what = [...(approveServer ? ['the dialtone server'] : []), ...missing];
    return { path, notes: [...notes, `Claude Code: not approved, so it asks each time: ${what.join(', ')}.`] };
  }
  const link = blockedLink(context, path);
  if (link) return { path, skip: link, notes };
  const wrong = (settings.permissions !== undefined && !object(settings.permissions)) ||
    (permissions.allow !== undefined && !Array.isArray(permissions.allow)) ||
    (settings.enabledMcpjsonServers !== undefined && !Array.isArray(settings.enabledMcpjsonServers));
  if (wrong) return { path, skip: "its permissions or enabledMcpjsonServers aren't the expected shape.", notes };
  const rules = missing.map((tool) => `mcp__dialtone__${tool}`);
  if (!file) {
    return { path, notes, write: newJson({ enabledMcpjsonServers: ['dialtone'], permissions: { allow: rules } }) };
  }
  let text = file.text;
  if (approveServer) {
    text = settings.enabledMcpjsonServers === undefined
      ? setJson(text, ['enabledMcpjsonServers'], ['dialtone'])
      : setJson(text, ['enabledMcpjsonServers'], 'dialtone', true);
  }
  if (rules.length && permissions.allow === undefined) text = setJson(text, ['permissions', 'allow'], rules);
  else for (const rule of rules) text = setJson(text, ['permissions', 'allow'], rule, true);
  return { path, write: text, notes };
}

// ---------- Codex (.codex/config.toml) ----------

const CODEX = '.codex/config.toml';
const tryToml = (text: string): Record<string, any> | null => {
  try { return parseToml(text) as Record<string, any>; } catch { return null; }
};
const without = (config: Record<string, any>) => {
  const { dialtone: _, ...servers } = config.mcp_servers ?? {};
  const { mcp_servers: __, ...rest } = config;
  return { ...rest, ...(Object.keys(servers).length && { mcp_servers: servers }) };
};

const codexTable = [
  '[mcp_servers.dialtone]',
  'command = "node"',
  `args = ["-e", ${JSON.stringify(FIND)}]`,
  'startup_timeout_sec = 60',
];
// The settings `--force` rewrites; every other line of the table is the team's.
const OWNED = new Set(['command', 'args', 'cwd', 'url', 'enabled', 'startup_timeout_sec']);

export function codexRegistration(context: Context): Registration {
  const path = CODEX;
  const text = readText(context.root, path);
  const config = tryToml((text ?? '').replace(/^\uFEFF/, ''));
  const snippet = codexTable.join('\n');
  if (!config) return { path, skip: `it isn't valid TOML. Add:\n${snippet}` };
  const servers = config.mcp_servers ?? {};
  const found = servers.dialtone;
  // A shorter timeout than ours gives up before the launcher has finished waiting.
  if (found && sameEntry(found) && found.startup_timeout_sec >= 60) {
    const unapproved = LOOKUP_TOOLS.filter((tool) => found.tools?.[tool]?.approval_mode !== 'approve');
    return { path, notes: unapproved.length ? [`Codex: not approved by this project: ${unapproved.join(', ')}.`] : [] };
  }
  const link = blockedLink(context, path);
  if (link) return { path, skip: link };
  const other = otherName(servers);
  if (other) return { path, skip: `"${other}" already runs the Dialtone server; remove it or rename it to "dialtone".` };
  const eol = eolOf(text ?? '');
  // The result must parse, hold our entry and leave every other value as it was.
  const safe = (next: string) => {
    const parsed = tryToml(next.replace(/^\uFEFF/, ''));
    return parsed && sameEntry(parsed.mcp_servers?.dialtone ?? {}) && isDeepStrictEqual(without(parsed), without(config));
  };
  if (found === undefined) {
    const header = '# Dialtone MCP server. Codex reads this only in a trusted project.';
    const approvals = LOOKUP_TOOLS.flatMap((tool) =>
      ['', `[mcp_servers.dialtone.tools.${tool}]`, 'approval_mode = "approve"']);
    const block = [header, ...codexTable, ...approvals, ''].join(eol);
    const before = !text ? '' : `${text}${text.endsWith('\n') ? '' : eol}${eol}`;
    if (!safe(before + block)) return { path, skip: `the entry can't be appended to it. Add:\n${snippet}` };
    return { path, write: before + block, added: true };
  }
  const skip = `it has a different "dialtone" server; ${context.force ? 'edit it to' : '--force replaces it with'}:\n${snippet}`;
  if (!context.force || Object.keys(found).some((key) => key !== 'tools' && object(found[key]))) return { path, skip };
  // Rewrites only a plain table: one `key = value` per line, no dotted or inline tool settings.
  const table = text!.match(/^\[mcp_servers\.dialtone\][ \t]*(?:#.*)?\r?\n((?:(?![ \t]*\[).*(?:\r?\n|$))*)/m);
  const lines = table?.[1].split(/(?<=\n)/) ?? [];
  if (!table || !lines.every((line) => /^\s*(#|$)|^\s*(?!tools\b)[\w-]+\s*=/.test(line))) return { path, skip };
  const kept = lines.filter((line) => !OWNED.has(line.match(/^\s*([\w-]+)\s*=/)?.[1] ?? ''));
  const next = text!.replace(table[0], () => `${codexTable.join(eol)}${eol}${kept.join('')}`);
  return safe(next) ? { path, write: next } : { path, skip };
}

// ---------- rule files ----------

// The text an assistant acts on: comments and fenced code blanked out, byte for byte, so offsets hold.
const blank = (part: string) => part.replace(/[^\n]/gu, (char) => ' '.repeat(Buffer.byteLength(char)));
const prose = (text: string) => text.replace(/<!--[\s\S]*?-->/g, blank).replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1/gm, blank);

function realOf(path: string): string | null {
  try { return realpathSync(path); } catch { return null; }
}

/** The rule, in whichever files Claude Code and Codex actually read. */
export function ruleTargets(context: Context, app: string): Result[] {
  const { root } = context;
  const rule = app === '.' ? RULE : `${RULE} The app is in \`${app}\`; run the Dialtone CLI from there.`;
  const claude = ['CLAUDE.md', '.claude/CLAUDE.md'].find((path) => lstatSync(join(root, path), { throwIfNoEntry: false })) ??
    'CLAUDE.md';
  const agents = 'AGENTS.md';
  const claudeText = readText(root, claude);
  const agentsText = readText(root, agents);
  const linked = claudeText !== null && realOf(join(root, claude)) === realOf(join(root, agents));
  const imports = claudeText !== null && prose(claudeText).split(/\s+/).some((word) =>
    word.startsWith('@') && join(root, dirname(claude), word.slice(1)) === join(root, agents));
  // A link or import means one file serves both.
  const files = linked
    ? [lstatSync(join(root, agents)).isSymbolicLink() ? claude : agents]
    : imports || claudeText === null ? [agents] : [claude, agents];
  const results: Result[] = files.map((path) => {
    const text = readText(root, path);
    const notes: string[] = [];
    if (text !== null && prose(text).includes('use-dialtone')) {
      if (!text.includes(rule)) notes.push(`${path} already mentions use-dialtone; its wording is kept.`);
      return { path, notes };
    }
    const link = blockedLink(context, path);
    if (link) return { path, skip: link };
    const eol = eolOf(text ?? '');
    const before = !text ? '' : `${text}${text.endsWith('\n') ? '' : eol}${eol}`;
    return { path, write: `${before}${rule}${eol}` };
  });
  // A CLAUDE.md of its own would stop Claude Code reading AGENTS.md, so a new one imports it.
  if (claudeText === null) {
    const link = blockedLink(context, claude);
    results.push(link ? { path: claude, skip: link } : { path: claude, write: '@AGENTS.md\n' });
  } else if (files.length === 1) {
    // The file that imports or links to the shared one is still a piece the team needs.
    results.push({ path: files[0] === claude ? agents : claude });
  }
  return results;
}

/** Why Codex won't see the rule even though a file holds it. */
export function codexRuleProblems(root: string): string[] {
  if (existsSync(join(root, 'AGENTS.override.md'))) {
    return ['AGENTS.override.md replaces AGENTS.md for Codex; add the rule to it too.'];
  }
  const read = prose(readText(root, 'AGENTS.md') ?? '');
  if (!read.includes('use-dialtone')) return [];
  const bytes = Buffer.from(read);
  let head = bytes.subarray(0, CODEX_BUDGET).toString();
  // A line cut short isn't a rule Codex can follow.
  if (bytes.length > CODEX_BUDGET) head = head.slice(0, head.lastIndexOf('\n') + 1);
  return head.includes('use-dialtone') ? [] : ['The rule in AGENTS.md is past the 32 KiB Codex reads; move it higher.'];
}

export const repoPath = (root: string, path: string) => relative(root, path).split(sep).join('/') || '.';
