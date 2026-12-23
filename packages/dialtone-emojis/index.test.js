import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import { createEmojiHelpers } from './helpers.js';
import { buildEmojiData, SKIN_TONE_MODIFIERS } from './scripts/build-emoji-data.mjs';
import {
  emojis, emojiOrder, skinToneVariants, emojisGrouped, emojisIndexed,
  codeToEmojiData, shortcodeToEmojiData, getEmojiShortCode,
  findShortCodes, filterValidShortCodes, unicodeToString, stringToUnicode,
  setCustomEmojiJson, getEmojiData, findEmojis, emojiRegex,
} from './dist/index.js';

const require = createRequire(import.meta.url);
const strategy = require('emoji-toolkit/emoji_strategy.json');
const toolkit = require('emoji-toolkit/emoji.json');

const CATEGORIES = {
  People: 'people',
  Nature: 'nature',
  Food: 'food',
  Activity: 'activity',
  Travel: 'travel',
  Objects: 'objects',
  Symbols: 'symbols',
  Flags: 'flags',
};

describe('emojis', () => {
  it('has every emoji of emoji-toolkit, with the same fields', () => {
    assert.deepEqual(Object.keys(emojis), Object.keys(strategy));
    for (const [code, entry] of Object.entries(strategy)) {
      assert.deepEqual(emojis[code], entry, code);
    }
  });

  it('restores the fields the generated data leaves out', () => {
    assert.deepEqual(emojis['1f600'].shortname_alternates, [':grinning_face:']);
    assert.equal(emojis['1f600'].unicode_output, '1f600');
    for (const [code, emoji] of Object.entries(emojis)) {
      assert.ok(Array.isArray(emoji.shortname_alternates), `${code} has no shortname_alternates`);
      assert.ok(Array.isArray(emoji.keywords), `${code} has no keywords`);
      assert.equal(typeof emoji.unicode_output, 'string', `${code} has no unicode_output`);
    }
  });
});

describe('emojiOrder', () => {
  it('has the picker\'s categories, in display order', () => {
    assert.deepEqual(Object.keys(emojiOrder), Object.keys(CATEGORIES));
  });

  it('lists the emoji the toolkit displays, in its order, without skin-toned variants', () => {
    for (const [name, category] of Object.entries(CATEGORIES)) {
      const expected = Object.keys(toolkit)
        .filter(code => toolkit[code].category === category && toolkit[code].display === 1 && !toolkit[code].diversity)
        .sort((a, b) => toolkit[a].order - toolkit[b].order);

      assert.deepEqual(emojiOrder[name], expected, name);
    }
  });

  it('starts with the toolkit\'s first emoji, not the first key of its data', () => {
    const firstPeople = emojiOrder.People.slice(0, 3).map(code => emojis[code].shortname);

    assert.deepEqual(firstPeople, [':grinning:', ':smiley:', ':smile:']);
    assert.equal(emojis[emojiOrder.Nature[0]].shortname, ':dog:');
  });

  it('lists each emoji once, and only emoji in `emojis`', () => {
    const codes = Object.values(emojiOrder).flat();

    assert.equal(new Set(codes).size, codes.length);
    assert.deepEqual(codes.filter(code => !(code in emojis)), []);
  });

  it('leaves out the emoji the toolkit doesn\'t display on their own', () => {
    const hidden = Object.keys(toolkit).filter(code => !toolkit[code].display);

    assert.ok(hidden.length > 0);
    assert.deepEqual(Object.values(emojiOrder).flat().filter(code => hidden.includes(code)), []);
  });
});

describe('skinToneVariants', () => {
  it('has the emoji of the order that have skin tones, and no others', () => {
    const withVariants = Object.values(emojiOrder).flat().filter(code => toolkit[code].diversity_children?.length);

    assert.deepEqual(Object.keys(skinToneVariants).sort(), withVariants.sort());
  });

  it('has a variant in each of the five tones, light to dark, that is one of the emoji\'s children', () => {
    for (const [code, variants] of Object.entries(skinToneVariants)) {
      assert.equal(variants.length, 5, code);
      variants.forEach((variant, index) => {
        assert.ok(toolkit[code].diversity_children.includes(variant), `${variant} is not a variant of ${code}`);
        assert.ok(variant in emojis, `${variant} is not in emojis`);
        const modifiers = variant.split('-').filter(codepoint => SKIN_TONE_MODIFIERS.includes(codepoint));

        const isTone = modifier => modifier === SKIN_TONE_MODIFIERS[index];

        assert.ok(modifiers.length > 0 && modifiers.every(isTone), variant);
      });
    }
  });

  it('agrees with the toolkit\'s shortnames: the thumbs up is `_tone1` to `_tone5`', () => {
    assert.deepEqual(
      skinToneVariants['1f44d'].map(code => emojis[code].shortname),
      [':thumbsup_tone1:', ':thumbsup_tone2:', ':thumbsup_tone3:', ':thumbsup_tone4:', ':thumbsup_tone5:'],
    );
  });

  it('gives an emoji of two people the variant where both have the same tone', () => {
    assert.equal(skinToneVariants['1f46b'][2], '1f46b-1f3fd');
    assert.equal(skinToneVariants['1f469-2764-1f48b-1f469'][1], '1f469-1f3fc-2764-1f48b-1f469-1f3fc');
  });

  it('leaves out emoji with no skin tones, like the kiss mark', () => {
    assert.ok(emojiOrder.People.includes('1f48b'));
    assert.equal(skinToneVariants['1f48b'], undefined);
  });
});

describe('buildEmojiData', () => {
  it('fails when an emoji has no variant in a skin tone', () => {
    const broken = structuredClone(toolkit);

    broken['1f44d'].diversity_children = broken['1f44d'].diversity_children.filter(code => !code.endsWith('1f3fd'));
    assert.throws(() => buildEmojiData(strategy, broken), /1f44d has 0 variants in the skin tone 1f3fd/);
  });

  it('fails when an ordered emoji is not in emoji_strategy.json', () => {
    const rest = { ...strategy };

    delete rest['1f600'];
    assert.throws(() => buildEmojiData(rest, toolkit), /1f600 is in emoji.json's order or variants/);
  });
});

describe('legacy exports', () => {
  it('has a group of the emoji of each category, and of each skin tone for the categories that have them', () => {
    assert.deepEqual(Object.keys(emojisGrouped).sort(), [
      'ActivityDark', 'ActivityDefault', 'ActivityLight', 'ActivityMedium', 'ActivityMediumDark', 'ActivityMediumLight',
      'Flags', 'Food', 'Nature',
      'ObjectsDark', 'ObjectsDefault', 'ObjectsLight', 'ObjectsMedium', 'ObjectsMediumDark', 'ObjectsMediumLight',
      'PeopleDark', 'PeopleDefault', 'PeopleLight', 'PeopleMedium', 'PeopleMediumDark', 'PeopleMediumLight',
      'Symbols', 'Travel',
    ]);
  });

  it('shows each emoji once in every skin tone, in its toned variant', () => {
    const defaults = emojisGrouped.PeopleDefault.map(emoji => emoji.unicode_character);

    assert.deepEqual(defaults, emojiOrder.People);
    assert.equal(emojisGrouped.PeopleDark.length, defaults.length);
    assert.ok(emojisGrouped.PeopleDark.some(emoji => emoji.unicode_character === '1f44d-1f3ff'));
    assert.ok(!emojisGrouped.PeopleDark.some(emoji => emoji.unicode_character === '1f44d'));
  });

  it('has the fields of an emoji, and its code as `unicode_character`, in a fixed order', () => {
    assert.deepEqual(Object.keys(emojisGrouped.Flags[0]), [
      'name', 'category', 'shortname', 'shortname_alternates', 'keywords', 'unicode_output', 'unicode_character',
    ]);
    assert.equal(emojisIndexed['1f600'].unicode_character, '1f600');
    assert.equal(emojisIndexed['1f44d-1f3ff'].shortname, ':thumbsup_tone5:');
  });
});

describe('builds', () => {
  it('give the same data from the ESM and CommonJS modules', () => {
    const cjs = require('./dist/index.cjs');

    assert.deepEqual(cjs.emojis, emojis);
    assert.deepEqual(cjs.emojiOrder, emojiOrder);
    assert.deepEqual(cjs.skinToneVariants, skinToneVariants);
  });
});

describe('helpers', () => {
  it('finds an emoji by shortcode, alternate shortcode and unicode, with its key', () => {
    const thumbs = codeToEmojiData(':thumbsup:');
    assert.equal(thumbs.key, '1f44d');
    assert.equal(codeToEmojiData('\u{1F44D}').key, '1f44d');
    assert.equal(shortcodeToEmojiData(emojis['1f44d'].shortname_alternates[0] ?? ':thumbsup:').key, '1f44d');
    assert.equal(shortcodeToEmojiData(':not_an_emoji:'), undefined);
  });

  it('never writes to the data', () => {
    const before = JSON.stringify(emojis['1f44d']);
    shortcodeToEmojiData(':thumbsup:').name = 'changed';
    assert.equal(JSON.stringify(emojis['1f44d']), before);
  });

  it('converts between unicode and keys, skipping fe0f and 200d', () => {
    assert.equal(unicodeToString('\u{1F600}'), '1f600');
    assert.equal(unicodeToString('\u{1F91B}\u{1F3FB}'), '1f91b-1f3fb');
    assert.equal(unicodeToString('\u2764\uFE0F'), '2764');
    assert.equal(stringToUnicode('1f91b-1f3fb'), '\u{1F91B}\u{1F3FB}');
  });

  it('finds and filters shortcodes in text', () => {
    assert.deepEqual([...findShortCodes('hi :thumbsup: :nope: :thumbsup:')], [':thumbsup:']);
    assert.deepEqual([...filterValidShortCodes([':smile:', ':nope:'])], [':smile:']);
    assert.equal(getEmojiShortCode(':smile:'), ':smile:');
    assert.equal(getEmojiShortCode('\u{1F44D}'), ':thumbsup:');
  });

  it('indexes the data it is given and rebuilds after clearShortcodeIndex', () => {
    const data = { aa: { shortname: ':a:' } };
    const h = createEmojiHelpers(data);
    assert.equal(h.shortcodeToEmojiData(':a:').key, 'aa');
    data.bb = { shortname: ':b:', shortname_alternates: [':bee:'] };
    assert.equal(h.shortcodeToEmojiData(':bee:'), undefined);
    h.clearShortcodeIndex();
    assert.equal(h.shortcodeToEmojiData(':bee:').key, 'bb');
  });
});

describe('custom emoji', () => {
  it('adds custom emoji and edits native ones without changing the shared data', () => {
    const before = JSON.stringify(emojis['1f44d']);
    setCustomEmojiJson({
      '1f44d': { shortname_alternates: [':custom_thumb:'], image: 'x.png' },
      custom1: {
        date_added: 'd', image: 'c.png', unicode_output: 'custom1', shortname: ':custom1:',
        shortname_alternates: [], custom: true, name: 'custom one',
      },
    });
    assert.equal(shortcodeToEmojiData(':custom1:').key, 'custom1');
    assert.equal(shortcodeToEmojiData(':custom_thumb:').key, '1f44d');
    assert.equal(getEmojiData()['1f44d'].image, 'x.png');
    assert.equal(JSON.stringify(emojis['1f44d']), before);
    assert.equal(emojis.custom1, undefined);
  });
});

describe('unicode emoji detection', () => {
  it('finds every unicode emoji in a text, without duplicates', () => {
    assert.deepEqual([...findEmojis('hi \u{1F600} and \u{1F44D}\u{1F3FB} \u{1F600}')], ['\u{1F600}', '\u{1F44D}\u{1F3FB}']);
    assert.equal(findEmojis('no emoji here').size, 0);
    assert.equal(emojiRegex.global, true);
  });
});

describe('CommonJS build', () => {
  it('bundles regex-combined-emojis instead of requiring the ESM-only package', () => {
    const source = readFileSync(new URL('./dist/index.cjs', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /require\(['"]regex-combined-emojis/);
  });
});
