import { findFirstFocusableNode } from '@/common/utils';
import {
  AVATAR_GROUP_AVATAR_CLASS,
  AVATAR_GROUP_MIN_INTERACTIVE_SIZE,
} from '../AvatarGroupConstants';

export const isDevelopment = () => process.env.NODE_ENV !== 'production';

// What can take focus in an item: links, frames, enabled form controls and anything with a tabindex.
// The same set as findFirstFocusableNode's, which can only return the first.
const FOCUSABLE_SELECTOR = [
  'a',
  'frame',
  'iframe',
  'input:not([type=hidden]):not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  'button:not(:disabled)',
  '*[tabindex]',
].join(',');

// Module scope, so each message warns once per page and not once per group.
const warned = new Set();

/** For tests only: forgets what was warned, so each test starts on a fresh page. */
export function resetAvatarGroupWarnings () {
  warned.clear();
}

/**
 * Dev-only warnings, each message logged once per page. Guarded by NODE_ENV like
 * DtTextList and DtSlider, so consumers' production builds don't log.
 */
export function useAvatarGroupWarnings (props) {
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

  // Overlap covers part of each avatar button, so small sizes leave too small a target.
  // With overlap none the whole avatar is the target, so only the 24px target size limits it.
  // The "+N" button alone isn't covered by anything: it is last, so in front, and never cut.
  // It needs the whole-target size whatever the overlap; only avatar buttons use the overlap's.
  // The threshold follows what renders: avatar buttons if any are shown, else the "+N" button.
  function warnAboutTargetSize ({ shown, hiddenCount }) {
    const interactiveTile = hiddenCount > 0 && (props.overflowInteractive || props.interactive);
    if (props.interactive && shown > 0) {
      warnIfBelow(AVATAR_GROUP_MIN_INTERACTIVE_SIZE[props.overlap], `interactive needs size MIN or larger with overlap="${props.overlap}".`);
    } else if (interactiveTile) {
      warnIfBelow(AVATAR_GROUP_MIN_INTERACTIVE_SIZE.none, 'overflowInteractive needs size MIN or larger.');
    }
  }

  function warnIfBelow (minSize = AVATAR_GROUP_MIN_INTERACTIVE_SIZE.default, message) {
    if (Number(props.size) < minSize) warn(message.replace('MIN', minSize));
  }

  /**
   * Checks what an #avatar slot rendered in one item's element. The group can't
   * see inside the slot until it's in the DOM, so this runs after mount and update.
   */
  function warnAboutRenderedItem (element) {
    if (!element.querySelector(`.d-avatar.${AVATAR_GROUP_AVATAR_CLASS}`)) {
      warn('An avatar didn\'t get avatarProps. In the #avatar slot, bind avatarProps onto a DtAvatar, or onto a wrapper that forwards them to one.');
    }
    if (props.interactive) {
      // The avatar's own button is the one DtAvatar root that avatarProps classed. Anything
      // else focusable in the item is a second tab stop, which a list of buttons has no room for.
      const own = element.querySelector(`.d-avatar.${AVATAR_GROUP_AVATAR_CLASS}`);
      if (own && [...element.querySelectorAll(FOCUSABLE_SELECTOR)].some((node) => node !== own)) {
        warn('An avatar has something focusable in it besides its own button. Render one DtAvatar per item and nothing else focusable.');
      }
    } else if (findFirstFocusableNode(element)) {
      warn('An avatar has something focusable in it, but the group isn\'t interactive. Render one DtAvatar per item and nothing else focusable, or set interactive.');
    }
  }

  return { warnAboutItems, warnAboutExpandOnHover, warnAboutNames, warnAboutTargetSize, warnAboutRenderedItem };
}
