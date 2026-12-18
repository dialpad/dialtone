# Dialtone Emojis

This is the home for Dialtone emojis. The data is split by how it is used, so an app only loads what it needs:

| Export | Contents | Used for |
| ------ | -------- | -------- |
| `emojis` | One entry per emoji, keyed by code, with every field of `emoji_strategy.json` except `keywords` | Rendering an emoji or looking one up by character or shortcode |
| `importEmojiKeywords()` | Resolves to the search keywords of every emoji, keyed by code. Loaded as a separate chunk | Searching emojis |

An emoji code is the unicode code points of the emoji joined with `-`, without variation selectors (`fe0f`) or zero
width joiners (`200d`). `unicode_output` is the full sequence, including both.

`emojisGrouped` and `emojisIndexed` are still exported but deprecated. They hold the emoji picker's former lists,
with keywords, from the JSON files in `src/`, so importing them loads all of that up front.

## Testing

```bash
pnpm nx run dialtone-emojis:test
```

## Updating the emojis

`scripts/generate.mjs` generates `emojis` and the keywords from [emoji-toolkit](https://github.com/joypixels/emoji-toolkit)'s
`emoji_strategy.json`, the source of truth, into `data/`. Vite then builds the package into `dist/`, as ESM (`.js`) and
CommonJS (`.cjs`). Neither folder is checked in. To update the emojis, bump `emoji-toolkit` here and in dialtone-vue,
then build:

```bash
pnpm nx run dialtone-emojis:build
```
