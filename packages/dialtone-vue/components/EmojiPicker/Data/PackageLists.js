// The lists the picker used to show, from @dialpad/dialtone-emojis, with the two changes the picker made on purpose.
// Tests compare the picker's lists with these. Nothing outside the tests imports this file.
import { emojisGrouped } from '@dialpad/dialtone-emojis';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS as TONES } from '@/components/EmojiPicker/EmojiPickerConstants';

const TONE_SUFFIXES = {
  [TONES.LIGHT]: '_tone1',
  [TONES.MEDIUM_LIGHT]: '_tone2',
  [TONES.MEDIUM]: '_tone3',
  [TONES.MEDIUM_DARK]: '_tone4',
  [TONES.DARK]: '_tone5',
};

/**
 * The package showed these untoned, followed by their skin-toned variant, with a skin tone.
 * The picker shows only the variant.
 */
export const UNTONED_DUPLICATES = [
  ':couple:', ':two_women_holding_hands:', ':two_men_holding_hands:', ':couple_ww:', ':couple_mm:',
  ':couplekiss:', ':kiss_ww:', ':kiss_mm:', ':sleeping_accommodation:',
];

/**
 * The package hid this emoji with a skin tone, because its shortname is the toned shortname of other emoji
 * without the tone. The picker shows it.
 */
export const KISS_MARK = ':kiss:';

/**
 * The package's list for a category in a skin tone, as the picker used to pick it.
 */
export function packageListOf (category, skinTone) {
  return emojisGrouped[category + skinTone] ?? emojisGrouped[category];
}

/**
 * The list the picker shows for a category in a skin tone: the package's, with the duplicates removed and the
 * kiss mark added where the default skin tone has it.
 */
export function expectedList (category, skinTone) {
  const list = packageListOf(category, skinTone);
  const suffix = TONE_SUFFIXES[skinTone];

  if (!suffix) return list;

  const withoutDuplicates = list.filter(emoji => !UNTONED_DUPLICATES.includes(emoji.shortname));
  const defaults = packageListOf(category, TONES.DEFAULT);
  const indexInDefaults = defaults.findIndex(emoji => emoji.shortname === KISS_MARK);

  if (indexInDefaults === -1) return withoutDuplicates;

  // The kiss mark follows the emoji before it in the default list, or that emoji's skin-toned variant
  const before = defaults[indexInDefaults - 1].shortname;
  const indexBefore = withoutDuplicates.findIndex(({ shortname }) => {
    return shortname === before || shortname === before.replace(/:$/, `${suffix}:`);
  });

  return [
    ...withoutDuplicates.slice(0, indexBefore + 1),
    defaults[indexInDefaults],
    ...withoutDuplicates.slice(indexBefore + 1),
  ];
}

/**
 * The list the picker searches in a skin tone: every category's, in display order.
 */
export function expectedSearchList (skinTone) {
  return ['People', 'Nature', 'Food', 'Activity', 'Travel', 'Objects', 'Symbols', 'Flags']
    .flatMap(category => expectedList(category, skinTone));
}
