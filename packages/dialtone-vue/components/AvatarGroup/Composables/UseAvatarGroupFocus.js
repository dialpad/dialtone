import { onBeforeUpdate, onUpdated } from 'vue';

/**
 * Keeps keyboard focus in the group when the "+N" button goes away while it has focus:
 * the count drops to nothing hidden, or the tile stays but stops being a button.
 * Focus would drop to <body>, which loses the user's place and reads nothing.
 * The root takes it instead, and is named at that moment (a role="img" with the
 * sentence, or a list with the label), so a screen reader reads the updated group.
 *
 * The root gets tabindex="-1" for that and nothing else: it is set when focus is moved
 * to it, and removed again when the root loses focus. At rest the root has no tabindex.
 * A tabindex the consumer put on the root is theirs: it is left as it is.
 *
 * @param {object} options
 * @param {import('vue').Ref} options.rootRef The root's template ref: an element, or the
 *   TransitionGroup with animate, whose element is its $el.
 * @param {import('vue').Ref} options.tileItemRef The tile's item element, when there is a tile.
 * @param {import('vue').ComputedRef} options.tile The tile, or null without one.
 * @param {import('vue').ComputedRef} options.counts The counts, whose total is 0 when nothing shows.
 */
export function useAvatarGroupFocus ({ rootRef, tileItemRef, tile, counts }) {
  let tileHadFocus = false;

  // Before the DOM is patched, so the focused element is still there to be found.
  onBeforeUpdate(() => {
    const tileItem = tileItemRef.value;
    tileHadFocus = Boolean(tileItem && tileItem.contains(document.activeElement));
  });

  onUpdated(() => {
    const hadFocus = tileHadFocus;
    tileHadFocus = false;
    if (!hadFocus || tile.value?.interactive || counts.value.total === 0) return;
    focusRoot(rootRef.value?.$el ?? rootRef.value);
  });

  function focusRoot (root) {
    if (!root) return;
    if (!root.hasAttribute('tabindex')) {
      root.setAttribute('tabindex', '-1');
      root.addEventListener('blur', () => root.removeAttribute('tabindex'), { once: true });
    }
    root.focus();
  }
}
