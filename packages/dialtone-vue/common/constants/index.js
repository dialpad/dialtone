/* TODO: Move and sort these in a constants directory

Example:
  constants/
    forms.js
    defaults.js
    ...
*/

// `HTMLElement` is a browser-only global. Referencing it bare in a prop `type:`
// dereferences it at module-load time, which throws in Node SSR environments.
// Use this constant instead: it resolves to `HTMLElement` in the browser and
// falls back to `Object` on the server (where prop typing is never checked).
export const HTML_ELEMENT_TYPE = typeof HTMLElement !== 'undefined' ? HTMLElement : Object;

// Types of messages, also dictates what is the current state of the input.
export const VALIDATION_MESSAGE_TYPES = {
  CRITICAL: 'critical',
  WARNING: 'warning',
  POSITIVE: 'positive',
  INFO: 'info',
};

// Where a form field's description sits relative to its control
export const DESCRIPTION_POSITIONS = ['blockStart', 'blockEnd'];

// Description size variants
export const DESCRIPTION_SIZE_TYPES = {
  LARGE: 'lg',
  EXTRA_LARGE: 'xl',
};

// Description size variants
export const DESCRIPTION_SIZE_MODIFIERS = {
  // Numeric (preferred)
  100: 'd-description--xs',
  200: 'd-description--sm',
  300: '',
  400: 'd-description--lg',
  500: 'd-description--xl',
  // T-shirt aliases (deprecated)
  xs: 'd-description--xs',
  sm: 'd-description--sm',
  md: '',
  lg: 'd-description--lg',
  xl: 'd-description--xl',
};

// Label size variants
export const LABEL_SIZE_MODIFIERS = {
  // Numeric (preferred)
  100: 'd-label--xs',
  200: 'd-label--sm',
  300: '',
  400: 'd-label--lg',
  500: 'd-label--xl',
  // T-shirt aliases (deprecated)
  xs: 'd-label--xs',
  sm: 'd-label--sm',
  md: '',
  lg: 'd-label--lg',
  xl: 'd-label--xl',
};

export const EVENT_KEYNAMES = {
  esc: 'Esc',
  escape: 'Escape',
  tab: 'Tab',
  enter: 'Enter',
  space: 'Space',
  spacebar: 'Spacebar',
  up: 'Up',
  arrowup: 'ArrowUp',
  left: 'Left',
  arrowleft: 'ArrowLeft',
  right: 'Right',
  arrowright: 'ArrowRight',
  down: 'Down',
  arrowdown: 'ArrowDown',
  home: 'Home',
  end: 'End',
};

/*
 * Any string message or message object in the messages prop that do not specify
 * a 'type' attributes will default to 'DEFAULT_MESSAGE_TYPE'.
 */
export const DEFAULT_VALIDATION_MESSAGE_TYPE = VALIDATION_MESSAGE_TYPES.CRITICAL;

// Default prefix used for ids
export const DEFAULT_PREFIX = 'dt';

// Component size scale
export { COMPONENT_SIZES, TEXT_HEADLINE_SIZES } from './sizes.js';
export { LAYOUT_SIZE_VALUES, LAYOUT_PERCENT_VALUES, LAYOUT_VALUES } from './layout.js';

export default {
  VALIDATION_MESSAGE_TYPES,
  DESCRIPTION_SIZE_TYPES,
  DEFAULT_VALIDATION_MESSAGE_TYPE,
  DEFAULT_PREFIX,
};
