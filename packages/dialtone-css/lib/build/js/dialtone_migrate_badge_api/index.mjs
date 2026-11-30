#!/usr/bin/env node

/**
 * @fileoverview Migration script for the next-major DtBadge API.
 *
 * Usage:
 *   npx dialtone-migrate-badge-api [--cwd ./src] [--dry-run] [--yes]
 */

import fs from 'fs/promises';
import { realpathSync } from 'node:fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'node:url';

const QUOTE_AWARE_ATTRS = '(?:[^>"\']|"[^"]*"|\'[^\']*\')*';
const BADGE_TAG_START = '<(?:dt-badge|DtBadge)(?=[\\s/>])';
// The paired form must not end in "/>": otherwise a self-closing badge would swallow every
// badge up to the next closing tag and only the first of them would be migrated.
const BADGE_BLOCK_RE = new RegExp(
  `${BADGE_TAG_START}${QUOTE_AWARE_ATTRS}(?<!\\/)>[\\s\\S]*?<\\/(?:dt-badge|DtBadge)>|` +
  `${BADGE_TAG_START}${QUOTE_AWARE_ATTRS}\\/>`,
  'g',
);
const BADGE_OPEN_TAG_SOURCE = `<((?:dt-badge|DtBadge)(?=[\\s/>]))(${QUOTE_AWARE_ATTRS})(\\s*\\/?>)`;
const BADGE_OPEN_TAG_RE = new RegExp(`^${BADGE_OPEN_TAG_SOURCE}`);
const BADGE_ANY_OPEN_TAG_RE = new RegExp(BADGE_OPEN_TAG_SOURCE, 'g');

// Badges are organized in groups (status, counter, release, lifecycle). `kind` names the group and defaults to status.
const GROUPS = ['status', 'counter', 'release', 'lifecycle'];

// Released (v10) `type` values -> group + variant.
const STATIC_TYPE_MAP = {
  default: { kind: 'status', variant: 'neutral' },
  info: { kind: 'status', variant: 'info' },
  positive: { kind: 'status', variant: 'positive' },
  warning: { kind: 'status', variant: 'warning' },
  critical: { kind: 'status', variant: 'critical' },
  bulletin: { kind: 'release', variant: 'pre-release' },
};

// Interim (pre-group) `variant` values -> group + variant. `lifecycle` is handled as a release below.
const INTERIM_VARIANT_MAP = {
  base: { kind: 'status', variant: 'neutral' },
  info: { kind: 'status', variant: 'info' },
  positive: { kind: 'status', variant: 'positive' },
  warning: { kind: 'status', variant: 'warning' },
  critical: { kind: 'status', variant: 'critical' },
  count: { kind: 'counter', variant: 'count' },
};

// Variant names that are already part of the grouped API but are missing `kind`.
const GROUPED_VARIANT_MAP = {
  neutral: { kind: 'status', variant: 'neutral' },
  mention: { kind: 'counter', variant: 'mention' },
};

// Interim lifecycle variants -> release group. Both release variants default to strong emphasis now,
// so the ones that used to default to base (internal, early-access, familiar) get an explicit base emphasis.
// These are also migrated when `kind="lifecycle"` is set, because lifecycle now holds content states
// (draft, published, ...), which are never touched.
const RELEASE_VARIANT_MAP = {
  new: { kind: 'release', variant: 'pre-release' },
  internal: { kind: 'release', variant: 'pre-release', emphasis: 'base' },
  'early-access': { kind: 'release', variant: 'pre-release', emphasis: 'base' },
  recent: { kind: 'release', variant: 'release' },
  familiar: { kind: 'release', variant: 'release', emphasis: 'base' },
};

// Attributes are tokenized so that quoted values (labels, classes, expressions) are never mistaken for attributes.
// Each token covers the whole attribute: name plus `=value` when present. A trailing "/" is not a token.
const ATTR_RE = /([^\s"'=<>/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;

function parseAttrs (attrs) {
  return [...attrs.matchAll(ATTR_RE)].map(match => ({
    name: match[1],
    value: match[2] ?? null,
    start: match.index,
    end: match.index + match[0].length,
  }));
}

const isQuoted = value => value !== null && /^["']/.test(value);
const attrNames = prop => [prop, `:${prop}`, `v-bind:${prop}`];
const boundNames = prop => [`:${prop}`, `v-bind:${prop}`];

function findAttr (attrs, prop) {
  return parseAttrs(attrs).find(token => token.name === prop);
}

function hasAttr (attrs, prop) {
  return parseAttrs(attrs).some(token => attrNames(prop).includes(token.name));
}

function hasBareAttr (attrs, prop) {
  return parseAttrs(attrs).some(token => token.name === prop && token.value === null);
}

function hasDynamicAttr (attrs, prop) {
  return parseAttrs(attrs).some(token => boundNames(prop).includes(token.name) && token.value !== null);
}

function hasStaticAttr (attrs, prop) {
  return isQuoted(findAttr(attrs, prop)?.value ?? null);
}

function getStaticAttrValue (attrs, prop) {
  const value = findAttr(attrs, prop)?.value ?? null;
  return isQuoted(value) ? value.slice(1, -1) : null;
}

function removeAttrTokens (attrs, shouldRemove) {
  let result = attrs;
  // Back to front so earlier token offsets stay valid.
  for (const token of parseAttrs(attrs).filter(shouldRemove).reverse()) {
    const gap = result.slice(0, token.start).match(/\s*$/)[0].length;
    result = result.slice(0, token.start - gap) + result.slice(token.end);
  }
  return result;
}

function removeAttr (attrs, prop) {
  return removeAttrTokens(attrs, token => attrNames(prop).includes(token.name));
}

function removeBooleanAttr (attrs, prop) {
  return removeAttrTokens(attrs, token => token.name === prop && token.value === null);
}

function renameAttr (attrs, oldProp, newProp) {
  const renames = new Map(attrNames(oldProp).map((name, i) => [name, attrNames(newProp)[i]]));
  let result = attrs;
  for (const token of parseAttrs(attrs).filter(t => t.value !== null && renames.has(t.name)).reverse()) {
    result = result.slice(0, token.start) + renames.get(token.name) + result.slice(token.start + token.name.length);
  }
  return result;
}

function replaceStaticValue (attrs, prop, value) {
  const token = findAttr(attrs, prop);
  return `${attrs.slice(0, token.end - token.value.length)}"${value}"${attrs.slice(token.end)}`;
}

// Attributes the Vue style guide (vue/attributes-order) puts before regular props.
const LEADING_DIRECTIVE_RE = /^\s*(?:v-for|v-if|v-else-if|v-else|:?key|ref)(?:\s*=\s*(?:"[^"]*"|'[^']*'))?(?=\s|$)/;

function insertAttr (attrs, attr) {
  let head = '';
  let tail = attrs;
  let match;
  while ((match = tail.match(LEADING_DIRECTIVE_RE))) {
    head += match[0];
    tail = tail.slice(match[0].length);
  }
  const leadingSpace = tail.match(/^\s*/)[0];
  const rest = tail.slice(leadingSpace.length).trimStart();
  // Keep multi-line tags one attribute per line.
  const separator = leadingSpace.includes('\n') ? leadingSpace : ' ';
  return `${head}${leadingSpace || ' '}${attr}${rest ? `${separator}${rest}` : ''}`;
}

function replaceOrInsertVariant (attrs, variant) {
  if (hasStaticAttr(attrs, 'variant')) return replaceStaticValue(attrs, 'variant', variant);
  return insertAttr(attrs, `variant="${variant}"`);
}

// Puts emphasis right after variant, on the same line or the next one, matching how the variant is laid out.
function insertEmphasisAfterVariant (attrs, emphasis) {
  const token = findAttr(attrs, 'variant');
  if (!isQuoted(token?.value ?? null)) return attrs;
  const gap = attrs.slice(0, token.start).match(/\s*$/)[0] || ' ';
  return `${attrs.slice(0, token.end)}${gap}emphasis="${emphasis}"${attrs.slice(token.end)}`;
}

function replaceOrInsertKind (attrs, kind) {
  if (hasStaticAttr(attrs, 'kind')) return replaceStaticValue(attrs, 'kind', kind);
  return insertAttr(attrs, `kind="${kind}"`);
}

function replaceOrInsertEmphasis (attrs, emphasis) {
  if (hasStaticAttr(attrs, 'emphasis')) return replaceStaticValue(attrs, 'emphasis', emphasis);
  return insertAttr(attrs, `emphasis="${emphasis}"`);
}

const NUMBER_RE = /^\d+\+?$/;
// A translated string ($t('beta'), t('beta'), i18n.t('beta')) or a quoted word is a word, not a count.
// A quoted number ('6' or "6") is still a possible count.
const WORD_EXPRESSION_RE = /^\s*(?:(?:\$|i18n\.)?t\(|(['"])(?!\d+\+?\1)(?:(?!\1).)*\1\s*$)/;
const SINGLE_EXPRESSION_RE = /^\{\{((?:(?!\}\})[\s\S])*)\}\}$/;

const TEMPLATE_TAG_RE = new RegExp(`<(\\/?)template\\b(${QUOTE_AWARE_ATTRS}?)(\\/?)>`, 'g');
const INERT_PLACEHOLDER_RE = / DT_MIGRATE_INERT_[a-z0-9]+_\d+ /g;

// Splits content into text outside templates and each top-level template. Templates nest (a named slot can hold
// a v-if template), so each top-level template is matched to its own close tag.
function splitTopLevelTemplates (content) {
  const templates = [];
  let outside = '';
  let depth = 0;
  let cursor = 0;
  let open = null;
  for (const tag of content.matchAll(TEMPLATE_TAG_RE)) {
    const [whole, closing, attrs, selfClosing] = tag;
    if (selfClosing || (closing && depth === 0)) continue;
    if (!closing && depth++ === 0) {
      outside += content.slice(cursor, tag.index);
      open = { attrs, innerStart: tag.index + whole.length };
    } else if (closing && --depth === 0) {
      templates.push({ attrs: open.attrs, inner: content.slice(open.innerStart, tag.index) });
      cursor = tag.index + whole.length;
    }
  }
  return { outside: depth === 0 ? outside + content.slice(cursor) : outside, templates };
}

// Which slot a template fills, read from its attribute names so a "#" inside a quoted value doesn't count.
function templateSlot (attrs) {
  for (const { name, value } of parseAttrs(attrs)) {
    if (['#default', 'v-slot', 'v-slot:default'].includes(name)) return 'default';
    if (name.startsWith('#') || name.startsWith('v-slot:') || boundNames('slot').includes(name)) return 'named';
    if (name === 'slot') return /^["']?default["']?$/.test(value ?? '') ? 'default' : 'named';
  }
  return 'plain';
}

// The parts of the default slot: an explicit default template, or the text outside templates plus each template
// without a slot directive (v-if, v-else, v-for), which still shows its content.
function defaultSlotParts (content) {
  const { outside, templates } = splitTopLevelTemplates(content);
  const explicit = templates.find(template => templateSlot(template.attrs) === 'default');
  const parts = explicit ? [explicit.inner]
    : [outside, ...templates.filter(template => templateSlot(template.attrs) === 'plain').map(t => t.inner)];
  return parts.map(part => part.replace(TEMPLATE_TAG_RE, '').replace(INERT_PLACEHOLDER_RE, '').trim());
}

function isWordExpression (expression) {
  return WORD_EXPRESSION_RE.test(expression);
}

function boundLabelMayBeCount (attrs) {
  const value = (findAttr(attrs, ':label') ?? findAttr(attrs, 'v-bind:label'))?.value;
  if (!value) return false;
  const expression = /^(["']).*\1$/s.test(value) ? value.slice(1, -1) : value;
  return !isWordExpression(expression);
}

function isCountText (text) {
  const expression = text.match(SINGLE_EXPRESSION_RE);
  return NUMBER_RE.test(text) || (Boolean(expression) && !isWordExpression(expression[1]));
}

// Each v-if or v-else branch is checked on its own, as well as the slot as a whole.
function slotMayBeCount (content) {
  const parts = defaultSlotParts(content);
  return parts.some(isCountText) || isCountText(parts.join(''));
}

// A number, or a value only known at runtime, may be an unread or other count.
function mayBeCount (attrs, content) {
  return NUMBER_RE.test(getStaticAttrValue(attrs, 'label') ?? '') || boundLabelMayBeCount(attrs)
    || slotMayBeCount(content);
}

// content is the badge's default slot text, or '' for a self-closing badge.
function transformBadgeOpenTag (tag, warnings, filePath, content = '') {
  const match = tag.match(BADGE_OPEN_TAG_RE);
  if (!match) return tag;

  const [, tagName, originalAttrs, closer] = match;
  let attrs = originalAttrs;

  for (const prop of ['type', 'kind', 'text']) {
    if (hasDynamicAttr(attrs, prop)) {
      warnings.push(`BADGE_API_DYNAMIC_PROP file=${filePath} prop=${prop}`);
    }
  }

  if (hasAttr(attrs, 'decoration')) {
    warnings.push(`BADGE_API_DECORATION file=${filePath}`);
  }

  // Renaming text to label would duplicate an existing label. Leave text for the author to resolve.
  if (hasAttr(attrs, 'text') && (hasAttr(attrs, 'label') || hasDynamicAttr(attrs, 'label'))) {
    warnings.push(`BADGE_API_TEXT_AND_LABEL file=${filePath}`);
  } else {
    attrs = renameAttr(attrs, 'text', 'label');
  }
  const typeValue = getStaticAttrValue(attrs, 'type');
  const kindValue = getStaticAttrValue(attrs, 'kind');
  const variantValue = getStaticAttrValue(attrs, 'variant');
  const emphasisValue = getStaticAttrValue(attrs, 'emphasis');
  const hasDynamicKind = hasDynamicAttr(attrs, 'kind');
  // A v-bind object spread can carry type/variant/kind from data this script can't see.
  const hasSpread = findAttr(attrs, 'v-bind')?.value != null;
  const hasDynamicGroupSource = hasSpread || ['variant', 'type'].some(prop => hasDynamicAttr(attrs, prop));

  // Infer the group (kind) and variant from what the badge uses today.
  let target = null;
  if (kindValue === 'lifecycle' && RELEASE_VARIANT_MAP[variantValue]) {
    target = RELEASE_VARIANT_MAP[variantValue]; // interim release variant under the old lifecycle group
  } else if (GROUPS.includes(kindValue) || hasDynamicKind) {
    // Already has a group. A legacy static type still carries the look: map it when it fits that group.
    if (typeValue && typeValue !== 'ai' && !variantValue && !hasDynamicKind && !hasDynamicGroupSource) {
      const mapped = STATIC_TYPE_MAP[typeValue];
      if (!mapped) {
        warnings.push(`BADGE_API_UNKNOWN_TYPE file=${filePath} type=${typeValue}`);
      } else if (mapped.kind === kindValue) {
        target = { kind: kindValue, variant: mapped.variant };
      } else {
        warnings.push(`BADGE_API_TYPE_KIND_CONFLICT file=${filePath} kind=${kindValue} type=${typeValue}`);
      }
    }
  } else if (hasDynamicGroupSource) {
    warnings.push(`BADGE_API_DYNAMIC_KIND file=${filePath}`);
  } else if (variantValue) {
    if (variantValue === 'lifecycle') {
      // The interim lifecycle variant stored the stage in emphasis, which is kept. With none it was early-access.
      target = RELEASE_VARIANT_MAP['early-access'];
    } else if (RELEASE_VARIANT_MAP[variantValue] || INTERIM_VARIANT_MAP[variantValue]
      || GROUPED_VARIANT_MAP[variantValue]) {
      target = RELEASE_VARIANT_MAP[variantValue] || INTERIM_VARIANT_MAP[variantValue]
        || GROUPED_VARIANT_MAP[variantValue];
    } else {
      warnings.push(`BADGE_API_UNKNOWN_VARIANT file=${filePath} variant=${variantValue}`);
    }
  } else if (typeValue === 'ai') {
    warnings.push(`BADGE_API_AI_TYPE file=${filePath}`);
    target = { kind: 'status', variant: null };
  } else if (kindValue === 'count') {
    target = { kind: 'counter', variant: 'count' };
    if (typeValue === 'bulletin') {
      // A purple count in the released API is the strong count now. The generic path below only adds it
      // when the badge has no emphasis of its own, so an explicit one (static or bound) is kept.
      target.emphasis = 'strong';
    } else if (typeValue && typeValue !== 'default') {
      warnings.push(`BADGE_API_AMBIGUOUS_COUNT_TYPE file=${filePath} type=${typeValue}`);
    }
  } else if (typeValue && !STATIC_TYPE_MAP[typeValue]) {
    warnings.push(`BADGE_API_UNKNOWN_TYPE file=${filePath} type=${typeValue}`);
  } else if (typeValue === 'bulletin' && mayBeCount(attrs, content)) {
    // Bulletin was also the purple unread count. Without kind="count", a number or bound label may be a count
    // (counter) or a word like "Beta" (pre-release). Only the author can tell, so the badge is left as it is.
    warnings.push(`BADGE_API_BULLETIN_COUNT file=${filePath} (type="bulletin" left unchanged; replace type="bulletin"`
      + ' with kind="counter" variant="count" emphasis="strong" for a count,'
      + ' or with kind="release" variant="pre-release" for a word)');
  } else {
    target = STATIC_TYPE_MAP[typeValue || 'default'];
  }

  if (target) {
    // Drop the old kind (label | count) so the new one is written first, before variant.
    attrs = removeAttr(attrs, 'kind');
    if (target.variant) attrs = replaceOrInsertVariant(attrs, target.variant);
    attrs = replaceOrInsertKind(attrs, target.kind);
    // Keep the old default look: without an explicit emphasis these used to render as base, not strong.
    if (target.emphasis && !hasAttr(attrs, 'emphasis')) attrs = insertEmphasisAfterVariant(attrs, target.emphasis);
    if (emphasisValue === 'clear') {
      warnings.push(`BADGE_API_CLEAR_UNSUPPORTED file=${filePath}`);
      attrs = removeAttr(attrs, 'emphasis');
    }
  }

  const hasSubtle = hasBareAttr(attrs, 'subtle');
  const hasOutlined = hasBareAttr(attrs, 'outlined');

  if (!target) {
    // Nothing was resolved, so the legacy props are the only record of the badge's look: keep them.
    const kept = [typeValue && typeValue !== 'ai' && 'type', hasSubtle && 'subtle', hasOutlined && 'outlined']
      .filter(Boolean);
    if (kept.length) warnings.push(`BADGE_API_LEGACY_PROP_KEPT file=${filePath} props=${kept.join(',')}`);
    return `<${tagName}${attrs}${closer}`;
  }

  if (typeValue && typeValue !== 'ai') attrs = removeAttr(attrs, 'type');

  if (hasSubtle || hasOutlined) {
    const hasExplicitEmphasis = hasAttr(attrs, 'emphasis');
    attrs = removeBooleanAttr(removeBooleanAttr(attrs, 'subtle'), 'outlined');
    // subtle and outlined only ever applied to bulletin badges (the lifecycle group). Keep their
    // look: outlined -> subtle (outline), subtle -> base (light fill). Status badges have no outline.
    if (typeValue !== 'bulletin') {
      warnings.push(`BADGE_API_OUTLINE_UNSUPPORTED file=${filePath}`);
    } else if (!hasExplicitEmphasis) {
      attrs = replaceOrInsertEmphasis(attrs, hasOutlined ? 'subtle' : 'base');
    }
  }

  return `<${tagName}${attrs}${closer}`;
}

// Any open, close or self-closing tag. Groups: closing slash, name, attributes, self-closing slash.
const TAG_RE = new RegExp(`<(\\/?)([A-Za-z][\\w.:-]*)(${QUOTE_AWARE_ATTRS}?)(\\/?)>`, 'g');
const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);
const BADGE_NAMES = ['dt-badge', 'DtBadge'];

const SLOT_RENAMES = { leftIcon: 'startIcon', rightIcon: 'endIcon' };

// Renames the slot declarations in a tag's attributes: #leftIcon, v-slot:leftIcon and slot="leftIcon". The
// attributes are tokenized, so text inside a quoted value, such as label="#leftIcon", is never touched.
function renameSlotAttrs (attrs) {
  const edits = [];

  for (const token of parseAttrs(attrs)) {
    const named = /^(#|v-slot:)(leftIcon|rightIcon)$/.exec(token.name);
    if (named) {
      edits.push({ start: token.start, end: token.start + token.name.length, text: `${named[1]}${SLOT_RENAMES[named[2]]}` });
      continue;
    }

    const legacy = token.name === 'slot' && token.value !== null && /^(["'])(leftIcon|rightIcon)\1$/.exec(token.value);
    if (legacy) {
      const valueStart = token.end - token.value.length;
      edits.push({ start: valueStart, end: token.end, text: `${legacy[1]}${SLOT_RENAMES[legacy[2]]}${legacy[1]}` });
    }
  }

  // Back to front so earlier offsets stay valid.
  return edits.reverse().reduce(
    (result, edit) => result.slice(0, edit.start) + edit.text + result.slice(edit.end),
    attrs,
  );
}

// The physical leftIcon/rightIcon slots are deprecated in favor of startIcon/endIcon. Only the slots a badge
// owns are renamed: those on its direct children. A slot of that name on a component nested inside the
// badge belongs to that component, whose API this script can't know, so it is left as written.
function transformBadgeSlots (block, warnings, filePath) {
  const stack = [];
  const edits = [];

  for (const match of block.matchAll(TAG_RE)) {
    const [tag, closing, name, attrs, selfClosing] = match;

    if (closing) {
      const idx = stack.findLastIndex(entry => entry === name);
      if (idx !== -1) stack.length = idx;
      continue;
    }

    if (BADGE_NAMES.includes(stack[stack.length - 1])) {
      const renamed = renameSlotAttrs(attrs);
      if (renamed !== attrs) {
        edits.push({ start: match.index, end: match.index + tag.length, text: `<${name}${renamed}${selfClosing}>` });
      }
    }

    // Only the lowercase HTML tags are void. <Input> or <Link> is a component, which has children.
    if (!selfClosing && !VOID_ELEMENTS.has(name)) stack.push(name);
  }

  if (!edits.length) return block;

  let result = block;
  // Back to front so earlier offsets stay valid.
  for (const edit of edits.reverse()) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  warnings.push(`BADGE_API_SLOT_RENAMED file=${filePath}`);
  return result;
}

function transformBadgeBlock (block, warnings, filePath) {
  // The open-tag pattern has three capture groups, then replace() passes the offset and the whole string.
  const renamed = transformBadgeSlots(block, warnings, filePath);
  return renamed.replace(BADGE_ANY_OPEN_TAG_RE, (tag, _name, _attrs, _closer, offset, source) => {
    const after = tag.endsWith('/>') ? '' : source.slice(offset + tag.length);
    const close = after.search(/<\/(?:dt-badge|DtBadge)\s*>/);
    return transformBadgeOpenTag(tag, warnings, filePath, close === -1 ? '' : after.slice(0, close));
  });
}

function maskInertContent (content) {
  const token = Math.random().toString(36).slice(2, 10);
  const innerRe = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/g;
  const segments = [];
  const masked = content.replace(innerRe, (match) => {
    const placeholder = ` DT_MIGRATE_INERT_${token}_${segments.length} `;
    segments.push(match);
    return placeholder;
  });
  return { masked, segments, token };
}

function unmaskInertContent (masked, segments, token) {
  return masked.replace(new RegExp(` DT_MIGRATE_INERT_${token}_(\\d+) `, 'g'), (_, idx) => segments[Number(idx)]);
}

export function transformContent (content, opts = {}) {
  const filePath = opts.filePath || '<input>';
  const warnings = [];
  if (!/(?:dt-badge|DtBadge)/.test(content)) return { transformed: content, warnings };

  const { masked, segments, token } = maskInertContent(content);
  const transformed = masked.replace(BADGE_BLOCK_RE, block => transformBadgeBlock(block, warnings, filePath));

  return { transformed: unmaskInertContent(transformed, segments, token), warnings };
}

function isIgnoredPath (fullPath, ignore) {
  return ignore.some(ig => fullPath.split(path.sep).includes(ig));
}

async function findFiles (dir, extensions, ignore = []) {
  const results = [];
  async function walk (currentDir) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (isIgnoredPath(fullPath, ignore)) continue;
      if (entry.isDirectory()) await walk(fullPath);
      else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) results.push(fullPath);
    }
  }
  await walk(dir);
  return results;
}

function parseArgs (args) {
  const cwdIndex = args.indexOf('--cwd');
  return {
    help: args.includes('--help'),
    dryRun: args.includes('--dry-run'),
    autoYes: args.includes('--yes'),
    cwd: cwdIndex !== -1 && args[cwdIndex + 1] ? path.resolve(args[cwdIndex + 1]) : process.cwd(),
  };
}

async function prompt (question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function scanFiles (cwd) {
  const files = await findFiles(cwd, ['.vue'], ['node_modules', 'dist', '.git', '.vuepress']);
  const changes = [];
  const allWarnings = [];

  for (const file of files) {
    const content = await fs.readFile(file, 'utf8');
    const { transformed, warnings } = transformContent(content, { filePath: path.relative(cwd, file) });
    if (transformed !== content) changes.push({ file, transformed });
    allWarnings.push(...warnings);
  }

  return { changes, allWarnings };
}

function printHelp () {
  console.log(`
Usage: npx dialtone-migrate-badge-api [options]

Migrates DtBadge to variant/emphasis/label/start/end.

Options:
  --cwd <path>   Working directory (default: cwd)
  --dry-run      Show changes without applying them
  --yes          Apply all changes without prompting
  --help         Show help
`);
}

async function main () {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const { changes, allWarnings } = await scanFiles(opts.cwd);
  allWarnings.forEach(warning => console.log(warning));

  if (!changes.length) {
    console.log('No DtBadge API changes found.');
    process.exit(0);
  }

  console.log(`Found changes in ${changes.length} file(s).`);
  changes.forEach(({ file }) => console.log(`  ${path.relative(opts.cwd, file)}`));

  if (opts.dryRun) {
    console.log('--dry-run: No files were modified.');
    process.exit(0);
  }

  if (!opts.autoYes) {
    const answer = await prompt('Apply changes? (y/N) ');
    if (answer !== 'y' && answer !== 'yes') process.exit(0);
  }

  for (const { file, transformed } of changes) await fs.writeFile(file, transformed, 'utf8');
}

const isDirectRun = (() => {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
