import emojis from './data/emojis.js';
import getEmojiGroups from './data/groups.js';

/**
 * Every emoji, keyed by its code (the unicode code points without variation selectors or zero width joiners).
 * Holds everything needed to render an emoji. Search keywords are not included, see `importEmojiKeywords`.
 */
export { emojis };

/**
 * Returns the emoji codes of each emoji picker group, in display order, built on the first call. A group is a
 * category, plus a skin tone for the categories that have skin tones, for example `PeopleMedium`. Look the codes up
 * in `emojis`.
 * @returns {Record<string, string[]>}
 */
export { getEmojiGroups };

/**
 * Loads the search keywords of every emoji as a separate chunk, keyed by emoji code.
 * @returns {Promise<Record<string, string[]>>}
 */
export const importEmojiKeywords = () => import('./data/keywords.js').then((module) => module.default);

export { emojisGrouped, emojisIndexed } from './legacy.js';
