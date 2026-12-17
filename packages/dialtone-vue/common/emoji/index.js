import { emojiPattern } from 'regex-combined-emojis';
import { emojis, importEmojiKeywords } from '@dialpad/dialtone-emojis';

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

/**
 * Emoji data keyed by code. Native entries have no `keywords` until `loadEmojiKeywords()` resolves.
 * A copy of the map, so custom emojis never change the shared data the emoji picker is built from.
 */
export const emojiJson = { ...emojis };

let keywordsPromise = null;
let shortcodeIndex = null;

/**
 * Loads the emoji search keywords (a separate chunk) and fills `keywords` on the native entries.
 * Safe to call repeatedly; the data is fetched and applied once.
 * @returns {Promise<Object>} the emoji data
 */
export function loadEmojiKeywords () {
  keywordsPromise ??= importEmojiKeywords().then((keywords) => {
    for (const code in keywords) {
      const entry = emojiJson[code];
      if (!entry) continue;
      // A copy, so the shared native entry stays without keywords. Keywords a custom emoji json added before this
      // loaded go after the native ones.
      emojiJson[code] = { ...entry, keywords: keywords[code].concat(entry.keywords ?? []) };
    }
    return emojiJson;
  }).catch((error) => {
    keywordsPromise = null;
    throw error;
  });
  return keywordsPromise;
}

function buildShortcodeIndex () {
  const index = new Map();
  for (const key in emojiJson) {
    const entry = emojiJson[key];
    if (!entry || !('shortname' in entry)) continue;
    for (const code of [entry.shortname, ...(entry.shortname_alternates || [])]) {
      if (!index.has(code)) index.set(code, key);
    }
  }
  return index;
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

  Object.entries(json).forEach((item) => {
    const [customEmojiKey, customEmojiValue] = item;

    if (customEmojiKey in emojiJson) {
      // custom emoji exists in emoji json which means to update some data in the native emoji
      // copied before it changes, so the shared native entry stays as it is
      const emojiData = { ...emojiJson[customEmojiKey] };
      emojiJson[customEmojiKey] = emojiData;

      for (const customEmojiPropertyName in customEmojiValue) {
        const customEmojiPropertyValue = customEmojiValue[customEmojiPropertyName];

        _updateNativeEmojiData(emojiData, customEmojiPropertyName, customEmojiPropertyValue);
      }
      shortcodeIndex = null;
    } else {
      // new custom emoji
      const _validateRequiredProps = () =>
        customEmojiRequiredProps.every((val) => {
          return customEmojiValue[val] !== undefined;
        });

      if (_validateRequiredProps()) {
        emojiJson[customEmojiKey] = customEmojiValue;
        shortcodeIndex = null;
      } else {
        console.error(
          'The following custom emoji doesn\'t contain the required properties:',
          customEmojiValue,
        );
      }
    }
  });
}

// Returns the emoji data (with its `key` set) for the specified shortcode, using a lazily built index.
export function shortcodeToEmojiData (shortcode) {
  shortcodeIndex ??= buildShortcodeIndex();
  const key = shortcodeIndex.get(shortcode);
  if (key === undefined) return undefined;
  const entry = emojiJson[key];
  entry.key = key;
  return entry;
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
    const result = emojiJson[unicodeString];
    if (result) result.key = unicodeString;
    return result;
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
