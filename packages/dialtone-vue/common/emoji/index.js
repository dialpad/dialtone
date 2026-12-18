import { emojiPattern } from 'regex-combined-emojis';
import { emojis as emojiJsonLocal } from '@dialpad/dialtone-emojis';
import { loadNativeEmojiKeywords, recordNativeEmojiFields, recordNativeEmojiKeys } from './native-emoji-fields';

export const emojiRegex = new RegExp(emojiPattern, 'g');
export const emojiVersion = '9.0';
export const defaultEmojiAssetUrl = 'https://cdn.jsdelivr.net/joypixels/assets/' + emojiVersion + '/png/unicode/32/';
export let customEmojiAssetUrl = null;

// Used for emoji 16px and smaller
export let emojiImageUrlSmall = defaultEmojiAssetUrl;
export let emojiFileExtensionSmall = '.png';

// Used for emoji larger than 16px
export let emojiImageUrlLarge = defaultEmojiAssetUrl;
export let emojiFileExtensionLarge = '.png';

export const emojiJson = emojiJsonLocal;

// Before any custom emoji json: the picker takes only these keys for native emoji.
recordNativeEmojiKeys(Object.keys(emojiJsonLocal));

let keywordsLoaded = null;

/**
 * Loads the search keywords, a separate chunk, and adds them to the native emoji in the emoji data.
 * Native emoji have no `keywords` until this resolves; keywords custom emoji json added come after the toolkit's.
 * Safe to call more than once: the keywords are loaded and added once, and a failed load is tried again.
 * @returns {Promise<Object>} The emoji data, as getEmojiData returns it
 */
export function loadEmojiKeywords () {
  keywordsLoaded ??= loadNativeEmojiKeywords().then((keywords) => {
    Object.entries(keywords).forEach(([key, nativeKeywords]) => {
      const emojiData = emojiJson[key];
      if (emojiData) emojiData.keywords = nativeKeywords.concat(emojiData.keywords ?? []);
    });
    return emojiJson;
  }, (error) => {
    keywordsLoaded = null;
    throw error;
  });
  return keywordsLoaded;
}

export const emojiShortCodeRegex = /(^| |(?<=:))(:\w+:)/g;

export function getEmojiData () {
  return emojiJson;
}

export function setEmojiAssetUrlSmall (url, fileExtension = '.png') {
  if (!url.endsWith('/')) {
    url = url + '/';
  }
  emojiImageUrlSmall = url;
  emojiFileExtensionSmall = fileExtension;
}

export function setEmojiAssetUrlLarge (url, fileExtension = '.svg') {
  if (!url.endsWith('/')) {
    url = url + '/';
  }
  emojiImageUrlLarge = url;
  emojiFileExtensionLarge = fileExtension;
}

export function setCustomEmojiUrl (url) {
  customEmojiAssetUrl = url;
}

export function setCustomEmojiJson (json) {
  validateCustomEmojiJson(json);
}

/**
 * Validate custom emoji json
 */
export function validateCustomEmojiJson (json) {
    const customEmojiProps = [
    'custom',
    'date_added',
    'image',
    // Native emoji have no keywords until loadEmojiKeywords adds them, after these.
    'keywords',
  ];
  const customEmojiRequiredProps = [
    'date_added',
    'image',
    'unicode_output',
    'shortname',
    'shortname_alternates',
    'custom',
    'name',
  ];

  /**
   * Update single emoji properties.
   * If the property exists in emojiData, it'll add the values if the property is an array, otherwise will overwrite.
   * If not exists, will add the property to the emojiData object.
   */
  const _updateNativeEmojiData = (emojiData, propName, propValue) => {
    if (emojiData[propName] === undefined) {
      if (!customEmojiProps.includes(propName)) {
        return;
      }

      // new property to add
      emojiData[propName] = propValue;
    } else {
      if (Array.isArray(emojiData[propName])) {
        emojiData[propName] = emojiData[propName].concat(propValue);
      } else {
        emojiData[propName] = propValue;
      }
    }
  };

  // Cleared before the loop, not after: if an entry throws partway, the entries before it have already changed
  // the emoji data, and a lookup built before them would be wrong. Nothing reads the lookup during the loop.
  shortcodeKeys = null;

  Object.entries(json).forEach((item) => {
    const [customEmojiKey, customEmojiValue] = item;

    if (customEmojiKey in emojiJson) {
      // custom emoji exists in emoji json which means to update some data in the native emoji
      const emojiData = emojiJson[customEmojiKey];

      recordNativeEmojiFields(customEmojiKey, emojiData);

      for (const customEmojiPropertyName in customEmojiValue) {
        const customEmojiPropertyValue = customEmojiValue[customEmojiPropertyName];

        _updateNativeEmojiData(emojiData, customEmojiPropertyName, customEmojiPropertyValue);
      }
    } else {
      // new custom emoji
      const _validateRequiredProps = () =>
        customEmojiRequiredProps.every((val) => {
          return customEmojiValue[val] !== undefined;
        });

      if (_validateRequiredProps()) {
        emojiJson[customEmojiKey] = customEmojiValue;
      } else {
        console.error(
          'The following custom emoji doesn\'t contain the required properties:',
          customEmojiValue,
        );
      }
    }
  });
}

// Each shortcode's key in the emoji data, built on first use.
// validateCustomEmojiJson clears it, since custom emoji add and change shortcodes.
let shortcodeKeys = null;

function getShortcodeKeys () {
  if (shortcodeKeys) return shortcodeKeys;

  shortcodeKeys = new Map();
  Object.keys(emojiJson).forEach((key) => {
    const emoji = emojiJson[key];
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
  return { ...emojiJson[key], key };
}

// Returns the data of the emoji with the specified shortcode (its shortname or an alternate), with its key.
export function shortcodeToEmojiData (shortcode) {
  const key = getShortcodeKeys().get(shortcode);
  return key === undefined ? undefined : emojiDataWithKey(key);
}

export function getEmojiShortCode (emoji) {
  if (emoji.startsWith(':')) return emoji;

  const unicode = unicodeToString(emoji);
  return emojiJson[unicode]?.shortname;
}

// Takes in an emoji unicode character(s) and converts it to an emoji string in the format the emoji data object expects
// as a key. There can be multiple unicode characters in an emoji to denote the emoji itself, skin tone, gender
// and such. Note that this function does NOT return variation selectors (fe0f) or zero width joiners (200d), as these
// are not included as part of the key in the emoji.json.
//
// Example:
// return value for smile emoji (no skin tone): 1f600
// return value for left facing fist (light skin tone): 1f91b-1f3fb
export function unicodeToString (emoji) {
  let key = '';
  for (const codePoint of emoji) {
    const codepoint = codePoint.codePointAt(0).toString(16).padStart(4, '0');

    // skip 200d and fe0f as these are not included in emoji_strategy.json keys
    if (['200d', 'fe0f'].includes(codepoint)) continue;
    if (key !== '') { key = key + '-'; }
    key = key + codepoint;
  }
  return key;
}

// Takes in unicode in string form ex: '1f91b-1f3fb' and converts it to an actual unicode character.
export function stringToUnicode (str) {
  const uChars = str.split('-');
  let result = '';
  uChars.forEach((uChar) => {
    result = result + String.fromCodePoint(parseInt(uChar, 16));
  });
  return result;
}

// Takes in a code (which could be unicode or shortcode) and returns the emoji data for it.
export function codeToEmojiData (code) {
  code = code?.trim();
  if (code.startsWith(':') && code.endsWith(':')) {
    return shortcodeToEmojiData(code);
  } else {
    const unicodeString = unicodeToString(code);
    return emojiJson[unicodeString] ? emojiDataWithKey(unicodeString) : emojiJson[unicodeString];
  }
}

// Finds every shortcode in slot text
// filters only the existing codes in emojiJson
// removes duplicates.
// @returns {string[]}
export function findShortCodes (textContent) {
  const shortcodes = (
    textContent.match(emojiShortCodeRegex) || []
  ).map(code => code.trim());
  return filterValidShortCodes(shortcodes);
}

export function filterValidShortCodes (shortcodes) {
  const filtered = shortcodes ? shortcodes.filter(code => shortcodeToEmojiData(code)) : [];
  return new Set(filtered);
}

// Finds every emoji in slot text
// removes duplicates
// @returns {string[]}
export function findEmojis (textContent) {
  const matches = [...textContent.matchAll(emojiRegex)];
  const emojis = matches.length ? matches.map(match => match[0]) : [];
  return new Set(emojis);
}
