import {
  getEmojiData,
  validateCustomEmojiJson,
  unicodeToString,
  shortcodeToEmojiData,
  codeToEmojiData,
  findShortCodes,
  loadEmojiKeywords,
} from './emoji';
import { withValidCustomEmojis, withNotAllRequiredProps, withValidUnicodeEmojis } from './custom-emoji.test.js';

// What shortcodeToEmojiData returned when it scanned the data on each call:
// the first entry, in key order, whose shortname or alternates include the shortcode, with its key.
function scannedShortcode (shortcode) {
  const data = getEmojiData();
  const key = Object.keys(data).find((k) => {
    return data[k].shortname === shortcode || data[k].shortname_alternates.includes(shortcode);
  });

  return key === undefined ? undefined : { ...data[key], key };
}

// Every shortcode of every entry would take minutes to scan; every 7th entry, and the edges, cover the cases.
function sampleShortcodes () {
  const data = getEmojiData();
  const keys = Object.keys(data);
  const sampled = keys.filter((key, index) => index % 7 === 0 || index === keys.length - 1);

  return [
    ...sampled.flatMap(key => [data[key].shortname, ...data[key].shortname_alternates]),
    ':not_an_emoji:',
    'smile',
    '',
  ];
}

describe('Emoji Tests', () => {
  describe('shortcodeToEmojiData', () => {
    it('returns what scanning the data returned, for shortcodes, alternates and unknown codes', () => {
      const shortcodes = sampleShortcodes();

      expect(shortcodes.length).toBeGreaterThan(800);
      shortcodes.forEach((shortcode) => {
        expect(shortcodeToEmojiData(shortcode)).toEqual(scannedShortcode(shortcode));
      });
    });

    it('returns the entry with its key, which DtEmoji reads', () => {
      expect(shortcodeToEmojiData(':smile:')).toEqual({ ...getEmojiData()['1f604'], key: '1f604' });
      expect(shortcodeToEmojiData(':thumbup:').key).toBe('1f44d');
    });

    it('doesn\'t write to the shared emoji data', () => {
      shortcodeToEmojiData(':smile:');
      codeToEmojiData(':thumbsup:');
      codeToEmojiData('😀');
      findShortCodes('hi :wave: :coffee:');

      ['1f604', '1f44d', '1f600', '1f44b', '2615'].forEach((key) => {
        expect(getEmojiData()[key]).not.toHaveProperty('key');
      });
    });

    it('finds shortcodes as the data is after an update that throws partway', () => {
      const data = getEmojiData();
      const original = data['1f604'].shortname;

      shortcodeToEmojiData(':smile:'); // builds the lookup before the update
      try {
        expect(() => validateCustomEmojiJson({ '1f604': { shortname: ':renamed_smile:' }, broken: null })).toThrow();
        expect(data['1f604'].shortname).toBe(':renamed_smile:');
        expect(shortcodeToEmojiData(':renamed_smile:').key).toBe('1f604');
        expect(shortcodeToEmojiData(':smile:')).toBeUndefined();
      } finally {
        data['1f604'].shortname = original;
        validateCustomEmojiJson({}); // clears the lookup, which the restore above made stale
      }
      expect(shortcodeToEmojiData(':smile:').key).toBe('1f604');
    });

    describe('after custom emoji are set', () => {
      beforeAll(() => {
        shortcodeToEmojiData(':smile:'); // builds the lookup before the data changes
        validateCustomEmojiJson(withValidCustomEmojis);
        // Only the shortname: the Validation Tests below extend 1f615's keywords once.
        validateCustomEmojiJson({ '1f913': withValidUnicodeEmojis['1f913'] });
      });

      it('finds a new custom emoji', () => {
        expect(shortcodeToEmojiData(':blinkingguy:')).toEqual({ ...withValidCustomEmojis.blinkingguy, key: 'blinkingguy' });
      });

      it('finds a native emoji by its new shortname, as scanning did', () => {
        [':nerdface:', ':nerd:', ':nerd_face:'].forEach((shortcode) => {
          expect(shortcodeToEmojiData(shortcode)).toEqual(scannedShortcode(shortcode));
        });
        expect(shortcodeToEmojiData(':nerdface:').key).toBe('1f913');
      });

      it('keeps a native emoji\'s shortcodes when a custom emoji has them too', () => {
        validateCustomEmojiJson({
          ...withValidCustomEmojis,
          mysmile: { ...withValidCustomEmojis.blinkingguy, name: 'mysmile', shortname: ':smile:', shortname_alternates: [':thumbup:'] },
        });

        expect(shortcodeToEmojiData(':smile:').key).toBe('1f604');
        expect(shortcodeToEmojiData(':thumbup:').key).toBe('1f44d');
        expect(shortcodeToEmojiData(':blinkingguy:').key).toBe('blinkingguy');
      });
    });
  });

  describe('codeToEmojiData', () => {
    it('returns the entry with its key for unicode, without writing to the shared data', () => {
      expect(codeToEmojiData('👍')).toEqual({ ...getEmojiData()['1f44d'], key: '1f44d' });
      expect(getEmojiData()['1f44d']).not.toHaveProperty('key');
    });

    it('returns undefined for unknown unicode', () => {
      expect(codeToEmojiData('a')).toBeUndefined();
    });
  });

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
        // The custom keywords are added before the toolkit's load, and go after them.
        await validateCustomEmojiJson(withValidUnicodeEmojis);
        await loadEmojiKeywords();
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

      it('extends the property in case is an array', () => {
        // Test Setup
        const expectedKeywords = ['confused', 'face', 'uc6', 'thinking', 'not sure', 'unknown'];
        const emojiData = getEmojiData();

        expect(emojiData['1f615'].keywords.length).toBe(6);
        expect(emojiData['1f615'].keywords).toEqual(expectedKeywords);
      });
    });
  });
});
