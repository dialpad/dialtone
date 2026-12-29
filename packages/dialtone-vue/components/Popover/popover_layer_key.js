import { shallowReactive } from 'vue';

// What a DtPopover provides to the popovers declared inside it, so they stack with it.
// `Symbol.for`, so the key matches across the package's ES and CJS builds.
export const POPOVER_LAYER_KEY = Symbol.for('dialtone.popover.layer');

// Each mounted popover's content element, with the level it has when raised. Tooltips look it up from their anchor,
// which finds those Vue renders outside the popover (v-dt-tooltip has an app of its own). Reactive, so a tooltip that
// looked before the popover registered looks again.
const contentLevels = shallowReactive(new WeakMap());

export const registerPopoverContent = (el, level) => contentLevels.set(el, level);
export const unregisterPopoverContent = el => contentLevels.delete(el);

// The level of the closest raised popover whose content holds `el`, or null.
export function popoverLevelAt (el) {
  for (let node = el; node; node = node.parentElement) {
    const level = contentLevels.get(node)?.();
    if (level) return level;
  }
  return null;
}
