// Replacement functions for config migrations that must only touch a Dialtone tag's
// own slots, props, values and events. A `to` built here reads the offset and whole
// file that String.replace passes last, and returns the match untouched when that
// text isn't Dialtone's. Expressions using one must have no capture groups.

import {
  camelToKebab, isDialtoneTag, isScriptFile, kebabToCamel, scanTags, skippedWarnings, slotOwner,
} from './markup.mjs';

const PREFIX = /^(?::|v-bind:|@|v-on:)?/;

let cache = { content: null, tags: [] };

function tagsIn (content) {
  if (cache.content !== content) cache = { content, tags: scanTags(content) };
  return cache.tags;
}

// The tag and attribute whose name covers `offset`. A match may sit in a tag the
// scanner can't migrate, so those are reported too.
function attributeAt (context, content, offset) {
  for (const warning of skippedWarnings(tagsIn(content))) context?.warnings?.add(warning);
  for (const tag of tagsIn(content)) {
    const attr = tag.attrs.find(({ start, nameEnd }) => offset >= start && offset < nameEnd);
    if (attr) return { tag, attr };
  }
  return null;
}

// In one casing, so `:startDisabled` counts as `start-disabled`.
const baseName = name => camelToKebab(name.replace(PREFIX, '').split('.')[0]);

/**
 * A slot: `#old` → `#new` on a Dialtone tag, limited to `owners` when given. Left
 * alone when the owner already fills the new slot.
 */
export function ownedSlot (to, owners) {
  return function (match, ...rest) {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(this, content, offset);
    if (!found || found.attr.name !== match) return match;
    const owner = slotOwner(found.tag);
    if (!owner || !isDialtoneTag(owner.name) || (owners && !owners.has(owner.name))) return match;
    const taken = tagsIn(content).some(tag =>
      // A commented-out example fills nothing.
      tag.region === found.tag.region && slotOwner(tag) === owner && tag.attrs.some(attr => attr.name.replace(/^v-slot:/, '#') === to));
    return taken ? match : to;
  };
}

const isAlreadySet = (tag, attr, name) =>
  tag.attrs.some(other => other !== attr && baseName(other.name) === baseName(name));

/**
 * A prop or event name on a Dialtone tag, unless the new name is already set there.
 * A shorthand such as `:left-class` names the app's variable too, so it keeps
 * reading it. The runner passes the file's path and a `warnings` set as `this`.
 */
export function ownedName (to) {
  return function (match, ...rest) {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(this, content, offset);
    if (!found || !isDialtoneTag(found.tag.name)) return match;
    const { tag, attr } = found;
    if (baseName(attr.name) !== baseName(match)) return match;
    if (isAlreadySet(tag, attr, to)) {
      this?.warnings?.add(`Left ${attr.name} on <${tag.name}> unchanged: ${to} is already set.`);
      return match;
    }
    if (attr.value !== undefined || !/^(?::|v-bind:)/.test(attr.name)) return to;

    const expanded = `${to}="${kebabToCamel(match)}"`;
    // Adding quotes to script code can end the string the markup sits in.
    const inScript = tag.inScript || isScriptFile(this?.filePath ?? '');
    if (!inScript && attr.name.endsWith(match)) return expanded;
    this?.warnings?.add(`Left ${attr.name} on <${tag.name}> unchanged. Change it to :${expanded} manually.`);
    return match;
  };
}

/** A literal value of the static prop `prop` (or its physical-named twin) on a Dialtone tag. */
export function ownedValue (prop, to) {
  const names = new RegExp(`^(?:(?:start|end|alpha|omega)-)?${prop}$`);
  return function (match, ...rest) {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(this, content, offset);
    if (!found || !isDialtoneTag(found.tag.name) || !names.test(found.attr.name)) return match;
    // A physical-named twin that kept its name, because the logical one is set, keeps its value too.
    const logical = found.attr.name.replace(/^alpha-/, 'start-').replace(/^omega-/, 'end-');
    return logical !== found.attr.name && isAlreadySet(found.tag, found.attr, logical) ? match : to;
  };
}
