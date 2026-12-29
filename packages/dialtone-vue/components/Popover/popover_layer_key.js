import { shallowRef, triggerRef } from 'vue';
import { getShadowHost } from '../../common/shadow_host';

// What a DtPopover provides to the popovers declared inside it, so they stack with it.
// `Symbol.for`, so the key matches across the package's ES and CJS builds.
export const POPOVER_LAYER_KEY = Symbol.for('dialtone.popover.layer');

// One level above `floor`, and never below `level`.
export const levelAbove = (level, floor) => `max(${level}, calc(${floor} + 1))`;

// Each mounted popover's content element carries the level it has when raised. Tooltips look it up from their anchor,
// which finds those Vue renders outside the popover (v-dt-tooltip has an app of its own). Nothing here holds an
// element: a reactive map keeps every element ever looked up in memory.
const LEVEL = Symbol.for('dialtone.popover.level');
// Changes on every register, so a tooltip that looked before the popover registered looks again. Each copy of the
// package keeps its own: a ref from another Vue version can't be triggered. A tooltip still reads the level from the
// element each time it opens, but doesn't follow another copy's level change while it is visible.
const registrations = shallowRef(0);

export const registerPopoverContent = (el, level) => {
  el[LEVEL] = level;
  triggerRef(registrations);
};

export const unregisterPopoverContent = (el) => {
  delete el[LEVEL];
  triggerRef(registrations);
};

// The level of the closest raised popover whose content holds `el`, through shadow roots, or null.
export function popoverLevelAt (el) {
  // Read for the dependency only.
  registrations.value;
  for (let node = el; node; node = node.parentElement ?? getShadowHost(node.parentNode)) {
    const level = node[LEVEL]?.();
    if (level) return level;
  }
  return null;
}
