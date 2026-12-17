import { onBeforeUpdate, onUpdated } from 'vue';
import { correctPin, measureItem, pinLeavingItem, setPin } from '../Utils';

/**
 * With animate, holds each leaving item where it was on screen before the update, as it was.
 *
 * Before each update, while the DOM is still as it was, it notes where each of the root's
 * children is laid out and on screen, and its spread inputs. Items leave one at a time, and each
 * one that leaves the flow moves the ones after it, so the layout read while pinning a later one
 * would be off (a "+N" tile that leaves with an avatar before it would be pinned an avatar's width
 * short). Vue's TransitionGroup reads the layout at this point as well (for the move), so this
 * adds no layout pass.
 *
 * Each item is pinned as it leaves, relative to the group. Once the update is done, every item has
 * left or joined the flow and the group has its new size, so a group that moves with its size
 * (centred, or aligned to the end) has moved. Then it reads where each leaving item is on screen,
 * all at once, and moves those that moved back where they were. That covers items still fading from
 * an earlier update too. The leave hooks run during the update, before the later items have left
 * and the new ones have joined, so the group's size isn't known there.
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
  let before = new WeakMap();
  // Each leaving item's pin, while it fades.
  const pins = new WeakMap();
  const children = () => Array.from((rootRef.value?.$el ?? rootRef.value)?.children ?? []);

  onBeforeUpdate(() => {
    before = new WeakMap();
    if (!props.animate) return;
    children().forEach((el) => before.set(el, measureItem(el)));
  });

  onUpdated(() => {
    const leaving = children().filter((el) => pins.has(el) && before.has(el));
    // Every read first, then every write, so the page is laid out once.
    const now = leaving.map((el) => el.getBoundingClientRect());
    leaving.forEach((el, index) => {
      const pin = pins.get(el);
      const held = correctPin(pin, before.get(el), now[index]);
      if (held === pin) return;
      pins.set(el, held);
      setPin(el, held);
    });
  });

  return (el) => pins.set(el, pinLeavingItem(el, counts.value.total === 0, before.get(el)));
}
