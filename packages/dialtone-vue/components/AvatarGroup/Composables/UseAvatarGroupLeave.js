import { onBeforeUpdate } from 'vue';
import { measureItem, pinLeavingItem } from '../Utils';

/**
 * With animate, pins each leaving item where it was before the update.
 *
 * Before each update, while the DOM is still as it was, it notes where each of the root's
 * children is laid out. Items leave one at a time, and each one that leaves the flow moves the
 * ones after it, so the layout read while pinning a later one would be off (a "+N" tile that
 * leaves with an avatar before it would be pinned an avatar's width short). Vue's TransitionGroup
 * reads the layout at this point as well (for the move), so this adds no layout pass.
 * Without animate there are no leave hooks, so nothing is read.
 *
 * @param {object} options
 * @param {object} options.props The group's props (animate).
 * @param {import('vue').Ref} options.rootRef The root's template ref: the TransitionGroup with
 *   animate, whose element is its $el.
 * @param {import('vue').ComputedRef} options.counts The counts, whose total is 0 when nothing shows.
 * @returns {(el: HTMLElement) => void} The TransitionGroup's onBeforeLeave.
 */
export function useAvatarGroupLeave ({ props, rootRef, counts }) {
  let positionsBefore = new WeakMap();

  onBeforeUpdate(() => {
    positionsBefore = new WeakMap();
    if (!props.animate) return;
    const root = rootRef.value?.$el ?? rootRef.value;
    Array.from(root?.children ?? []).forEach((el) => positionsBefore.set(el, measureItem(el)));
  });

  return (el) => pinLeavingItem(el, counts.value.total === 0, positionsBefore.get(el));
}
