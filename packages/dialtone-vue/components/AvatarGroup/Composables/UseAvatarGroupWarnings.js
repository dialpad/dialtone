import { findFirstFocusableNode } from '@/common/utils';
import {
  AVATAR_GROUP_AVATAR_CLASS,
  AVATAR_GROUP_MIN_INTERACTIVE_SIZE,
} from '../AvatarGroupConstants';

export const isDevelopment = () => process.env.NODE_ENV !== 'production';

/**
 * Dev-only warnings, each logged once per instance. Guarded by NODE_ENV like
 * DtTextList and DtSlider, so consumers' production builds don't log.
 */
export function useAvatarGroupWarnings (props) {
  const warned = new Set();

  function warn (message) {
    if (!isDevelopment() || warned.has(message)) return;
    warned.add(message);
    // eslint-disable-next-line no-console
    console.warn(`[DtAvatarGroup] ${message}`);
  }

  function warnAboutItems ({ keys, totalBelowItems }) {
    if (!props.label) warn('Set label to say who the people are, such as "Participants".');
    if (new Set(keys).size < keys.length) {
      warn('itemKey returned the same key for two items. Give each item a unique id, or set itemKey.');
    }
    if (totalBelowItems) {
      warn(`total (${props.total}) is below the number of items (${keys.length}); using ${keys.length}.`);
    }
  }

  // Buttons can't spread apart, so interactive wins and the group stays together.
  // Avatars that don't overlap have nothing to spread either.
  function warnAboutExpandOnHover () {
    if (!props.expandOnHover) return;
    if (props.interactive) {
      warn('interactive and expandOnHover can\'t be combined: the avatars are buttons, so expandOnHover is ignored.');
    }
    if (props.overlap === 'none') {
      warn('expandOnHover has no effect with overlap="none": the avatars don\'t overlap.');
    }
  }

  function warnAboutNames (entries, structure) {
    if (entries.every((entry) => entry.name)) return;
    const effect = {
      image: 'is counted in the remainder of the announcement',
      text: 'is left out of the announcement',
      list: 'is a button with no name',
    }[structure];
    warn(`An item has no name and ${effect}. Give each item a name, or set itemName.`);
  }

  // Overlap covers part of each focusable avatar, so small sizes leave too small a target.
  // With overlap none the whole avatar is the target, so only the 24px target size limits it.
  function warnAboutTargetSize () {
    if (!props.interactive && !props.overflowInteractive) return;
    const minSize = AVATAR_GROUP_MIN_INTERACTIVE_SIZE[props.overlap] ?? AVATAR_GROUP_MIN_INTERACTIVE_SIZE.default;
    if (Number(props.size) < minSize) {
      warn(`interactive or overflowInteractive need size ${minSize} or larger with overlap="${props.overlap}".`);
    }
  }

  /**
   * Checks what an #avatar slot rendered in one item's element. The group can't
   * see inside the slot until it's in the DOM, so this runs after mount and update.
   */
  function warnAboutRenderedItem (element) {
    if (!element.querySelector(`.d-avatar.${AVATAR_GROUP_AVATAR_CLASS}`)) {
      warn('An avatar didn\'t get avatarProps. In the #avatar slot, bind avatarProps onto a DtAvatar, or onto a wrapper that forwards them to one.');
    }
    if (!props.interactive && findFirstFocusableNode(element)) {
      warn('An avatar has something focusable in it, but the group isn\'t interactive. Render one DtAvatar per item and nothing else focusable, or set interactive.');
    }
  }

  return { warnAboutItems, warnAboutExpandOnHover, warnAboutNames, warnAboutTargetSize, warnAboutRenderedItem };
}
