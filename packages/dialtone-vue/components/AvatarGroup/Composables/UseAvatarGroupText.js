import { DialtoneLocalization } from '@/localization';
import { AVATAR_GROUP_COMPACT_FROM } from '../AvatarGroupConstants';
import { formatOverflowCount, getListFormat } from '../Utils';

const namesOf = (entries) => entries.filter((entry) => entry.name).map((entry) => entry.name);

/**
 * Screen-reader text. Strings come from @dialpad/i18n; list punctuation from
 * Intl.ListFormat in the current locale, read on every call (that is, during render).
 * `entries` are the shown items, each with the name itemName gave it ('' if none).
 */
export function useAvatarGroupText (props) {
  const i18n = new DialtoneLocalization();

  const formatList = (items) => getListFormat(i18n.currentLocale).format(items);
  // count is passed as a number so Fluent can select the plural.
  const moreText = (count) => i18n.$t('DIALTONE_AVATAR_GROUP_MORE', { count });
  const peopleText = (count) => i18n.$t('DIALTONE_AVATAR_GROUP_PEOPLE', { count });
  const withLabel = (names) => (props.label
    ? i18n.$t('DIALTONE_AVATAR_GROUP_LABEL', { label: props.label, names })
    : names);

  // A: the label, the names shown, then the exact remainder (unnamed items included).
  function imageSentence (entries, hiddenCount) {
    const names = namesOf(entries);
    const remainder = hiddenCount + entries.length - names.length;
    if (!names.length) return withLabel(peopleText(remainder));
    return withLabel(formatList(remainder ? [...names, moreText(remainder)] : names));
  }

  // B: the same without the remainder, which the "+N" button says.
  function textSentence (entries) {
    const names = namesOf(entries);
    if (names.length) return withLabel(formatList(names));
    if (entries.length) return withLabel(peopleText(entries.length));
    return props.label ?? '';
  }

  // Below 1,000 the exact count. From there the visible compact form, passed as
  // a string (it falls to [other]), so the button's name contains its visible text.
  // plain: no avatar is shown, so the tile stands for everyone: "12 people", not "12 more".
  function overflowButtonName (hiddenCount, plain = false) {
    const count = hiddenCount < AVATAR_GROUP_COMPACT_FROM ? hiddenCount : formatOverflowCount(hiddenCount);
    return plain ? peopleText(count) : moreText(count);
  }

  return { moreText, peopleText, imageSentence, textSentence, overflowButtonName };
}
