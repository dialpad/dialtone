import {
  AVATAR_STACK_AVATAR_CLASS,
  AVATAR_STACK_CUT_BOTH_CLASS,
  AVATAR_STACK_CUT_END_CLASS,
  AVATAR_STACK_CUT_START_CLASS,
  AVATAR_STACK_SMALL_TEXT_FROM,
  AVATAR_STACK_SMALL_TEXT_SIZES,
  AVATAR_STACK_TILE_CANVAS_CLASS,
} from '../AvatarStackConstants';
import { AVATAR_SIZE_MODIFIERS } from '@/components/Avatar/AvatarConstants';
import { formatOverflowCount } from '../Utils';

/**
 * Layout and props for what DtAvatarStack renders: one entry per shown item,
 * and the "+N" tile last.
 */
export function useAvatarStackItems (props, emit) {
  // The cut-out class for a canvas covered on the given sides, or null.
  function cutClassFor (coveredAtStart, coveredAtEnd) {
    if (coveredAtStart && coveredAtEnd) return AVATAR_STACK_CUT_BOTH_CLASS;
    if (coveredAtStart) return AVATAR_STACK_CUT_START_CLASS;
    if (coveredAtEnd) return AVATAR_STACK_CUT_END_CLASS;
    return null;
  }

  // first-in-front: each avatar is covered at its inline-start side by the one before it.
  // The tile is the exception: it sits in front of the last avatar, so it's never cut,
  // and that avatar is cut at its inline-end side too. The tile paints above the
  // avatars; a focused item is raised above it (see AvatarStack.vue).
  function firstInFrontCover ({ index, shown, hasTile, isTile }) {
    const coveredAtStart = !isTile && index > 0;
    const coveredAtEnd = !isTile && hasTile && index === shown - 1;
    return {
      cutClass: cutClassFor(coveredAtStart, coveredAtEnd),
      z: isTile ? shown + 1 : shown - index,
    };
  }

  // Overlap, cut-out, spread and paint order for each visible item, the tile included.
  // Covered state is computed here rather than with sibling selectors.
  // index counts from the first avatar; the tile's index is the number of avatars shown.
  // The CSS spreads each item by its index (--avatar-stack-item-index), in either stacking.
  //
  // last-in-front: each item is covered at its inline-end side by the next one, and
  // DOM order already paints later items on top.
  function itemLayout ({ index, shown, hasTile, firstInFront, isTile = false }) {
    const count = shown + (hasTile ? 1 : 0);
    const { cutClass, z } = firstInFront
      ? firstInFrontCover({ index, shown, hasTile, isTile })
      : { cutClass: cutClassFor(false, index < count - 1) };
    const style = { '--avatar-stack-item-index': index };
    if (z !== undefined) style['--avatar-stack-item-z'] = z;
    return {
      avatarClass: [AVATAR_STACK_AVATAR_CLASS, { 'd-avatar-stack__avatar--first': index === 0 }],
      canvasClass: ['d-avatar-stack__canvas', cutClass],
      // DtAvatar's size class, so the item has the avatar's size, which drives the overlap margin, the translation, the cut-out width and the hover strip.
      itemClass: AVATAR_SIZE_MODIFIERS[Number(props.size)],
      style,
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
    const hasTile = visualCount > items.length;
    return items.map((item, index) => {
      const entry = { item, index, key: keys[index], name: names[index] };
      const layout = itemLayout({ index, shown: items.length, hasTile, firstInFront });
      const { itemClass, style } = layout;
      return { ...entry, itemClass, style, avatarProps: avatarProps(entry, layout, avatarClass) };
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
   * The tile canvas class lets it grow wider than an avatar to fit its count.
   */
  function buildTile ({ hiddenCount, structure, visualCount, firstInFront, plain = false }) {
    const shown = visualCount - 1;
    const layout = itemLayout({ index: shown, shown, hasTile: true, firstInFront, isTile: true });
    const isButton = props.overflowInteractive;
    const smallText = AVATAR_STACK_SMALL_TEXT_SIZES.includes(Number(props.size)) ||
      hiddenCount >= AVATAR_STACK_SMALL_TEXT_FROM;
    return {
      itemClass: layout.itemClass,
      style: layout.style,
      avatarClass: layout.avatarClass,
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
