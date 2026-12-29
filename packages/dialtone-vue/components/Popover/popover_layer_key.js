import { shallowRef, triggerRef } from 'vue';

// What a DtPopover provides to the popovers declared inside it, so they stack with it.
// `Symbol.for`, so the key matches across the package's ES and CJS builds.
export const POPOVER_LAYER_KEY = Symbol.for('dialtone.popover.layer');

// Each mounted popover's content element carries the level it has when raised. Tooltips look it up from their anchor,
// which finds those Vue renders outside the popover (v-dt-tooltip has an app of its own). Nothing here holds an
// element: a reactive map keeps every element ever looked up in memory.
const LEVEL = Symbol.for('dialtone.popover.level');
// Changes on every register, so a tooltip that looked before the popover registered looks again.
const registrations = (globalThis[Symbol.for('dialtone.popover.registrations')] ??= shallowRef(0));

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
  for (let node = el; node; node = node.parentElement ?? node.parentNode?.host) {
    const level = node[LEVEL]?.();
    if (level) return level;
  }
  return null;
}
