#!/usr/bin/env node
/* eslint-disable max-lines */

// Turns a static <dt-icon name="x"> into <dt-icon-x>, adds the import, and lists
// what it leaves. A file changes only when its shape is plain.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { gitEnvironment } from '../dialtone_migrate/git_environment.mjs';
import { planImport } from '../dialtone_migrate/import_path.mjs';
import { applyEdits, INTERPOLATION, isScriptFile, kebabToCamel, scanTags, skippedWarnings } from '../dialtone_migrate/markup.mjs';
import { exportName, iconSource, packageName } from './icon_source.mjs';
import { bare, blank, hasUnreadRegex, importMatches, scriptBlocks, withoutComments } from './script_blocks.mjs';

const ICONS_PACKAGE = '@dialpad/dialtone-icons';
const DIALTONE = ['@dialpad/dialtone', '@dialpad/dialtone-vue', '@dialpad/dialtone-next'];
const ICON_TAGS = new Set(['dt-icon', 'DtIcon']);
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW_TEXT_TAGS = new Set(['textarea', 'title']);
const IMPORT = /(?<![^;\n])([ \t]*)import\s+(type\s+(?=[\w$*{]))?([^'";()]*?)\s*\bfrom\s*(['"])([^'"\n]+)\4([ \t]*;)?/g;
// A mention of DtIcon by name, once the names of its own tags are blanked.
const MENTION = /\bDtIcon\b|<\/?(?:dt-icon|dtIcon|Dt-[iI]con)(?![\w-])|(['"`])(?:vue:)?(?:dt-icon|dtIcon|DtIcon)\1/;
// Other spellings Vue resolves to DtIcon. They're listed, not converted.
const OTHER_SPELLING = /^(?:dtIcon|Dt-[iI]con)$/;
const COMPONENT_TAG = /^[cC]omponent$/;
const OWN_REGISTRATION = /[{,]\s*(?:(?:DtIcon|dtIcon)|\[?\s*(['"])(?:dt-icon|DtIcon|dtIcon)\1\s*\]?)\s*:/;

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readJson (file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

// npm aliases of the Dialtone packages that the file's app declares.
function dialtoneAliases (filePath) {
  let dir = path.dirname(path.resolve(filePath));
  while (!fs.existsSync(path.join(dir, 'package.json')) && dir !== path.dirname(dir)) dir = path.dirname(dir);
  const manifest = readJson(path.join(dir, 'package.json'));
  const aliases = new Map();
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    for (const [alias, spec] of Object.entries(manifest?.[field] ?? {})) {
      const target = DIALTONE.find(name => spec === `npm:${name}` || spec.startsWith(`npm:${name}@`));
      if (target) aliases.set(alias, target);
    }
  }
  return aliases;
}

function isDialtoneEntry (specifier, aliases) {
  const name = packageName(specifier);
  const target = aliases.get(name) ?? name;
  if (!DIALTONE.includes(target)) return false;
  const entry = specifier.slice(name.length);
  if (target === '@dialpad/dialtone-vue' && (entry === '' || entry === '/lib/icon')) return true;
  return /^\/vue3?(\/lib\/icon)?$/.test(entry);
}

const isIconsEntry = (specifier, aliases) => {
  const name = packageName(specifier);
  const entry = specifier.slice(name.length);
  if (name === ICONS_PACKAGE) return /^\/vue3?(\/|$)/.test(entry);
  return DIALTONE.includes(aliases.get(name) ?? name) && /^\/icons\/vue3?(\/|$)/.test(entry);
};

// The import statements of a script block, with offsets into the file.
function readImports (block) {
  return importMatches(block.code, IMPORT).map(match => {
    const [statement, indent, typeOnly, clause] = match;
    const start = block.start + match.index + indent.length;
    const brace = statement.indexOf('{');
    const names = [];
    if (brace !== -1) {
      const inside = statement.slice(brace + 1, statement.indexOf('}'));
      for (const name of inside.matchAll(/(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?/g)) {
        const at = block.start + match.index + brace + 1 + name.index;
        const [text, type, imported, local = imported] = name;
        names.push({ type: Boolean(type), imported, local, start: at, end: at + text.length });
      }
    }
    return {
      block,
      start,
      end: block.start + match.index + statement.length,
      typeOnly: Boolean(typeOnly),
      defaultName: /^([\w$]+)/.exec(clause)?.[1],
      names,
      quote: match[4],
      specifier: match[5],
      semi: match[6] ? ';' : '',
      commented: statement !== block.code.slice(match.index, match.index + statement.length),
    };
  });
}

// Whether the object holding the value that closes at `end` spreads something after it.
function spreadFollows (code, end) {
  let depth = 0;
  for (let at = end + 1; at < code.length && depth >= 0; at++) {
    depth += /[{[(]/.test(code[at]) - /[}\])]/.test(code[at]);
    if (depth === 0 && code.startsWith('...', at)) return true;
  }
  return false;
}

// The `components: {…}` literal of a script's `export default`, as offsets into the file.
function componentsObject (block) {
  const code = bare(block.code);
  const exported = /export\s+default\b/.exec(code);
  if (!exported) return null;
  const depthAt = (from, to) => [...code.slice(from, to)].reduce((depth, char) => depth + (char === '{') - (char === '}'), 0);
  for (const found of code.matchAll(/(?<![\w$.])components\s*:\s*\{/g)) {
    if (found.index < exported.index || depthAt(exported.index, found.index) !== 1) continue;
    const open = found.index + found[0].length - 1;
    let depth = 0;
    for (let at = open; at < code.length; at++) {
      depth += (code[at] === '{') - (code[at] === '}');
      if (depth === 0) {
        const body = code.slice(open + 1, at);
        const entry = /(?<=^\s*|,\s*)DtIcon(?=\s*(?:,|$))/.exec(body);
        return {
          spread: body.includes('...'),
          overridden: spreadFollows(code, at),
          computed: body.includes('['),
          multiline: body.includes('\n'),
          commented: withoutComments(block.code).slice(open, at) !== block.code.slice(open, at),
          dtIcon: entry ? block.start + open + 1 + entry.index : null,
          names: body.split(',').map(name => name.trim()),
        };
      }
    }
  }
  return null;
}

const attribute = (tag, pattern) => tag.attrs.filter(attr => pattern.test(attr.name));

// Why the ancestors of a tag make it text rather than a component, or null.
function inertReason (tags, tag) {
  if (tag.region) return 'is inside a comment or {{ }}';
  if (tag.inScript) return 'is written in a script';
  for (const outer of tags) {
    if (outer.start > tag.start) break;
    const open = outer !== tag && !outer.selfClosing && !VOID_TAGS.has(outer.name) &&
      (outer.closeStart === undefined || outer.closeStart > tag.start);
    if ((open || outer === tag) && outer.attrs.some(attr => attr.name === 'v-pre')) return 'is under v-pre';
    if (open && RAW_TEXT_TAGS.has(outer.name)) return `is inside a <${outer.name}>`;
  }
  return null;
}

// Template code that could read a ref: bound attribute values and interpolations.
function templateExpressions (content, tags) {
  return [
    ...tags.flatMap(tag => tag.attrs.filter(attr => /^[:@#.]|^v-/.test(attr.name)))
      // `:glyph` alone is short for `:glyph="glyph"`.
      .map(attr => attr.value ?? kebabToCamel(attr.name.replace(/^(?::|\.|v-bind:)|\..*$/g, ''))),
    ...(content.match(new RegExp(INTERPOLATION, 'g')) ?? []),
  ].join('\n');
}

// Whether the code only declares the ref `name`, or reads its element.
function onlyElement (name, script, template) {
  const id = escape(name);
  const mention = new RegExp(`(?<![\\w$-])${id}(?![\\w$-])`);
  if (/\$refs\s*(?:\?\.)?\s*\[|useTemplateRef\b[^(\n]*\(\s*[^'"\s]/.test(script + template)) return false;
  const aliases = [];
  const declared = new RegExp(
    `\\b(?:const|let)\\s+([\\w$]+)\\s*=\\s*useTemplateRef\\b[^(\\n]*\\(\\s*(['"])${id}\\2\\s*\\)`, 'g');
  let code = script.replace(declared, (match, alias) => {
    aliases.push(alias);
    return ' ';
  });
  const element = ref => new RegExp(`(?<![\\w$-])${escape(ref)}(?:\\??\\.value)?\\??\\.\\$el\\b`, 'g');
  const refs = new RegExp(`\\$refs\\??\\.${id}\\??\\.\\$el\\b`, 'g');
  code = code
    .replace(new RegExp(`\\b(?:const|let)\\s+${id}(?=\\s*(?::[^=\\n]*)?=\\s*(?:shallowRef|ref)\\b)`, 'g'), ' ')
    .replace(new RegExp(`(?<![\\w$-])${id}\\??\\.value\\??\\.\\$el\\b`, 'g'), ' ')
    .replace(refs, ' ');
  if (mention.test(code) || mention.test(template.replace(refs, ' ').replace(element(name), ' '))) return false;
  return aliases.every(alias => {
    const rest = `${code}\n${template}`.replace(element(alias), ' ');
    return !new RegExp(`(?<![\\w$.-])${escape(alias)}(?![\\w$-])`).test(rest);
  });
}

// Why this tag has to stay as it is, or null.
function tagReason (tag, context) {
  const inert = inertReason(context.tags, tag);
  if (inert) return { reason: `<${tag.name}> ${inert}`, action: 'Change it by hand if it should use the icon component' };
  const hand = reason => ({ reason: `<${tag.name}> ${reason}`, action: 'Change it by hand' });
  const { template } = context;
  if (!template || tag.start < template.start || tag.start > (template.closeStart ?? Infinity)) {
    return hand('is outside the template');
  }
  if (attribute(tag, /^(?:[:@#.]|v-).*\[/).length) return hand('has a dynamic argument');
  if (attribute(tag, /^v-bind(\.|$)/).length) return hand('has a v-bind object');
  if (attribute(tag, /^(?::|\.|v-bind:)name(\.|$)/).length) return hand('has a bound name');
  const names = attribute(tag, /^name$/);
  if (names.length !== 1 || !names[0].value) return hand(names.length > 1 ? 'has more than one name' : 'has no name');
  for (const ref of attribute(tag, /^(?::|\.|v-bind:)?ref$/)) {
    if (ref.name !== 'ref') return hand('has a bound ref, which would get a different component instance');
    if (ref.value && !onlyElement(ref.value, context.script, context.expressions)) {
      return hand(`has ref="${ref.value}", which is used for more than its $el`);
    }
  }
  return null;
}

function diagnostic (content, index, reason, action) {
  return { line: content.slice(0, index).split('\n').length, column: index - content.lastIndexOf('\n', index - 1), reason, action };
}

// Whether `component` is already imported as itself, from DtIcon's copy of the icons.
const isImported = (context, source, component) => context.imports.some(found => !found.typeOnly &&
  isIconsEntry(found.specifier, context.aliases) && source.sameCopy(found.specifier) &&
  found.names.some(name => !name.type && name.imported === component && name.local === component));

// Why `component`'s tag would not reach the icon, or `dtIcon` not DtIcon, or null.
function nameReason ({ name, component }, context, source) {
  const camel = `d${component.slice(1)}`;
  const kebab = `dt-icon-${name}`;
  const declared = local => new RegExp(`(?<![\\w$.])${local}(?![\\w$])`).test(context.identifiers);
  const taken = [camel, 'dtIcon'].find(declared);
  if (taken) return `${taken} is already declared in this file`;
  const key = new RegExp(`[{,]\\s*(['"]?)(?:${component}|${kebab}|${camel})\\1\\s*:`);
  if (key.test(context.script)) return `${component} is already registered to something else`;
  const ownName = new RegExp(`\\bname\\s*:\\s*(['"\`])(?:${component}|${kebab}|${camel})\\1`);
  if (ownName.test(context.script)) return `${component} is this component's own name`;
  if (isImported(context, source, component)) return null;
  if (declared(component)) return `${component} is already declared in this file, as something else`;
  if (context.tags.some(tag => tag.name === component || tag.name === kebab)) {
    return `The file already uses <${kebab}> without importing it, so it may be a global component`;
  }
  return null;
}

// Why the file's shape isn't plain enough to rewrite, or null. Asked before any edit is planned.
function fileReason (context, candidates, source) {
  const { components, setup, dtIconImport } = context;
  if (context.blocks.some(block => hasUnreadRegex(block.code))) {
    return 'A regular expression after `)`, `}` or `of` may hide code that follows it';
  }
  if (OWN_REGISTRATION.test(context.script)) return 'This file registers its own DtIcon';
  if (components?.spread) return 'The components list has a spread, which may replace DtIcon';
  if (components?.overridden) return 'The options have a spread after components, which may replace the list';
  if (components?.computed) return 'The components list has a computed name, which may replace DtIcon';
  if (setup && components && components.dtIcon !== null) {
    return 'DtIcon is registered in a file with both <script> and <script setup>';
  }
  if (!setup && !components) return 'There is no components object literal after export default';
  if (!setup && components.dtIcon === null) return 'DtIcon is imported but not registered in components';
  const edited = context.imports
    .filter(found => found === dtIconImport || isIconsEntry(found.specifier, context.aliases));
  if (edited.some(found => found.commented) || (!setup && components.commented)) {
    return 'There is a comment inside an import or the components list';
  }
  return candidates.map(candidate => nameReason(candidate, context, source)).find(Boolean) ?? null;
}

const unresolvedComponent = tags => tags.find(tag => COMPONENT_TAG.test(tag.name) &&
  tag.attrs.some(attr => /^(?::|v-bind:)is$/.test(attr.name) && !/^\s*'[^']*'\s*$/.test(attr.value ?? '')));

// A <component> that names DtIcon in its `is`.
const namesDtIcon = tags => tags.find(tag => COMPONENT_TAG.test(tag.name) && tag.attrs.some(attr =>
  /^(?::|v-bind:)?is$/.test(attr.name) && /\bDtIcon\b|\bdt-icon(?![\w-])|\bdtIcon\b/.test(attr.value ?? '')));

// Where DtIcon is still needed apart from the tags and its own import, or null.
function stillNeeded (content, context, dtIconImport) {
  const spans = [
    ...context.iconTags.flatMap(tag => [
      [tag.start, tag.start + tag.name.length + 1],
      ...(tag.closeStart === undefined ? [] : [[tag.closeStart, tag.closeEnd]]),
    ]),
    [dtIconImport.start, dtIconImport.end],
    ...(context.components?.dtIcon ? [[context.components.dtIcon, context.components.dtIcon + 'DtIcon'.length]] : []),
  ];
  const blanks = spans.map(([start, end]) => ({ start, end, text: blank(content.slice(start, end)) }));
  const masked = applyEdits(content, blanks);
  const found = MENTION.exec(masked);
  if (found) return { index: found.index, reason: 'DtIcon is still used here, so its import stays' };
  const dynamic = !context.setup && unresolvedComponent(context.tags);
  return dynamic
    ? { index: dynamic.start, reason: 'A <component :is> could name DtIcon, so its import stays' }
    : null;
}

const lineStart = (content, index) => content.lastIndexOf('\n', index - 1) + 1;

// Appends `names` after the last entry of a braced list that ends at `end`.
function appendEntries (content, end, multiline, names) {
  const indent = /^[ \t]*/.exec(content.slice(lineStart(content, end)))[0];
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const separator = multiline ? `,${eol}${indent}` : ', ';
  return { start: end, end, text: names.map(name => separator + name).join('') };
}

function importEdits (content, context, { names, specifier, dtIconImport, remove }) {
  const edits = [];
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const target = [dtIconImport.block, ...context.blocks]
    .flatMap(block => context.imports.filter(found => found.block === block))
    .find(found => !found.typeOnly && found.specifier === specifier && found.names.length);
  if (names.length && target) {
    const last = target.names.at(-1);
    const multiline = content.slice(target.start, target.end).includes('\n');
    edits.push(appendEntries(content, last.end, multiline, names));
  }

  const { start, end, quote, semi } = dtIconImport;
  const statement = names.length && !target ? `import { ${names.join(', ')} } from ${quote}${specifier}${quote}${semi}` : '';
  const at = dtIconImport.names.findIndex(name => name.local === 'DtIcon');
  const sole = dtIconImport.names.length === 1 && !dtIconImport.defaultName;
  const before = content.slice(lineStart(content, start), start);
  const indent = /^\s*$/.test(before) ? before : '';
  if (remove && sole) {
    const after = /^[ \t]*\r?\n/.exec(content.slice(end));
    const wholeLine = !statement && indent === before && after;
    edits.push(wholeLine
      ? { start: lineStart(content, start), end: end + after[0].length, text: '' }
      : { start, end, text: statement });
    return edits;
  }
  if (remove && dtIconImport.names.length > 1) {
    const next = dtIconImport.names[at + 1];
    edits.push(next
      ? { start: dtIconImport.names[at].start, end: next.start, text: '' }
      : { start: dtIconImport.names[at - 1].end, end: dtIconImport.names[at].end, text: '' });
  }
  if (statement) edits.push({ start: end, end, text: eol + indent + statement });
  return edits;
}

function componentEdits (content, context, names, remove) {
  const { dtIcon: start, multiline } = context.components ?? {};
  if (!start) return [];
  const end = start + 'DtIcon'.length;
  const added = names.filter(name => !context.components.names.includes(name));
  const append = appendEntries(content, end, multiline, added);
  if (!remove) return added.length ? [append] : [];
  if (added.length) return [{ start, end, text: append.text.replace(/^,\s*/, '') }];
  const following = /^\s*,[ \t]*(?:\r?\n[ \t]*)?/.exec(content.slice(end));
  if (following) return [{ start, end: end + following[0].length, text: '' }];
  const preceding = /,\s*$/.exec(content.slice(0, start));
  return [{ start: preceding ? preceding.index : start, end, text: '' }];
}

function tagEdits (content, { tag, name }) {
  const next = tag.name === 'DtIcon' ? exportName(name) : `dt-icon-${name}`;
  const attr = tag.attrs.find(found => found.name === 'name');
  const from = content.slice(0, attr.start).trimEnd().length;
  return [
    { start: tag.start + 1, end: tag.start + 1 + tag.name.length, text: next },
    { start: from, end: attr.end, text: '' },
    ...(tag.closeStart === undefined ? [] : [{ start: tag.closeStart, end: tag.closeEnd, text: `</${next}>` }]),
  ];
}

function readContext (content, filePath) {
  const blocks = scriptBlocks(content, filePath);
  const aliases = dialtoneAliases(filePath);
  const imports = blocks.flatMap(readImports);
  const dtIcon = imports.filter(found => !found.typeOnly && isDialtoneEntry(found.specifier, aliases))
    .flatMap(found => found.names.filter(name => !name.type && name.imported === 'DtIcon').map(name => ({ found, name })));
  const script = blocks.map(block => withoutComments(block.code)).join('\n');
  return {
    aliases,
    blocks,
    imports,
    script,
    identifiers: blocks.map(block => bare(block.code)).join('\n'),
    dtIconImport: dtIcon.find(({ name }) => name.local === 'DtIcon')?.found,
    aliased: dtIcon.find(({ name }) => name.local !== 'DtIcon'),
    anyDtIcon: dtIcon[0]?.found,
  };
}

// Where a script file uses DtIcon, or null.
function scriptUse (content, context) {
  if (context.anyDtIcon) return context.anyDtIcon.start;
  const code = withoutComments(content);
  const mention = /\bDtIcon\b/.exec(code);
  // Re-exports, namespace and dynamic imports name a Dialtone entry without the import above.
  const dialtone = [...code.matchAll(/(['"`])([^'"`\n]+)\1/g)]
    .some(([, , specifier]) => isDialtoneEntry(specifier, context.aliases));
  return mention && dialtone ? mention.index : null;
}

/**
 * @param {string} content a .vue or script file
 * @returns {{ transformed: string, count: number,
 *   diagnostics: { line: number, column: number, reason: string, action: string }[] }}
 */
export function transformContent (content, { filePath, noImport = false } = {}) {
  const unchanged = diagnostics => ({ transformed: content, count: 0, diagnostics });
  if (!/dt-?icon/i.test(content)) return unchanged([]);
  const context = readContext(content, filePath);
  const diagnostics = [];
  const report = (index, reason, action) => diagnostics.push(diagnostic(content, index, reason, action));
  const done = () => unchanged(diagnostics.sort((a, b) => a.line - b.line || a.column - b.column));

  if (isScriptFile(filePath)) {
    const index = scriptUse(content, context);
    if (index !== null) report(index, 'A script file uses DtIcon, which is not rewritten', 'Search it for DtIcon and change each use by hand');
    return done();
  }

  const tags = scanTags(content);
  const iconTags = tags.filter(tag => ICON_TAGS.has(tag.name));
  // A code sample in an attribute would be read, and edited, as this file's script.
  if (tags.some(tag => tag.attrs.some(attr =>
    context.blocks.some(block => block.start > attr.start && block.start < attr.end)))) {
    for (const tag of iconTags) report(tag.start, `<${tag.name}> left: a <script> is quoted in an attribute`, 'Change it by hand');
    return done();
  }
  const template = tags.find(tag => tag.name === 'template' && !tag.owner && !tag.inScript);
  const normal = context.blocks.find(block => !block.setup);
  Object.assign(context, {
    tags,
    iconTags,
    template,
    setup: context.blocks.some(block => block.setup),
    components: normal ? componentsObject(normal) : null,
    expressions: templateExpressions(content, tags),
  });
  for (const warning of skippedWarnings(tags).filter(text => /<(?:DtIcon|dt-icon)>/.test(text))) {
    const name = /<(DtIcon|dt-icon)>/.exec(warning)[1];
    const starts = new Set(tags.map(tag => tag.start));
    const at = [...content.matchAll(new RegExp(`<${name}(?![\\w-])`, 'g'))].find(found => !starts.has(found.index));
    report(at?.index ?? 0, warning.replace(/\. Migrate it manually\.$/, ''), 'Change it by hand');
  }

  const { dtIconImport, aliased } = context;
  if (aliased) {
    report(aliased.found.start, `DtIcon is imported under the alias ${aliased.name.local}`, 'Change its uses by hand');
  }
  if (!dtIconImport) {
    const why = aliased ? `DtIcon is imported under the alias ${aliased.name.local}` : 'the file has no DtIcon import from Dialtone';
    const left = [...iconTags, ...tags.filter(tag => OTHER_SPELLING.test(tag.name))];
    for (const tag of left) report(tag.start, `<${tag.name}> left, as ${why}`, 'Change it by hand');
    const dynamic = !left.length && !aliased && namesDtIcon(tags);
    if (dynamic) report(dynamic.start, 'A <component :is> names DtIcon', 'Change it by hand');
    return done();
  }
  if (template?.attrs.some(attr => attr.name === 'lang' && attr.value !== 'html')) {
    report(template.start, 'A pug or other preprocessed template is not read', 'Change its DtIcon uses by hand');
    return done();
  }

  let candidates = [];
  for (const tag of iconTags) {
    const blocked = tagReason(tag, context);
    if (blocked) {
      report(tag.start, blocked.reason, blocked.action);
      continue;
    }
    const { value: name } = tag.attrs.find(attr => attr.name === 'name');
    candidates.push({ tag, name, component: exportName(name) });
  }

  // Leaves the whole file, listing each tag that would otherwise have changed.
  const leave = (reason, action) => {
    for (const { tag } of candidates) report(tag.start, `<${tag.name}> left: ${reason}`, action);
    return done();
  };
  const byHand = 'Change the DtIcon tags in this file by hand';

  let source;
  if (candidates.length) {
    source = iconSource(filePath, dtIconImport.specifier, content);
    if (source.problem) return leave(source.problem, source.action);
    candidates = candidates.filter(({ tag, name }) => {
      if (source.has(name)) return true;
      report(tag.start, `\`${name}\` is not in ${ICONS_PACKAGE} ${source.version}`, 'Choose the icon by hand');
      return false;
    });
  }
  if (candidates.length) {
    const reason = fileReason(context, candidates, source);
    if (reason) return leave(reason, byHand);
    if (noImport) {
      return leave('icon components need an import, and --no-import is set', 'Rerun without --no-import, or change it by hand');
    }
  }

  const names = [...new Set(candidates.map(candidate => candidate.component))]
    .filter(component => !isImported(context, source, component))
    .sort();
  for (const component of names) {
    const { problem } = planImport(content, { component, filePath, packageName: source.specifier });
    if (problem) return leave(problem.replace(/^Left unchanged: |\.$/g, ''), byHand);
  }

  const needed = stillNeeded(content, context, dtIconImport);
  if (needed) report(needed.index, needed.reason, 'Change that use by hand, then remove the import');
  if (!candidates.length) return done();

  const remove = !needed && candidates.length === iconTags.length;
  const components = [...new Set(candidates.map(candidate => candidate.component))].sort();
  const edits = [
    ...candidates.flatMap(candidate => tagEdits(content, candidate)),
    ...importEdits(content, context, { names, specifier: source.specifier, dtIconImport, remove }),
    ...(context.setup ? [] : componentEdits(content, context, components, remove)),
  ];
  return { ...done(), transformed: applyEdits(content, edits), count: candidates.length };
}

// ── CLI ──────────────────────────────────────────────────────────────────────

const IGNORE = ['node_modules', 'dist', '.git', '.vuepress/public', '.vuepress/.temp', '.vuepress/.cache', 'storybook-static', 'compiled'];

function filesIn (dir) {
  const files = [];
  const walk = current => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    // Nested repositories need their own --cwd and ignore context.
    if (current !== dir && entries.some(entry => entry.name === '.git')) return;
    for (const entry of entries) {
      const file = path.join(current, entry.name);
      const segments = `/${file.split(path.sep).join('/')}/`;
      if (IGNORE.some(ignored => segments.includes(`/${ignored}/`))) continue;
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile() && /\.(?:vue|[cm]?[jt]sx?)$/.test(entry.name)) files.push(file);
    }
  };
  walk(dir);
  if (!files.length) return files;
  try {
    const input = `${files.join('\0')}\0`;
    const output = execFileSync('git', ['check-ignore', '--stdin', '-z'], {
      input,
      cwd: dir,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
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
    console.log('Usage: dialtone-migrate --only icon-components [--cwd <path>] [--dry-run] [--yes]\n' +
      'Convert <dt-icon name="x"> to <dt-icon-x> and add the import. What it can\'t convert is listed.\n' +
      'Nested Git repositories are skipped; target each explicitly with --cwd.');
    return;
  }
  const cwdIndex = args.indexOf('--cwd');
  if (cwdIndex !== -1 && (!args[cwdIndex + 1] || args[cwdIndex + 1].startsWith('--'))) throw new Error('--cwd requires a path');
  const cwd = path.resolve(cwdIndex === -1 ? process.cwd() : args[cwdIndex + 1]);
  const changes = [];
  let count = 0;
  let listed = 0;
  for (const file of filesIn(cwd)) {
    const content = fs.readFileSync(file, 'utf8');
    const result = transformContent(content, { filePath: file, noImport: args.includes('--no-import') });
    count += result.count;
    listed += result.diagnostics.length;
    for (const { line, column, reason, action } of result.diagnostics) {
      console.log(`${path.relative(cwd, file)}:${line}:${column}: ${reason}. ${action}.`);
    }
    if (result.count) changes.push({ file, content, transformed: result.transformed });
  }
  console.log(`Icon components: ${count} tag(s) to convert in ${changes.length} file(s), ${listed} left to review.`);
  if (args.includes('--dry-run')) {
    for (const { file } of changes) console.log(`Would change ${path.relative(cwd, file)}`);
    console.log('--dry-run: No files were modified.');
    return;
  }
  if (!changes.length) return;
  if (!args.includes('--yes')) {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question('Apply icon component changes? (y/N) ');
    prompt.close();
    if (!/^y(?:es)?$/i.test(answer.trim())) return;
  }
  for (const { file, content, transformed } of changes) {
    if (fs.readFileSync(file, 'utf8') === content) fs.writeFileSync(file, transformed, 'utf8');
    else console.log(`${path.relative(cwd, file)}: changed while this ran, so it was left. Rerun.`);
  }
}

try {
  if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await main();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
