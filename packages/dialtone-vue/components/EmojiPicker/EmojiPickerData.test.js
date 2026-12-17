const importEmojiKeywords = vi.fn();

vi.mock('@dialpad/dialtone-emojis', async (importOriginal) => ({
  ...(await importOriginal()),
  importEmojiKeywords: (...args) => importEmojiKeywords(...args),
}));

describe('EmojiPickerData', () => {
  let data;

  beforeEach(async () => {
    vi.resetModules();
    importEmojiKeywords.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    data = await import('./EmojiPickerData');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds each group with unicode_character set', () => {
    const groups = data.getPickerGroups();
    expect(groups.PeopleDefault.find(emoji => emoji.unicode_character === '1f600').name).toBe('grinning face');
    expect(groups.PeopleMedium.some(emoji => emoji.unicode_character === '1f44b-1f3fd')).toBe(true);
  });

  it('falls back to no keywords when they fail to load, and retries on the next call', async () => {
    importEmojiKeywords.mockRejectedValueOnce(new Error('offline'));
    expect(await data.loadPickerKeywords()).toBe(false);
    expect(data.getPickerKeywords('1f600')).toEqual([]);
    expect(console.error).toHaveBeenCalledTimes(1);

    importEmojiKeywords.mockResolvedValueOnce({ '1f600': ['face', 'grin'] });
    expect(await data.loadPickerKeywords()).toBe(true);
    expect(data.getPickerKeywords('1f600')).toEqual(['face', 'grin']);
    expect(importEmojiKeywords).toHaveBeenCalledTimes(2);
  });

  it('adds keywords to an emoji that has none, once they are loaded', async () => {
    const emoji = { name: 'grinning face', unicode_character: '1f600' };
    expect(data.withPickerKeywords(emoji)).toBe(emoji);

    importEmojiKeywords.mockResolvedValueOnce({ '1f600': ['face', 'grin'] });
    await data.loadPickerKeywords();

    expect(data.withPickerKeywords(emoji).keywords).toEqual(['face', 'grin']);
    expect(data.withPickerKeywords({ ...emoji, keywords: ['custom'] }).keywords).toEqual(['custom']);
    expect(data.withPickerKeywords(null)).toBeNull();
  });
});
