import emojis from './data/emojis.js';

/**
 * Every emoji, keyed by its code (the unicode code points without variation selectors or zero width joiners).
 * Holds everything needed to render an emoji. Search keywords are not included, see `importEmojiKeywords`.
 */
export { emojis };

/**
 * Loads the search keywords of every emoji as a separate chunk, keyed by emoji code.
 * @returns {Promise<Record<string, string[]>>}
 */
export const importEmojiKeywords = () => import('./data/keywords.js').then((module) => module.default);

/**
 * The emoji picker's former lists, by category and skin tone, with keywords, and the same emojis keyed by
 * `unicode_character`. Importing them loads all of that up front.
 * @deprecated Use `emojis` and `importEmojiKeywords`.
 */
export { emojisGrouped, emojisIndexed } from './data/legacy.js';
