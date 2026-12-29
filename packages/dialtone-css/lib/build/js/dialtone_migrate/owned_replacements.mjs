// Replacement functions for config migrations that must only touch a Dialtone tag's
// own slots, props, values and events. A `to` built here reads the offset and whole
// file that String.replace passes last, and returns the match untouched when that
// text isn't Dialtone's. Expressions using one must have no capture groups.

import { isDialtoneTag, scanTags } from './markup.mjs';

const PREFIX = /^(?::|v-bind:|@|v-on:)?/;

let cache = { content: null, tags: [] };

function tagsIn (content) {
  if (cache.content !== content) cache = { content, tags: scanTags(content) };
  return cache.tags;
}

// The tag and attribute whose name covers `offset`.
function attributeAt (content, offset) {
  for (const tag of tagsIn(content)) {
    const attr = tag.attrs.find(({ start, nameEnd }) => offset >= start && offset < nameEnd);
    if (attr) return { tag, attr };
  }
  return null;
}

// In one casing, so `:startDisabled` counts as `start-disabled`.
const baseName = name => name.replace(PREFIX, '').split('.')[0].replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
const camelCase = name => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const slotOwner = tag => tag.name === 'template' ? tag.owner : tag;

/**
 * A slot: `#old` → `#new` on a Dialtone tag, limited to `owners` when given. Left
 * alone when the owner already fills the new slot.
 */
export function ownedSlot (to, owners) {
  return (match, ...rest) => {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(content, offset);
    if (!found || found.attr.name !== match) return match;
    const owner = slotOwner(found.tag);
    if (!owner || !isDialtoneTag(owner.name) || (owners && !owners.has(owner.name))) return match;
    const taken = tagsIn(content).some(tag =>
      slotOwner(tag) === owner && tag.attrs.some(attr => attr.name.replace(/^v-slot:/, '#') === to));
    return taken ? match : to;
  };
}

/**
 * A prop or event name on a Dialtone tag, unless the new name is already set there.
 * A shorthand such as `:left-class` names the app's variable too, so it keeps
 * reading it. The runner passes the file's path and a `warnings` set as `this`.
 */
export function ownedName (to) {
  return function (match, ...rest) {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(content, offset);
    if (!found || !isDialtoneTag(found.tag.name)) return match;
    const { tag, attr } = found;
    if (baseName(attr.name) !== baseName(match)) return match;
    if (tag.attrs.some(other => other !== attr && baseName(other.name) === baseName(to))) return match;
    if (attr.value !== undefined || !/^(?::|v-bind:)/.test(attr.name)) return to;

    const expanded = `${to}="${camelCase(match)}"`;
    // Adding quotes to script code can end the string the markup sits in.
    const inScript = tag.inScript || /\.[cm]?[jt]sx?$/.test(this?.filePath ?? '');
    if (!inScript && attr.name.endsWith(match)) return expanded;
    this?.warnings?.add(`Left ${attr.name} on <${tag.name}> unchanged. Change it to :${expanded} manually.`);
    return match;
  };
}

/** A literal value of the static prop `prop` (or its physical-named twin) on a Dialtone tag. */
export function ownedValue (prop, to) {
  const names = new RegExp(`^(?:(?:start|end|alpha|omega)-)?${prop}$`);
  return (match, ...rest) => {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(content, offset);
    return found && isDialtoneTag(found.tag.name) && names.test(found.attr.name) ? to : match;
  };
}
