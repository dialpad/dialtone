import { isProxy } from 'vue';
import { emojisGrouped, emojiOrder, skinToneVariants } from '@dialpad/dialtone-emojis';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS } from '@/components/EmojiPicker/EmojiPickerConstants';
import { emojiJson } from '@/common/emoji';
import { EMOJI_CATEGORIES, getEmojiList, getAllEmojis } from './EmojiLists';

// The picker's lists used to come from @dialpad/dialtone-emojis.
// These tests compare the lists built from emoji_strategy.json with that package, so it can be dropped later.
const SKIN_TONES = Object.values(EMOJI_PICKER_SKIN_TONE_MODIFIERS);

// The package's list for a category in a skin tone, as the picker used to pick it.
const packageList = (category, skinTone) => emojisGrouped[category + skinTone] ?? emojisGrouped[category];

const cases = EMOJI_CATEGORIES.flatMap(category => SKIN_TONES.map(skinTone => [category, skinTone]));

describe('Emoji picker lists', () => {
  it('has the package\'s categories, in the picker\'s display order', () => {
    expect(EMOJI_CATEGORIES).toEqual(['People', 'Nature', 'Food', 'Activity', 'Travel', 'Objects', 'Symbols', 'Flags']);
  });

  it('compares every list of the package', () => {
    const compared = new Set(cases.map(([category, skinTone]) => {
      return emojisGrouped[category + skinTone] ? category + skinTone : category;
    }));

    expect([...compared].sort()).toEqual(Object.keys(emojisGrouped).sort());
  });

  describe.each(cases)('%s in the %s skin tone', (category, skinTone) => {
    const expected = packageList(category, skinTone);
    const actual = getEmojiList(category, skinTone);

    it('has the same emojis in the same order, each deep-equal to the package\'s', () => {
      expect(actual).toHaveLength(expected.length);
      expect(actual).toStrictEqual(expected);
    });

    it('has each emoji\'s fields in the same order', () => {
      expect(JSON.stringify(actual)).toBe(JSON.stringify(expected));
    });
  });

  it.each(SKIN_TONES)('searches the same emojis, in the same order, in the %s skin tone', (skinTone) => {
    const expected = [
      ...emojisGrouped[`People${skinTone}`],
      ...emojisGrouped.Nature,
      ...emojisGrouped.Food,
      ...emojisGrouped[`Activity${skinTone}`],
      ...emojisGrouped.Travel,
      ...emojisGrouped[`Objects${skinTone}`],
      ...emojisGrouped.Symbols,
      ...emojisGrouped.Flags,
    ];

    expect(getAllEmojis(skinTone)).toStrictEqual(expected);
  });

  describe('built from @dialpad/dialtone-emojis', () => {
    const shortnames = (category, skinTone) => getEmojiList(category, skinTone).map(emoji => emoji.shortname);
    const codes = (category, skinTone) => getEmojiList(category, skinTone).map(emoji => emoji.unicode_character);

    it('follows the package\'s display order', () => {
      EMOJI_CATEGORIES.forEach((category) => {
        expect(codes(category, 'Default'), category).toEqual(emojiOrder[category]);
      });
      expect(shortnames('People', 'Default').slice(0, 3)).toEqual([':grinning:', ':smiley:', ':smile:']);
    });

    it.each(SKIN_TONES.filter(skinTone => skinTone !== 'Default'))(
      'shows each emoji once, as its variant if it has one, in the %s skin tone',
      (skinTone) => {
        const index = SKIN_TONES.indexOf(skinTone) - 1;

        EMOJI_CATEGORIES.forEach((category) => {
          const expected = emojiOrder[category].map(code => skinToneVariants[code]?.[index] ?? code);

          expect(codes(category, skinTone), category).toEqual(expected);
        });
        expect(shortnames('People', skinTone)).toContain(':kiss:');
      },
    );
  });

  it('shows the default skin tone for a skin tone it doesn\'t know', () => {
    expect(getEmojiList('People', 'Purple')).toBe(getEmojiList('People', 'Default'));
    expect(getAllEmojis('Purple')).toBe(getAllEmojis('Default'));
  });

  it('builds each list once and shares it', () => {
    expect(getEmojiList('People', 'Light')).toBe(getEmojiList('People', 'Light'));
    expect(getAllEmojis('Dark')).toBe(getAllEmojis('Dark'));
    expect(getEmojiList('Nature', 'Light')[0]).toBe(getEmojiList('Nature', 'Dark')[0]);
  });

  it.each(SKIN_TONES)('copies each emoji\'s arrays rather than sharing the emoji data\'s, in the %s skin tone', (skinTone) => {
    getAllEmojis(skinTone).forEach((emoji) => {
      const shared = emojiJson[emoji.unicode_character];

      expect(emoji.keywords).not.toBe(shared.keywords);
      expect(emoji.shortname_alternates).not.toBe(shared.shortname_alternates);
    });
  });

  it('keeps the lists out of Vue\'s reactivity', () => {
    const list = getEmojiList('People', 'Default');

    expect(isProxy(list)).toBe(false);
    expect(isProxy(list[0])).toBe(false);
    expect(list.__v_skip).toBe(true);
  });
});
