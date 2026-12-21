import {
  AVATAR_GROUP_AVATAR_CLASS,
  AVATAR_GROUP_CUT_END_CLASS,
  AVATAR_GROUP_SMALL_TEXT_FROM,
  AVATAR_GROUP_SMALL_TEXT_SIZES,
  AVATAR_GROUP_TILE_CANVAS_CLASS,
} from '../AvatarGroupConstants';
import { AVATAR_SIZE_MODIFIERS } from '@/components/Avatar/AvatarConstants';
import { formatOverflowCount } from '../Utils';

/**
 * Layout and props for what DtAvatarGroup renders: one entry per shown item,
 * and the "+N" tile last.
 */
export function useAvatarGroupItems (props, emit) {
  // Overlap, cut-out and spread for each visible item, the tile included. The last
  // item is in front: each other item is covered at its inline-end side by the next
  // one, so it gets the cut-out class, and DOM order already paints later items on top.
  // With overlap none nothing is covered, so no item gets the class.
  // Covered state is computed here rather than with sibling selectors.
  // index counts from the first avatar; the tile's index is the number of avatars shown.
  // The CSS spreads each item by its index (--avatar-group-item-index).
  function itemLayout ({ index, shown, hasTile }) {
    const count = shown + (hasTile ? 1 : 0);
    const style = { '--avatar-group-item-index': index };
    return {
      avatarClass: [AVATAR_GROUP_AVATAR_CLASS, { 'd-avatar-group__avatar--first': index === 0 }],
      canvasClass: ['d-avatar-group__canvas', index < count - 1 && props.overlap !== 'none' ? AVATAR_GROUP_CUT_END_CLASS : null],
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
      // An unnamed button gets no aria-label rather than an empty one; the group warns.
      'aria-label': name || undefined,
      onClick: (event) => emit('avatar-click', item, index, event),
    };
  }

  /**
   * Builds an entry for each shown item, with its resolved key and name.
   */
  function buildEntries ({ items, keys, names, visualCount, avatarClass }) {
    const hasTile = visualCount > items.length;
    return items.map((item, index) => {
      const entry = { item, index, key: keys[index], name: names[index] };
      const layout = itemLayout({ index, shown: items.length, hasTile });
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
   * The ids the "+N" button is described by: a consumer's own aria-describedby from
   * overflowButtonAttrs, then the group's sentence. None when the tile isn't a button, and no
   * sentence id (there is no sentence) leaves just the consumer's.
   */
  function describedBy (sentenceId) {
    if (!props.overflowInteractive) return undefined;
    const own = props.overflowButtonAttrs?.['aria-describedby'];
    return [own, sentenceId].filter(Boolean).join(' ') || undefined;
  }

  /**
   * The "+N" tile. Its screen-reader strings are added at render time, since they
   * read the current locale. In C, a tile that isn't a button is hidden next to "N more".
   * The tile canvas class lets it grow wider than an avatar to fit its count.
   * sentenceId is the id of the group's sentence, when it renders one (B): sr-only text in
   * reading order, before the button. The button is described by it too, so a screen reader that
   * goes straight to the button (by Tab, or from a list of buttons) reads it with the button.
   */
  function buildTile ({ hiddenCount, structure, visualCount, plain = false, sentenceId }) {
    const shown = visualCount - 1;
    const layout = itemLayout({ index: shown, shown, hasTile: true });
    const isButton = props.overflowInteractive;
    const smallText = AVATAR_GROUP_SMALL_TEXT_SIZES.includes(Number(props.size)) ||
      hiddenCount >= AVATAR_GROUP_SMALL_TEXT_FROM;
    return {
      itemClass: layout.itemClass,
      style: layout.style,
      avatarClass: layout.avatarClass,
      canvasClass: [layout.canvasClass, AVATAR_GROUP_TILE_CANVAS_CLASS],
      interactive: isButton,
      describedBy: describedBy(sentenceId),
      saysMore: structure === 'list' && !isButton,
      text: overflowText(hiddenCount, plain),
      iconClass: ['d-avatar-group__overflow', { 'd-avatar-group__overflow--small-text': smallText }],
    };
  }

  return { buildEntries, buildTile };
}
