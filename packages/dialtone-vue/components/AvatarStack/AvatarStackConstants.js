// DtAvatar sizes the stack supports. 700-900 are out of scope.
export const AVATAR_STACK_SIZES = [100, 150, 200, 250, 300, 400, 500, 600];

export const AVATAR_STACK_DEFAULT_SIZE = 300;

export const AVATAR_STACK_DEFAULT_MAX = 3;

export const AVATAR_STACK_SPACING = ['default', 'compact'];

export const AVATAR_STACK_STACKING = ['last-in-front', 'first-in-front'];

// At these sizes the tile always uses the small text, whatever its count.
export const AVATAR_STACK_SMALL_TEXT_SIZES = [100, 150];

// At other sizes, counts from here on use 75% of the avatar's text size.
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
// Both sides at once: the avatar before the "+N" tile with first-in-front.
export const AVATAR_STACK_CUT_BOTH_CLASS = 'd-avatar-stack__canvas--cut-both';

// Set on the "+N" tile's DtAvatar canvas only, so the tile can grow
// wider than an avatar to fit its count.
export const AVATAR_STACK_TILE_CANVAS_CLASS = 'd-avatar-stack__tile-canvas';

export default {
  AVATAR_STACK_SIZES,
  AVATAR_STACK_DEFAULT_SIZE,
  AVATAR_STACK_DEFAULT_MAX,
  AVATAR_STACK_SPACING,
  AVATAR_STACK_STACKING,
  AVATAR_STACK_SMALL_TEXT_SIZES,
  AVATAR_STACK_SMALL_TEXT_FROM,
  AVATAR_STACK_COMPACT_FROM,
  AVATAR_STACK_MIN_INTERACTIVE_SIZE,
  AVATAR_STACK_AVATAR_CLASS,
  AVATAR_STACK_CUT_START_CLASS,
  AVATAR_STACK_CUT_END_CLASS,
  AVATAR_STACK_CUT_BOTH_CLASS,
  AVATAR_STACK_TILE_CANVAS_CLASS,
};
