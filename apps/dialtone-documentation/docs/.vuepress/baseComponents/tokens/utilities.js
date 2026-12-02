import tokensJson from '@dialpad/dialtone-tokens/dist/doc.json';
import { CATEGORY_MAP, SUBCATEGORY_MAP, FORMAT_MAP, MODES, THEMES, getTokensStructure } from './constants';

/**
  Process the file tokensJson and fill processedTokens with the data we want to show.
  This data contains the tokens names, values, description, exampleValue,
  exampleName for the tokens in every format, theme and category, respecting the
  structure defined in constants/getTokensStructure
* @param { object } structure Structure where to add the tokens
*/
export const addTokensToStructure = (structure) => {
  Object.keys(FORMAT_MAP).forEach(format => {
    structure[format] = {};
    for (const mode of MODES) {
      const baseThemeKey = `base-${mode.value}`;

      for (const theme of THEMES) {
        const themeKey = `${theme.value}-${mode.value}`;
        structure[format][themeKey] = getTokensStructure();

        const combined = { ...tokensJson[baseThemeKey], ...tokensJson[themeKey] };

        // merge base and semantic tokens into one object per theme
        Object.entries(combined).forEach((token) => {
          addTokensToCategories(token, format, structure[format][themeKey]);
        });

        // Sort text style tokens: text first, then typography, each by type then size
        structure[format][themeKey].typography['text style']._children.sort(sortFontStyleTokens);
      }
    }
  });
};

/**
 * split a composition token into an array based on a slash or a css var() function
 */
const splitCompositionTokenIntoArray = (value) => {
  const regex = /var\([^)]+\)|\//g;
  const matches = value.match(regex);
  if (matches) {
    return matches;
  }
  return value;
};

/**
 * Sort text style tokens: text tokens first, then typography tokens,
 * each sorted by type (headline, body, label, code, etc.) then by size (3xl -> xs)
 */
const TYPE_ORDER = ['headline', 'body', 'label', 'code', 'helper', 'button', 'inputs'];
const SIZE_ORDER = ['3xl', '2xl', 'xl', 'lg', 'md', 'sm', 'xs'];

const sortFontStyleTokens = (a, b) => {
  const aName = a.name || a.exampleName || '';
  const bName = b.name || b.exampleName || '';

  // Text tokens before typography tokens
  const aIsText = aName.includes('--dt-text');
  const bIsText = bName.includes('--dt-text');
  if (aIsText !== bIsText) return aIsText ? -1 : 1;

  // Sort by type
  const aType = TYPE_ORDER.findIndex(t => aName.includes(t));
  const bType = TYPE_ORDER.findIndex(t => bName.includes(t));
  if (aType !== bType) return aType - bType;

  // Sort by size
  const aSize = SIZE_ORDER.findIndex(s => aName.includes(`-${s})`));
  const bSize = SIZE_ORDER.findIndex(s => bName.includes(`-${s})`));
  return aSize - bSize;
};

/**
 * One line per context from a deprecated token's CSS replacements: the token to use,
 * marked ≈ with the value change and "manual" when the migration won't make it, or the gap.
 * @param {object[]} replacements  the css/variables entry's replacements
 * @returns {string[]}
 */
export const useInsteadLines = (replacements) => replacements.map((entry) => {
  const { context, token, note, automated, valueChange } = entry;
  const label = context === 'any' ? 'Use instead' : `Use instead for ${context}`;
  if (token === null) return `${label}: no token (${note})`;
  const notes = [automated === true ? '' : 'manual', valueChange ? `≈ ${valueChange}` : ''].filter(Boolean);
  return `${label}: ${token}${notes.length ? ` (${notes.join('; ')})` : ''}`;
});

// eslint-disable-next-line complexity
const addTokensToCategories = (token, format, structure) => {
  const [key, value] = token;
  if (!value[FORMAT_MAP[format]] || !value[FORMAT_MAP.CSS] || isBaseToken(key)) return;

  const { name, value: tokenValue, description, keywords, isCompositionToken, deprecated } = value[FORMAT_MAP[format]];
  const { value: exampleValue, name: exampleName, replacements } = value[FORMAT_MAP.CSS];
  const displayToken = { exampleValue, exampleName, name, tokenValue, description, keywords, deprecated };

  // Replacements are CSS names, so only the CSS view shows them; native views show the badge.
  if (format === 'CSS' && replacements) displayToken.useInstead = useInsteadLines(replacements);

  if (isCompositionToken) {
    displayToken.tokenValue = splitCompositionTokenIntoArray(tokenValue);
  }

  const splitKeys = key.split('/');

  // COLOR
  if (key.startsWith('color') && SUBCATEGORY_MAP.color.includes(splitKeys[1])) {
    addTokenToSubcategory(displayToken, 'color', SUBCATEGORY_MAP.color.find(sub => sub === splitKeys[1]), structure);
    return;
  }

  if (key.startsWith('color/brand') || key.startsWith('color/gradient')) {
    structure.color.theme._children.push(displayToken);
    return;
  }

  if (key.startsWith('opacity')) {
    structure.color.opacity._children.push(displayToken);
    return;
  }

  if ((CATEGORY_MAP.component.includes(splitKeys[0]) && (splitKeys[1] === 'color')) ||
    (CATEGORY_MAP.component.includes(splitKeys[1]) && splitKeys[0] === 'shell')) {
    structure.color.components._children.push(displayToken);
    return;
  }

  if (key.startsWith('color/chart')) {
    structure.color.chart._children.push(displayToken);
    return;
  }

  if (key.startsWith('color')) {
    structure.color.base._children.push(displayToken);
    return;
  }

  // TYPOGRAPHY
  if (key.startsWith('typography')) {
    structure.typography['text style']._children.push({ ...displayToken, hidden: !isCompositionToken });
    return;
  }

  if (key.startsWith('font') && SUBCATEGORY_MAP.font.includes(splitKeys[1])) {
    const displaySubcategory = `font ${SUBCATEGORY_MAP.font.find(sub => sub === splitKeys[1])}`;
    addTokenToSubcategory(displayToken, 'typography', displaySubcategory, structure);
    return;
  }

  if (key.startsWith('font/text-case')) {
    structure.typography.textcase._children.push(displayToken);
    return;
  }

  if (key.startsWith('font/lineHeight')) {
    structure.typography['line height']._children.push(displayToken);
    return;
  }

  if (CATEGORY_MAP.component.includes(splitKeys[0]) &&
    (splitKeys[1] === 'font' || splitKeys[1] === 'lineHeight')) {
    structure.typography.components._children.push(displayToken);
    return;
  }

  // TEXT (display alongside typography in Font Style)
  if (key.startsWith('text')) {
    structure.typography['text style']._children.push({ ...displayToken, hidden: !isCompositionToken });
    return;
  }

  // SHADOW
  if (key.startsWith('shadow')) {
    structure.shadow._children.push({ ...displayToken, hidden: !isCompositionToken });
    return;
  }

  // SPACING (0-64px)
  if (key.startsWith('spacing') && key.endsWith('negative')) {
    structure.spacing.negative._children.push(displayToken);
    return;
  }

  if (key.startsWith('spacing')) {
    structure.spacing.base._children.push(displayToken);
    return;
  }

  // LAYOUT (64px+)
  if (key.startsWith('layout') && key.endsWith('negative')) {
    structure.layout.negative._children.push(displayToken);
    return;
  }

  if (key.startsWith('layout') && key.endsWith('percent')) {
    structure.layout.percentage._children.push(displayToken);
    return;
  }

  if (key.startsWith('layout')) {
    structure.layout.base._children.push(displayToken);
    return;
  }

  // SIZE (radius, border, and component-specific only)
  if (key.startsWith('size/radius')) {
    structure.size.radius._children.push(displayToken);
    return;
  }

  if (key.startsWith('size/border')) {
    structure.size.border._children.push(displayToken);
    return;
  }

  if (CATEGORY_MAP.component.includes(splitKeys[0]) && splitKeys[1] === 'size') {
    if (splitKeys[2] === 'border') {
      structure.size.components._children.push({ ...displayToken, hidden: true });
    } else {
      structure.size.components._children.push(displayToken);
    }
    return;
  }

  // Numeric size and space tokens (deprecated, replaced by spacing, layout, border and
  // radius tokens) are listed last in Size, so they stay findable.
  if (/^size\/\d/.test(key) || key.startsWith('space/')) {
    structure.size.deprecated._children.push(displayToken);
  }
};

const addTokenToSubcategory = (token, category, subcategory, structure) => {
  structure[category][subcategory]._children.push(token);
};

const isBaseToken = (name) => name.endsWith('base') || name.endsWith('root');
