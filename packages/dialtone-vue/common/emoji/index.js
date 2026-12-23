import { emojiPattern } from 'regex-combined-emojis';
import {
  createEmojiHelpers,
  emojis,
  emojiShortCodeRegex,
  stringToUnicode,
  unicodeToString,
} from '@dialpad/dialtone-emojis';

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
 * Emoji data keyed by code. A copy of the map, so custom emoji json never changes the shared data of
 * @dialpad/dialtone-emojis, which the emoji picker reads.
 */
export const emojiJson = { ...emojis };

const helpers = createEmojiHelpers(emojiJson);

export const {
  shortcodeToEmojiData,
  codeToEmojiData,
  getEmojiShortCode,
  findShortCodes,
  filterValidShortCodes,
} = helpers;

export { emojiShortCodeRegex, stringToUnicode, unicodeToString };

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
  helpers.clearShortcodeIndex();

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

// Finds every emoji in slot text
// removes duplicates
// @returns {string[]}
export function findEmojis (textContent) {
  const matches = [...textContent.matchAll(emojiRegex)];
  const emojis = matches.length ? matches.map(match => match[0]) : [];
  return new Set(emojis);
}
