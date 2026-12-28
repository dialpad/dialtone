import { emojis, emojiOrder, skinToneVariants } from './data/emojis.js';

/**
 * Every emoji, keyed by its code: the unicode code points joined with `-`, without variation selectors (`fe0f`) or
 * zero width joiners (`200d`). Each has `name`, `category`, `shortname`, `shortname_alternates`, `keywords` and
 * `unicode_output` (the full sequence, including both). Generated from emoji-toolkit when the package is built.
 */
export { emojis };

/**
 * The codes of the emoji of each category in display order, by category name: People, Nature, Food, Activity,
 * Travel, Objects, Symbols and Flags. Look the codes up in `emojis`. Skin-toned variants aren't listed: see
 * `skinToneVariants`.
 */
export { emojiOrder };

/**
 * The codes of the skin-toned variants of the emoji that have them, by the emoji's code: one code for each skin tone,
 * in the order light, medium light, medium, medium dark and dark.
 */
export { skinToneVariants };

export { emojisGrouped, emojisIndexed } from './legacy.js';

export {
  emojiPattern,
  emojiRegex,
  emojiShortCodeRegex,
  findEmojis,
  stringToUnicode,
  unicodeToString,
} from './helpers.js';

export {
  codeToEmojiData,
  emojiJson,
  filterValidShortCodes,
  findShortCodes,
  getEmojiData,
  getEmojiShortCode,
  setCustomEmojiJson,
  shortcodeToEmojiData,
  validateCustomEmojiJson,
} from './registry.js';
