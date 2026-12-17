# Dialtone Emojis

This is the home for Dialtone emojis. The data is split by how it is used, so an app only loads what it needs:

| Export | Contents | Used for |
| ------ | -------- | -------- |
| `emojis` | One entry per emoji, keyed by code: `name`, `category`, `shortname`, `shortname_alternates`, `unicode_output` | Rendering an emoji or looking one up by character or shortcode |
| `getEmojiGroups()` | Returns the emoji codes of each emoji picker group in display order, for example `PeopleMedium` | Building the emoji picker tabs |
| `importEmojiKeywords()` | Resolves to the search keywords of every emoji, keyed by code. Loaded as a separate chunk | Searching emojis |

An emoji code is the unicode code points of the emoji joined with `-`, without variation selectors (`fe0f`) or zero
width joiners (`200d`). `unicode_output` is the full sequence, including both.

`emojisGrouped` and `emojisIndexed` are still exported but deprecated. They rebuild the complete entries and load every
keyword, so import `emojis` and `getEmojiGroups` instead.

## Testing

```bash
pnpm nx run dialtone-emojis:test
```

## Updating the emojis

The emoji data modules in `data/` are generated from [emoji-toolkit](https://github.com/joypixels/emoji-toolkit)'s
`emoji_strategy.json`, the source of truth, by `scripts/generate.mjs`. Vite then builds the package from its ESM
source into `dist/`, as ESM (`.js`) and CommonJS (`.cjs`). Neither folder is checked in. To update the emojis, bump
`emoji-toolkit` in this package's `devDependencies` and build:

```bash
pnpm nx run dialtone-emojis:build
```

When the emoji-toolkit version changes, also update `emojiVersion` in `packages/dialtone-vue/common/emoji/index.js`. It
selects the JoyPixels image assets, which must include every emoji in the data.

The picker groups follow `emoji_strategy.json`'s categories and order. People, Activity and Objects have one group
per skin tone, in which every emoji that has a variant in that tone is replaced by it. Emojis with two different skin
tones, and the `modifier` and `regional` categories, are in `emojis` but in no group.
