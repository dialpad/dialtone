import emojis from './data/emojis.js';
import getEmojiGroups from './data/groups.js';
import keywords from './data/keywords.js';

/**
 * The full emoji entries by picker group, including keywords and `unicode_character`.
 * Importing this loads the keywords up front. Use `emojis` and `getEmojiGroups` instead.
 * @deprecated
 */
export const emojisGrouped = Object.fromEntries(
  Object.entries(getEmojiGroups()).map(([group, codes]) => [
    group,
    codes.map((code) => ({ ...emojis[code], keywords: keywords[code], unicode_character: code })),
  ]),
);

/**
 * The emojis of `emojisGrouped` keyed by `unicode_character`.
 * @deprecated Use `emojis`.
 */
export const emojisIndexed = [].concat(...Object.values(emojisGrouped)).reduce((accumulator, item) => {
  accumulator[item.unicode_character] = item;
  return accumulator;
}, {});
