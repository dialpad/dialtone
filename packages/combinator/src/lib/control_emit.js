/**
 * What the value editors emit, and the member rules the option bar applies to them.
 *
 * This is a leaf module: it imports neither `control.js` nor any SFC, so the editors
 * can import it without a cycle (`control.js` imports every editor SFC), and the
 * control drift check can reuse the exact production rules without mounting anything.
 */

/**
 * The value every clearable editor (selection, segmented, string, number) emits
 * when its clear button is used.
 */
export const CLEARED_VALUE = null;

// `/^@deprecated\b/` would also match a hyphenated tag such as `@deprecated-values`,
// which is not a whole-member deprecation; `@deprecatedValue` is not one either.
const DEPRECATED_DESCRIPTION = /^@deprecated(?![\w-])/;

/**
 * The value the selection editor emits for a chosen option. The string 'null'
 * option stands for an explicit `null`.
 *
 * @param {*} option - The chosen option.
 * @returns {*} The emitted value.
 */
export function selectionEmitValue (option) {
  return option === 'null' ? null : option;
}

/**
 * Whether the selection editor shows an option as disabled by an exclusion's `disableValues`.
 *
 * @param {*} option - The option.
 * @param {Set<string>} [disabledValues] - Disabled values, as strings.
 * @returns {boolean}
 */
export function isSelectionOptionDisabled (option, disabledValues) {
  return disabledValues?.has(String(option)) ?? false;
}

/**
 * DtSegmentedControl reports values as strings. This maps each string back to
 * the option it came from, so the segmented editor emits the original type.
 *
 * @param {Array} validValues - The editor's options.
 * @returns {object} Map of `String(option)` to option.
 */
export function segmentedValueMap (validValues) {
  const map = {};
  validValues?.forEach(value => {
    map[String(value)] = value;
  });
  return map;
}

/**
 * A member is clearable when it's optional and has no concrete default, so the
 * user only sets it on purpose. A bank entry can override this with `clearable`.
 *
 * @param {object} member - The extended member.
 * @returns {boolean} Whether the editor offers a clear action.
 */
export function isClearableMember (member) {
  return !member.required &&
    (member.clearable ?? (member.defaultValue == null || member.defaultValue === ''));
}

/**
 * Whether the docs mark the whole member deprecated.
 *
 * @param {object} member - The member's documentation.
 * @returns {boolean}
 */
export function isDocDeprecated (member) {
  return !!member.tags?.deprecated || DEPRECATED_DESCRIPTION.test(member.description ?? '');
}
