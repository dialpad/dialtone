The picker reads its emoji from `@dialpad/dialtone-emojis`, the same data `DtEmoji`, `DtEmojiTextWrapper` and the rich text editor use.
That package generates it from emoji-toolkit when it is built: see its README for how, and for what it contains.

`Data/EmojiLists.js` builds the picker's lists from it, once per skin tone, on first use, shared by every picker:

* A category's list is its codes in `emojiOrder`, in the toolkit's display order.
* With a skin tone selected, each emoji that has variants is replaced by its variant in that tone, from `skinToneVariants`; the others, like the kiss mark, and the categories without skin tones, are the same in every tone.
* Each emoji is a copy of the fields the picker shows and emits: `name`, `category`, `shortname`, `shortname_alternates`, `keywords`, `unicode_output` and `unicode_character` (the code).

Custom emoji json can edit native emoji, which the renderers show.
The picker never does: it reads `@dialpad/dialtone-emojis` directly, and `common/emoji` copies an entry before it edits it.
