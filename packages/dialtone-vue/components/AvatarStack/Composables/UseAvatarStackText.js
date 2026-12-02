import { DialtoneLocalization } from '@/localization';
import { AVATAR_STACK_COMPACT_FROM } from '../AvatarStackConstants';
import { formatOverflowCount, getListFormat } from '../Utils';

const namesOf = (children) => children.filter((child) => child.name).map((child) => child.name);

/**
 * Screen-reader text. Strings come from @dialpad/i18n; list punctuation from
 * Intl.ListFormat in the current locale, read on every call (that is, during render).
 */
export function useAvatarStackText (props) {
  const i18n = new DialtoneLocalization();

  const formatList = (items) => getListFormat(i18n.currentLocale).format(items);
  // count is passed as a number so Fluent can select the plural.
  const moreText = (count) => i18n.$t('DIALTONE_AVATAR_STACK_MORE', { count });
  const peopleText = (count) => i18n.$t('DIALTONE_AVATAR_STACK_PEOPLE', { count });
  const withLabel = (names) => (props.label
    ? i18n.$t('DIALTONE_AVATAR_STACK_LABEL', { label: props.label, names })
    : names);

  // A: the label, the names shown, then the exact remainder (unnamed avatars included).
  function imageSentence (children, hiddenCount) {
    const names = namesOf(children);
    const remainder = hiddenCount + children.length - names.length;
    if (!names.length) return withLabel(peopleText(remainder));
    return withLabel(formatList(remainder ? [...names, moreText(remainder)] : names));
  }

  // B: the same without the remainder, which the "+N" button says.
  function textSentence (children) {
    const names = namesOf(children);
    if (names.length) return withLabel(formatList(names));
    if (children.length) return withLabel(peopleText(children.length));
    return props.label ?? '';
  }

  // Below 1,000 the exact count. From there the visible compact form, passed as
  // a string (it falls to [other]), so the button's name contains its visible text.
  function overflowButtonName (hiddenCount) {
    return moreText(hiddenCount < AVATAR_STACK_COMPACT_FROM ? hiddenCount : formatOverflowCount(hiddenCount));
  }

  return { moreText, imageSentence, textSentence, overflowButtonName };
}
