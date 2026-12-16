import { onBeforeUpdate, onUpdated } from 'vue';
import { AVATAR_GROUP_ENTER_LEAVE_CLASSES } from '../AvatarGroupConstants';

const ITEM_CLASS = 'd-avatar-group__item';
const LEAVING_CLASS = AVATAR_GROUP_ENTER_LEAVE_CLASSES.leaveActiveClass;
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
].join(', ');

// Where focus was in the group before an update, besides an avatar's index.
const TILE = 'tile';
const ROOT = 'root';

/**
 * Keeps keyboard focus in the group when the focused element goes away in an update.
 * Focus would drop to <body>, which loses the user's place and reads nothing.
 *
 * Before each update, it notes where focus is in the group: on an avatar (its index among
 * the avatars shown), in the "+N" tile, or on the root. After the update, if focus was there
 * and has fallen to <body> (or onto an avatar that is fading out with animate), it moves to:
 * - from an avatar: the avatar button now at the same index, else the last avatar button
 *   before it, else the "+N" button, else the root. This covers the person leaving items,
 *   someone joining earlier and pushing them past max, and interactive being toggled, which
 *   replaces the root and the items (ul/li or div/span).
 * - from the "+N" tile: the "+N" button, when it is still a button but a new element;
 *   otherwise the root. The tile counts as gone when it stops being a button, even if focus
 *   hasn't left it yet.
 * - from the root: the root.
 * Focus that is still somewhere real after the update, inside the group or out of it, is
 * left alone. Nothing is moved when nobody is left to show.
 *
 * The root takes focus when nothing else in the group can. It is named at that moment (a
 * role="img" with the sentence, or a list with the label), so a screen reader reads the
 * updated group. It gets tabindex="-1" for that and nothing else: it is set when focus is
 * moved to it, and removed again when the root loses focus. At rest the root has no tabindex.
 * A tabindex the consumer put on the root is theirs: it is left as it is, and so is one
 * they set while the root has focus. Vue patches the consumer's tabindex onto the root as
 * an attribute, only when it changes between renders: a render that doesn't change it
 * leaves this "-1" alone, and one that sets it writes over it. So on blur, the "-1" is
 * removed only while it is still there and the consumer has set none.
 *
 * @param {object} options
 * @param {import('vue').Ref} options.rootRef The root's template ref: an element, or the
 *   TransitionGroup with animate, whose element is its $el.
 * @param {import('vue').Ref} options.tileItemRef The tile's item element, when there is a tile.
 * @param {import('vue').ComputedRef} options.tile The tile, or null without one.
 * @param {import('vue').ComputedRef} options.counts The counts, whose total is 0 when nothing shows.
 * @param {object} options.attrs The consumer's attrs (useAttrs()), which the root is bound to.
 */
export function useAvatarGroupFocus ({ rootRef, tileItemRef, tile, counts, attrs }) {
  // An avatar's index, TILE, ROOT, or null when focus wasn't in the group.
  let focusedPlace = null;

  // Before the DOM is patched, so the focused element is still there to be found.
  onBeforeUpdate(() => {
    focusedPlace = placeOf(document.activeElement);
  });

  onUpdated(() => {
    const place = focusedPlace;
    focusedPlace = null;
    const root = rootElement();
    if (place === null || !root || counts.value.total === 0 || !needsFocus(place, root)) return;
    const target = targetFor(place, root);
    if (target) target.focus();
    else focusRoot(root);
  });

  // Focus was lost, or is still in a tile that stopped being a button.
  function needsFocus (place, root) {
    if (focusLost(root)) return true;
    return place === TILE && !tile.value?.interactive && root.contains(document.activeElement);
  }

  function rootElement () {
    return rootRef.value?.$el ?? rootRef.value;
  }

  // The avatars' items, in order, without the tile and without any fading out with animate.
  function avatarItems (root) {
    return Array.from(root.children).filter((el) => el.classList?.contains(ITEM_CLASS) &&
      el !== tileItemRef.value && !el.classList.contains(LEAVING_CLASS));
  }

  function placeOf (active) {
    const root = rootElement();
    if (!root || !active || !root.contains(active)) return null;
    if (tileItemRef.value?.contains(active)) return TILE;
    const index = avatarItems(root).findIndex((item) => item.contains(active));
    return index >= 0 ? index : ROOT;
  }

  // Focus fell to <body>, or stays on an element that is gone or on its way out.
  function focusLost (root) {
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) return true;
    const leaving = active.closest(`.${LEAVING_CLASS}`);
    return Boolean(leaving && root.contains(leaving));
  }

  function tileButton () {
    return tileItemRef.value?.querySelector(FOCUSABLE) ?? null;
  }

  // The element to focus, or null for the root.
  function targetFor (place, root) {
    if (place === ROOT) return null;
    if (place === TILE) return tileButton();
    const avatars = avatarItems(root);
    for (let i = Math.min(place, avatars.length - 1); i >= 0; i -= 1) {
      const button = avatars[i].querySelector(FOCUSABLE);
      if (button) return button;
    }
    return tileButton();
  }

  // A tabindex the consumer binds, under either name Vue accepts for it.
  function consumerTabindex () {
    return attrs.tabindex ?? attrs.tabIndex;
  }

  function focusRoot (root) {
    if (!root.hasAttribute('tabindex')) {
      root.setAttribute('tabindex', '-1');
      root.addEventListener('blur', () => {
        if (root.getAttribute('tabindex') !== '-1' || consumerTabindex() != null) return;
        root.removeAttribute('tabindex');
      }, { once: true });
    }
    root.focus();
  }
}
