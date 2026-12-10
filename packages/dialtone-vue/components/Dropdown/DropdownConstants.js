export const DROPDOWN_PADDING_CLASSES = {
  none: undefined,
  small: 'd-py-0',
  large: 'd-py-50',
};

/**
 * Provide `true` under this key to turn the Dialtone scrollbar on for every DtDropdown in an app:
 * `app.provide(DROPDOWN_SCROLLBAR_DEFAULT_KEY, true)`. A dropdown's own `scrollbar` prop wins.
 * The menus inside DtSplitButton, and DtFilterPill with `useDropdown`, have it on by default; provide `false` to turn
 * them off. Their own `dropdownScrollbar` prop wins.
 * `Symbol.for`, so the key matches across the package's ES and CJS builds.
 */
export const DROPDOWN_SCROLLBAR_DEFAULT_KEY = Symbol.for('dialtone.dropdown.scrollbarDefault');

export default {
  DROPDOWN_PADDING_CLASSES,
  DROPDOWN_SCROLLBAR_DEFAULT_KEY,
};
