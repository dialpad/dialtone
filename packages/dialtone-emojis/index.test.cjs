'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { emojis, importEmojiKeywords, emojisGrouped, emojisIndexed } = require('./dist/index.cjs');

describe('dialtone-emojis', () => {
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

  it('keeps search keywords out of the core entries', () => {
    for (const [code, emoji] of Object.entries(emojis)) {
      assert.equal(emoji.keywords, undefined, `${code} has keywords`);
    }
  });

  it('loads the keywords of emoji_strategy.json for every emoji', async () => {
    const strategy = require('emoji-toolkit/emoji_strategy.json');
    const keywords = await importEmojiKeywords();
    assert.deepEqual(Object.keys(keywords), Object.keys(emojis));
    for (const [code, strategyEntry] of Object.entries(strategy)) {
      assert.deepEqual(keywords[code], strategyEntry.keywords ?? [], code);
    }
  });

  it('gives the same data from the ESM and CommonJS builds', async () => {
    const esm = await import('./dist/index.js');
    assert.deepEqual(esm.emojis, emojis);
    assert.deepEqual(await esm.importEmojiKeywords(), await importEmojiKeywords());
    assert.deepEqual(esm.emojisGrouped, emojisGrouped);
  });

  describe('deprecated exports', () => {
    it('keeps the former lists by category and skin tone', () => {
      assert.equal(Object.keys(emojisGrouped).length, 23);
      assert.deepEqual(emojisGrouped.PeopleDefault, require('./src/people-default.json'));
    });

    it('indexes the former lists by unicode_character', () => {
      for (const [code, emoji] of Object.entries(emojisIndexed)) {
        assert.equal(emoji.unicode_character, code);
      }
    });
  });
});
