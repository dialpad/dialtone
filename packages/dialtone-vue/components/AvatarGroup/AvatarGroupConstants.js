// DtAvatar sizes the group supports. 700-900 are out of scope.
export const AVATAR_GROUP_SIZES = [100, 150, 200, 250, 300, 400, 500, 600];

export const AVATAR_GROUP_DEFAULT_SIZE = 300;

export const AVATAR_GROUP_DEFAULT_MAX = 3;

// How much avatars overlap: 25% of their size, 37.5%, or not at all (side by side, with a gap).
export const AVATAR_GROUP_OVERLAP = ['default', 'compact', 'none'];

// At these sizes the tile always uses the small text, whatever its count.
export const AVATAR_GROUP_SMALL_TEXT_SIZES = [100, 150];

// At other sizes, counts from here on use 75% of the avatar's text size.
export const AVATAR_GROUP_SMALL_TEXT_FROM = 100;

// Counts from here on use compact notation ("+1.2K").
export const AVATAR_GROUP_COMPACT_FROM = 1000;

// Smallest size at which button avatars keep a usable target, per overlap. Overlap
// covers part of each avatar, so default and compact need more. With none the whole
// avatar is the target, so the limit is the 24px target size: 200 is the smallest
// DtAvatar size at or above 24px (150 is 20px). The "+N" button alone is never
// covered, so it uses the none limit whatever the overlap.
// Update it if DtAvatar's sizes change.
export const AVATAR_GROUP_MIN_INTERACTIVE_SIZE = {
  default: 300,
  compact: 400,
  none: 200,
};

// Set on every avatar's DtAvatar root through avatarProps. The group also looks
// for it in development to check that avatarProps reached a DtAvatar.
export const AVATAR_GROUP_AVATAR_CLASS = 'd-avatar-group__avatar';
// On the canvas of every item but the last, which the next item covers at its inline-end side.
export const AVATAR_GROUP_CUT_END_CLASS = 'd-avatar-group__canvas--cut-end';

// Set on the "+N" tile's DtAvatar canvas only, so the tile can grow
// wider than an avatar to fit its count.
export const AVATAR_GROUP_TILE_CANVAS_CLASS = 'd-avatar-group__tile-canvas';

// The classes TransitionGroup sets on an item as it joins, leaves and moves, with animate.
export const AVATAR_GROUP_ENTER_LEAVE_CLASSES = {
  enterFromClass: 'd-avatar-group__item--enter-from',
  enterActiveClass: 'd-avatar-group__item--enter-active',
  leaveActiveClass: 'd-avatar-group__item--leave-active',
  leaveToClass: 'd-avatar-group__item--leave-to',
  moveClass: 'd-avatar-group__item--move',
};

export default {
  AVATAR_GROUP_SIZES,
  AVATAR_GROUP_DEFAULT_SIZE,
  AVATAR_GROUP_DEFAULT_MAX,
  AVATAR_GROUP_OVERLAP,
  AVATAR_GROUP_SMALL_TEXT_SIZES,
  AVATAR_GROUP_SMALL_TEXT_FROM,
  AVATAR_GROUP_COMPACT_FROM,
  AVATAR_GROUP_MIN_INTERACTIVE_SIZE,
  AVATAR_GROUP_AVATAR_CLASS,
  AVATAR_GROUP_CUT_END_CLASS,
  AVATAR_GROUP_TILE_CANVAS_CLASS,
  AVATAR_GROUP_ENTER_LEAVE_CLASSES,
};
