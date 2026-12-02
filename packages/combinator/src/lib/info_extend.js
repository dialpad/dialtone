import { paramCase } from 'change-case';
import { typeOfMemberValue } from '@/src/lib/utils';
import { capitalize } from 'vue';

/**
 * The default processing function that is applied to every member in a member group.
 *
 * Sets a predetermined default value and default type for a member.
 * Also adds a getter for a label value.
 *
 * @param {object} member - The extended member.
 */
export function extendMember (member) {
  if (member.type) {
    const typeString = member.type.name ?? member.type.names?.[0];
    delete member.type;
    if (typeString) {
      member.types = extractMemberTypes(typeString);
    }
  }
  normalizeDocValues(member);
  if (member.name) {
    member.label = paramCase(member.name);
  }
  if (member.description) {
    member.description = capitalize(member.description);
  }
}

export function extendBinding (member, defaults) {
  const defaultEntry = Object.entries(defaults).find(([name]) => {
    return name === member.name;
  })?.[1];

  const defaultValue = defaultEntry?.default;
  const defaultType = typeOfMemberValue(defaultValue);

  delete member.defaultValue;
  if (defaultValue !== undefined) {
    member.initialValue = defaultValue;
    member.defaultValue = defaultValue;
  }

  if (defaultType) {
    member.defaultType = defaultType;
  }

  if (defaultEntry?.validator) {
    member.validator = defaultEntry.validator;
  }
}

/**
 * Splits a member type string into an array of type names.
 *
 * @param {string} typeString - The member type string.
 * @returns {Array} Array of types for member.
 */
function extractMemberTypes (typeString) {
  return typeString.split('|').map(type => type.trim().toLowerCase());
}

function normalizeDocValues (member) {
  if (!member.values) return;
  member.values = member.values.map(value => normalizeDocValue(value, member.types));
}

// docgen records `@values` as source text, so they're normalized to the values the
// component accepts:
// - on a boolean-typed prop, 'true'/'false' become booleans;
// - on a number-only prop, numeric strings become numbers;
// - on a boolean- or string-typed prop, one level of matching quotes is removed.
// Numeric token strings ('200') on string|number props stay strings.
// (parseDocValue/JSON5 isn't reused here precisely because it would coerce '200' to a number.)
export function normalizeDocValue (value, types = []) {
  if (typeof value !== 'string') return value;

  if (types.includes('boolean') && value === 'true') return true;
  if (types.includes('boolean') && value === 'false') return false;
  if (types.length === 1 && types[0] === 'number' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  if ((types.includes('boolean') || types.includes('string')) && isQuotedString(value)) return value.slice(1, -1);

  return value;
}

function isQuotedString (value) {
  return (
    (value.startsWith('\'') && value.endsWith('\'')) ||
    (value.startsWith('"') && value.endsWith('"'))
  );
}

/**
 * Extends an event member.
 *
 * Event members use the custom 'type' tag so their type data
 * is stored differently than other members.
 *
 * This corrects the type data to the same format.
 *
 * @param {object} event - The event member.
 */
export function extendEvent (event) {
  const types = event.type?.names?.[0];
  delete event.type;
  if (types) {
    event.types = extractMemberTypes(types);
  }
}
