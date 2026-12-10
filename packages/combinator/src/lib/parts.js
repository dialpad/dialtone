import { compile, parse, NodeTypes } from '@vue/compiler-dom';
import { camelCase, paramCase } from 'change-case';
import { getSlotScope } from './code_copy';
import { parseDocValue, stringifyDocValue } from './parse';
import { isOmittedBindingValue } from './utils';

/*
 * A part is a child component that a bank lists under `defaults.metadata.parts`. Its instances live in the
 * parent's slot markup, or an array prop the parent renders them from, which stays the only state: these
 * functions read an instance's members from it and patch one member at a time, leaving the rest as written.
 */

const SLOT_DIRECTIVE = 'slot';
const BIND_DIRECTIVE = 'bind';

export const MEMBER_GROUPS = ['props', 'attributes', 'slots'];

/**
 * How a parent value combines with a child's own value, per the child component's source.
 * `fromParent` says the parent decides the effective value; `locks` says the child's control can't change it then.
 */
const RESOLVERS = {
  // The child is on when either is on (for example, DtSegmentedControlItem's `group.disabled || disabled`).
  either: (parent, own) => ({ value: Boolean(parent) || Boolean(own), fromParent: Boolean(parent), locks: true }),
  // The child's own value wins; the parent's applies when the child has none (`own ?? group`).
  'own-first': (parent, own) => (own == null
    ? { value: parent, fromParent: true }
    : { value: own, fromParent: false }),
  // An array entry spread over the parent's value (`:inverted="inverted" v-bind="item"`): the entry wins
  // whenever it has the key, even with null.
  'entry-first': (parent, own, authored) => (authored
    ? { value: own, fromParent: false }
    : { value: parent, fromParent: true }),
};

/**
 * Resolves the value a child renders with from the parent's value and its own.
 *
 * @param {string} resolve - A resolver name: `either`, `own-first` or `entry-first`.
 * @param {*} parent - The parent's value.
 * @param {*} own - The child's authored value, or undefined.
 * @param {boolean} [authored] - Whether the child sets the member at all; defaults to `own !== undefined`.
 * @returns {{ value: *, fromParent: boolean, locks?: boolean }} The effective value and whether the parent
 * decides it.
 */
export function resolveInherited (resolve, parent, own, authored = own !== undefined) {
  if (!RESOLVERS[resolve]) throw new Error(`Unknown part resolver: ${resolve}`);
  return RESOLVERS[resolve](parent, own, authored);
}

/**
 * Lists the parts a bank declares, in tab order.
 *
 * @param {object} metadata - The bank's merged metadata.
 * @returns {Array<object>} Part definitions: `{ component, slot | prop, defaults, inherited, requires }`.
 */
export function getPartDefinitions (metadata) {
  return metadata?.parts ?? [];
}

/**
 * Part `defaults` that make props read-only because they must match another prop, with a note naming it.
 *
 * @param {object} partners - What each prop pairs with, by prop name: `{ value: 'model-value on DtSegmentedControl' }`.
 * @returns {object} Member defaults for a part definition's `defaults`.
 */
export function pairedMembers (partners) {
  return {
    props: Object.fromEntries(Object.entries(partners).map(([name, partner]) => [
      name,
      { lockControl: true, note: `Pairs with ${partner}. Edit it in the code.` },
    ])),
  };
}

function instanceLabel (texts, index) {
  return texts.find(text => typeof text === 'string' && text) ?? `Item ${index + 1}`;
}

// Parsed slot templates by part and template. Every render, edit and highlight reads the same few strings.
const parsedTemplates = new Map();
const PARSED_TEMPLATES_KEPT = 50;

/**
 * Finds every instance of a part: the elements of the part's component in a slot template, or the entries of
 * an array prop that the parent renders as the part (DtBreadcrumbs' `breadcrumbs`).
 *
 * @param {string|Array<object>} template - The slot's Vue template string, or the prop's array.
 * @param {string} componentName - The part's component name, for example `DtSegmentedControlItem`.
 * @returns {{ instances: Array<object>, error?: Error }} Instances in source order, or the first parse error.
 */
export function readPartInstances (template, componentName) {
  if (Array.isArray(template)) {
    return {
      instances: template.map((value, index) => {
        // An array control adds an empty (undefined) entry before it's filled in; it has no keys yet.
        const entry = value && typeof value === 'object' ? value : {};
        return { index, entry, label: instanceLabel([entry.label, entry.value], index) };
      }),
    };
  }
  const key = `${componentName}\n${template}`;
  if (!parsedTemplates.has(key)) {
    if (parsedTemplates.size >= PARSED_TEMPLATES_KEPT) parsedTemplates.delete(parsedTemplates.keys().next().value);
    parsedTemplates.set(key, parseInstances(template ?? '', componentName));
  }
  return parsedTemplates.get(key);
}

function parseInstances (template, componentName) {
  const errors = [];
  let ast;
  try {
    ast = parse(template, { onError: error => errors.push(error) });
  } catch (error) {
    errors.push(error);
  }
  if (errors.length) return { instances: [], error: errors[0] };

  const tags = new Set([componentName, paramCase(componentName)]);
  const instances = [];
  const visit = node => {
    if (node.type === NodeTypes.ELEMENT && tags.has(node.tag)) {
      instances.push(readInstance(node, template, instances.length));
      return;
    }
    node.children?.forEach(visit);
  };
  ast.children.forEach(visit);
  return { instances };
}

function startTagEnd (node, source) {
  const lastEnd = Math.max(node.loc.start.offset + 1 + node.tag.length, ...node.props.map(prop => prop.loc.end.offset));
  return source.indexOf('>', lastEnd) + 1;
}

function closeTagStart (node, source) {
  return node.isSelfClosing ? null : source.lastIndexOf('</', node.loc.end.offset - 1);
}

function readAttribute (prop) {
  const range = { start: prop.loc.start.offset, end: prop.loc.end.offset };
  if (prop.type === NodeTypes.ATTRIBUTE) {
    return { name: prop.name, value: prop.value ? prop.value.content : true, ...range };
  }
  if (prop.name !== BIND_DIRECTIVE || !prop.arg?.isStatic) return null;
  const expression = prop.exp?.content ?? '';
  try {
    return { name: prop.arg.content, value: parseDocValue(expression), bound: true, ...range };
  } catch {
    // Not a literal: the markup binds it to something only the template can resolve.
    return { name: prop.arg.content, expression, bound: true, ...range };
  }
}

function isSlotTemplate (node) {
  return node.type === NodeTypes.ELEMENT && node.tag === 'template'
    && node.props.some(prop => prop.type === NodeTypes.DIRECTIVE && prop.name === SLOT_DIRECTIVE);
}

// The whitespace Vue's template compiler condenses. A non-breaking space isn't: it renders, so it's content.
const LEADING_SPACE = /^[ \t\r\n\f]+/;
const TRAILING_SPACE = /[ \t\r\n\f]+$/;

/**
 * Trims the whitespace Vue condenses, and nothing else.
 *
 * @param {string} text - The text.
 * @returns {string} The trimmed text.
 */
export function trimSpace (text) {
  return text.replace(LEADING_SPACE, '').replace(TRAILING_SPACE, '');
}

function trimmedRange (node, source) {
  const start = node.loc.start.offset;
  const end = node.loc.end.offset;
  const text = source.slice(start, end);
  if (!trimSpace(text)) return null;
  const lead = text.match(LEADING_SPACE)?.[0].length ?? 0;
  const trail = text.match(TRAILING_SPACE)?.[0].length ?? 0;
  return { start: start + lead, end: end - trail };
}

// A scope that only names bindings, such as `{ iconSize }`: the form the slot controls write.
const PLAIN_SCOPE = /^\{\s*[\w$]+(\s*,\s*[\w$]+)*\s*,?\s*\}$/;

/**
 * Why a slot template is read-only, or null when its body can be patched and checked (`checkSlotPatch`).
 * A scope that renames bindings is: content using a binding it doesn't declare still compiles, and renders
 * without it, so the check can't catch it.
 */
function templateLock (directive) {
  const scope = directive.exp?.content.trim();
  return scope && !PLAIN_SCOPE.test(scope) ? `Its slot scope is ${scope}. Edit it in the code.` : null;
}

function readInstance (node, source, index) {
  const slots = {};
  const defaultSegments = [];
  let computedSlot = false;
  let duplicateSlot = false;
  // Default content on both sides of a slot template: as one range it would take the template in.
  let templateAfterContent = false;
  let splitContent = false;
  // Where the last child ends: new content added after the children goes here, outside any of them.
  let contentEnd = startTagEnd(node, source);
  for (const child of node.children) {
    contentEnd = Math.max(contentEnd, trimmedRange(child, source)?.end ?? contentEnd);
    if (isSlotTemplate(child)) {
      if (defaultSegments.length) templateAfterContent = true;
      const directive = child.props.find(prop => prop.name === SLOT_DIRECTIVE);
      if (directive.arg && !directive.arg.isStatic) computedSlot = true;
      const innerStart = startTagEnd(child, source);
      const innerEnd = closeTagStart(child, source);
      const name = directive.arg?.content ?? 'default';
      if (slots[name]) duplicateSlot = true;
      slots[name] = {
        template: true,
        start: child.loc.start.offset,
        end: child.loc.end.offset,
        // Null for a self-closing template, which has no body to patch.
        inner: innerEnd === null ? null : { start: innerStart, end: innerEnd },
        // Where a scope can be added to a directive that declares none.
        scopeAt: directive.exp ? null : directive.loc.end.offset,
        value: trimSpace(source.slice(innerStart, innerEnd ?? innerStart)),
        // The template's other attributes and directives (`v-if`, `v-else`), which an edit must keep.
        directives: child.props.filter(prop => prop !== directive).map(prop => prop.loc.source),
        // In a v-if chain, which a clear would break or reroute.
        conditional: child.props.some(prop => prop.type === NodeTypes.DIRECTIVE
          && ['if', 'else-if', 'else'].includes(prop.name)),
        scope: directive.exp?.content.trim() ?? null,
        lock: templateLock(directive),
      };
    } else if (child.type !== NodeTypes.COMMENT) {
      const range = trimmedRange(child, source);
      if (range) {
        if (templateAfterContent) splitContent = true;
        defaultSegments.push(range);
      }
    }
  }
  if (!slots.default && defaultSegments.length) {
    // From the first child to the last, as written: comments between them, but not before or after, are part
    // of the content.
    slots.default = {
      start: defaultSegments[0].start,
      end: defaultSegments.at(-1).end,
      value: source.slice(defaultSegments[0].start, defaultSegments.at(-1).end),
      lock: splitContent ? 'Its content is split around a slot template. Edit it in the code.' : null,
    };
  }
  const attributes = node.props.map(readAttribute).filter(Boolean);
  const text = slots.default?.value.replace(/<[^>]*>|\{\{[^}]*\}\}/g, '').replace(/\s+/g, ' ').trim();
  const named = attr => attributes.find(attribute => attribute.name === attr && typeof attribute.value === 'string');
  return {
    index,
    tag: node.tag,
    start: node.loc.start.offset,
    end: node.loc.end.offset,
    startTagEnd: startTagEnd(node, source),
    closeStart: closeTagStart(node, source),
    contentEnd,
    attributes,
    // A `v-bind` object, or a computed attribute name, can set any prop or attribute.
    spread: node.props.some(prop => prop.type === NodeTypes.DIRECTIVE && prop.name === BIND_DIRECTIVE && !prop.arg),
    computedAttribute: node.props.some(prop => prop.type === NodeTypes.DIRECTIVE && prop.name === BIND_DIRECTIVE
      && prop.arg && !prop.arg.isStatic),
    // Slots a patch can't tell apart: a computed name can fill any slot, a slot declared twice renders the
    // declaration the demo's conditions pick, and a `v-slot` on the tag itself takes the content as that slot.
    slotsLock: (computedSlot && 'A slot here has a computed name. Edit it in the code.')
      || (node.props.some(prop => prop.type === NodeTypes.DIRECTIVE && prop.name === SLOT_DIRECTIVE)
        && 'Its tag takes a slot itself (v-slot). Edit it in the code.')
      || (duplicateSlot && 'It declares a slot twice. Edit it in the code.')
      || null,
    slots,
    // Directives that decide whether, or how often, the instance renders.
    conditions: node.props.filter(prop => prop.type === NodeTypes.DIRECTIVE
      && ['if', 'else-if', 'else', 'show', 'for'].includes(prop.name)).map(prop => prop.rawName),
    label: instanceLabel([text, named('label')?.value, named('value')?.value], index),
  };
}

/**
 * Short states of an instance for a list of them: `Disabled` when its markup or entry sets `disabled`, and
 * the directives that decide whether it renders (`v-if`, `v-show`).
 *
 * @param {object} instance - An instance from `readPartInstances`.
 * @returns {Array<string>} The marks.
 */
export function instanceMarks (instance) {
  const { value } = readPartValue(instance, 'props', 'disabled');
  return [...(value === true || value === '' ? ['Disabled'] : []), ...(instance.conditions ?? [])];
}

/**
 * Reads one member's authored value from an instance.
 *
 * @param {object} instance - An instance from `readPartInstances`.
 * @param {string} group - `props`, `attributes` or `slots`.
 * @param {string} name - The member name, as docgen spells it.
 * @returns {{ authored: boolean, value?: *, expression?: string }} The authored value, when the markup sets one.
 */
export function readPartValue (instance, group, name) {
  if (instance.entry) {
    return Object.hasOwn(instance.entry, name) ? { authored: true, value: instance.entry[name] } : { authored: false };
  }
  if (group === 'slots') {
    const slot = instance.slots[name];
    return slot ? { authored: true, value: slot.value } : { authored: false };
  }
  const attribute = findAttribute(instance, name);
  if (!attribute) return { authored: false };
  return 'expression' in attribute
    ? { authored: true, expression: attribute.expression }
    : { authored: true, value: attribute.value };
}

function findAttribute (instance, name) {
  return instance.attributes.find(attribute => attribute.name === name || camelCase(attribute.name) === name);
}

function serializeAttribute (name, value) {
  // Vue decodes character references in attribute values, so a literal `&` is written as `&amp;`.
  const escape = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  if (value === true) return name;
  if (typeof value === 'string') return `${name}="${escape(value)}"`;
  return `:${name}="${escape(stringifyDocValue(value))}"`;
}

function isUnset (value) {
  return isOmittedBindingValue(value) || value === '';
}

function isOmitted (value, member) {
  return isUnset(value) || JSON.stringify(value) === JSON.stringify(member.defaultValue);
}

function lineStart (source, offset) {
  return source.lastIndexOf('\n', offset - 1) + 1;
}

function indentOf (source, offset) {
  const before = source.slice(lineStart(source, offset), offset);
  return /^\s*$/.test(before) ? before : '';
}

/** Removes a range, taking its whole line when nothing else is on it. */
function removeRange (source, start, end) {
  const from = lineStart(source, start);
  const lineEnd = source.indexOf('\n', end);
  const to = lineEnd === -1 ? source.length : lineEnd;
  if (!source.slice(from, start).trim() && !source.slice(end, to).trim()) {
    return from > 0 ? source.slice(0, from - 1) + source.slice(to) : source.slice(to + 1);
  }
  return source.slice(0, start) + source.slice(end);
}

function splice (source, start, end, text) {
  return source.slice(0, start) + text + source.slice(end);
}

function patchAttribute (source, instance, member, value) {
  const attribute = findAttribute(instance, member.name);
  if (isOmitted(value, member)) {
    if (!attribute) return source;
    let start = attribute.start;
    while (start > 0 && /\s/.test(source[start - 1])) start--;
    return source.slice(0, start) + source.slice(attribute.end);
  }
  if (attribute) return splice(source, attribute.start, attribute.end, serializeAttribute(attribute.name, value));
  const text = serializeAttribute(member.label ?? paramCase(member.name), value);
  const last = instance.attributes.at(-1);
  const at = last ? last.end : instance.start + 1 + instance.tag.length;
  const multiline = last && source.slice(instance.start, instance.startTagEnd).includes('\n');
  return splice(source, at, at, multiline ? `\n${indentOf(source, last.start)}${text}` : ` ${text}`);
}

/**
 * Inserts a child into an instance: inline in a one-line instance, so its content keeps its exact bytes (new
 * lines around text would add spaces Vue renders); on its own line in a multi-line one; and opening a
 * self-closing one onto several lines.
 *
 * @param {string} source - The slot template.
 * @param {object} instance - The instance to add to.
 * @param {string} line - The child markup, without indentation.
 * @param {boolean} first - Put it before the existing children, as a slot template goes, rather than after.
 * @returns {string} The patched template.
 */
function insertChild (source, instance, line, first) {
  const indent = indentOf(source, instance.start);
  const childIndent = `${indent}  `;
  if (instance.closeStart === null) {
    const open = source.slice(instance.start, instance.startTagEnd).replace(/\s*\/>$/, '>');
    return splice(source, instance.start, instance.end, `${open}\n${childIndent}${line}\n${indent}</${instance.tag}>`);
  }
  // Before the first child, or after the last one: never inside a child, such as a slot template that ends on
  // the closing tag's line.
  const at = first ? instance.startTagEnd : instance.contentEnd;
  if (!source.slice(instance.startTagEnd, instance.closeStart).includes('\n')) return splice(source, at, at, line);
  const closesOnLine = !first && !source.slice(at, instance.closeStart).includes('\n');
  return splice(source, at, at, `\n${childIndent}${line}${closesOnLine ? `\n${indent}` : ''}`);
}

function patchSlot (source, instance, member, value) {
  const slot = instance.slots[member.name];
  if (member.name === 'default' && !slot?.template) {
    if (!slot) return value ? insertChild(source, instance, value, false) : source;
    return value ? splice(source, slot.start, slot.end, value) : removeRange(source, slot.start, slot.end);
  }
  if (!value) return slot ? removeRange(source, slot.start, slot.end) : source;
  const scope = getSlotScope(member, value);
  if (!slot) {
    const block = `<template #${member.name}${scope ? `="${scope}"` : ''}>${value}</template>`;
    return insertChild(source, instance, block, true);
  }
  // The template keeps its directives and scope; one that declares no scope gets the one the new content
  // uses. The scope sits before the body, so the body is patched first. A self-closing template opens up.
  const { start, end } = slot.inner ?? slot;
  const body = slot.inner ? value : `${source.slice(start, end).replace(/\s*\/>$/, '>')}${value}</template>`;
  const patched = splice(source, start, end, body);
  return scope && slot.scopeAt !== null ? splice(patched, slot.scopeAt, slot.scopeAt, `="${scope}"`) : patched;
}

/**
 * Where an array entry sits in the array's code (`stringifyDocValue`, as the code panel shows a bound prop).
 *
 * @param {Array<*>} array - The array prop.
 * @param {number} index - The entry.
 * @returns {{ start: number, end: number }} The entry's offsets in the stringified array.
 */
export function entryRange (array, index) {
  // JSON5 writes an array as `[a,b,c]`, with no spaces, and an entry with no value as `null`.
  const written = entry => stringifyDocValue([entry]).slice(1, -1);
  let start = 1;
  for (const entry of array.slice(0, index)) start += written(entry).length + 1;
  return { start, end: start + written(array[index]).length };
}

function describeValue (value) {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return typeof value === 'string' ? `"${value}"` : stringifyDocValue(value);
}

/**
 * Reads the inspector's view of one instance: the value each control shows, and the controls the parent
 * decides, or the markup binds to an expression, each locked or noted with where its value comes from.
 * A member's own `lockControl` and `note`, from the part's `defaults`, apply otherwise.
 *
 * @param {object} args - The arguments.
 * @param {object} args.definition - The part definition from the bank.
 * @param {object} args.info - The part component's info (members from its docgen record).
 * @param {string|Array<object>} args.template - The parent slot, or array prop, that holds the instances.
 * @param {number} args.target - The instance to inspect; negative counts from the end; falls back to the first.
 * @param {object} args.parentProps - The parent's current prop values.
 * @param {string} args.parentName - The parent's component name, for notes.
 * @returns {object} `{ instances, error, index, instance, values, info }`; `instance` is null when none is found.
 */
export function buildPartView ({ definition, info, template, target, parentProps, parentName }) {
  const { instances, error } = readPartInstances(template, definition.component);
  const wanted = target < 0 ? instances.length + target : target;
  const index = instances[wanted] ? wanted : 0;
  const instance = instances[index] ?? null;
  if (!instance) return { instances, error, index, instance, values: null, info };

  const values = {};
  const view = { ...info };
  for (const group of MEMBER_GROUPS) {
    values[group] = {};
    view[group] = (info[group] ?? []).map(member => {
      const read = readPartValue(instance, group, member.name);
      let own = read.authored && !('expression' in read) ? read.value : undefined;
      // Vue casts an empty attribute (`disabled=""`) on a Boolean prop to true.
      if (own === '' && member.types?.includes('boolean')) own = true;
      let value = own ?? (group === 'slots' ? '' : member.defaultValue);
      let { lockControl, note } = member;
      const inherited = definition.inherited?.[member.name];
      const requires = definition.requires?.[member.name];
      const slotLock = group === 'slots' && (instance.slotsLock ?? instance.slots?.[member.name]?.lock);
      if (slotLock) {
        lockControl = true;
        note = slotLock;
      } else if ('expression' in read) {
        lockControl = true;
        note = `Bound to ${read.expression}. Edit it in the code.`;
      } else if (instance.spread && group !== 'slots') {
        lockControl = true;
        note = 'Set by a v-bind object here. Edit it in the code.';
      } else if (instance.computedAttribute && group !== 'slots') {
        lockControl = true;
        note = 'A computed attribute name here can set it. Edit it in the code.';
      } else if (requires && parentProps?.[requires.from] !== requires.is) {
        lockControl = true;
        note = `Applies only when ${parentName} ${paramCase(requires.from)} is "${requires.is}".`;
      } else if (inherited) {
        const parentValue = parentProps?.[inherited.from];
        const resolved = resolveInherited(inherited.resolve, parentValue, own, read.authored);
        if (resolved.fromParent && resolved.locks) {
          value = resolved.value;
          lockControl = true;
          note = `${describeValue(resolved.value)}, set by ${parentName}`;
        } else if (resolved.fromParent && !isUnset(parentValue)) {
          // A switch has no unset state: show what renders. A text or select control keeps the item's own value.
          if (typeof parentValue === 'boolean') value = resolved.value;
          note = `Inherits ${describeValue(parentValue)} from ${parentName}`;
        }
      }
      values[group][member.name] = value;
      return { ...member, lockControl, note };
    });
  }
  return { instances, error, index, instance, values, info: view };
}

/**
 * Writes one member of one instance into the slot template, changing nothing else in it, or into a copy of
 * the array prop. A value that is unset, empty or the member's default removes the member.
 *
 * @param {string|Array<object>} source - The slot template, or the array prop.
 * @param {object} instance - An instance read from this exact `source`.
 * @param {object} edit - The edit.
 * @param {string} edit.group - The member group.
 * @param {object} edit.member - The member (docgen shape).
 * @param {*} edit.value - The new value.
 * @param {object} [edit.definition] - The part definition, for members it resolves with the parent.
 * @param {object} [edit.parentProps] - The parent's current prop values.
 * @returns {string|Array<object>} The patched template, or a new array.
 */
export function patchPartMember (source, instance, { group, member, value, definition, parentProps }) {
  if (Array.isArray(source)) {
    const entry = { ...source[instance.index] };
    // An entry spread over the parent's value (`entry-first`) keeps a value that differs from the parent's:
    // removing the key would hand the value back to the parent.
    const inherited = definition?.inherited?.[member.name];
    const parentValue = parentProps?.[inherited?.from];
    const explicit = inherited?.resolve === 'entry-first' && !isUnset(parentValue) && !isUnset(value)
      && value !== parentValue;
    if (!explicit && isOmitted(value, member)) delete entry[member.name];
    else entry[member.name] = value;
    return source.map((current, index) => (index === instance.index ? entry : current));
  }
  return group === 'slots'
    ? patchSlot(source, instance, member, value)
    : patchAttribute(source, instance, member, value);
}

const CHANGES_MORE = 'It would change more than this slot. Edit it in the code.';

function withoutPeriod (message) {
  return message.replace(/\.$/, '');
}

// Compiles the template as the preview does, and builds its render function the way Vue's runtime compiler
// does, which is where a broken expression (`{{ 1 + }}`) fails when the compiler skips checking it.
function compileError (template) {
  const errors = [];
  try {
    const { code } = compile(template, { onError: error => errors.push(error) });
    if (!errors.length) new Function('Vue', code);
  } catch (error) {
    errors.push(error);
  }
  return errors[0] ?? null;
}

// The slot's bindings the content uses that its declared scope doesn't name. A slot with no scope gets one
// written for it, so only a declared scope can leave a binding out.
function undeclaredBindings (scope, member, content) {
  if (!scope) return [];
  const declared = new Set(scope.replace(/[{}]/g, '').split(',').map(name => name.trim()));
  return (member.bindings ?? []).map(binding => camelCase(binding.name))
    .filter(name => content.includes(name) && !declared.has(name));
}

// Everything a reader sees on an instance, but one slot.
function instanceReading (instance, except) {
  return JSON.stringify({
    tag: instance.tag,
    attributes: instance.attributes.map(({ name, value, expression, bound }) => [name, value, expression, bound]),
    spread: instance.spread,
    computedAttribute: instance.computedAttribute,
    slotsLock: instance.slotsLock,
    slots: Object.entries(instance.slots).filter(([name]) => name !== except)
      .map(([name, slot]) => [name, slot.value, slot.lock]).sort(),
  });
}

/**
 * Checks a slot patch before it's written: the result must parse and compile, keep its instances, change
 * nothing outside the edited slot of the edited instance, and read that slot back exactly as typed.
 *
 * @param {string} before - The slot template the patch was made from.
 * @param {string} after - The patched template.
 * @param {object} edit - The edit.
 * @param {string} edit.component - The part component.
 * @param {number} edit.index - The edited instance.
 * @param {object} edit.member - The edited slot (docgen shape).
 * @param {string} edit.value - The text typed into the slot's control.
 * @returns {string|null} Why the code can't take the patch, for the field's note, or null when it can.
 */
export function checkSlotPatch (before, after, { component, index, member, value }) {
  const typed = trimSpace(value ?? '');
  // Vue's compiler removes these from a template, so the code would hold what the preview leaves out.
  if (/<\s*(style|script)\b/i.test(typed)) {
    return 'Vue drops <style> and <script> from a template, so the preview wouldn\'t show it. Edit it in the code.';
  }
  const { instances, error } = readPartInstances(after, component);
  if (error) return `Unfinished markup: ${withoutPeriod(error.message)}. The code keeps the last markup that worked.`;
  const previous = readPartInstances(before, component).instances;
  if (instances.length !== previous.length) return `This adds or removes a ${component}. Edit it in the code.`;
  const was = previous[index];
  const now = instances[index];
  // Removing a branch either orphans the next one or hands its turn to another.
  if (was.slots[member.name]?.conditional && !now.slots[member.name]) {
    return 'It\'s part of a v-if chain, so clearing it would change which branch renders. Edit it in the code.';
  }
  const compiled = compileError(after);
  if (compiled) {
    return `Vue can't compile it: ${withoutPeriod(compiled.message)}. The code keeps the last markup that worked.`;
  }
  const missing = undeclaredBindings(was.slots[member.name]?.scope, member, typed);
  if (missing.length) {
    return `It uses ${missing.join(', ')}, which its slot scope doesn't declare. Edit it in the code.`;
  }
  const outsideKept = before.slice(0, was.start) === after.slice(0, now.start)
    && before.slice(was.end) === after.slice(now.end);
  if (!outsideKept || instanceReading(was, member.name) !== instanceReading(now, member.name)) return CHANGES_MORE;
  // The edited slot's template keeps its other directives, such as its `v-if`.
  const kept = was.slots[member.name]?.directives;
  const keeps = now.slots[member.name]?.directives;
  if (kept && keeps && kept.join() !== keeps.join()) return CHANGES_MORE;
  if ((now.slots[member.name]?.value ?? '') !== typed) {
    return 'It wouldn\'t read back as typed. Edit it in the code.';
  }
  return null;
}
