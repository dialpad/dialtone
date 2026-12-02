// DtAvatar sizes the stack supports. 700-900 are out of scope.
export const AVATAR_STACK_SIZES = [100, 150, 200, 250, 300, 400, 500, 600];

export const AVATAR_STACK_DEFAULT_SIZE = 300;

export const AVATAR_STACK_DEFAULT_MAX = 3;

export const AVATAR_STACK_SPACING = ['default', 'compact'];

export const AVATAR_STACK_STACKING = ['first-in-front', 'last-in-front'];

// At these sizes "+N" doesn't fit, so the tile shows "+" only.
export const AVATAR_STACK_SIGN_ONLY_SIZES = [100, 150];

// Counts with this many digits or more use 75% of the avatar's text size.
export const AVATAR_STACK_SMALL_TEXT_FROM = 100;

// Counts from here on use compact notation ("+1.2K").
export const AVATAR_STACK_COMPACT_FROM = 1000;

// Smallest size at which focusable avatars and the "+N" button keep a usable
// target once overlapped, per spacing.
export const AVATAR_STACK_MIN_INTERACTIVE_SIZE = {
  default: 300,
  compact: 400,
};

// Set on every avatar's DtAvatar root through avatarProps. The stack also looks
// for it in development to check that avatarProps reached a DtAvatar.
export const AVATAR_STACK_AVATAR_CLASS = 'd-avatar-stack__avatar';
export const AVATAR_STACK_CUT_START_CLASS = 'd-avatar-stack__canvas--cut-start';
export const AVATAR_STACK_CUT_END_CLASS = 'd-avatar-stack__canvas--cut-end';

export default {
  AVATAR_STACK_SIZES,
  AVATAR_STACK_DEFAULT_SIZE,
  AVATAR_STACK_DEFAULT_MAX,
  AVATAR_STACK_SPACING,
  AVATAR_STACK_STACKING,
  AVATAR_STACK_SIGN_ONLY_SIZES,
  AVATAR_STACK_SMALL_TEXT_FROM,
  AVATAR_STACK_COMPACT_FROM,
  AVATAR_STACK_MIN_INTERACTIVE_SIZE,
  AVATAR_STACK_AVATAR_CLASS,
  AVATAR_STACK_CUT_START_CLASS,
  AVATAR_STACK_CUT_END_CLASS,
};
