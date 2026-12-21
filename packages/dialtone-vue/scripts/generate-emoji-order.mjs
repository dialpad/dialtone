/**
 * Generates components/EmojiPicker/Data/EmojiOrder.js from the installed emoji-toolkit.
 *
 * Run it from the repository root after upgrading emoji-toolkit:
 *   node packages/dialtone-vue/scripts/generate-emoji-order.mjs
 *
 * components/EmojiPicker/Data/EmojiOrder.test.js regenerates the file in memory and fails
 * when the committed file no longer matches the installed emoji-toolkit.
 *
 * The picker's lists follow these rules (see components/EmojiPicker/README.md):
 * - each category lists, in emoji_strategy.json's key order, the emoji whose shortname has no `_toneN`;
 * - emoji with two different skin tones (`_toneN_toneM`) aren't shown;
 * - with a skin tone, an emoji with a variant in that tone is replaced by it; the picker finds the
 *   variant by codepoint (see EmojiSkinTones.js).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const ANY_TONE = /_tone[1-5]/;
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
 * Builds the picker's display order from emoji_strategy.json.
 * @param {Object} emojiData - emoji_strategy.json
 * @returns {Object<String, String[]>} The keys of each category without a skin tone, in display order
 */
export function buildEmojiOrder (emojiData) {
  // Object.keys gives the order the picker has always shown: keys that are integers ("2620") first,
  // in numeric order, then the others in the file's order.
  const allKeys = Object.keys(emojiData);
  const order = {};

  CATEGORIES.forEach(([category, name]) => {
    order[name] = allKeys.filter((key) => {
      const { shortname } = emojiData[key];
      return emojiData[key].category === category && !ANY_TONE.test(shortname);
    });
  });

  return order;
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
  const order = buildEmojiOrder(emojiData);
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
`;
}

if (process.argv[1] && resolve(process.argv[1]) === SCRIPT_PATH) {
  writeFileSync(OUTPUT_PATH, renderEmojiOrderModule(readInstalledToolkit()));
  console.info(`Wrote ${OUTPUT_PATH}`);
}
