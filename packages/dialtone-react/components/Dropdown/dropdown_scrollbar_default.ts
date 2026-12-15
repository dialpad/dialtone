/**
 * Whether the DtDropdown menu inside another component shows the Dialtone scrollbar, for components whose menu has
 * it on by default. The instance's own setting wins, then the app's DropdownScrollbarDefaultContext when provided as
 * true or false, then on. A standalone DtDropdown resolves its own prop and stays off by default.
 * Internal: not exported from the package.
 * @param own The component's own prop; undefined when it isn't set.
 * @param appDefault The value read from DropdownScrollbarDefaultContext.
 */
export function resolveMenuScrollbar (own: boolean | undefined, appDefault: unknown): boolean {
  return own ?? (typeof appDefault === 'boolean' ? appDefault : true);
}
