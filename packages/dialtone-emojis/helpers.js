import { emojiPattern } from 'regex-combined-emojis';

/** The pattern that matches one unicode emoji, as a string. */
export { emojiPattern };

/** Matches every unicode emoji in a text. */
export const emojiRegex = new RegExp(emojiPattern, 'g');

/**
 * Finds every unicode emoji in the text, without duplicates.
 * @param {string} textContent
 * @returns {Set<string>}
 */
export function findEmojis (textContent) {
  const matches = [...textContent.matchAll(emojiRegex)];
  return new Set(matches.map(match => match[0]));
}

/** Matches `:shortcode:` tokens in text. */
export const emojiShortCodeRegex = /(^| |(?<=:))(:\w+:)/g;

/**
 * Converts emoji unicode characters to the string format used as a key in the emoji data. An emoji can be several
 * code points (skin tone, gender and so on). Variation selectors (fe0f) and zero width joiners (200d) are not part
 * of the key.
 *
 * Example: the smile emoji gives `1f600`, a left facing fist with a light skin tone gives `1f91b-1f3fb`.
 * @param {string} emoji
 * @returns {string}
 */
export function unicodeToString (emoji) {
  let key = '';
  for (const codePoint of emoji) {
    const codepoint = codePoint.codePointAt(0).toString(16).padStart(4, '0');

    if (['200d', 'fe0f'].includes(codepoint)) continue;
    if (key !== '') { key = key + '-'; }
    key = key + codepoint;
  }
  return key;
}

/**
 * Converts a key string such as `1f91b-1f3fb` to the unicode characters it stands for.
 * @param {string} str
 * @returns {string}
 */
export function stringToUnicode (str) {
  const uChars = str.split('-');
  let result = '';
  uChars.forEach((uChar) => {
    result = result + String.fromCodePoint(parseInt(uChar, 16));
  });
  return result;
}

/**
 * Creates lookup helpers over emoji data keyed by code. The data is read on every call, so entries that change
 * later are seen, except shortcodes: those are indexed on first use, and `clearShortcodeIndex` must be called
 * after the data's shortcodes change.
 * @param {Record<string, object>} emojiData
 */
export function createEmojiHelpers (emojiData) {
  let shortcodeKeys = null;

  function getShortcodeKeys () {
    if (shortcodeKeys) return shortcodeKeys;

    shortcodeKeys = new Map();
    Object.keys(emojiData).forEach((key) => {
      const emoji = emojiData[key];
      if (!emoji || typeof emoji !== 'object' || !('shortname' in emoji)) return;

      // The first emoji with a shortcode keeps it, as when the data was scanned in key order.
      [emoji.shortname, ...(emoji.shortname_alternates || [])].forEach((shortcode) => {
        if (!shortcodeKeys.has(shortcode)) shortcodeKeys.set(shortcode, key);
      });
    });
    return shortcodeKeys;
  }

  // A copy of an emoji's data with its key, so the shared data is never written to.
  function emojiDataWithKey (key) {
    return { ...emojiData[key], key };
  }

  /**
   * Forgets the shortcode index, so the next lookup rebuilds it from the data.
   */
  function clearShortcodeIndex () {
    shortcodeKeys = null;
  }

  /**
   * Returns the data of the emoji with the shortcode (its shortname or an alternate), with its key.
   * @param {string} shortcode
   */
  function shortcodeToEmojiData (shortcode) {
    const key = getShortcodeKeys().get(shortcode);
    return key === undefined ? undefined : emojiDataWithKey(key);
  }

  /**
   * Returns the shortcode of an emoji given as a shortcode or as unicode characters.
   * @param {string} emoji
   */
  function getEmojiShortCode (emoji) {
    if (emoji.startsWith(':')) return emoji;

    return emojiData[unicodeToString(emoji)]?.shortname;
  }

  /**
   * Returns the emoji data for a shortcode or unicode characters.
   * @param {string} code
   */
  function codeToEmojiData (code) {
    code = code?.trim();
    if (code.startsWith(':') && code.endsWith(':')) {
      return shortcodeToEmojiData(code);
    }
    const unicodeString = unicodeToString(code);
    return emojiData[unicodeString] ? emojiDataWithKey(unicodeString) : emojiData[unicodeString];
  }

  /**
   * Keeps the shortcodes that exist in the data, without duplicates.
   * @param {string[]} shortcodes
   * @returns {Set<string>}
   */
  function filterValidShortCodes (shortcodes) {
    const filtered = shortcodes ? shortcodes.filter(code => shortcodeToEmojiData(code)) : [];
    return new Set(filtered);
  }

  /**
   * Finds every existing shortcode in the text, without duplicates.
   * @param {string} textContent
   * @returns {Set<string>}
   */
  function findShortCodes (textContent) {
    const shortcodes = (textContent.match(emojiShortCodeRegex) || []).map(code => code.trim());
    return filterValidShortCodes(shortcodes);
  }

  return {
    shortcodeToEmojiData,
    codeToEmojiData,
    getEmojiShortCode,
    findShortCodes,
    filterValidShortCodes,
    clearShortcodeIndex,
  };
}
