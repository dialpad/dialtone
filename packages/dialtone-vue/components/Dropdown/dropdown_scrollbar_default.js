/**
 * Whether the DtDropdown menu inside another component shows the Dialtone scrollbar, for components whose menu has
 * it on by default. The instance's own setting wins, then the app's DROPDOWN_SCROLLBAR_DEFAULT_KEY when provided as
 * true or false, then on. A standalone DtDropdown resolves its own prop and stays off by default.
 * Internal: not exported from the package.
 * @param {boolean | undefined} own The component's own prop; undefined when it isn't set.
 * @param {unknown} appDefault The value injected from DROPDOWN_SCROLLBAR_DEFAULT_KEY.
 * @returns {boolean}
 */
export function resolveMenuScrollbar (own, appDefault) {
  return own ?? (typeof appDefault === 'boolean' ? appDefault : true);
}
