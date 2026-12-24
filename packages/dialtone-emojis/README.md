# Dialtone Emojis

This is the home of Dialtone's emoji data: the one copy that the emoji picker, `DtEmoji`, `DtEmojiTextWrapper` and the
rich text editor all read. It is generated from [emoji-toolkit](https://github.com/joypixels/emoji-toolkit) when the
package is built.

| Export | Contents |
| ------ | -------- |
| `emojis` | Every emoji, keyed by code: `name`, `category`, `shortname`, `shortname_alternates`, `keywords`, `unicode_output` |
| `emojiOrder` | The codes of the emoji of each category in display order, by category name: People, Nature, Food, Activity, Travel, Objects, Symbols and Flags |
| `skinToneVariants` | For each emoji that has skin tones, the codes of its variants: light, medium light, medium, medium dark and dark |

An emoji code is the unicode code points of the emoji joined with `-`, without variation selectors (`fe0f`) or zero
width joiners (`200d`). `unicode_output` is the full sequence, including both. `emojiOrder` lists the default (yellow)
emoji and the ones without skin tones; look an emoji's variant in a tone up in `skinToneVariants`.

`emojisGrouped` and `emojisIndexed` are still exported but deprecated. They rebuild the lists the picker used to
read, a group per category and skin tone, for example `PeopleMedium`. Use the exports above instead.

The data is not meant to be changed: copy it first, as `dialtone-vue` does for custom emoji.

## Testing

```bash
pnpm nx run dialtone-emojis:test
```

## Updating the emojis

`scripts/generate.mjs` generates `data/emojis.js`, one module with all of the above, from emoji-toolkit's two files:

- `emoji_strategy.json` has each emoji's name, shortname, keywords and unicode output.
- `emoji.json` has how the toolkit groups and orders them: `category`, `order`, `display` and `diversity_children`.

Vite then builds the package from its ESM source into `dist/`, as ESM (`.js`) and CommonJS (`.cjs`). Neither folder
is checked in. To update the emojis, bump `emoji-toolkit` in this package's `devDependencies` and build:

```bash
pnpm nx run dialtone-emojis:build
```

When the emoji-toolkit version changes, also update `emojiVersion` in `packages/dialtone-vue/common/emoji/index.js`. It
selects the JoyPixels image assets, which must include every emoji in the data.

### Rules the generator follows

- An emoji is listed in `emojiOrder` if the toolkit displays it (`display` is not 0), it is in one of the picker's
  categories (the toolkit's regional and modifier sets are not), and it is not itself a skin-toned variant of another
  emoji (it has no `diversity`). The hair components (red hair, curly hair and so on) are not displayed on their own.
- Each category is sorted by the toolkit's `order`.
- The variants of an emoji are its `diversity_children`. Its variant in a tone is the child whose modifier is that tone;
  for an emoji of two people, the child where both have it. The build fails if an emoji doesn't have exactly one.
- Emoji with no variants, like the kiss mark, are the same in every skin tone.
