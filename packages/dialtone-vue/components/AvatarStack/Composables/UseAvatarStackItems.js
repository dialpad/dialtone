import { cloneVNode } from 'vue';
import {
  AVATAR_STACK_CUT_END_CLASS,
  AVATAR_STACK_CUT_START_CLASS,
  AVATAR_STACK_SIGN_ONLY_SIZES,
  AVATAR_STACK_SMALL_TEXT_FROM,
} from '../AvatarStackConstants';
import { formatOverflowCount, hyphenate, readVNodeProp } from '../Utils';

// Props the stack sets on every child. cloneVNode overwrites keys as written,
// so a child's other casing ("overlay-text") must be removed or it would win.
const OVERRIDDEN_CASED_PROPS = ['overlayText', 'overlayClass', 'avatarClass', 'canvasClass'];

/**
 * The items DtAvatarStack renders: one per shown avatar, a screen-reader-only
 * remainder when needed, and the "+N" tile last.
 * Structures: "image" (A, nothing focusable), "text" (B, only the tile is a
 * button) and "list" (C, some avatar is focusable).
 */
export function useAvatarStackItems (props, { moreText, overflowButtonName }) {
  /**
   * The stack sets size, hides presence, group count and overlay, and adds its
   * own overlap and mask classes on each child DtAvatar. The children are the
   * consumer's vnodes, so cloneVNode is how their props change without asking
   * consumers to pass them. It only merges class, style and listeners, so the
   * child's own avatarClass, canvasClass and overlayClass are combined by hand.
   */
  function cloneAvatar (vnode, { avatarClass, canvasClass }, extra) {
    const own = (key) => readVNodeProp(vnode.props, key);
    const cloned = cloneVNode(vnode, {
      size: props.size,
      presence: null,
      group: undefined,
      overlayText: '',
      overlayClass: [own('overlayClass'), 'd-d-none'],
      avatarClass: [own('avatarClass'), avatarClass],
      canvasClass: [own('canvasClass'), canvasClass],
      ...extra,
    });
    OVERRIDDEN_CASED_PROPS.forEach((key) => delete cloned.props[hyphenate(key)]);
    return cloned;
  }

  // Overlap, cut-out and paint order for each visible item, the tile included.
  // Covered state is computed here rather than with sibling selectors.
  function itemLayout (index, count, firstInFront) {
    let cutClass = null;
    if (firstInFront && index > 0) cutClass = AVATAR_STACK_CUT_START_CLASS;
    if (!firstInFront && index < count - 1) cutClass = AVATAR_STACK_CUT_END_CLASS;
    return {
      avatarClass: ['d-avatar-stack__avatar', { 'd-avatar-stack__avatar--first': index === 0 }],
      canvasClass: ['d-avatar-stack__canvas', cutClass],
      // last-in-front: DOM order already paints later avatars on top.
      style: firstInFront ? { '--avatar-stack-item-z': count - index } : undefined,
    };
  }

  // B hides every avatar. C names interactive avatars that lack a name, hides
  // a non-interactive one next to its name, and hides an unnamed one entirely.
  function avatarA11y (child, structure) {
    if (structure === 'text') return { itemHidden: true };
    if (structure !== 'list') return {};
    if (child.interactive) {
      const needsLabel = child.name && !readVNodeProp(child.vnode.props, 'aria-label');
      return { extra: needsLabel ? { 'aria-label': child.name } : {} };
    }
    if (!child.name) return { itemHidden: true };
    return { extra: { 'aria-hidden': 'true' }, srText: child.name };
  }

  function avatarItem (child, layout, structure) {
    const { extra = {}, srText = '', itemHidden = false } = avatarA11y(child, structure);
    return {
      kind: 'avatar',
      key: child.key,
      vnode: cloneAvatar(child.vnode, layout, extra),
      class: 'd-avatar-stack__item',
      style: layout.style,
      ariaHidden: itemHidden ? 'true' : undefined,
      dataQa: 'dt-avatar-stack-item',
      srText,
    };
  }

  function overflowText (hiddenCount) {
    if (AVATAR_STACK_SIGN_ONLY_SIZES.includes(Number(props.size))) return '+';
    return `+${formatOverflowCount(hiddenCount)}`;
  }

  function overflowItem (layout, structure, hiddenCount, remainder) {
    const isButton = props.overflowInteractive;
    // In C, a tile that isn't a button is hidden next to "N more".
    const listText = structure === 'list' && !isButton;
    return {
      kind: 'overflow',
      key: 'overflow',
      class: 'd-avatar-stack__item',
      style: layout.style,
      dataQa: 'dt-avatar-stack-overflow-item',
      avatarClass: layout.avatarClass,
      canvasClass: layout.canvasClass,
      interactive: isButton,
      text: overflowText(hiddenCount),
      iconClass: [
        'd-avatar-stack__overflow',
        'd-bgc-moderate',
        'd-fc-secondary',
        'd-fw-bold',
        { 'd-avatar-stack__overflow--small-text': hiddenCount >= AVATAR_STACK_SMALL_TEXT_FROM },
      ],
      ariaLabel: isButton ? overflowButtonName(hiddenCount) : undefined,
      avatarAriaHidden: listText ? 'true' : undefined,
      srText: listText && remainder ? moreText(remainder) : '',
    };
  }

  // In C, unnamed non-interactive avatars are hidden but still counted. When no
  // non-button tile is there to say "N more", this hidden item says it.
  function remainderItem (count) {
    return {
      kind: 'remainder',
      key: 'remainder',
      class: 'd-vi-visible-sr',
      dataQa: 'dt-avatar-stack-sr-remainder',
      srText: moreText(count),
    };
  }

  function buildItems ({ children, hiddenCount, structure, stacking }) {
    const firstInFront = stacking === 'first-in-front';
    const hasTile = hiddenCount > 0;
    const visualCount = children.length + (hasTile ? 1 : 0);
    const unnamedHidden = structure === 'list'
      ? children.filter((child) => !child.interactive && !child.name).length
      : 0;
    const items = children.map((child, index) => (
      avatarItem(child, itemLayout(index, visualCount, firstInFront), structure)
    ));
    const tileSaysRemainder = hasTile && !props.overflowInteractive;
    if (unnamedHidden && !tileSaysRemainder) items.push(remainderItem(unnamedHidden));
    if (hasTile) {
      const layout = itemLayout(visualCount - 1, visualCount, firstInFront);
      items.push(overflowItem(layout, structure, hiddenCount, hiddenCount + unnamedHidden));
    }
    return items;
  }

  return { buildItems };
}
