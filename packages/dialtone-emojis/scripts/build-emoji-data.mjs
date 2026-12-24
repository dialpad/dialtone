/**
 * Builds the package's emoji data from emoji-toolkit, the source of truth, which has two files:
 * - emoji_strategy.json: each emoji's name, shortname, keywords and unicode output;
 * - emoji.json: the same emoji with how the toolkit groups and orders them: `category`, `order`, `display`
 *   (0 for the emoji it doesn't offer on their own) and `diversity_children` (the skin-toned variants of an emoji,
 *   each with its own `diversity`).
 */

/**
 * The picker's categories, in display order: the toolkit's category and the name the data uses for it.
 * The toolkit's regional and modifier sets aren't categories to pick from.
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
 * The skin tone modifiers, in the order `skinToneVariants` lists the variants: light, medium light, medium,
 * medium dark and dark.
 */
export const SKIN_TONE_MODIFIERS = ['1f3fb', '1f3fc', '1f3fd', '1f3fe', '1f3ff'];

/**
 * The skin-toned variant of an emoji in one skin tone: the child of the emoji whose modifiers are all that tone.
 * An emoji of two people has a child for every pair of tones; this is the one with the same tone for both.
 */
function findVariant (toolkitEmojis, code, modifier) {
  const variants = toolkitEmojis[code].diversity_children.filter((child) => {
    const modifiers = child.split('-').filter(codepoint => SKIN_TONE_MODIFIERS.includes(codepoint));
    return modifiers.length > 0 && modifiers.every(codepoint => codepoint === modifier);
  });

  if (variants.length !== 1) {
    throw new Error(`${code} has ${variants.length} variants in the skin tone ${modifier}, expected 1`);
  }

  return variants[0];
}

/**
 * @param {Object} strategy - emoji_strategy.json
 * @param {Object} toolkitEmojis - emoji.json
 * @returns {{
 *   emojis: Object<String, Object>,
 *   emojiOrder: Object<String, String[]>,
 *   skinToneVariants: Object<String, String[]>
 * }} Every emoji by code; the codes of each category in display order, without skin-toned variants; and the codes
 *   of the variants in each skin tone of the emoji that have them
 */
export function buildEmojiData (strategy, toolkitEmojis) {
  const shown = Object.keys(toolkitEmojis)
    .filter(code => toolkitEmojis[code].display && !toolkitEmojis[code].diversity);
  const emojiOrder = {};
  const skinToneVariants = {};

  CATEGORIES.forEach(([category, name]) => {
    emojiOrder[name] = shown
      .filter(code => toolkitEmojis[code].category === category)
      .sort((a, b) => toolkitEmojis[a].order - toolkitEmojis[b].order);

    emojiOrder[name].forEach((code) => {
      if (toolkitEmojis[code].diversity_children?.length) {
        skinToneVariants[code] = SKIN_TONE_MODIFIERS.map(modifier => findVariant(toolkitEmojis, code, modifier));
      }
    });
  });

  [...Object.values(emojiOrder).flat(), ...Object.values(skinToneVariants).flat()].forEach((code) => {
    if (!(code in strategy)) {
      throw new Error(`${code} is in emoji.json's order or variants, but not in emoji_strategy.json`);
    }
  });

  return { emojis: strategy, emojiOrder, skinToneVariants };
}
