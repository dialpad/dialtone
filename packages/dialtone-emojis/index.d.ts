/** An emoji's data. Custom emoji add `custom`, `date_added` and `image`. */
export interface EmojiData {
  name: string;
  category: string;
  shortname: string;
  shortname_alternates: string[];
  keywords: string[];
  unicode_output: string;
  custom?: boolean;
  date_added?: string | number;
  image?: string;
}

/**
 * A custom emoji added with `setCustomEmojiJson`. It has no `category` or `keywords` unless the custom emoji json
 * sets them. A new custom emoji needs `name`, `shortname`, `shortname_alternates`, `unicode_output`, `custom`,
 * `date_added` and `image`: an entry missing any of them is logged and skipped. Other fields are kept as they are.
 */
export interface CustomEmojiData {
  [field: string]: unknown;
  name: string;
  shortname: string;
  shortname_alternates: string[];
  unicode_output: string;
  custom: boolean;
  date_added: string | number;
  image: string;
  category?: string;
  keywords?: string[];
}

/** Emoji data with the code it is keyed by. */
export type EmojiDataWithKey = (EmojiData | CustomEmojiData) & { key: string };

/** Emoji data keyed by code, including custom emoji. */
export type EmojiLookup = Record<string, EmojiData | CustomEmojiData>;

/** Every native emoji, keyed by its code. */
export const emojis: Record<string, EmojiData>;

/** The codes of each category's emoji in display order, by category name. */
export const emojiOrder: Record<string, string[]>;

/** The codes of the skin-toned variants (light to dark) of the emoji that have them, by the emoji's code. */
export const skinToneVariants: Record<string, string[]>;

/** An entry of the legacy `emojisGrouped` and `emojisIndexed`, with the unicode character of the emoji. */
export type LegacyEmojiData = EmojiData & { unicode_character: string };

/** @deprecated Use `emojis`, `emojiOrder` and `skinToneVariants`. */
export const emojisGrouped: Record<string, LegacyEmojiData[]>;

/** @deprecated Use `emojis`. */
export const emojisIndexed: Record<string, LegacyEmojiData>;

/** The emoji data including custom emoji. */
export const emojiJson: EmojiLookup;

export function getEmojiData(): EmojiLookup;
export function setCustomEmojiJson(json: Record<string, Partial<EmojiData | CustomEmojiData>>): void;
export function validateCustomEmojiJson(json: Record<string, Partial<EmojiData | CustomEmojiData>>): void;

export function shortcodeToEmojiData(shortcode: string): EmojiDataWithKey | undefined;
export function codeToEmojiData(code: string): EmojiDataWithKey | undefined;
export function getEmojiShortCode(emoji: string): string | undefined;
export function findShortCodes(textContent: string): Set<string>;
export function filterValidShortCodes(shortcodes: string[]): Set<string>;

export function unicodeToString(emoji: string): string;
export function stringToUnicode(str: string): string;
export const emojiShortCodeRegex: RegExp;

export const emojiPattern: string;
export const emojiRegex: RegExp;
export function findEmojis(textContent: string): Set<string>;
