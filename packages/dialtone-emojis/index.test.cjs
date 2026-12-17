'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { emojis, getEmojiGroups, importEmojiKeywords, emojisGrouped, emojisIndexed } = require('./dist/index.cjs');

const emojiGroups = getEmojiGroups();

describe('dialtone-emojis', () => {
  it('has a core entry for every emoji code of every group', () => {
    for (const [group, codes] of Object.entries(emojiGroups)) {
      for (const code of codes) {
        assert.ok(emojis[code], `${group}: ${code} is not in emojis`);
      }
    }
  });

  it('restores the fields left out of the generated data', () => {
    assert.deepEqual(emojis['1f600'].shortname_alternates, [':grinning_face:']);
    assert.equal(emojis['1f600'].unicode_output, '1f600');
    for (const [code, emoji] of Object.entries(emojis)) {
      assert.ok(Array.isArray(emoji.shortname_alternates), `${code} has no shortname_alternates`);
      assert.equal(typeof emoji.unicode_output, 'string', `${code} has no unicode_output`);
    }
  });

  it('matches emoji_strategy.json apart from the keywords', () => {
    const strategy = require('emoji-toolkit/emoji_strategy.json');
    assert.deepEqual(Object.keys(emojis), Object.keys(strategy));
    for (const [code, strategyEntry] of Object.entries(strategy)) {
      const entry = { ...strategyEntry };
      delete entry.keywords;
      assert.deepEqual(emojis[code], entry, code);
    }
  });

  it('builds the same groups from the ESM and CommonJS modules', async () => {
    const { getEmojiGroups: getEsmGroups } = await import('./dist/index.js');
    assert.deepEqual(getEsmGroups(), emojiGroups);
  });

  it('keeps search keywords out of the core entries', () => {
    for (const [code, emoji] of Object.entries(emojis)) {
      assert.equal(emoji.keywords, undefined, `${code} has keywords`);
    }
  });

  it('loads keywords for exactly the emojis in the core data', async () => {
    const keywords = await importEmojiKeywords();
    assert.deepEqual(Object.keys(keywords), Object.keys(emojis));
    assert.ok(Object.values(keywords).every(Array.isArray));
  });

  it('has a group per category and skin tone, with each code once', () => {
    assert.equal(Object.keys(emojiGroups).length, 23);
    for (const [group, codes] of Object.entries(emojiGroups)) {
      assert.equal(new Set(codes).size, codes.length, `${group} lists a code twice`);
    }
  });

  it('shows the same emojis in every skin tone of a category, toned where a variant exists', () => {
    for (const category of ['People', 'Activity', 'Objects']) {
      for (const tone of ['Light', 'MediumLight', 'Medium', 'MediumDark', 'Dark']) {
        assert.equal(emojiGroups[category + tone].length, emojiGroups[`${category}Default`].length);
      }
    }
    assert.ok(emojiGroups.PeopleDefault.includes('1f44b'));
    assert.ok(emojiGroups.PeopleMedium.includes('1f44b-1f3fd'));
    assert.ok(!emojiGroups.PeopleMedium.includes('1f44b'));
  });

  describe('deprecated exports', () => {
    it('builds one entry per group code, with keywords and unicode_character', () => {
      for (const [group, codes] of Object.entries(emojiGroups)) {
        assert.deepEqual(emojisGrouped[group].map((emoji) => emoji.unicode_character), codes);
      }
      assert.ok(Array.isArray(emojisGrouped.PeopleDefault[0].keywords));
    });

    it('indexes the grouped emojis by unicode_character', () => {
      for (const [code, emoji] of Object.entries(emojisIndexed)) {
        assert.equal(emoji.unicode_character, code);
      }
    });
  });
});
