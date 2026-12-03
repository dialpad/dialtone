import {
  AVATAR_STACK_AVATAR_CLASS,
  AVATAR_STACK_CUT_END_CLASS,
  AVATAR_STACK_CUT_START_CLASS,
  AVATAR_STACK_SMALL_TEXT_FROM,
  AVATAR_STACK_SMALL_TEXT_SIZES,
  AVATAR_STACK_TILE_CANVAS_CLASS,
  AVATAR_STACK_TILE_CLASS,
} from '../AvatarStackConstants';
import { formatOverflowCount } from '../Utils';

/**
 * Layout and props for what DtAvatarStack renders: one entry per shown item,
 * and the "+N" tile last.
 */
export function useAvatarStackItems (props, emit) {
  // Overlap, cut-out and paint order for each visible avatar, the tile included.
  // Covered state is computed here rather than with sibling selectors.
  function itemLayout (index, count, firstInFront) {
    let cutClass = null;
    if (firstInFront && index > 0) cutClass = AVATAR_STACK_CUT_START_CLASS;
    if (!firstInFront && index < count - 1) cutClass = AVATAR_STACK_CUT_END_CLASS;
    return {
      avatarClass: [AVATAR_STACK_AVATAR_CLASS, { 'd-avatar-stack__avatar--first': index === 0 }],
      canvasClass: ['d-avatar-stack__canvas', cutClass],
      // last-in-front: DOM order already paints later avatars on top.
      style: firstInFront ? { '--avatar-stack-item-z': count - index } : undefined,
    };
  }

  /**
   * The props each avatar gets, through the #avatar slot or the default DtAvatar.
   * With interactive, each avatar is a button named by itemName.
   */
  function avatarProps ({ item, index, name }, layout, avatarClass) {
    const own = {
      size: props.size,
      avatarClass: [layout.avatarClass, avatarClass],
      canvasClass: layout.canvasClass,
    };
    if (!props.interactive) return own;
    return {
      ...own,
      interactive: true,
      // An unnamed button gets no aria-label rather than an empty one; the stack warns.
      'aria-label': name || undefined,
      onClick: (event) => emit('avatar-click', item, index, event),
    };
  }

  /**
   * Builds an entry for each shown item, with its resolved key and name.
   */
  function buildEntries ({ items, keys, names, visualCount, firstInFront, avatarClass }) {
    return items.map((item, index) => {
      const entry = { item, index, key: keys[index], name: names[index] };
      const layout = itemLayout(index, visualCount, firstInFront);
      return { ...entry, style: layout.style, avatarProps: avatarProps(entry, layout, avatarClass) };
    });
  }

  // plain: no avatar is shown, so the tile stands for everyone and shows the total without "+".
  function overflowText (hiddenCount, plain) {
    if (plain) return formatOverflowCount(hiddenCount);
    return `+${formatOverflowCount(hiddenCount)}`;
  }

  /**
   * The "+N" tile. Its screen-reader strings are added at render time, since they
   * read the current locale. In C, a tile that isn't a button is hidden next to "N more".
   * The tile classes let it grow wider than an avatar to fit its count.
   */
  function buildTile ({ hiddenCount, structure, visualCount, firstInFront, plain = false }) {
    const layout = itemLayout(visualCount - 1, visualCount, firstInFront);
    const isButton = props.overflowInteractive;
    const smallText = AVATAR_STACK_SMALL_TEXT_SIZES.includes(Number(props.size)) ||
      hiddenCount >= AVATAR_STACK_SMALL_TEXT_FROM;
    return {
      style: layout.style,
      avatarClass: [layout.avatarClass, AVATAR_STACK_TILE_CLASS],
      canvasClass: [layout.canvasClass, AVATAR_STACK_TILE_CANVAS_CLASS],
      interactive: isButton,
      saysMore: structure === 'list' && !isButton,
      text: overflowText(hiddenCount, plain),
      iconClass: [
        'd-avatar-stack__overflow',
        'd-bgc-moderate',
        'd-fc-secondary',
        'd-fw-bold',
        { 'd-avatar-stack__overflow--small-text': smallText },
      ],
    };
  }

  return { buildEntries, buildTile };
}
