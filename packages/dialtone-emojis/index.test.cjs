'use strict';

/**
 * Checks that both entry points rebuild exactly the data in the full `src/*.json` lists.
 * Run: node --test packages/dialtone-emojis/index.test.cjs
 */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { registerHooks } = require('node:module');
const path = require('node:path');
const { before, describe, it } = require('node:test');
const { pathToFileURL } = require('node:url');

// index.js imports JSON without import attributes, as bundlers allow. Node requires `type: 'json'`
// for ESM JSON imports, so add it here, for this test only. `require()` is unaffected.
registerHooks({
  resolve (specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    const isEsmJsonImport = result.url.endsWith('.json') && context.conditions?.includes('import');
    return isEsmJsonImport ? { ...result, importAttributes: { ...context.importAttributes, type: 'json' } } : result;
  },
});

const SRC_DIR = path.join(__dirname, 'src');

const TONE_CATEGORIES = { Activity: 'activity', Objects: 'objects', People: 'people' };
const TONES = {
  Default: 'default',
  Light: 'light',
  MediumLight: 'medium-light',
  Medium: 'medium',
  MediumDark: 'medium-dark',
  Dark: 'dark',
};

const toneFiles = (category) => Object.entries(TONES)
  .map(([tone, suffix]) => [`${category}${tone}`, `${TONE_CATEGORIES[category]}-${suffix}.json`]);

// Every emojisGrouped key and the full source file it must equal, in export order.
const EXPECTED_FILES = Object.fromEntries([
  ...toneFiles('Activity'),
  ['Flags', 'flags.json'],
  ['Food', 'food.json'],
  ['Nature', 'nature.json'],
  ...toneFiles('Objects'),
  ...toneFiles('People'),
  ['Symbols', 'symbols.json'],
  ['Travel', 'travel.json'],
]);

const readSource = (file) => JSON.parse(readFileSync(path.join(SRC_DIR, file), 'utf8'));

// The pre-DLT-3488 index, built eagerly from the full source files.
function buildEagerIndex () {
  return Object.values(EXPECTED_FILES)
    .flatMap(readSource)
    .reduce((accumulator, item) => {
      accumulator[item.unicode_character] = item;
      return accumulator;
    }, {});
}

const cjs = require('./index.cjs');
let esm;

before(async () => {
  esm = await import(pathToFileURL(path.join(__dirname, 'index.js')).href);
});

const ENTRY_POINTS = [['index.cjs', () => cjs], ['index.js', () => esm]];

describe('entry point sources', () => {
  const FULL_TONE_FILE = /\.\/src\/(activity|objects|people)-(light|medium-light|medium|medium-dark|dark)\.json/;

  for (const [name] of ENTRY_POINTS) {
    it(`${name} does not import the full skin-tone lists`, () => {
      const source = readFileSync(path.join(__dirname, name), 'utf8');
      assert.doesNotMatch(source, FULL_TONE_FILE, `${name} imports ${source.match(FULL_TONE_FILE)?.[0]}`);
    });
  }
});

for (const [name, load] of ENTRY_POINTS) {
  describe(`${name} emojisGrouped`, () => {
    it('exports the same 23 keys in order', () => {
      assert.deepEqual(Object.keys(load().emojisGrouped), Object.keys(EXPECTED_FILES));
    });

    for (const [key, file] of Object.entries(EXPECTED_FILES)) {
      it(`${key} equals src/${file}, order included`, () => {
        const actual = load().emojisGrouped[key];
        const expected = readSource(file);

        assert.deepStrictEqual(actual, expected);
        // Also catches a difference in key order inside an entry.
        assert.equal(JSON.stringify(actual), JSON.stringify(expected));
      });
    }
  });

  describe(`${name} emojisIndexed`, () => {
    it('equals an index built eagerly from the full source files', () => {
      const { emojisIndexed } = load();
      const expected = buildEagerIndex();

      assert.deepStrictEqual(emojisIndexed, expected);
      assert.deepStrictEqual({ ...emojisIndexed }, expected);
      assert.deepEqual(Object.keys(emojisIndexed), Object.keys(expected));
      assert.equal(JSON.stringify(emojisIndexed), JSON.stringify(expected));
    });

    it('can be cloned with structuredClone', () => {
      const { emojisIndexed } = load();

      assert.deepStrictEqual(structuredClone(emojisIndexed), buildEagerIndex());
    });

    it('supports lookups by unicode character', () => {
      const { emojisIndexed } = load();

      assert.equal(emojisIndexed['1f44d-1f3fc'].shortname, ':thumbsup_tone2:');
      assert.equal(emojisIndexed['2620'].name, 'skull and crossbones');
      assert.equal('1f1fa-1f1f8' in emojisIndexed, true);
      assert.equal('not-an-emoji' in emojisIndexed, false);
      assert.equal(emojisIndexed['not-an-emoji'], undefined);
    });
  });
}

describe('ESM and CJS entry points', () => {
  it('export the same names', () => {
    assert.deepEqual(Object.keys(esm).sort(), Object.keys(cjs).sort());
  });

  it('export the same values', () => {
    assert.deepStrictEqual(esm.emojisGrouped, cjs.emojisGrouped);
    assert.deepStrictEqual({ ...esm.emojisIndexed }, { ...cjs.emojisIndexed });
  });
});
