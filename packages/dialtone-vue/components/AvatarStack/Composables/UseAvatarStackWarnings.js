import { AVATAR_STACK_MIN_INTERACTIVE_SIZE } from '../AvatarStackConstants';

/**
 * Dev-only warnings. DtAvatarStack reads its children on every render, so each
 * message is logged once per instance. Guarded by NODE_ENV like DtTextList and
 * DtSlider, so consumers' production builds don't log.
 */
export function useAvatarStackWarnings (props) {
  const warned = new Set();

  function warn (message) {
    if (process.env.NODE_ENV === 'production' || warned.has(message)) return;
    warned.add(message);
    // eslint-disable-next-line no-console
    console.warn(`[DtAvatarStack] ${message}`);
  }

  function warnAboutChildren ({ unkeyed, dropped, totalBelowChildren, childCount }) {
    if (!props.label) warn('Set label to say who the people are, such as "Participants".');
    if (unkeyed) warn('Give each DtAvatar a unique key.');
    if (dropped) warn('Only DtAvatar children are shown; other elements are dropped.');
    if (totalBelowChildren) {
      warn(`total (${props.total}) is below the number of DtAvatar children (${childCount}); using ${childCount}.`);
    }
  }

  function warnAboutNames (children, structure) {
    const unnamed = children.filter((child) => !child.name);
    if (unnamed.some((child) => child.interactive)) {
      warn('An interactive DtAvatar has no name. Set fullName, imageAlt or iconAriaLabel.');
    } else if (unnamed.length) {
      const where = structure === 'text' ? 'is left out of' : 'is counted in the remainder of';
      warn(`A DtAvatar has no name and ${where} the announcement. Set fullName, imageAlt or iconAriaLabel.`);
    }
  }

  // Overlap covers part of each focusable avatar, so small sizes leave too small a target.
  function warnAboutTargetSize (hasFocusable) {
    const minSize = AVATAR_STACK_MIN_INTERACTIVE_SIZE[props.spacing] ?? AVATAR_STACK_MIN_INTERACTIVE_SIZE.default;
    if (hasFocusable && Number(props.size) < minSize) {
      warn(`Interactive avatars or overflowInteractive need size ${minSize} or larger with ${props.spacing} spacing.`);
    }
  }

  return { warnAboutChildren, warnAboutNames, warnAboutTargetSize };
}
