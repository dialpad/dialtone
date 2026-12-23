import { emojis, emojiOrder, skinToneVariants } from './data/emojis.js';
import { createEmojiHelpers } from './helpers.js';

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
  createEmojiHelpers,
  emojiShortCodeRegex,
  stringToUnicode,
  unicodeToString,
} from './helpers.js';

const helpers = /* @__PURE__ */ createEmojiHelpers(emojis);

/** Returns the data of the emoji with the shortcode (its shortname or an alternate), with its `key`. */
export const shortcodeToEmojiData = helpers.shortcodeToEmojiData;

/** Returns the data of an emoji given as a shortcode or unicode characters, with its `key`. */
export const codeToEmojiData = helpers.codeToEmojiData;

/** Returns the shortcode of an emoji given as a shortcode or unicode characters. */
export const getEmojiShortCode = helpers.getEmojiShortCode;

/** Finds every existing shortcode in a text, without duplicates. */
export const findShortCodes = helpers.findShortCodes;

/** Keeps the shortcodes that exist, without duplicates. */
export const filterValidShortCodes = helpers.filterValidShortCodes;
