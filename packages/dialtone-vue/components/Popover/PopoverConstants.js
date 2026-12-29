import { BASE_TIPPY_DIRECTIONS, TIPPY_STICKY_VALUES } from './TippyUtils';

export const POPOVER_PADDING_CLASSES = {
  none: undefined,
  small: 'd-p-50',
  medium: 'd-p-100',
  large: 'd-p-200',
};
export const POPOVER_HEADER_FOOTER_PADDING_CLASSES = {
  none: undefined,
  small: 'd-pis-50',
  medium: 'd-pis-100',
  large: 'd-pis-200',
};
export const POPOVER_ROLES = ['dialog', 'menu', 'listbox', 'tree', 'grid'];
export const POPOVER_BOUNDARY_VALUES = ['clippingParents', 'viewport', 'document'];
export const POPOVER_CONTENT_WIDTHS = ['', 'anchor'];
export const POPOVER_INITIAL_FOCUS_STRINGS = ['none', 'dialog', 'first'];
export const POPOVER_APPEND_TO_VALUES = ['parent', 'body', 'root'];
// The `zIndex` prop takes the DtBox levels from `popover` up.
export const POPOVER_Z_INDEX_VALUES = ['popover', 'tooltip', 'drawer', 'modal', 'modal-element', 'notification'];
export const POPOVER_STICKY_VALUES = [
  ...TIPPY_STICKY_VALUES,
];
export const POPOVER_DIRECTIONS = [
  ...BASE_TIPPY_DIRECTIONS,
];

export default {
  POPOVER_PADDING_CLASSES,
  POPOVER_HEADER_FOOTER_PADDING_CLASSES,
  POPOVER_ROLES,
  POPOVER_BOUNDARY_VALUES,
  POPOVER_CONTENT_WIDTHS,
  POPOVER_INITIAL_FOCUS_STRINGS,
  POPOVER_APPEND_TO_VALUES,
  POPOVER_STICKY_VALUES,
  POPOVER_DIRECTIONS,
};
