import { markRaw } from 'vue';
import { emojiJson } from '@/common/emoji';
import {
  getNativeEmojiFields,
  getNativeEmojiKeys,
  isNativeEmojiKey,
  loadNativeEmojiKeywords,
} from '@/common/emoji/native-emoji-fields';
import { EMOJI_ORDER, SKIN_TONE_KEEPS_BASE, SKIN_TONE_HIDES } from './EmojiOrder';
import { SKIN_TONE_CODEPOINTS, skinToneKeys } from './EmojiSkinTones';

// The keys the toolkit has, for choosing skin tone variants: only its keys are read, so a custom emoji,
// which setCustomEmojiJson adds to the shared emoji data, is never taken for a variant.
const NATIVE_EMOJI_KEYS = Object.fromEntries(getNativeEmojiKeys().map(key => [key, true]));

/**
 * The picker's emoji categories, in display order.
 */
export const EMOJI_CATEGORIES = Object.keys(EMOJI_ORDER);

const SKIN_TONE_EXCEPTIONS = {
  keepsBase: new Set(SKIN_TONE_KEEPS_BASE),
  hides: new Set(SKIN_TONE_HIDES),
};

/**
 * Built once per module, on first use, and shared by every picker.
 */
const emojis = new Map();
const lists = new Map();

/**
 * The toolkit's keywords of each emoji, by key, once loadEmojiListKeywords has loaded them.
 */
let keywords = null;

/**
 * The picker's object for an emoji, in the shape @dialpad/dialtone-emojis had, or undefined if the installed
 * emoji-toolkit doesn't have it.
 * The fields come from the toolkit: where setCustomEmojiJson edited a native emoji, from its fields before the edit,
 * so the picker never shows those edits, whenever they happen, as with @dialpad/dialtone-emojis.
 * Only these fields are copied, with their arrays, so that the picker's objects don't carry other fields
 * of the shared emoji data, and writing to either doesn't change the other.
 * Direct writes to the shared emoji data, rather than through setCustomEmojiJson, aren't undone.
 */
function getEmoji (key) {
  if (!emojis.has(key)) {
    // A custom emoji is never in a native list, so only the toolkit's keys are looked up.
    const emoji = isNativeEmojiKey(key) ? (getNativeEmojiFields(key) ?? emojiJson[key]) : undefined;

    if (!emoji) return undefined;

    emojis.set(key, {
      name: emoji.name,
      category: emoji.category,
      shortname: emoji.shortname,
      shortname_alternates: [...emoji.shortname_alternates],
      keywords: [...(keywords?.[key] ?? [])],
      unicode_output: emoji.unicode_output,
      unicode_character: key,
    });
  }

  return emojis.get(key);
}

/**
 * Loads the search keywords, a separate chunk, and adds them to the picker's emoji. Until then each has no keywords.
 * A failed load is tried again on the next call.
 * @returns {Promise<void>}
 */
export function loadEmojiListKeywords () {
  return loadNativeEmojiKeywords().then((loaded) => {
    if (keywords) return;

    keywords = loaded;
    emojis.forEach((emoji, key) => {
      emoji.keywords = [...(keywords[key] ?? [])];
    });
  });
}

/**
 * Whether loadEmojiListKeywords has added the keywords to the picker's emoji.
 * @returns {Boolean}
 */
export function hasEmojiListKeywords () {
  return keywords !== null;
}

function memoise (cacheKey, build) {
  if (!lists.has(cacheKey)) {
    lists.set(cacheKey, markRaw(build()));
  }

  return lists.get(cacheKey);
}

/**
 * The emojis of a category, in display order, in a skin tone.
 * @param {String} category - One of EMOJI_CATEGORIES
 * @param {String} skinTone - One of EMOJI_PICKER_SKIN_TONE_MODIFIERS; any other value shows the default skin tone
 * @returns {Object[]} A list shared by every picker: don't change it
 */
export function getEmojiList (category, skinTone) {
  const codepoint = SKIN_TONE_CODEPOINTS[skinTone];

  return memoise(`${category}:${codepoint ?? ''}`, () => {
    // An emoji the installed emoji-toolkit lacks is left out, so an older toolkit doesn't break the picker.
    return skinToneKeys(EMOJI_ORDER[category], NATIVE_EMOJI_KEYS, codepoint, SKIN_TONE_EXCEPTIONS)
      .map(getEmoji)
      .filter(Boolean);
  });
}

/**
 * The emojis of every category, in display order, in a skin tone: the list the picker searches.
 * @param {String} skinTone - One of EMOJI_PICKER_SKIN_TONE_MODIFIERS; any other value shows the default skin tone
 * @returns {Object[]} A list shared by every picker: don't change it
 */
export function getAllEmojis (skinTone) {
  const codepoint = SKIN_TONE_CODEPOINTS[skinTone];

  return memoise(`all:${codepoint ?? ''}`, () => {
    return EMOJI_CATEGORIES.flatMap(category => getEmojiList(category, skinTone));
  });
}
