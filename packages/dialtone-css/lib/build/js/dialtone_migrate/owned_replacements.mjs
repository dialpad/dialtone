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

const baseName = name => name.replace(PREFIX, '').split('.')[0];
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

/** A prop or event name on a Dialtone tag, unless the new name is already set there. */
export function ownedName (to) {
  return (match, ...rest) => {
    const [offset, content] = rest.slice(-2);
    const found = attributeAt(content, offset);
    if (!found || !isDialtoneTag(found.tag.name)) return match;
    const { tag, attr } = found;
    if (baseName(attr.name) !== baseName(match)) return match;
    return tag.attrs.some(other => other !== attr && baseName(other.name) === baseName(to)) ? match : to;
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
