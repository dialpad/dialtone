import { emojis, getEmojiGroups, importEmojiKeywords } from '@dialpad/dialtone-emojis';

/**
 * Emoji data shared by every emoji picker on the page. The picker reads the native data from dialtone-emojis, not
 * `emojiJson`, so custom emoji json never changes what the picker shows or how it searches.
 */

let pickerGroups = null;
let keywordsByCode = null;
let keywordsPromise = null;

/**
 * Returns the emojis of each picker group, built on the first call. Each entry is a copy with `unicode_character`
 * set, so the shared emoji data is never written to.
 * @returns {Record<string, Object[]>}
 */
export function getPickerGroups () {
  if (!pickerGroups) {
    pickerGroups = {};
    for (const [group, codes] of Object.entries(getEmojiGroups())) {
      pickerGroups[group] = codes.map(code => ({ ...emojis[code], unicode_character: code }));
    }
  }
  return pickerGroups;
}

/**
 * Loads the emoji search keywords once. When they fail to load, search falls back to emoji names, and the next call
 * tries again.
 * @returns {Promise<boolean>} whether the keywords are loaded
 */
export function loadPickerKeywords () {
  keywordsPromise ??= importEmojiKeywords().then((keywords) => {
    keywordsByCode = keywords;
    return true;
  }, (error) => {
    keywordsPromise = null;
    console.error('DtEmojiPicker: the emoji keywords failed to load, so search matches emoji names only.', error);
    return false;
  });
  return keywordsPromise;
}

/**
 * The native search keywords of an emoji, or an empty list when they are not loaded.
 * @param {string} code
 * @returns {string[]}
 */
export function getPickerKeywords (code) {
  return keywordsByCode?.[code] ?? [];
}

/**
 * Returns the emoji with its native keywords added when it has none and they are loaded, so selected and highlighted
 * emojis carry keywords as they did when the picker data included them.
 * @param {Object|null} emoji
 * @returns {Object|null}
 */
export function withPickerKeywords (emoji) {
  if (!emoji || emoji.keywords || !keywordsByCode?.[emoji.unicode_character]) return emoji;
  return { ...emoji, keywords: keywordsByCode[emoji.unicode_character] };
}
