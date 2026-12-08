/*
* Tippy directions - https://atomiks.github.io/tippyjs/v6/all-props/#placement
* */
import { BASE_TIPPY_DIRECTIONS, TIPPY_STICKY_VALUES } from '@/components/Popover/TippyUtils';

export const TOOLTIP_DIRECTIONS = [
  ...BASE_TIPPY_DIRECTIONS,
];

export const TOOLTIP_DELAY_MS = 300;

// Default time the bubble stays open after the pointer leaves the anchor or the bubble, so the
// pointer can cross the gap between them and rest on the bubble (WCAG 1.4.13, hoverable).
export const TOOLTIP_LEAVE_DELAY_MS = 100;

// Largest delay setTimeout accepts; a larger value runs the timer at once.
export const TOOLTIP_MAX_LEAVE_DELAY_MS = 2147483647;

export const TOOLTIP_KIND_MODIFIERS = {
  hover: `d-tooltip--hover`,
  show: `d-tooltip--show`,
  inverted: `d-tooltip--inverted`,
  hide: `d-tooltip--hide`,
};

export const TOOLTIP_STICKY_VALUES = [
  ...TIPPY_STICKY_VALUES,
];

export const TOOLTIP_HIDE_ON_CLICK_VARIANTS = [true, false, 'toggle'];

export default {
  TOOLTIP_DIRECTIONS,
  TOOLTIP_DELAY_MS,
  TOOLTIP_LEAVE_DELAY_MS,
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_STICKY_VALUES,
  TOOLTIP_HIDE_ON_CLICK_VARIANTS,
};
