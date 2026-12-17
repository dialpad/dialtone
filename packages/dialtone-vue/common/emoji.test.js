import { emojis } from '@dialpad/dialtone-emojis';
import { getEmojiData, validateCustomEmojiJson, unicodeToString, loadEmojiKeywords, shortcodeToEmojiData } from './emoji';
import { withValidCustomEmojis, withNotAllRequiredProps, withValidUnicodeEmojis } from './custom-emoji.test.js';

describe('Emoji Tests', () => {
  describe('Validation Tests', () => {
    describe('When a unicode emoji is passed in to unicodeToString that starts with 00', () => {
      it('The preceding 0s should be included in the returned value', async () => {
        const result = unicodeToString('1️⃣');
        expect(result).toBe('0031-20e3');
      });
    });

    describe('When a custom emoji json is provided with valid emojis', () => {
      beforeEach(async () => {
        await validateCustomEmojiJson(withValidCustomEmojis);
      });
      afterAll(() => {
        validateCustomEmojiJson('');
      });

      it('sets the custom emoji', async () => {
        const emojiData = getEmojiData();
        expect(typeof emojiData.blinkingguy).toBe('object');
      });
    });

    describe('When a custom emoji json is provided with invalid emojis', () => {
      let consoleErrorSpy;
      beforeAll(async () => {
        consoleErrorSpy = vi.spyOn(console, 'error').mockClear();
        await validateCustomEmojiJson(withNotAllRequiredProps);
      });
      afterAll(() => {
        consoleErrorSpy = null;
        console.error.mockRestore();
        validateCustomEmojiJson('');
      });

      it('doesn\'t set the malformed custom emoji', () => {
        const emojiData = getEmojiData();
        expect(emojiData.notallrequiredprops).toBeUndefined();
      });

      it('should log error message', async () => {
        expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      });
    });

    describe('When a custom emoji json is provided with valid Unicode emojis', () => {
      beforeAll(async () => {
        await validateCustomEmojiJson(withValidUnicodeEmojis);
      });
      afterAll(() => {
        validateCustomEmojiJson('');
      });

      it('overwrites the property in case is a string', () => {
        // Test Setup
        const expectedShortname = ':nerdface:';
        const emojiData = getEmojiData();

        expect(emojiData['1f913'].shortname).toBe(expectedShortname);
      });

      it('leaves the shared native data the emoji picker uses unchanged', () => {
        expect(emojis['1f913'].shortname).not.toBe(':nerdface:');
        expect(emojis.blinkingguy).toBeUndefined();
      });

      it('extends the property in case is an array', async () => {
        // Test Setup
        await loadEmojiKeywords();
        const expectedKeywords = ['confused', 'face', 'uc6', 'thinking', 'not sure', 'unknown'];
        const emojiData = getEmojiData();

        expect(emojiData['1f615'].keywords.length).toBe(6);
        expect(emojiData['1f615'].keywords).toEqual(expectedKeywords);
      });
    });
  });

  describe('Keywords', () => {
    it('fills keywords once and resolves the emoji data', async () => {
      const data = await loadEmojiKeywords();
      expect(data).toBe(getEmojiData());
      expect(Array.isArray(data['1f600'].keywords)).toBe(true);

      const before = data['1f600'].keywords;
      await loadEmojiKeywords();
      expect(data['1f600'].keywords).toBe(before);
    });

    it('leaves the shared native data without keywords', async () => {
      await loadEmojiKeywords();
      expect(emojis['1f600'].keywords).toBeUndefined();
    });
  });

  describe('shortcodeToEmojiData', () => {
    it('finds an emoji by shortname and by alternate shortname', () => {
      expect(shortcodeToEmojiData(':thumbsup:').key).toBe('1f44d');
      expect(shortcodeToEmojiData(':+1:').key).toBe('1f44d');
    });

    it('returns undefined for an unknown shortcode', () => {
      expect(shortcodeToEmojiData(':not_an_emoji_at_all:')).toBeUndefined();
    });
  });
});
