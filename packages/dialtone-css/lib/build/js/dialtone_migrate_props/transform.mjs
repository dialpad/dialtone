// The component-props transform. It changes a Dialtone tag's attribute names, the
// exact literal values of those attributes, and the slots that tag owns. Anything
// else inside an attribute value is the app's own code and is never touched.

import { applyEdits, camelToKebab, isDialtoneTag, isScriptFile, kebabToCamel, scanTags, skippedWarnings, slotOwner } from '../dialtone_migrate/markup.mjs';

// Components where `show` → `open` and `update:show` → `update:open`
const SHOW_TO_OPEN_COMPONENTS = new Set(['dt-modal', 'dt-toast', 'dt-tooltip']);

// Direct prop renames per component (kebab-case keys; camelCase handled automatically)
const COMPONENT_PROP_RENAMES = {
  'dt-avatar': {
    clickable: 'interactive',
  },
  'dt-banner': {
    title: 'header-text',
    'title-id': 'header-id',
  },
  'dt-notice': {
    title: 'header-text',
    'title-id': 'header-id',
  },
  'dt-toast': {
    title: 'header-text',
    'title-id': 'header-id',
  },
  'dt-modal': {
    title: 'header-text',
    'banner-title': 'banner-header-text',
  },
  'dt-checkbox': { 'label-visible': 'show-label' },
  'dt-combobox': { 'label-visible': 'show-label' },
  'dt-combobox-multi-select': { 'label-visible': 'show-label' },
  'dt-combobox-with-popover': { 'label-visible': 'show-label' },
  'dt-input': { 'label-visible': 'show-label' },
  'dt-select-menu': { 'label-visible': 'show-label' },
  'dt-toggle': { 'label-visible': 'show-label' },
  'dt-radio-group': { 'label-visible': 'show-label' },
  'dt-checkbox-group': { 'selected-values': 'model-value' },
  'dt-link': { kind: 'tone' },
  'dt-popover': { 'hide-on-click': 'close-on-click' },
};

// Removed class props per component: old-prop → class attribute directly
const ROOT_CLASS_RENAMES = {
  'dt-input': 'root-class',
  'dt-checkbox': 'root-class',
  'dt-radio': 'root-class',
  'dt-select-menu': 'root-class',
  'dt-toggle': 'wrapper-class',
  'dt-card': 'container-class',
  'dt-breadcrumb-item': 'root-class',
  'dt-split-button': 'root-class',
  'dt-feed-item-pill': 'wrapper-class',
};

// Inverted boolean props per component: `hide-X` → `:show-X="false"`
const INVERTED_BOOL_PROPS = {
  'dt-banner': { 'hide-close': 'show-close', 'hide-icon': 'show-icon', 'hide-action': 'show-action' },
  'dt-chip': { 'hide-close': 'show-close' },
  'dt-modal': { 'hide-close': 'show-close' },
  'dt-notice': { 'hide-close': 'show-close', 'hide-icon': 'show-icon', 'hide-action': 'show-action' },
  'dt-toast': { 'hide-close': 'show-close', 'hide-icon': 'show-icon', 'hide-action': 'show-action' },
  'dt-filter-pill': { 'hide-clear': 'show-clear' },
  'dt-notice-action': { 'hide-close': 'show-close', 'hide-action': 'show-action' },
  'dt-pagination': { 'hide-edges': 'show-edges' },
  'dt-segmented-control': { 'hide-divider': 'show-divider' },
  'dt-rich-text-editor': { 'prevent-typing': 'allow-typing', 'hide-link-bubble-menu': 'show-link-bubble-menu' },
  'dt-recipe-message-input': { 'prevent-typing': 'allow-typing' },
  'dt-recipe-contact-centers-row': { 'hide-actions': 'show-actions' },
};

// Prop value renames applied to any dt-* component
const PROP_VALUE_RENAMES = [
  { prop: 'kind', oldValue: 'danger', newValue: 'critical' },
  { prop: 'kind', oldValue: 'error', newValue: 'critical' },
  { prop: 'kind', oldValue: 'success', newValue: 'positive' },
  { prop: 'validation-state', oldValue: 'error', newValue: 'critical' },
  { prop: 'validation-state', oldValue: 'success', newValue: 'positive' },
  { prop: 'type', oldValue: 'success', newValue: 'positive' },
  { prop: 'banner-kind', oldValue: 'error', newValue: 'critical' },
  { prop: 'banner-kind', oldValue: 'success', newValue: 'positive' },
  // dt-text uses `tone` for foreground tokens; dt-link migrates kind → tone in the
  // same pass, so any tag that ends up with tone="success" should land on positive.
  { prop: 'tone', oldValue: 'success', newValue: 'positive' },
  { prop: 'tone', oldValue: 'success-strong', newValue: 'positive-strong' },
  // dt-button has a separate `link-kind` prop for link-styled buttons; its
  // pre-DLT-3157 value `success` aliases to `positive`.
  { prop: 'link-kind', oldValue: 'danger', newValue: 'critical' },
  { prop: 'link-kind', oldValue: 'success', newValue: 'positive' },
  // dt-box uses `surface` and `bc` for its surface and border-color modifiers.
  // The validator only declares positive*; legacy success* values trigger a warning.
  { prop: 'surface', oldValue: 'success', newValue: 'positive' },
  { prop: 'surface', oldValue: 'success-subtle', newValue: 'positive-subtle' },
  { prop: 'surface', oldValue: 'success-strong', newValue: 'positive-strong' },
  { prop: 'surface', oldValue: 'success-opaque', newValue: 'positive-opaque' },
  { prop: 'surface', oldValue: 'success-subtle-opaque', newValue: 'positive-subtle-opaque' },
  { prop: 'bc', oldValue: 'success', newValue: 'positive' },
  { prop: 'bc', oldValue: 'success-subtle', newValue: 'positive-subtle' },
  { prop: 'bc', oldValue: 'success-strong', newValue: 'positive-strong' },
];

// Slot renames, on any Dialtone component that owns the slot
const SLOT_RENAMES = {
  titleOverride: 'header',
  labelSlot: 'label',
  headingSlot: 'heading',
};

// v-model arg renames per component (null = drop arg, becomes default v-model)
const VMODEL_ARG_RENAMES = {
  'dt-checkbox-group': { 'selected-values': null },
};

// @update:* event renames per component
const UPDATE_EVENT_RENAMES = {
  'dt-checkbox-group': { 'update:selected-values': 'update:model-value' },
};

// Component events removed from emits and replaced by @update:model-value
const EMIT_EVENT_RENAMES = {
  'dt-checkbox': { input: 'update:model-value' },
  'dt-input': { input: 'update:model-value' },
  'dt-radio': { input: 'update:model-value' },
  'dt-radio-group': { input: 'update:model-value' },
  'dt-select-menu': { input: 'update:model-value', change: 'update:model-value' },
  'dt-toggle': { change: 'update:model-value' },
  'dt-combobox-multi-select': { input: 'update:model-value' },
  'dt-rich-text-editor': { input: 'update:model-value' },
  'dt-input-group': { input: 'update:model-value' },
};

// prefix, name and modifiers, as in `v-bind:title-id.camel`
const ATTR_PARTS = /^(:|v-bind:|\.|@|v-on:|v-model:|#|v-slot:)?(.*?)(\.[^\]]*)?$/;
const KINDS = {
  '': 'prop', ':': 'prop', 'v-bind:': 'prop', '.': 'prop',
  '@': 'event', 'v-on:': 'event', 'v-model:': 'model',
  '#': 'slot', 'v-slot:': 'slot',
};
const BOUND = new Set([':', 'v-bind:']);
// A bound value that is one string literal, in either quote style.
const BOUND_LITERAL = /^(\s*(['"]))([^'"\\]*)\2\s*$/;

// Whether `written` is the kebab-case `name`, in either casing.
const isName = (written, name) => written === name || written === kebabToCamel(name);
const findName = (written, map = {}) => Object.keys(map).find(name => isName(written, name));
// The new name in the casing the old one was written in.
const inStyle = (written, oldName, newName) => written === oldName ? newName : kebabToCamel(newName);

/**
 * Returns the canonical kebab-case component name for config lookups.
 * PascalCase → kebab-case: DtAvatar → dt-avatar
 */
function normalizeTagName (tag) {
  if (tag.startsWith('dt-')) return tag;
  return tag.replace(/(?<=[a-z])([A-Z])/g, '-$1').toLowerCase();
}

function parseAttr (attr) {
  if (attr.name === 'v-model' || attr.name.startsWith('v-model.')) {
    return { ...attr, prefix: '', base: 'v-model', suffix: attr.name.slice('v-model'.length), kind: 'model' };
  }
  const [, prefix = '', base, suffix = ''] = ATTR_PARTS.exec(attr.name);
  return { ...attr, prefix, base, suffix, kind: KINDS[prefix] };
}

const baseSpan = attr => {
  const start = attr.start + attr.prefix.length;
  return { start, end: start + attr.base.length };
};
const isShorthand = attr => BOUND.has(attr.prefix) && attr.value === undefined;
const written = attr => attr.value === undefined ? attr.name : `${attr.name}="${attr.value}"`;
const isQuoted = attr => attr.value !== undefined && (attr.quote === '"' || attr.quote === '\'');

// Adding quotes to script code can end the string the markup sits in.
const needsQuotes = (tag, attr, replacement) => `Left ${attr.name} on <${tag.name}> unchanged: ` +
  `it's in script code or a comment, where rewriting it would add quotes. Change it to ${replacement} manually.`;

// Rename an attribute. A shorthand such as `:kind` names the app's variable too,
// so it keeps reading that variable: `:tone="kind"`.
function rename (tag, attr, newName, out) {
  const span = baseSpan(attr);
  const text = `${newName}${attr.suffix}="${kebabToCamel(attr.base)}"`;
  if (!isShorthand(attr)) out.edits.push({ ...span, text: newName });
  else if (tag.inScript) out.warnings.push(needsQuotes(tag, attr, `:${text}`));
  else out.edits.push({ start: span.start, end: attr.end, text });
}

// Whether the tag already sets the prop `name`, by any spelling but `self`.
function setsProp (tag, name, self) {
  return tag.parsed.some(other => other !== self && (
    (other.kind === 'prop' && isName(other.base, name)) ||
    (other.kind === 'model' && (isName(other.base, name) || (name === 'model-value' && other.base === 'v-model')))
  ));
}

const keep = (tag, attr, name) => `Left ${attr.name} on <${tag.name}> unchanged: ${name} is already set there. Merge them manually.`;

function literalSpan (attr) {
  if (attr.value === undefined || attr.quote === '{') return null;
  if (attr.prefix === '') return { start: attr.valueStart, end: attr.valueEnd, value: attr.value };
  const match = BOUND.has(attr.prefix) && BOUND_LITERAL.exec(attr.value);
  if (!match) return null;
  const start = attr.valueStart + match[1].length;
  return { start, end: start + match[3].length, value: match[3] };
}

// The rename for a literal value, by the prop it was written on and then by the
// prop it is becoming, so a second run finds nothing left to change.
function valueEdit (attr, newName) {
  const literal = literalSpan(attr);
  if (!literal) return null;
  const rule = [attr.base, newName].filter(Boolean)
    .map(name => PROP_VALUE_RENAMES.find(({ prop, oldValue }) => oldValue === literal.value && isName(name, prop)))
    .find(Boolean);
  return rule ? { start: literal.start, end: literal.end, text: rule.newValue } : null;
}

function migrateShow (tag, attr, out) {
  if (attr.base !== 'show' || !SHOW_TO_OPEN_COMPONENTS.has(tag.canonical)) return false;
  if (setsProp(tag, 'open', attr)) out.warnings.push(keep(tag, attr, 'open'));
  else rename(tag, attr, 'open', out);
  return true;
}

function migrateInverted (tag, attr, out) {
  const map = INVERTED_BOOL_PROPS[tag.canonical];
  const oldName = findName(attr.base, map);
  if (!oldName) return false;
  const newName = inStyle(attr.base, oldName, map[oldName]);
  const value = attr.value?.trim();

  if (setsProp(tag, map[oldName], attr)) {
    out.warnings.push(keep(tag, attr, map[oldName]));
  } else if (BOUND.has(attr.prefix) && value === 'false') {
    // `:hide-x="false"` → remove (the new prop defaults to true)
    out.edits.push({ start: attr.start, end: attr.end, text: '' });
  } else if (BOUND.has(attr.prefix) && value === 'true') {
    out.edits.push({ start: baseSpan(attr).start, end: attr.end, text: `${newName}=${attr.quote}false${attr.quote}` });
  } else if (BOUND.has(attr.prefix)) {
    const expression = attr.value ?? kebabToCamel(attr.base);
    out.warnings.push(`Cannot auto-invert :${attr.base}="${expression}" → :${newName}. ` +
      `Replace manually with :${newName}="!(${expression})"`);
  } else if (attr.prefix === '' && attr.value === undefined && tag.inScript) {
    out.warnings.push(needsQuotes(tag, attr, `:${newName}="false" (${newName}={false} in JSX)`));
  } else if (attr.prefix === '' && attr.value === undefined) {
    out.edits.push({ start: attr.start, end: attr.end, text: `:${newName}="false"` });
  } else {
    out.warnings.push(`Cannot auto-invert ${written(attr)} on <${tag.canonical}> — set ${newName} manually.`);
  }
  return true;
}

function migrateRootClass (tag, attr, out) {
  const oldName = ROOT_CLASS_RENAMES[tag.canonical];
  if (!oldName || !isName(attr.base, oldName)) return false;
  const classAttr = tag.parsed.find(other => other.kind === 'prop' && other.base === 'class' &&
    BOUND.has(other.prefix) === BOUND.has(attr.prefix));

  // Only two quoted static strings can be joined.
  const mergeable = classAttr && !BOUND.has(attr.prefix) && isQuoted(attr) && isQuoted(classAttr) &&
    !attr.value.includes(classAttr.quote);

  if (mergeable) {
    out.edits.push(
      { start: attr.start, end: attr.end, text: '', silent: true },
      { start: classAttr.valueEnd, end: classAttr.valueEnd, text: ` ${attr.value}` },
    );
  } else if (classAttr) {
    out.warnings.push(`Cannot auto-merge ${written(attr)} into ${classAttr.name} on <${tag.canonical}> — merge manually.`);
  } else {
    rename(tag, attr, 'class', out);
  }
  return true;
}

function migrateProp (tag, attr, out) {
  if (migrateShow(tag, attr, out) || migrateInverted(tag, attr, out) || migrateRootClass(tag, attr, out)) return;

  const renames = COMPONENT_PROP_RENAMES[tag.canonical];
  const oldName = findName(attr.base, renames);
  // A collision is settled first: the old attribute then stays exactly as written.
  if (oldName && setsProp(tag, renames[oldName], attr)) {
    out.warnings.push(keep(tag, attr, renames[oldName]));
    return;
  }
  const newName = oldName ? inStyle(attr.base, oldName, renames[oldName]) : null;
  const value = valueEdit(attr, newName);

  if (value) out.edits.push(value);
  if (newName) rename(tag, attr, newName, out);
}

function migrateModel (tag, attr, out) {
  if (attr.base === 'show') {
    migrateShow(tag, attr, out);
    return;
  }
  const map = VMODEL_ARG_RENAMES[tag.canonical];
  const oldName = findName(attr.base, map);
  if (!oldName) return;
  if (setsProp(tag, 'model-value', attr)) out.warnings.push(keep(tag, attr, 'model-value'));
  else out.edits.push({ start: attr.start, end: attr.nameEnd, text: `v-model${attr.suffix}` });
}

// `update:modelValue` and `update:model-value` are one listener.
const eventKey = (name, suffix) => camelToKebab(name) + suffix;

function eventTarget (tag, base) {
  if (base === 'update:show' && SHOW_TO_OPEN_COMPONENTS.has(tag.canonical)) return 'update:open';
  const update = UPDATE_EVENT_RENAMES[tag.canonical] ?? {};
  const oldUpdate = Object.keys(update).find(name => eventKey(base, '') === name);
  if (oldUpdate) return base === oldUpdate ? update[oldUpdate] : `update:${kebabToCamel(update[oldUpdate].slice('update:'.length))}`;
  return EMIT_EVENT_RENAMES[tag.canonical]?.[base];
}

// Two handlers can't share one listener name, and dropping one would delete the
// app's code, so the later one is kept as written.
function migrateEvent (tag, attr, out) {
  const target = eventTarget(tag, attr.base);
  if (!target) return;
  const key = eventKey(target, attr.suffix);
  if (tag.listeners.has(key)) {
    out.warnings.push(`Left ${attr.name} on <${tag.name}> unchanged: it would become @${target}, ` +
      'which already has a handler. Merge the two handlers manually.');
    return;
  }
  tag.listeners.add(key);
  out.edits.push({ ...baseSpan(attr), text: target });
}

const MIGRATE = { prop: migrateProp, model: migrateModel, event: migrateEvent };

function migrateAttributes (tag, out) {
  tag.canonical = normalizeTagName(tag.name);
  tag.parsed = tag.attrs.map(parseAttr);
  tag.listeners = new Set(tag.parsed.filter(attr => attr.kind === 'event').map(attr => eventKey(attr.base, attr.suffix)));

  for (const attr of tag.parsed) MIGRATE[attr.kind]?.(tag, attr, out);

  if (ROOT_CLASS_RENAMES[tag.canonical]) return;
  for (const attr of tag.parsed) {
    if (attr.kind === 'prop' && isName(attr.base, 'root-class')) {
      out.warnings.push(`rootClass / root-class has been removed from <${tag.name}>` +
        ' — apply classes directly on the component element or use a wrapper.');
    }
  }
}

// The slot a tag's attribute fills: `#x` / `v-slot:x`, or the legacy `slot="x"`.
function slotFill (tag, attr) {
  const parsed = parseAttr(attr);
  if (parsed.kind === 'slot') {
    return { owner: slotOwner(tag), name: parsed.base,written: `#${parsed.base}`, span: baseSpan(parsed) };
  }
  if (attr.name !== 'slot' || attr.value === undefined) return null;
  return { owner: tag.owner, name: attr.value, written: `slot="${attr.value}"`, span: { start: attr.valueStart, end: attr.valueEnd } };
}

function migrateSlots (tags, out) {
  const fills = tags.flatMap(tag => tag.attrs.map(attr => slotFill(tag, attr)).filter(Boolean)
    .map(fill => ({ ...fill, region: tag.region })));

  for (const { owner, name, written: slot, span, region } of fills) {
    if (!Object.hasOwn(SLOT_RENAMES, name)) continue;
    const newName = SLOT_RENAMES[name];
    if (!owner) {
      out.warnings.push(`Left ${slot} unchanged: no component around it. Rename it to ${newName} manually if it fills a Dialtone slot.`);
    } else if (!isDialtoneTag(owner.name)) {
      out.warnings.push(`Left ${slot} unchanged: it belongs to <${owner.name}>, not a Dialtone component. ` +
        `Rename it to ${newName} manually if <${owner.name}> passes it to one.`);
    } else if (fills.some(other => other.owner === owner && other.region === region && other.name === newName)) {
      out.warnings.push(`Left ${slot} unchanged: <${owner.name}> already fills #${newName}.`);
    } else {
      out.edits.push({ ...span, text: newName });
    }
  }
}

export function transformContent (content, filePath = '') {
  const tags = scanTags(content);
  const out = { edits: [], warnings: [] };
  const script = isScriptFile(filePath);

  for (const tag of tags) {
    if (script) tag.inScript = true;
    if (isDialtoneTag(tag.name)) migrateAttributes(tag, out);
  }
  migrateSlots(tags, out);
  out.warnings.push(...skippedWarnings(tags));

  const count = out.edits.filter(edit => !edit.silent).length;
  return { transformed: applyEdits(content, out.edits), count, warnings: out.warnings };
}
