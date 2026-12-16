import { createContext } from 'react';

export const DROPDOWN_PADDING_CLASSES = {
  none: undefined,
  small: 'd-py-0',
  large: 'd-py-50',
} as const;

export type DropdownPadding = keyof typeof DROPDOWN_PADDING_CLASSES;

/**
 * Vue's `DROPDOWN_SCROLLBAR_DEFAULT_KEY` (what `app.provide(KEY, true)` provides), as a context. Provide `true` to turn
 * the Dialtone scrollbar on for every DtDropdown in the tree: `<DropdownScrollbarDefaultContext value={true}>`. A
 * dropdown's own `scrollbar` prop wins.
 * The menus inside DtSplitButton, DtFilterPill with `useDropdown`, and DtTabGroup's More menu have it on by default;
 * provide `false` to turn them off. Their own setting wins: `dropdownScrollbar`, or DtTabGroup's
 * `overflowMenuProps.scrollbar`.
 * Nothing provided is `undefined`, which Vue's inject defaults to `false` for DtDropdown and to `undefined` for
 * those three.
 */
export const DropdownScrollbarDefaultContext = createContext<unknown>(undefined);

export default {
  DROPDOWN_PADDING_CLASSES,
  DropdownScrollbarDefaultContext,
};
