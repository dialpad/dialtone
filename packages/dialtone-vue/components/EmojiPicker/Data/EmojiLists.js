import { markRaw } from 'vue';
import { emojis, emojiOrder, skinToneVariants } from '@dialpad/dialtone-emojis';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS as TONES } from '@/components/EmojiPicker/EmojiPickerConstants';

/**
 * The position of each skin tone in the variants of `skinToneVariants`: light to dark.
 * The default skin tone has none.
 */
const SKIN_TONE_INDEXES = {
  [TONES.LIGHT]: 0,
  [TONES.MEDIUM_LIGHT]: 1,
  [TONES.MEDIUM]: 2,
  [TONES.MEDIUM_DARK]: 3,
  [TONES.DARK]: 4,
};

/**
 * The picker's emoji categories, in display order.
 */
export const EMOJI_CATEGORIES = Object.keys(emojiOrder);

/**
 * Built once per module, on first use, and shared by every picker.
 */
const pickerEmojis = new Map();
const lists = new Map();

/**
 * The picker's object for an emoji.
 * The fields come from @dialpad/dialtone-emojis, not from the emoji data of common/emoji: custom emoji json can edit
 * native emoji there, and the picker never shows those edits.
 * Only these fields are copied, with their arrays, so that the picker's objects don't carry other fields of the
 * shared data, and writing to either doesn't change the other.
 */
function getEmoji (code) {
  if (!pickerEmojis.has(code)) {
    const emoji = emojis[code];

    pickerEmojis.set(code, {
      name: emoji.name,
      category: emoji.category,
      shortname: emoji.shortname,
      shortname_alternates: [...emoji.shortname_alternates],
      keywords: [...emoji.keywords],
      unicode_output: emoji.unicode_output,
      unicode_character: code,
    });
  }

  return pickerEmojis.get(code);
}

function memoise (cacheKey, build) {
  if (!lists.has(cacheKey)) {
    lists.set(cacheKey, markRaw(build()));
  }

  return lists.get(cacheKey);
}

/**
 * The emojis of a category, in display order, in a skin tone.
 * With a skin tone, each emoji that has a variant in it is replaced by that variant.
 * @param {String} category - One of EMOJI_CATEGORIES
 * @param {String} skinTone - One of EMOJI_PICKER_SKIN_TONE_MODIFIERS; any other value shows the default skin tone
 * @returns {Object[]} A list shared by every picker: don't change it
 */
export function getEmojiList (category, skinTone) {
  const toneIndex = SKIN_TONE_INDEXES[skinTone];

  return memoise(`${category}:${toneIndex ?? ''}`, () => {
    return emojiOrder[category]
      .map(code => (toneIndex === undefined ? code : skinToneVariants[code]?.[toneIndex] ?? code))
      .map(getEmoji);
  });
}

/**
 * The emojis of every category, in display order, in a skin tone: the list the picker searches.
 * @param {String} skinTone - One of EMOJI_PICKER_SKIN_TONE_MODIFIERS; any other value shows the default skin tone
 * @returns {Object[]} A list shared by every picker: don't change it
 */
export function getAllEmojis (skinTone) {
  const toneIndex = SKIN_TONE_INDEXES[skinTone];

  return memoise(`all:${toneIndex ?? ''}`, () => {
    return EMOJI_CATEGORIES.flatMap(category => getEmojiList(category, skinTone));
  });
}
