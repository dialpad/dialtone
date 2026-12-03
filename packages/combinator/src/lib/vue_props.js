/**
 * Resolves and validates a component's props the way Vue 3 does at runtime
 * (`normalizePropsOptions`, `resolvePropValue` and `validateProp`), without mounting it.
 */

import { camelize } from 'vue';

const hyphenate = name => name.replace(/\B([A-Z])/g, '-$1').toLowerCase();
const typeList = type => (Array.isArray(type) ? type : [type]);

function normalizeDeclarations (props) {
  if (!props) return {};
  if (Array.isArray(props)) return Object.fromEntries(props.map(name => [camelize(name), {}]));
  return Object.fromEntries(Object.entries(props).map(([name, option]) => [
    camelize(name),
    Array.isArray(option) || typeof option === 'function' ? { type: option } : { ...option },
  ]));
}

/**
 * Each prop's winning declaration. `extends` is merged first (recursively, by the same
 * rule), then each mixin in declaration order, then the component's own props; a later
 * definition overwrites an earlier one.
 *
 * @param {object} component - The component options object.
 * @returns {object} Map of camelCase prop name to its declaration.
 */
export function resolvePropDeclarations (component) {
  const declarations = {};
  const merge = source => {
    if (!source) return;
    merge(source.extends);
    source.mixins?.forEach(merge);
    Object.assign(declarations, normalizeDeclarations(source.props));
  };
  merge(component);
  return declarations;
}

/**
 * Whether a declared default is a factory Vue calls for each instance, rather than the value.
 * Vue calls it unless the type is exactly `Function` (a union such as `[Function, String]`
 * still gets the factory called) or the declaration sets `skipFactory`.
 *
 * @param {object} declaration - A prop declaration.
 * @returns {boolean}
 */
export function hasFactoryDefault (declaration) {
  return typeof declaration.default === 'function' && declaration.type !== Function && !declaration.skipFactory;
}

/**
 * The default Vue uses when a prop isn't bound, without calling a factory, after Boolean casting:
 * an absent Boolean prop with no declared default is false, and a `''` default on a prop whose
 * Boolean type comes before String is true.
 *
 * @param {object} declaration - A prop declaration.
 * @returns {*} The default, or the factory itself.
 */
export function staticDefault (declaration) {
  const { cast, castTrue } = castsBoolean(declaration);
  if (!Object.hasOwn(declaration, 'default')) return cast ? false : undefined;
  return castTrue && declaration.default === '' ? true : declaration.default;
}

/**
 * Whether a prop takes both strings and numbers, so `'100'` and `100` are the same value to it.
 *
 * @param {string[]} typeNames - Type names, in any case (`String` or `string`).
 * @returns {boolean}
 */
export function acceptsTextAndNumber (typeNames) {
  const names = typeNames.map(name => name?.toLowerCase());
  return names.includes('string') && names.includes('number');
}

function castsBoolean (declaration) {
  const types = typeList(declaration.type);
  const booleanIndex = types.indexOf(Boolean);
  if (booleanIndex < 0) return { cast: false };
  const stringIndex = types.indexOf(String);
  return { cast: true, castTrue: stringIndex < 0 || booleanIndex < stringIndex };
}

/**
 * Resolves every declared prop from raw bindings: defaults, factories and Boolean casting.
 *
 * @param {object} declarations - From `resolvePropDeclarations`.
 * @param {object} rawBindings - Bound values keyed by camelCase name.
 * @returns {object} The resolved props.
 */
export function resolveProps (declarations, rawBindings) {
  const props = {};
  for (const [key, declaration] of Object.entries(declarations)) {
    const absent = !Object.hasOwn(rawBindings, key);
    let value = rawBindings[key];
    const hasDefault = Object.hasOwn(declaration, 'default');
    if (hasDefault && value === undefined) {
      value = hasFactoryDefault(declaration) ? declaration.default.call(null, props) : declaration.default;
    }
    const { cast, castTrue } = castsBoolean(declaration);
    if (cast) {
      if (absent && !hasDefault) value = false;
      else if (castTrue && (value === '' || value === hyphenate(key))) value = true;
    }
    props[key] = value;
  }
  return props;
}

const SIMPLE_TYPES = new Set(['String', 'Number', 'Boolean', 'Function', 'Symbol', 'BigInt']);

function matchesType (value, type) {
  if (type === null) return value === null;
  if (SIMPLE_TYPES.has(type.name)) {
    return typeof value === type.name.toLowerCase() || (typeof value === 'object' && value instanceof type);
  }
  if (type === Object) return value !== null && typeof value === 'object';
  if (type === Array) return Array.isArray(value);
  return value instanceof type;
}

/**
 * Validates a resolved prop value as Vue does: `null`/`undefined` pass on an optional
 * prop, then the declared type, then `validator(value, props)`.
 *
 * @param {object} declaration - The prop declaration.
 * @param {*} value - The resolved value.
 * @param {object} props - All resolved props, for validators that read siblings.
 * @returns {string|null} Why the value is rejected, or `null` when it's accepted.
 */
function validatePropValue (declaration, value, props) {
  if (value == null) return declaration.required ? 'it is required' : null;
  if (declaration.type != null && declaration.type !== true &&
    !typeList(declaration.type).some(type => matchesType(value, type))) {
    return 'its type is not declared';
  }
  if (!declaration.validator) return null;
  try {
    return declaration.validator(value, props) ? null : 'the validator rejects it';
  } catch (error) {
    return `the validator throws (${error.message})`;
  }
}

/**
 * Validates one candidate value for a prop, in the context of the other raw bindings:
 * the candidate is bound, every prop is resolved, then the resolved value is validated.
 *
 * @param {object} declarations - From `resolvePropDeclarations`.
 * @param {object} rawBindings - The other bound values.
 * @param {string} key - The prop under test.
 * @param {*} candidate - The value to bind.
 * @returns {string|null} Why the value is rejected, or `null` when it's accepted.
 */
export function validateCandidate (declarations, rawBindings, key, candidate) {
  // Bound even when undefined, as the preview binds it: Vue doesn't Boolean-cast a bound undefined.
  const bindings = { ...rawBindings, [key]: candidate };
  const props = resolveProps(declarations, bindings);
  return validatePropValue(declarations[key], props[key], props);
}
