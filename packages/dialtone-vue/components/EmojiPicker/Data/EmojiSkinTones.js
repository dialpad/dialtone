// Skin tones of the picker's emoji lists.
// No imports with the `@/` alias: scripts/generate-emoji-order.mjs runs this file with plain node.
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS } from '../EmojiPickerConstants.js';

/**
 * The codepoint of each skin tone modifier, by the picker's skin tone name.
 * The default skin tone has none.
 */
export const SKIN_TONE_CODEPOINTS = {
  [EMOJI_PICKER_SKIN_TONE_MODIFIERS.LIGHT]: '1f3fb',
  [EMOJI_PICKER_SKIN_TONE_MODIFIERS.MEDIUM_LIGHT]: '1f3fc',
  [EMOJI_PICKER_SKIN_TONE_MODIFIERS.MEDIUM]: '1f3fd',
  [EMOJI_PICKER_SKIN_TONE_MODIFIERS.MEDIUM_DARK]: '1f3fe',
  [EMOJI_PICKER_SKIN_TONE_MODIFIERS.DARK]: '1f3ff',
};

/**
 * Finds the emoji_strategy.json key of an emoji's skin-toned variant.
 * The toolkit forms it by adding the modifier after the first codepoint
 * or, for an emoji of two people, after each person.
 * @param {Object} emojiData - emoji_strategy.json
 * @param {String} key - The key of the emoji without a skin tone, for example `1f44d`
 * @param {String} codepoint - The skin tone modifier, for example `1f3fb`
 * @returns {String|undefined} The variant's key, for example `1f44d-1f3fb`, or undefined if there is none
 */
export function findSkinToneVariant (emojiData, key, codepoint) {
  const [first, ...rest] = key.split('-');
  const candidates = [[first, codepoint, ...rest]];

  if (rest.length) {
    candidates.push([first, codepoint, ...rest, codepoint]);
  }

  return candidates
    .map(codepoints => codepoints.join('-'))
    .find(candidate => Object.prototype.hasOwnProperty.call(emojiData, candidate));
}

/**
 * The keys a category shows with a skin tone, in display order.
 * Each emoji is replaced by its variant in that skin tone, if it has one, with the exceptions EmojiOrder.js lists.
 * @param {String[]} keys - The category's keys without a skin tone, in display order
 * @param {Object} emojiData - emoji_strategy.json
 * @param {String} codepoint - The skin tone modifier, or undefined for the default skin tone
 * @param {Object} exceptions
 * @param {Set<String>} exceptions.keepsBase - Keys shown untoned, followed by their variant
 * @param {Set<String>} exceptions.hides - Keys not shown with a skin tone
 * @returns {String[]}
 */
export function skinToneKeys (keys, emojiData, codepoint, { keepsBase, hides }) {
  if (!codepoint) return keys;

  return keys.flatMap((key) => {
    if (hides.has(key)) return [];

    const variant = findSkinToneVariant(emojiData, key, codepoint);

    if (!variant) return [key];
    return keepsBase.has(key) ? [key, variant] : [variant];
  });
}
