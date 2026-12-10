import { ref } from 'vue';

/**
 * What lets expandOnHover spread the group from a person's avatar and not from the "+N" tile.
 *
 * The tile moves farther than its own width when the group spreads, so a pointer that enters the
 * group on it would end up over the avatar before it, and a click would miss. CSS can't tell a pointer
 * that came from an avatar (stay spread over the tile) from one that entered on the tile (don't
 * spread), as both are :hover on the tile. So this remembers that the pointer has been over a
 * person's avatar, until it leaves the group. The CSS spreads the group while that is set and the
 * group is :hover.
 *
 * It is mouseover and mouseleave, which follow :hover, touch included: a tap holds it as it holds :hover.
 * They are listeners on the root, delegated, so no item needs one of its own.
 *
 * @param {object} options
 * @param {import('vue').Ref} options.tileItemRef The tile's item element, when there is a tile.
 * @returns {{ avatarHovered: import('vue').Ref<boolean>, listeners: Function }}
 */
export function useAvatarGroupHover ({ tileItemRef }) {
  const avatarHovered = ref(false);

  function onMouseover (event) {
    if (avatarHovered.value) return;
    const item = event.target?.closest?.('.d-avatar-group__item');
    // Only a person's item: not the tile's, and not the root (the gap between items).
    if (item && item !== tileItemRef.value) avatarHovered.value = true;
  }

  function onMouseleave () {
    avatarHovered.value = false;
  }

  // The root's listeners. The consumer's own stay, and run before the group's.
  const listeners = (attrs) => ({
    onMouseover: [attrs.onMouseover, onMouseover].flat().filter(Boolean),
    onMouseleave: [attrs.onMouseleave, onMouseleave].flat().filter(Boolean),
  });

  return { avatarHovered, listeners };
}
