// The fields the emoji picker shows of each native emoji that custom emoji json edited,
// as the toolkit had them before the first edit.
// The picker shows the toolkit's emoji whatever the edits, as it did with @dialpad/dialtone-emojis;
// the renderers read the edited data.
// Internal: index.js doesn't re-export this module, so it isn't part of the package's API.
const nativeEmojiFields = new Map();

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
    keywords: [...(emojiData.keywords || [])],
    unicode_output: emojiData.unicode_output,
  });
}

/**
 * A native emoji's fields as they were before custom emoji json edited it.
 * @param {String} key - The emoji's key in the emoji data, for example `1f600`
 * @returns {Object|undefined} undefined if custom emoji json never edited it
 */
export function getNativeEmojiFields (key) {
  return nativeEmojiFields.get(key);
}
