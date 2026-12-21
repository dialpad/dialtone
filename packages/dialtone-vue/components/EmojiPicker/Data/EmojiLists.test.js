import { isProxy } from 'vue';
import { emojisGrouped } from '@dialpad/dialtone-emojis';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS } from '@/components/EmojiPicker/EmojiPickerConstants';
import { emojiJson } from '@/common/emoji';
import { EMOJI_CATEGORIES, getEmojiList, getAllEmojis } from './EmojiLists';
import { KISS_MARK, UNTONED_DUPLICATES, expectedList, expectedSearchList } from './PackageLists';

// The picker's lists used to come from @dialpad/dialtone-emojis.
// These tests compare the lists built from emoji_strategy.json with that package, so it can be dropped later.
// With a skin tone, the picker shows each emoji of a couple only toned, and shows the kiss mark (see PackageLists.js).
const SKIN_TONES = Object.values(EMOJI_PICKER_SKIN_TONE_MODIFIERS);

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
    const expected = expectedList(category, skinTone);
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
    expect(getAllEmojis(skinTone)).toStrictEqual(expectedSearchList(skinTone));
  });

  describe.each(SKIN_TONES.filter(skinTone => skinTone !== 'Default'))('in the %s skin tone', (skinTone) => {
    const shortnames = category => getEmojiList(category, skinTone).map(emoji => emoji.shortname);

    it('shows each couple and person in bed only in its skin-toned form', () => {
      const shown = [...shortnames('People'), ...shortnames('Objects')];

      expect(shown.filter(shortname => UNTONED_DUPLICATES.includes(shortname))).toEqual([]);
      expect(getEmojiList('People', skinTone)).toHaveLength(getEmojiList('People', 'Default').length);
      expect(getEmojiList('Objects', skinTone)).toHaveLength(getEmojiList('Objects', 'Default').length);
    });

    it('shows the kiss mark once, which has no skin-toned variant', () => {
      expect(shortnames('People').filter(shortname => shortname === KISS_MARK)).toHaveLength(1);
    });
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
