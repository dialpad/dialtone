import fs from 'fs';
import keywordsJson from './keywords.json' with { type: 'json' };

// stores the documentation data for all tokens. This is output to file.
const docTokens = {};

// Recurse through style dictionary object and pick out
// bottom level token values.
// eslint-disable-next-line complexity
export function buildDocs (platformName, theme, currentObj) {
  // tokens marked as "source" should not be output.
  if (currentObj === null || typeof currentObj !== 'object' || currentObj.isSource === false) {
    return null;
  }

  if (!docTokens[theme]) docTokens[theme] = {};
  const tokenName = currentObj.name;
  const tokenValue = currentObj.value;
  const tokenDescription = currentObj?.description;
  const tokenPath = currentObj?.path;
  const isCompositionToken = currentObj?.isCompositionToken ?? undefined;
  const tokenDeprecated = currentObj?.$deprecated ?? currentObj?.deprecated ?? undefined;
  const tokenDeprecation = currentObj?.$extensions?.dt?.deprecation;

  if (tokenValue !== undefined && tokenValue !== null && tokenPath) {
    const tokenKey = tokenPath.join('/');

    docTokens[theme][tokenKey] = {
      ...docTokens[theme][tokenKey],
      [platformName]: {
        name: formatTokenName(platformName, tokenName),
        value: tokenValue,
        description: tokenDescription,
        keywords: getTokenKeywords(keywordsJson, tokenPath),
        isCompositionToken,
        deprecated: tokenDeprecated,
        // Replacements are CSS names, so only the CSS entry carries them.
        ...(platformName === 'css/variables' && tokenDeprecation && cssDeprecation(tokenDeprecation)),
      },
    };
    return null;
  }

  for (const key in currentObj) {
    if (!Object.prototype.hasOwnProperty.call(currentObj, key)) { continue; }
    buildDocs(platformName, theme, currentObj[key]);
  }
}

/**
 * Gets the keywords from the keywords.json file
 * for the token category / subcategory
 * @param {Object} obj Object with the token information
 * @param {Array} tokenPath The path that has first the category, then the subcategory (optional), then the name
 * @param {Array} keywords Array with the keywords. Is completed by recursively looping through obj
 * @returns {Array|undefined} Array with the keywords, or undefined if there are none
 */
function getTokenKeywords (obj, tokenPath, keywords = []) {
  if (tokenPath.length === 0 || !obj) return;
  const currentCategory = tokenPath[0];
  if (currentCategory && obj[currentCategory] && obj[currentCategory].keywords) {
    keywords.push(...obj[currentCategory].keywords);
  }
  tokenPath.shift();
  getTokenKeywords(obj[currentCategory], tokenPath, keywords);
  return keywords.length > 0 ? keywords : undefined;
}

// The source record ($extensions.dt.deprecation) with each replacement token path as
// its CSS custom property name.
function cssDeprecation ({ migration, replacements }) {
  return {
    migration,
    replacements: replacements.map(entry => ({ ...entry, token: entry.token && `--dt-${entry.token.replaceAll('.', '-')}` })),
  };
}

function formatTokenName (platformName, tokenName) {
  if (platformName === 'css/variables') {
    return `var(--${tokenName})`;
  }
  return tokenName;
}

// Platform builds finish in a nondeterministic order, so the platform keys inside each
// token are written alphabetically. Theme and token keys already follow a stable order
// and are left as they are.
function withSortedPlatforms (themes) {
  return Object.fromEntries(Object.entries(themes).map(([theme, tokens]) => [
    theme,
    Object.fromEntries(Object.entries(tokens).map(([tokenKey, platforms]) => [
      tokenKey,
      Object.fromEntries(Object.entries(platforms).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
    ])),
  ]));
}

export function writeDocs () {
  const DOC_OUTPUT_PATH = './dist/doc.json';
  fs.writeFile(DOC_OUTPUT_PATH, JSON.stringify(withSortedPlatforms(docTokens), null, 2), err => {
    if (err) {
      throw err;
    }
    console.info(`Token documentation data written to ${DOC_OUTPUT_PATH}`);
  });
}
