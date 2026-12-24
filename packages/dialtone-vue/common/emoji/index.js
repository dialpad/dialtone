export {
  codeToEmojiData,
  emojiJson,
  emojiRegex,
  emojiShortCodeRegex,
  filterValidShortCodes,
  findEmojis,
  findShortCodes,
  getEmojiData,
  getEmojiShortCode,
  setCustomEmojiJson,
  shortcodeToEmojiData,
  stringToUnicode,
  unicodeToString,
  validateCustomEmojiJson,
} from '@dialpad/dialtone-emojis';

export const emojiVersion = '9.0';
export const defaultEmojiAssetUrl = 'https://cdn.jsdelivr.net/joypixels/assets/' + emojiVersion + '/png/unicode/32/';
export let customEmojiAssetUrl = null;

// Used for emoji 16px and smaller
export let emojiImageUrlSmall = defaultEmojiAssetUrl;
export let emojiFileExtensionSmall = '.png';

// Used for emoji larger than 16px
export let emojiImageUrlLarge = defaultEmojiAssetUrl;
export let emojiFileExtensionLarge = '.png';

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
