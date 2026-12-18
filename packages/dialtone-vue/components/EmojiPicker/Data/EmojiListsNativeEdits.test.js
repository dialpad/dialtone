import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { emojisGrouped } from '@dialpad/dialtone-emojis';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS } from '@/components/EmojiPicker/EmojiPickerConstants';

// setCustomEmojiJson edits native emoji in place, and setCustomEmojiJson('') doesn't undo the edits.
// Each test imports fresh modules, so it starts from the toolkit's data and empty lists, and leaves nothing behind.
async function freshModules () {
  vi.resetModules();

  const emoji = await import('@/common/emoji');
  const lists = await import('./EmojiLists');

  return { ...emoji, ...lists };
}

afterAll(() => {
  vi.resetModules();
});

const SKIN_TONES = Object.values(EMOJI_PICKER_SKIN_TONE_MODIFIERS);

const packageList = (category, skinTone) => emojisGrouped[category + skinTone] ?? emojisGrouped[category];

const packageSearchList = skinTone => [
  ...emojisGrouped[`People${skinTone}`],
  ...emojisGrouped.Nature,
  ...emojisGrouped.Food,
  ...emojisGrouped[`Activity${skinTone}`],
  ...emojisGrouped.Travel,
  ...emojisGrouped[`Objects${skinTone}`],
  ...emojisGrouped.Symbols,
  ...emojisGrouped.Flags,
];

// Edits to native emoji, as documented under "Modify data in native emojis", and one new custom emoji.
const NATIVE_EDITS = {
  '1f913': { shortname: ':nerdface:' },
  '1f615': { keywords: ['unknown'] },
  '1f600': { name: 'happy face' },
  '1f44d': { category: 'symbols', unicode_output: '1f44d-fe0f', keywords: ['zzthumb'] },
  '1f44d-1f3ff': { shortname_alternates: [':darkthumb:'], keywords: ['zzdark'] },
  '26bd': { name: 'football' },
  '1f4bb': { shortname_alternates: [':laptop:'] },
  blinkingguy: {
    date_added: 1730918926288,
    image: 'https://example.com/blinkingguy.gif',
    name: 'blinkingguy',
    unicode_output: '3a-62-6c-69-6e-6b-69-6e-67-67-75-79-3a',
    shortname: ':blinkingguy:',
    shortname_alternates: [],
    custom: true,
  },
};

// The keywords are loaded first, as the picker loads them when it opens.
async function expectPackageLists ({ EMOJI_CATEGORIES, getEmojiList, getAllEmojis, loadEmojiListKeywords }) {
  await loadEmojiListKeywords();
  SKIN_TONES.forEach((skinTone) => {
    EMOJI_CATEGORIES.forEach((category) => {
      expect(getEmojiList(category, skinTone), `${category} in ${skinTone}`).toStrictEqual(packageList(category, skinTone));
    });
    expect(getAllEmojis(skinTone), `search list in ${skinTone}`).toStrictEqual(packageSearchList(skinTone));
  });
}

// The renderers read the shared data, so they keep seeing the edits.
function expectRenderersSeeEdits ({ getEmojiData, shortcodeToEmojiData, codeToEmojiData }) {
  expect(shortcodeToEmojiData(':nerdface:').key).toBe('1f913');
  expect(shortcodeToEmojiData(':darkthumb:').key).toBe('1f44d-1f3ff');
  expect(codeToEmojiData('😀').name).toBe('happy face');
  expect(getEmojiData()['1f615'].keywords).toContain('unknown');
  expect(getEmojiData()['1f44d'].category).toBe('symbols');
}

async function mountPicker (skinTone) {
  const { default: DtEmojiPicker } = await import('../EmojiPicker.vue');

  return mount(DtEmojiPicker, {
    props: { skinTone, recentlyUsedEmojis: [], customEmojis: [] },
    attachTo: document.body,
  });
}

const emojiButton = (picker, name) => picker
  .findAll('[data-qa="dt-emoji-picker-group"] [data-qa="dt-emoji-picker-emoji"]')
  .find(button => button.attributes('aria-label') === name);

const shownNames = picker => picker
  .findAll('[data-qa="filtered-emojis"] [data-qa="dt-emoji-picker-emoji"]')
  .map(button => button.attributes('aria-label'));

// The search is debounced, so type the query under fake timers and advance them past the debounce.
// The list shown before typing is recorded, and the expected list must differ from it: a search can't pass
// on the list the previous search left, so the test fails if this query's own search didn't run.
async function searchResults (picker, query, expected) {
  const before = shownNames(picker);

  expect(expected, `searching '${query}' must change the shown list: search something with a different result first`)
    .not.toEqual(before);
  vi.useFakeTimers();
  try {
    await picker.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue(query);
    vi.advanceTimersByTime(300);
    await nextTick();
  } finally {
    vi.useRealTimers();
  }
  expect(shownNames(picker)).toEqual(expected);
}

// The names the picker found for a query when it searched the package's lists.
const packageSearch = (skinTone, query) => packageSearchList(skinTone)
  .filter(emoji => emoji.name.includes(query) || emoji.keywords.some(keyword => keyword.includes(query)))
  .map(emoji => emoji.name);

const packageEmoji = shortname => Object.values(emojisGrouped).flat().find(emoji => emoji.shortname === shortname);

describe('Emoji picker lists with edits to native emoji', () => {
  it('starts each test from the toolkit\'s data', async () => {
    const modules = await freshModules();

    modules.setCustomEmojiJson(NATIVE_EDITS);
    expect(modules.getEmojiData()['1f913'].shortname).toBe(':nerdface:');

    const fresh = await freshModules();

    expect(fresh.getEmojiData()['1f913'].shortname).toBe(':nerd:');
    expect(fresh.getEmojiData()).not.toHaveProperty('blinkingguy');
  });

  it('ignores edits made before any list is built', async () => {
    const modules = await freshModules();

    modules.setCustomEmojiJson(NATIVE_EDITS);

    await expectPackageLists(modules);
    expectRenderersSeeEdits(modules);
  });

  it('ignores edits made after a first list is built', async () => {
    const modules = await freshModules();

    modules.getEmojiList('People', 'Default');
    modules.setCustomEmojiJson(NATIVE_EDITS);

    await expectPackageLists(modules);
    expectRenderersSeeEdits(modules);
  });

  it('ignores edits made between building the lists of two skin tones', async () => {
    const modules = await freshModules();

    modules.getAllEmojis('Default');
    modules.setCustomEmojiJson(NATIVE_EDITS);
    modules.getAllEmojis('Dark');

    await expectPackageLists(modules);
    expectRenderersSeeEdits(modules);
  });

  it('ignores edits made twice to the same emoji', async () => {
    const modules = await freshModules();

    modules.setCustomEmojiJson(NATIVE_EDITS);
    modules.setCustomEmojiJson(NATIVE_EDITS);

    expect(modules.getEmojiData()['1f615'].keywords.filter(keyword => keyword === 'unknown')).toHaveLength(2);
    await expectPackageLists(modules);
  });

  describe('in a mounted picker', () => {
    let picker;

    afterEach(() => {
      // the picker is attached to document.body and teleports its tooltips, so unmount it (allowed by vue-tests.md)
      picker?.unmount();
      picker = undefined;
    });

    it('shows, searches and emits the package\'s emoji when the edits come before the first picker', async () => {
      const modules = await freshModules();

      modules.setCustomEmojiJson(NATIVE_EDITS);
      picker = await mountPicker('Default');

      expect(emojiButton(picker, 'grinning face')).toBeDefined();
      expect(emojiButton(picker, 'happy face')).toBeUndefined();

      // The picker started loading the keywords when it opened.
      await modules.loadEmojiListKeywords();
      await emojiButton(picker, 'nerd face').trigger('click');
      expect(picker.emitted('selected-emoji').at(-1)[0]).toStrictEqual({ ...packageEmoji(':nerd:'), shift_key: false });

      expect(packageSearch('Default', 'unknown')).toEqual([]);
      const football = packageSearch('Default', 'football');

      await searchResults(picker, 'football', football);
      expect(football).not.toContain('football');
      await searchResults(picker, 'unknown', []);
      await searchResults(picker, 'grinning', packageSearch('Default', 'grinning'));
      await searchResults(picker, 'happy face', packageSearch('Default', 'happy face'));
    }, 20000);

    it('shows, searches and emits the package\'s emoji in a skin tone picked after the edits', async () => {
      const modules = await freshModules();

      picker = await mountPicker('Default');
      modules.setCustomEmojiJson(NATIVE_EDITS);
      await picker.setProps({ skinTone: 'Dark' });

      // The picker started loading the keywords when it opened.
      await modules.loadEmojiListKeywords();
      await emojiButton(picker, 'thumbs up: dark skin tone').trigger('click');
      expect(picker.emitted('selected-emoji').at(-1)[0]).toStrictEqual({ ...packageEmoji(':thumbsup_tone5:'), shift_key: false });

      await searchResults(picker, 'thumb', packageSearch('Dark', 'thumb'));
      await searchResults(picker, 'zzdark', []);
    }, 20000);
  });
});

describe('Emoji picker lists with custom emoji', () => {
  // The toolkit has no 1f600-1f3ff (grinning face, dark skin tone), so the picker's Dark list can't use a variant key
  // that is only in the shared data because a custom emoji took it. This custom emoji has no keywords, which is valid.
  it('keeps a custom emoji out of the native lists, even under a key the picker tries as a variant', async () => {
    const before = await freshModules();

    expect(before.getEmojiData()).not.toHaveProperty(['1f600-1f3ff']);

    await before.loadEmojiListKeywords();
    const expected = {
      people: before.getEmojiList('People', 'Dark'),
      all: before.getAllEmojis('Dark'),
    };
    const modules = await freshModules();

    modules.setCustomEmojiJson({ '1f600-1f3ff': NATIVE_EDITS.blinkingguy });
    await modules.loadEmojiListKeywords();
    expect(modules.getEmojiData()).toHaveProperty(['1f600-1f3ff']);

    const people = modules.getEmojiList('People', 'Dark');
    const all = modules.getAllEmojis('Dark');

    expect(people).toStrictEqual(expected.people);
    expect(all).toStrictEqual(expected.all);
    expect(all.map(emoji => emoji.unicode_character)).not.toContain('1f600-1f3ff');
    expect(all.map(emoji => emoji.shortname)).not.toContain(':blinkingguy:');
    await expectPackageLists(modules);
  });
});

describe('Emoji picker lists with an emoji missing from the toolkit', () => {
  it('leaves out an emoji the installed toolkit doesn\'t have, instead of failing', async () => {
    const modules = await freshModules();
    const data = modules.getEmojiData();
    const removed = data['1f600'];

    delete data['1f600'];

    try {
      await modules.loadEmojiListKeywords();
      const expected = packageList('People', 'Default').filter(emoji => emoji.unicode_character !== '1f600');

      expect(modules.getEmojiList('People', 'Default')).toStrictEqual(expected);
      expect(modules.getAllEmojis('Dark')).toHaveLength(packageSearchList('Dark').length - 1);
    } finally {
      data['1f600'] = removed;
    }
  });

  it('leaves out a custom emoji registered under the key of an emoji the toolkit doesn\'t have', async () => {
    // An older toolkit: the key is gone before the emoji module loads, so it isn't recorded as a native key.
    vi.resetModules();

    vi.doMock('@dialpad/dialtone-emojis', async (importOriginal) => {
      const original = await importOriginal();
      const emojis = Object.fromEntries(Object.entries(original.emojis).filter(([key]) => key !== '1f600'));

      return { ...original, emojis };
    });

    try {
      const modules = await freshModules();

      modules.setCustomEmojiJson({ '1f600': NATIVE_EDITS.blinkingguy });
      expect(modules.getEmojiData()).toHaveProperty(['1f600']);
      await modules.loadEmojiListKeywords();

      const expected = packageList('People', 'Default').filter(emoji => emoji.unicode_character !== '1f600');
      const people = modules.getEmojiList('People', 'Default');
      const all = modules.getAllEmojis('Default');

      expect(people).toStrictEqual(expected);
      expect(all.map(emoji => emoji.unicode_character)).not.toContain('1f600');
      expect(all.map(emoji => emoji.shortname)).not.toContain(':blinkingguy:');
    } finally {
      vi.doUnmock('@dialpad/dialtone-emojis');
      vi.resetModules();
    }
  });
});
