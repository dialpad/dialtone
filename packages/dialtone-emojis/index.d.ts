/** An emoji's data. Custom emoji add `custom`, `date_added` and `image`. */
export interface EmojiData {
  name: string;
  category: string;
  shortname: string;
  shortname_alternates: string[];
  keywords: string[];
  unicode_output: string;
  custom?: boolean;
  date_added?: string;
  image?: string;
}

/** Emoji data with the code it is keyed by in `emojis`. */
export type EmojiDataWithKey = EmojiData & { key: string };

export type EmojiLookup = Record<string, EmojiData>;

/** Every emoji, keyed by its code. */
export const emojis: EmojiLookup;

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
export function setCustomEmojiJson(json: Record<string, Partial<EmojiData>>): void;
export function validateCustomEmojiJson(json: Record<string, Partial<EmojiData>>): void;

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
