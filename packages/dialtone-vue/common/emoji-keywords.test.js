import { mount } from '@vue/test-utils';
import { emojisGrouped } from '@dialpad/dialtone-emojis';

// The keywords are loaded once per module, so each test imports fresh modules.
async function freshModules ({ failFirstLoad = false } = {}) {
  vi.resetModules();

  if (failFirstLoad) {
    vi.doMock('@dialpad/dialtone-emojis', async (importOriginal) => {
      const original = await importOriginal();
      let failed = false;

      return {
        ...original,
        importEmojiKeywords: () => {
          if (failed) return original.importEmojiKeywords();
          failed = true;
          return Promise.reject(new Error('chunk failed to load'));
        },
      };
    });
  }

  const emoji = await import('@/common/emoji');
  const lists = await import('@/components/EmojiPicker/Data/EmojiLists');

  return { ...emoji, ...lists };
}

afterEach(() => {
  vi.doUnmock('@dialpad/dialtone-emojis');
  vi.resetModules();
});

describe('Emoji keywords', () => {
  it('adds the keywords to the emoji data once, and resolves it', async () => {
    const { getEmojiData, loadEmojiKeywords } = await freshModules();

    expect(getEmojiData()['1f600'].keywords).toBeUndefined();

    const data = await loadEmojiKeywords();
    const keywords = data['1f600'].keywords;

    expect(data).toBe(getEmojiData());
    expect(keywords).toEqual(emojisGrouped.PeopleDefault.find(emoji => emoji.unicode_character === '1f600').keywords);

    await loadEmojiKeywords();
    expect(data['1f600'].keywords).toBe(keywords);
  });

  it('adds keywords custom emoji json gives after they load to the toolkit\'s', async () => {
    const { getEmojiData, loadEmojiKeywords, setCustomEmojiJson } = await freshModules();
    const keywords = (await loadEmojiKeywords())['1f615'].keywords;

    setCustomEmojiJson({ '1f615': { keywords: ['unknown'] } });

    expect(getEmojiData()['1f615'].keywords).toEqual([...keywords, 'unknown']);
  });

  it('adds the keywords to the picker\'s emoji, built before and after they load', async () => {
    const { getEmojiList, hasEmojiListKeywords, loadEmojiListKeywords } = await freshModules();
    const people = getEmojiList('People', 'Default');

    expect(hasEmojiListKeywords()).toBe(false);
    expect(people.every(emoji => emoji.keywords.length === 0)).toBe(true);

    await loadEmojiListKeywords();

    expect(hasEmojiListKeywords()).toBe(true);
    expect(people).toStrictEqual(emojisGrouped.PeopleDefault);
    expect(getEmojiList('Flags', 'Default')).toStrictEqual(emojisGrouped.Flags);
  });

  it('tries again after a failed load', async () => {
    const { getEmojiData, loadEmojiKeywords, loadEmojiListKeywords } = await freshModules({ failFirstLoad: true });

    await expect(loadEmojiKeywords()).rejects.toThrow('chunk failed to load');
    expect(getEmojiData()['1f600'].keywords).toBeUndefined();

    await loadEmojiKeywords();
    await loadEmojiListKeywords();
    expect(getEmojiData()['1f600'].keywords.length).toBeGreaterThan(0);
  });
});

describe('Emoji suggestions', () => {
  it('match keywords, which they load first', async () => {
    await freshModules();
    const { default: suggestion } = await import('@/components/RichTextEditor/Extensions/Emoji/Suggestion');

    // "geek" is only a keyword, of nerd face.
    expect(await suggestion.items({ query: 'geek' })).toContainEqual({ code: ':nerd:' });
  });

  it('match names only when the keywords fail to load', async () => {
    await freshModules({ failFirstLoad: true });
    const { default: suggestion } = await import('@/components/RichTextEditor/Extensions/Emoji/Suggestion');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await suggestion.items({ query: 'geek' })).toEqual([]);
      expect(await suggestion.items({ query: 'nerd' })).toContainEqual({ code: ':nerd:' });
      expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('match names only'), expect.any(Error));
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe('Emoji picker search', () => {
  let picker;
  let consoleError;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    // the picker is attached to document.body and teleports its tooltips, so unmount it (allowed by vue-tests.md)
    picker?.unmount();
    picker = undefined;
    consoleError.mockRestore();
  });

  it('matches names until the keywords load, then searches again with them', async () => {
    await freshModules({ failFirstLoad: true });
    const { default: DtEmojiPicker } = await import('@/components/EmojiPicker/EmojiPicker.vue');

    picker = mount(DtEmojiPicker, {
      props: { skinTone: 'Default', recentlyUsedEmojis: [], customEmojis: [] },
      attachTo: document.body,
    });
    const shownNames = () => picker.findAll('[data-qa="filtered-emojis"] [data-qa="dt-emoji-picker-emoji"]')
      .map(button => button.attributes('aria-label'));

    // The load the picker started when it opened failed, and is logged; this search tries again.
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('names only'), expect.any(Error)));
    await picker.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('geek');

    await vi.waitFor(() => expect(shownNames()).toContain('nerd face'));
  });
});
