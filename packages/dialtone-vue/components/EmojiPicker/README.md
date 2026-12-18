The picker builds its lists from `@dialpad/dialtone-emojis`, the data DtEmoji, DtEmojiTextWrapper and the rich text editor use, generated from emoji-toolkit's `emoji_strategy.json`.
The search keywords are a separate chunk: the picker starts loading them when it opens, and searches names only until they arrive.
`Data/EmojiOrder.js` lists each category's emoji in display order; the picker finds skin-toned variants by codepoint (`Data/EmojiSkinTones.js`).
`scripts/generate-emoji-order.mjs` generates `Data/EmojiOrder.js` by the rules below, which `@dialpad/dialtone-emojis`'s JSON files were built with.
After upgrading emoji-toolkit, run `node packages/dialtone-vue/scripts/generate-emoji-order.mjs` from the repository root: `Data/EmojiOrder.test.js` fails until you do.

## Where the picker's data comes from

The picker uses `Data/EmojiOrder.js`, generated from emoji-toolkit's `emoji_strategy.json` by `scripts/generate-emoji-order.mjs`, and each emoji's fields from `@dialpad/dialtone-emojis`.
The per-category, per-skin-tone JSON files in `@dialpad/dialtone-emojis/src` (`activity-default.json`, `activity-light.json` and so on) back its deprecated `emojisGrouped` export.
The picker no longer reads them.

## Rules the generator implements

The component doesn't handle every emoji, so the generator picks the emoji to show:

* Emoji are split by the toolkit's `category`, and the regional, modifier and emojis-skin-tones sets are left out.
  The picker's categories are Activity, Flags, Food, Nature, Objects, People, Symbols and Travel.
* Each category lists, in `emoji_strategy.json`'s key order, the emoji whose shortname has no `_toneN` suffix: the default (yellow) emoji, and the ones that have no skin tone.
* Emoji with two different skin tones (a shortname matching `_tone[1-5]_tone[1-5]`) are shown only in their default form.
* With a skin tone selected, an emoji whose shortname ends in that tone replaces the emoji whose shortname is its own without the tone.
  The tones are `_tone1` (light), `_tone2` (medium light), `_tone3` (medium), `_tone4` (medium dark) and `_tone5` (dark).
  The picker finds the variant by codepoint (the modifier after the first codepoint, or after each person for two people), and the generator lists, in `EmojiOrder.js`, the few emoji where the shortname rule and the codepoints disagree.
* Flags, Food, Nature, Symbols and Travel have no skin tones, so they are the same in every tone.
