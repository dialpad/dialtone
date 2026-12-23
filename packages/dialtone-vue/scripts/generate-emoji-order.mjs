/**
 * Generates components/EmojiPicker/Data/EmojiOrder.js from the installed emoji-toolkit.
 *
 * Run it from the repository root after upgrading emoji-toolkit:
 *   node packages/dialtone-vue/scripts/generate-emoji-order.mjs
 *
 * components/EmojiPicker/Data/EmojiOrder.test.js regenerates the file in memory and fails
 * when the committed file no longer matches the installed emoji-toolkit.
 *
 * The picker's lists are those its old data package, @dialpad/dialtone-emojis, was built with
 * (see components/EmojiPicker/README.md):
 * - each category lists, in emoji_strategy.json's key order, the emoji whose shortname has no `_toneN`;
 * - emoji with two different skin tones (`_toneN_toneM`) aren't shown;
 * - with a skin tone, an emoji whose shortname ends in that tone (`_tone1` for light) replaces
 *   the emoji whose shortname is its own without the tone.
 * The last rule compares shortnames, not codepoints, so a few emoji don't follow the codepoints:
 * the generator lists them as exceptions, and checks that the codepoint lookup the picker uses,
 * plus the exceptions, gives every list exactly.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIN_TONE_CODEPOINTS, skinToneKeys, findSkinToneVariant } from '../components/EmojiPicker/Data/EmojiSkinTones.js';
import { EMOJI_PICKER_SKIN_TONE_MODIFIERS as TONES } from '../components/EmojiPicker/EmojiPickerConstants.js';

// Paths, not URL objects: the vitest suite runs in jsdom, whose URL node's file APIs don't accept.
const SCRIPT_PATH = fileURLToPath(import.meta.url);

export const OUTPUT_PATH = join(dirname(SCRIPT_PATH), '../components/EmojiPicker/Data/EmojiOrder.js');

/**
 * The picker's categories, in display order: the toolkit's category and the picker's name for it.
 */
const CATEGORIES = [
  ['people', 'People'],
  ['nature', 'Nature'],
  ['food', 'Food'],
  ['activity', 'Activity'],
  ['travel', 'Travel'],
  ['objects', 'Objects'],
  ['symbols', 'Symbols'],
  ['flags', 'Flags'],
];

/**
 * The shortname suffix of each skin tone.
 */
const SHORTNAME_TONES = {
  [TONES.LIGHT]: '_tone1',
  [TONES.MEDIUM_LIGHT]: '_tone2',
  [TONES.MEDIUM]: '_tone3',
  [TONES.MEDIUM_DARK]: '_tone4',
  [TONES.DARK]: '_tone5',
};

const ANY_TONE = /_tone[1-5]/;
const TWO_TONES = /_tone[1-5]_tone[1-5]/;
const LINE_WIDTH = 100;

/**
 * Reads the installed emoji-toolkit's emoji_strategy.json and version.
 * @returns {{ emojiData: Object, version: String }}
 */
export function readInstalledToolkit () {
  const require = createRequire(SCRIPT_PATH);
  const readJson = (path) => JSON.parse(readFileSync(require.resolve(path), 'utf8'));

  return {
    emojiData: readJson('emoji-toolkit/emoji_strategy.json'),
    version: readJson('emoji-toolkit/package.json').version,
  };
}

/**
 * A category's list with a skin tone, by the shortname rule the old package was built with.
 */
function shortnameToneList (emojiData, keys, suffix) {
  const replaced = new Set(keys
    .filter(key => emojiData[key].shortname.includes(suffix))
    .map(key => emojiData[key].shortname.replace(suffix, '')));

  return keys.filter((key) => {
    const { shortname } = emojiData[key];

    if (shortname.includes(suffix)) return true;
    return !ANY_TONE.test(shortname) && !replaced.has(shortname);
  });
}

/**
 * Adds the exceptions one category needs in one skin tone, or throws if it needs one the picker can't express.
 */
function collectExceptions (emojiData, order, expected, codepoint, exceptions) {
  const shown = new Set(expected);

  order.forEach((key) => {
    const variant = findSkinToneVariant(emojiData, key, codepoint);
    const baseShown = shown.has(key);
    const variantShown = shown.has(variant);

    if (!baseShown && !variantShown) {
      exceptions.hides.add(key);
    } else if (baseShown && variantShown) {
      exceptions.keepsBase.add(key);
    } else if (variant && !variantShown) {
      throw new Error(`${key} is shown without its skin-toned variant ${variant}: EmojiSkinTones.js can't express that`);
    }
  });
}

/**
 * Builds the picker's display order from emoji_strategy.json.
 * @param {Object} emojiData - emoji_strategy.json
 * @returns {{ order: Object<String, String[]>, keepsBase: String[], hides: String[] }}
 */
export function buildEmojiOrder (emojiData) {
  // Object.keys gives the order the picker has always shown: keys that are integers ("2620") first,
  // in numeric order, then the others in the file's order.
  const allKeys = Object.keys(emojiData);
  const order = {};
  const expected = {};
  const exceptions = { keepsBase: new Set(), hides: new Set() };

  CATEGORIES.forEach(([category, name]) => {
    const keys = allKeys.filter((key) => {
      return emojiData[key].category === category && !TWO_TONES.test(emojiData[key].shortname);
    });

    order[name] = keys.filter(key => !ANY_TONE.test(emojiData[key].shortname));
    expected[name] = {};

    Object.entries(SHORTNAME_TONES).forEach(([tone, suffix]) => {
      expected[name][tone] = shortnameToneList(emojiData, keys, suffix);
      collectExceptions(emojiData, order[name], expected[name][tone], SKIN_TONE_CODEPOINTS[tone], exceptions);
    });
  });

  // The codepoint lookup plus the exceptions must give every list exactly.
  CATEGORIES.forEach(([, name]) => {
    Object.keys(SHORTNAME_TONES).forEach((tone) => {
      const actual = skinToneKeys(order[name], emojiData, SKIN_TONE_CODEPOINTS[tone], exceptions);

      if (actual.join() !== expected[name][tone].join()) {
        throw new Error(`The codepoint lookup doesn't give ${name} in the ${tone} skin tone: update EmojiSkinTones.js`);
      }
    });
  });

  return {
    order,
    keepsBase: [...exceptions.keepsBase],
    hides: [...exceptions.hides],
  };
}

/**
 * Formats keys as array items, wrapped at LINE_WIDTH.
 */
function formatKeys (keys, indent) {
  const lines = [];
  let line = '';

  keys.forEach((key) => {
    const item = `'${key}',`;

    if (line && indent.length + line.length + 1 + item.length > LINE_WIDTH) {
      lines.push(indent + line);
      line = '';
    }
    line = line ? `${line} ${item}` : item;
  });

  if (line) lines.push(indent + line);
  return lines.join('\n');
}

/**
 * Renders EmojiOrder.js.
 * @param {{ emojiData: Object, version: String }} toolkit
 * @returns {String} The module's source
 */
export function renderEmojiOrderModule ({ emojiData, version }) {
  const { order, keepsBase, hides } = buildEmojiOrder(emojiData);
  const categories = Object.entries(order)
    .map(([name, keys]) => `  ${name}: [\n${formatKeys(keys, '    ')}\n  ],`)
    .join('\n');

  return `// Generated from emoji-toolkit ${version} by scripts/generate-emoji-order.mjs. Don't edit it by hand.
// To regenerate it, for example after upgrading emoji-toolkit, run from the repository root:
//   node packages/dialtone-vue/scripts/generate-emoji-order.mjs
// EmojiOrder.test.js fails when this file doesn't match the installed emoji-toolkit.

/**
 * The emoji_strategy.json key of each emoji the picker shows, by category, in display order.
 * Skin-toned variants aren't listed: the picker finds them by codepoint (see EmojiSkinTones.js).
 */
export const EMOJI_ORDER = {
${categories}
};

/**
 * With a skin tone, these are shown untoned, followed by their skin-toned variant.
 * Their variant's shortname isn't theirs plus a tone, so the picker has always shown both.
 */
export const SKIN_TONE_KEEPS_BASE = [
${formatKeys(keepsBase, '  ')}
];

/**
 * With a skin tone, these aren't shown.
 * Their shortname is another emoji's skin-toned shortname without the tone, so the picker has always hidden them.
 */
export const SKIN_TONE_HIDES = [
${formatKeys(hides, '  ')}
];
`;
}

if (process.argv[1] && resolve(process.argv[1]) === SCRIPT_PATH) {
  writeFileSync(OUTPUT_PATH, renderEmojiOrderModule(readInstalledToolkit()));
  console.info(`Wrote ${OUTPUT_PATH}`);
}
