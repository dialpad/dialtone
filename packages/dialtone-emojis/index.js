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

export { emojisGrouped, emojisIndexed } from './legacy.js';
