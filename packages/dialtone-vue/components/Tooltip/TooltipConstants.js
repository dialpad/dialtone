/*
* Tippy directions - https://atomiks.github.io/tippyjs/v6/all-props/#placement
* */
import { BASE_TIPPY_DIRECTIONS, TIPPY_STICKY_VALUES } from '@/components/Popover/TippyUtils';

export const TOOLTIP_DIRECTIONS = [
  ...BASE_TIPPY_DIRECTIONS,
];

export const TOOLTIP_DELAY_MS = 300;

// Fade time passed to tippy as `duration`. Tippy's own default is 300 ms in and 250 ms out. The
// value lives in the component and is not read from CSS; the CSS-only .d-tooltip--show and
// .d-tooltip--hide classes use a separate 200 ms.
export const TOOLTIP_FADE_MS = 180;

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
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_STICKY_VALUES,
  TOOLTIP_HIDE_ON_CLICK_VARIANTS,
};
