import { emojis } from './data/emojis.js';
import { createEmojiHelpers } from './helpers.js';

/**
 * Emoji data keyed by code, including any custom emoji set with `setCustomEmojiJson`. It is a copy of `emojis`, so
 * custom emoji never change the shared data.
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

/** Returns the emoji data including custom emoji. */
export function getEmojiData () {
  return emojiJson;
}

/**
 * Adds custom emoji, or custom fields of native emoji, to the emoji data.
 * @param {Record<string, object>} json
 */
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

