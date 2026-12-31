export const LIST_ITEM_ROLES = ['listitem', 'menuitem', 'option', 'menuitemradio', 'menuitemcheckbox'];

// Menu choices that carry aria-checked.
export const LIST_ITEM_CHECKABLE_ROLES = ['menuitemradio', 'menuitemcheckbox'];

export const LIST_ITEM_TYPES = {
  DEFAULT: 'default',
  CUSTOM: 'custom',
};

export const LIST_ITEM_NAVIGATION_TYPES = {
  ARROW_KEYS: 'arrow-keys',
  TAB: 'tab',
  NONE: 'none',
};

// Elements the browser activates or types into on Enter.
export const LIST_ITEM_OWN_ENTER_SELECTOR =
  'a[href], button, summary, input, select, textarea, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"])';

export default {
  LIST_ITEM_ROLES,
  LIST_ITEM_TYPES,
  LIST_ITEM_NAVIGATION_TYPES,
};
