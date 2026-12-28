import { emojis, emojiOrder, skinToneVariants } from './data/emojis.js';

const SKIN_TONES = ['Light', 'MediumLight', 'Medium', 'MediumDark', 'Dark'];
const TONED_CATEGORIES = ['People', 'Activity', 'Objects'];

const withCode = code => ({
  name: emojis[code].name,
  category: emojis[code].category,
  shortname: emojis[code].shortname,
  shortname_alternates: emojis[code].shortname_alternates,
  keywords: emojis[code].keywords,
  unicode_output: emojis[code].unicode_output,
  unicode_character: code,
});

/**
 * The emoji of each picker group, in display order, as this package always listed them: a group per category, and for
 * People, Activity and Objects, one per skin tone, for example `PeopleMedium`, or `PeopleDefault` for the default.
 * @deprecated Use `emojis`, `emojiOrder` and `skinToneVariants`.
 */
export const emojisGrouped = {};

Object.entries(emojiOrder).forEach(([category, codes]) => {
  if (!TONED_CATEGORIES.includes(category)) {
    emojisGrouped[category] = codes.map(withCode);
    return;
  }

  emojisGrouped[`${category}Default`] = codes.map(withCode);
  SKIN_TONES.forEach((tone, index) => {
    emojisGrouped[category + tone] = codes.map(code => withCode(skinToneVariants[code]?.[index] ?? code));
  });
});

/**
 * The emoji of `emojisGrouped` by `unicode_character`.
 * @deprecated Use `emojis`.
 */
export const emojisIndexed = Object.fromEntries(
  Object.values(emojisGrouped).flat().map(emoji => [emoji.unicode_character, emoji]),
);
