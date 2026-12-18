// The fields the emoji picker shows of each native emoji that custom emoji json edited,
// as the toolkit had them before the first edit.
// The picker shows the toolkit's emoji whatever the edits, as it did with @dialpad/dialtone-emojis;
// the renderers read the edited data.
// Internal: index.js doesn't re-export this module, so it isn't part of the package's API.
import { importEmojiKeywords } from '@dialpad/dialtone-emojis';

const nativeEmojiFields = new Map();

// The keys the toolkit's emoji data has, set by index.js when it loads the data, before custom emoji json can add or
// edit anything. Custom emoji json never adds or removes a native key, so this tells native emoji from custom ones.
const nativeEmojiKeys = new Set();

/**
 * Keeps the keys of the toolkit's emoji data. Called once, by index.js, as it loads the data.
 * @param {String[]} keys
 */
export function recordNativeEmojiKeys (keys) {
  keys.forEach(key => nativeEmojiKeys.add(key));
}

/**
 * Whether the installed emoji-toolkit has an emoji with this key, whatever custom emoji json added or edited since.
 * @param {String} key - The emoji's key in the emoji data, for example `1f600`
 * @returns {Boolean}
 */
export function isNativeEmojiKey (key) {
  return nativeEmojiKeys.has(key);
}

/**
 * Every key the installed emoji-toolkit has.
 * @returns {String[]}
 */
export function getNativeEmojiKeys () {
  return [...nativeEmojiKeys];
}

/**
 * Keeps a native emoji's fields before custom emoji json first edits it. Later calls for the same key do nothing.
 * @param {String} key - The emoji's key in the emoji data, for example `1f600`
 * @param {Object} emojiData - The emoji's entry in the emoji data, not yet edited
 */
export function recordNativeEmojiFields (key, emojiData) {
  if (nativeEmojiFields.has(key) || emojiData.custom) return;

  nativeEmojiFields.set(key, {
    name: emojiData.name,
    category: emojiData.category,
    shortname: emojiData.shortname,
    shortname_alternates: [...(emojiData.shortname_alternates || [])],
    unicode_output: emojiData.unicode_output,
  });
}

let nativeKeywords = null;

/**
 * Loads the toolkit's search keywords, a separate chunk, once. A failed load is tried again on the next call.
 * The keywords are the toolkit's, whatever custom emoji json added since.
 * @returns {Promise<Object<String, String[]>>} The keywords of each native emoji, by key
 */
export function loadNativeEmojiKeywords () {
  nativeKeywords ??= importEmojiKeywords().catch((error) => {
    nativeKeywords = null;
    throw error;
  });
  return nativeKeywords;
}

/**
 * A native emoji's fields as they were before custom emoji json edited it.
 * @param {String} key - The emoji's key in the emoji data, for example `1f600`
 * @returns {Object|undefined} undefined if custom emoji json never edited it
 */
export function getNativeEmojiFields (key) {
  return nativeEmojiFields.get(key);
}
