import { camelize } from 'vue';

// Module scope, so each deprecated prop warns once per page and not once per instance.
const warned = new Set();

const hyphenate = (name) => name.replace(/\B([A-Z])/g, '-$1').toLowerCase();

/**
 * Dev-only: warns when a consumer passes a deprecated prop name, in either camelCase or kebab-case.
 *
 * @param {string} componentName - shown in the message, e.g. 'DtCollapsible'
 * @param {object | null} passedProps - the props as written by the consumer: the component vnode's props
 * @param {string} oldName - the deprecated prop, camelCase
 * @param {string} newName - the replacement prop, camelCase
 */
export function warnDeprecatedProp (componentName, passedProps, oldName, newName) {
  if (process.env.NODE_ENV === 'production' || !passedProps) return;

  const key = `${componentName}:${oldName}`;
  if (warned.has(key) || !Object.keys(passedProps).some(name => camelize(name) === oldName)) return;

  warned.add(key);
  console.warn(
    `[${componentName}] ${oldName} is deprecated; use ${hyphenate(newName)} (${newName}). ` +
    `${oldName} will be removed in the next major version.`,
  );
}
