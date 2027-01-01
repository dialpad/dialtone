// ============================================================================
// UTILITY CLASSES SEARCH TOOL
// ============================================================================

import { applySmartFilterKeepingExact, sortExactFirst } from '../utils/filters.js';
import { components as bundledComponents } from '../data.js';
import type {
  Component,
  UtilityClassesData,
  ClassData,
  ValueObject,
  SearchResult,
  SearchPage
} from '../types.js';

/**
 * Build a set of all compound properties that exist in the data
 * This is called once when the server starts
 */
export function buildCompoundPropertiesSet(data: UtilityClassesData): Set<string> {
  const compoundProps = new Set<string>();

  for (const classData of Object.values(data)) {
    for (const valueObj of classData.values) {
      const prop = valueObj.prop?.toLowerCase();
      if (prop && prop.includes('-')) {
        // Store compound properties like "padding-right", "text-align", etc.
        compoundProps.add(prop);
      }
    }
  }

  return compoundProps;
}

/**
 * Extract keywords from a search query
 * Detects compound properties (padding-right) from adjacent words (padding right)
 */
export function extractKeywords(query: string, compoundProperties: Set<string>): { words: string[]; compoundProperties: string[] } {
  const normalized = query.toLowerCase();
  const words = normalized.split(/\s+/).filter(w => w.length > 0);

  // Convert px values to rem for Dialtone's 10px rem base
  const convertedWords = words.flatMap((word: string) => {
    if (word.endsWith('px')) {
      const px = parseFloat(word);
      const rem = `${px / 10}rem`;
      return [word, rem];
    }
    return [word];
  });

  // Detect compound properties from adjacent words
  const compoundProps = [];
  for (let i = 0; i < convertedWords.length - 1; i++) {
    const word1 = convertedWords[i];
    const word2 = convertedWords[i + 1];

    // Skip if either word is a number/value
    if (word1.match(/^\d/) || word2.match(/^\d/)) continue;
    if (word1.endsWith('px') || word1.endsWith('rem') || word1.endsWith('%')) continue;
    if (word2.endsWith('px') || word2.endsWith('rem') || word2.endsWith('%')) continue;

    // Check if these two words form a compound property in EITHER order
    // e.g., "padding right" could be "padding-right" OR "right-padding"
    const potential1 = `${word1}-${word2}`;
    const potential2 = `${word2}-${word1}`;

    if (compoundProperties.has(potential1)) {
      compoundProps.push(potential1);
    } else if (compoundProperties.has(potential2)) {
      compoundProps.push(potential2);
    }
  }

  return {
    words: convertedWords,
    compoundProperties: compoundProps
  };
}

/**
 * Check if a keyword is a pure value (not a property name)
 */
export function isValueKeyword(word: string): boolean {
  // Numeric values with units: 8px, 0.8rem, 50%, 1em
  if (word.match(/^\d+(\.\d+)?(px|rem|%|em)$/)) return true;
  // Hex colors: #1C1C1C, #fff
  if (word.match(/^#[0-9a-f]+$/i)) return true;
  // Numbers without units: 8, 16, 100
  if (word.match(/^\d+(\.\d+)?$/)) return true;
  return false;
}

/**
 * Helper: Check if a value matches a keyword
 */
export function valueMatchesKeyword(value: string, description: string | undefined, word: string): boolean {
  // For numeric values with units (8px, 0.8rem, 50%), use token-based matching
  if (word.match(/^\d+(\.\d+)?(px|rem|%|em)$/)) {
    const valueTokens = value.split(/\s+/);
    const descTokens = (description || '').split(/\s+/);
    return valueTokens.includes(word) || descTokens.includes(word);
  }
  // For other keywords, use word boundary matching
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordBoundaryRegex = new RegExp(`\\b${escapedWord}\\b`, 'i');
  return wordBoundaryRegex.test(value) || wordBoundaryRegex.test(description || '');
}

// Physical and logical directions coincide only in horizontal-tb/LTR.
// Keep this vocabulary bounded to padding/margin/inset recovery.
const DIRECTION_ALIASES = Object.entries({
  'block-start': 'top', 'block-end': 'bottom',
  'inline-start': 'left', 'inline-end': 'right',
});

const KEYWORD_VALUE = /^(?:auto|unset|inherit|initial|revert)\b/i;
const NEGATIVE_VALUE = /-negative\)/;
const TOKEN_STOP = /var\(--dt-/;
// Inside a grid track function a token sizes the layout; it is not the stop the class stands for.
const TRACK_FUNCTION = /\b(?:repeat|minmax)\(/;
const isTokenStop = (value: string) => TOKEN_STOP.test(value) && !TRACK_FUNCTION.test(value);
const VENDOR_PREFIX = /^-(?:webkit|moz|ms|o)-/;
// Logical side names (d-mis-100, d-pbe-50, d-iis-0): margin, padding or inset, block or inline, start or end.
const LOGICAL_SIDE_NAME = /^d-[mpi][bi][se]-/;
const LOGICAL_WORD = /\b(?:inline|block|start|end)\b/;
const SHELL_TOKEN = /var\(--dt-shell-/;

// Declaration signature -> class names, built once per catalog.
const classesBySignature = new WeakMap<UtilityClassesData, Map<string, string[]>>();
// Words that appear in declaration values but in no property name, built once per catalog.
const valueOnlyWordsByCatalog = new WeakMap<UtilityClassesData, Set<string>>();

/**
 * Whether a query word names a value (solid, default, a token name such as critical) and not a property. The
 * catalog decides, so no keyword list drifts. auto, unset and negative are left out: declarationRank handles them.
 */
function isCatalogValueWord(word: string, data: UtilityClassesData): boolean {
  if (KEYWORD_VALUE.test(word) || word === 'negative') return false;
  let valueOnly = valueOnlyWordsByCatalog.get(data);
  if (!valueOnly) {
    const propertyWords = new Set<string>();
    const valueWords = new Set<string>();
    for (const { values } of Object.values(data)) {
      for (const { prop, value } of values) {
        for (const part of (prop ?? '').toLowerCase().match(/[a-z]+/g) ?? []) propertyWords.add(part);
        for (const part of (value ?? '').toLowerCase().replace('!important', '').match(/[a-z]+/g) ?? []) valueWords.add(part);
      }
    }
    valueOnly = new Set([...valueWords].filter(part => !propertyWords.has(part)));
    valueOnlyWordsByCatalog.set(data, valueOnly);
  }
  return valueOnly.has(word);
}

/**
 * A physical side class (d-ml-100, d-l-0) shares its declarations with a logical twin (d-mis-100, d-iis-0), so the
 * twin is found in the catalog rather than from a list of physical prefixes. A literal like d-l50p has no twin.
 */
function isPhysicalSideTwin(name: string, data: UtilityClassesData): boolean {
  if (LOGICAL_SIDE_NAME.test(name)) return false;
  let index = classesBySignature.get(data);
  if (!index) {
    index = new Map();
    for (const [className, classData] of Object.entries(data)) {
      const signature = JSON.stringify(classData.values);
      index.set(signature, [...(index.get(signature) ?? []), className]);
    }
    classesBySignature.set(data, index);
  }
  return (index.get(JSON.stringify(data[name].values)) ?? []).some(twin => LOGICAL_SIDE_NAME.test(twin));
}

/**
 * Order among classes that all declare the queried property, so a plain answer surfaces before a long run of
 * resets and twins. 0 is best: a class that sets only that property, with a token stop, under its logical name.
 * Literal values (50%, calc()), keywords and negatives rank after token stops unless the query asks for them.
 * Returns 0 when the query names a value (8px, solid, default), since then the value decides the order.
 */
function declarationRank(name: string, classData: ClassData, normalized: string, words: string[], data: UtilityClassesData): number {
  if (words.some(word => isValueKeyword(word) || isCatalogValueWord(word, data))) return 0;
  // A vendor-prefixed declaration repeats the standard one (-webkit-margin-start beside margin-inline-start).
  const standard = classData.values.filter(value => !VENDOR_PREFIX.test(value.prop || ''));
  const declared = standard.length ? standard : classData.values;
  const properties = new Set(declared.map(value => value.prop));
  const negative = declared.some(value => NEGATIVE_VALUE.test(value.value || ''));
  const keyword = declared.every(value => KEYWORD_VALUE.test(value.value || ''));
  const noStop = keyword
    ? !words.some(word => KEYWORD_VALUE.test(word))
    : negative ? !words.includes('negative') : !declared.every(value => isTokenStop(value.value || ''));
  const physical = LOGICAL_WORD.test(normalized) && isPhysicalSideTwin(name, data);
  return (properties.size > 1 ? 4 : 0) + (noStop ? 2 : 0) + (physical ? 1 : 0);
}

/** Show each physical class under its logical name, once, where it first ranks. The class the query names stays. */
function withLogicalNames(results: SearchResult[], data: UtilityClassesData, exactName: string): SearchResult[] {
  const rows = new Map<string, SearchResult>();
  for (const result of results) {
    const twin = result.metadata?.category === 'logical-naming' && result.name.toLowerCase() !== exactName
      ? result.metadata.alternatives?.[0] : undefined;
    const name = twin && data[twin] ? twin : result.name;
    if (rows.has(name)) continue;
    rows.set(name, name === result.name
      ? result
      : { ...result, name, details: { properties: data[name].values }, metadata: data[name].metadata || null });
  }
  return [...rows.values()];
}

/** A property name and, for a padding, margin or inset side, its physical and logical names. */
function propertyTexts(prop: string): string[] {
  const texts = [prop];
  if (/^(padding|margin|inset)-/.test(prop)) {
    for (const [logical, physical] of DIRECTION_ALIASES) {
      texts.push(prop.replace(logical, physical).replace(`-${physical}`, `-${logical}`));
      texts.push(prop.replace(logical, physical));
    }
  }
  return texts;
}

/**
 * When the query spells out a property that a result sets (grid-auto-columns), results that hold those words only in
 * their name parts or value (grid-template-columns: repeat(auto-fit, …)) go last. Other queries keep their order.
 */
function propertyMatchesFirst(results: SearchResult[], words: string[], regexArray: RegExp[]): SearchResult[] {
  const properties = (result: SearchResult) => result.details.properties.map((value: { prop?: string }) => value.prop?.toLowerCase() ?? '');
  const property = words.join('-');
  if (words.length < 2 || !results.some(result => properties(result).includes(property))) return results;
  const matches = (text: string) => regexArray.every(regex => regex.test(text));
  const setsProperty = (result: SearchResult) =>
    matches(result.name) || properties(result).some((prop: string) => matches(propertyTexts(prop).join(' ')));
  return [...results.filter(setsProperty), ...results.filter(result => !setsProperty(result))];
}

const COMPONENT_CLASS_NAME = /^d-[a-z\d]+(?:-[a-z\d]+)*$/;
const kebab = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase();

/**
 * A component's own class (d-link, d-card) is not a utility, so the catalog leaves it out and an exact lookup used to
 * fall through to a substring match (d-link found d-ff-custom through BlinkMacSystemFont). When the name is a bare
 * component class and the catalog holds no such utility, answer with the component to use instead. The component
 * comes from the list the caller passes (its installation), and the reason says so when that list is the bundled one.
 */
function componentClassPointer(exactName: string, data: UtilityClassesData, components: Component[], bundled: boolean): SearchResult | null {
  if (data[exactName] || !COMPONENT_CLASS_NAME.test(exactName)) return null;
  // A deprecated component (DtIcon) and one the package does not export (DtDropdownList) are not an answer to give.
  const component = components.find(({ displayName, metadata, identity }) =>
    displayName.startsWith('Dt') && kebab(displayName.slice(2)) === exactName.slice(2)
    && !metadata?.deprecated && identity?.kind !== 'internal');
  if (!component) return null;
  const source = bundled ? ' It comes from the bundled component catalog, not an installed one.' : '';
  return {
    type: 'utility-class',
    name: exactName,
    details: { properties: [] },
    metadata: {
      discouraged: true,
      category: 'component-class',
      reason: `${exactName} is a component class, not a utility. Use the component.${source}`,
      alternatives: [component.displayName],
    },
  };
}

/**
 * Search utility classes using simple AND-logic (like Dialtone docs site). `components` is the component list of the
 * same installation as `data`; it defaults to the bundled catalog. A caller that passes the bundled list itself (a
 * resolver may hand back a copy) sets `componentsAreBundled` so the pointer says its component is not an installed one.
 */
export function searchUtilityClasses(query: string, data: UtilityClassesData, components: Component[] = bundledComponents, options: { componentsAreBundled?: boolean } = {}): { results: SearchResult[]; notes: string[] } {
  console.error(`\n[CLASS SEARCH DEBUG] Query: "${query}"`);
  if (!query.trim()) return { results: [], notes: [] };
  const exactName = query.trim().replace(/^\.(?=d-)/i, '').toLowerCase();

  // Normalize query: lowercase, replace hyphens/slashes with spaces
  const normalized = exactName.replace(/[/-]/g, ' ');
  const words = normalized.split(/\s+/).filter(w => w.length > 0);

  // Create regex for each word (handle px/rem conversion)
  const regexArray = words.map((word: string) => {
    // For px values, create regex that matches EITHER px OR rem
    if (word.endsWith('px')) {
      const px = parseFloat(word);
      const rem = `${px / 10}rem`;
      const escapedPx = word.replace(/\./g, '\\.');
      const escapedRem = rem.replace(/\./g, '\\.');
      return new RegExp(`(${escapedPx}|${escapedRem})`, 'i');
    }

    // For rem values, create regex that matches EITHER rem OR px
    if (word.endsWith('rem')) {
      const remValue = parseFloat(word);
      const px = `${remValue * 10}px`;
      const escapedRem = word.replace(/\./g, '\\.');
      const escapedPx = px.replace(/\./g, '\\.');
      return new RegExp(`(${escapedRem}|${escapedPx})`, 'i');
    }

    // For other words, simple regex
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(escaped, 'i');
  });

  console.error(`[CLASS SEARCH DEBUG] Words:`, words);

  const results: SearchResult[] = [];
  const utilityMatches = new Set<string>();

  // Check each class: ALL words must match somewhere
  for (const [className, classData] of Object.entries(data) as [string, ClassData][]) {
    // Gather all searchable text for this class
    const searchableTexts = [className.toLowerCase()];
    let declarationMatch = false;

    for (const valueObj of classData.values) {
      const prop = valueObj.prop?.toLowerCase() || '';
      const declarationTexts = propertyTexts(prop);
      declarationTexts.push(valueObj.value?.toLowerCase() || '');
      declarationTexts.push(valueObj.description?.toLowerCase() || '');
      searchableTexts.push(...declarationTexts);
      const declarationText = declarationTexts.join(' ');
      if (regexArray.every(regex => regex.test(declarationText))) declarationMatch = true;
    }

    const combinedText = searchableTexts.join(' ');

    // Check if ALL regexes match somewhere in the combined text
    const allWordsMatch = regexArray.every((regex: RegExp) => regex.test(combinedText));

    if (allWordsMatch) {
      // Utilities emit !important declarations; prefer a matching declaration
      // over incidental words spread across a component's CSS.
      if (declarationMatch && classData.values.every(value => /!important\s*$/i.test(value.value || ''))) {
        utilityMatches.add(className);
      }
      results.push({
        type: 'utility-class',
        name: className,
        details: {
          properties: classData.values
        },
        metadata: classData.metadata || null
      });
    }
  }

  console.error(`[CLASS SEARCH DEBUG] Found ${results.length} raw matches`);

  // Apply smart filter (remove deprecated, swap discouraged with alternatives)
  const { results: ranked, notes } = applySmartFilterKeepingExact(results, data, exactName);
  // Keep exact/name matches first and preserve source order within each tier.
  sortExactFirst(ranked, exactName, name => {
    const tier = regexArray.every(regex => regex.test(name)) ? 0 : utilityMatches.has(name) ? 1 : 2;
    const rank = tier === 1 ? declarationRank(name, data[name], normalized, words, data) / 10 : 0;
    // Shell colors are only for app chrome: unless asked for, they follow the rest of their tier.
    const shell = !words.includes('shell') && data[name].values.some(({ value }) => SHELL_TOKEN.test(value ?? ''));
    return tier + (shell ? 0.8 + rank / 10 : rank);
  });
  // Ranked under the physical name first, so a logical name takes its twin's place.
  const filtered = propertyMatchesFirst(withLogicalNames(ranked, data, exactName), words, regexArray);
  if (/\b(padding|margin|inset)\s+(top|bottom|left|right|block|inline)\b/i.test(normalized)) {
    notes.push('Physical/logical direction matches assume horizontal-tb and left-to-right writing; verify the writing mode.');
  }

  console.error(`[CLASS SEARCH DEBUG] After filter: ${filtered.length} results\n`);

  const pointer = componentClassPointer(exactName, data, components, options.componentsAreBundled ?? components === bundledComponents);
  // Behind the pointer keep only real utilities that continue the name (d-box-border); a substring match is noise.
  if (pointer) return { results: [pointer, ...filtered.filter(result => result.name.startsWith(`${exactName}-`))], notes };
  return { results: filtered, notes };
}

/**
 * The class a Usage example should show. A deprecated class shows its one replacement class, and none when it has
 * several, a pattern or none, since its Use instead line already lists them: an example of the old class teaches it.
 */
function usageClass(result: SearchResult): string | null {
  if (result.metadata?.category === 'component-class') return null;
  if (!result.metadata?.deprecated) return result.name;
  const alternatives = result.metadata.alternatives ?? [];
  return alternatives.length === 1 && /^d-[\w-]+$/.test(alternatives[0]) ? alternatives[0] : null;
}

/**
 * Format search results as readable text
 */
export function formatResults(results: SearchResult[], query: string, page?: SearchPage): string {
  if (results.length === 0) {
    return `No results found for "${query}".\n\nTry searching with:\n- Property + value (e.g., "padding right 8px", "display flex")\n- Full property name (e.g., "overflow hidden", "position relative")`;
  }

  let output = page
    ? `Showing ${results.length} of ${page.total} result${page.total === 1 ? '' : 's'} for "${query}" (results ${page.offset + 1}–${page.offset + results.length}):\n\n`
    : `Found ${results.length} result${results.length > 1 ? 's' : ''} for "${query}":\n\n`;

  results.forEach((result: SearchResult, index: number) => {
    output += `${(page?.offset ?? 0) + index + 1}. **${result.name}**\n`;

    // Show metadata warnings if present
    if (result.metadata) {
      if (result.metadata.deprecated) {
        output += `   ⚠️  **DEPRECATED:** ${result.metadata.reason}\n`;
      } else if (result.metadata.discouraged) {
        output += `   ⚠️  **DISCOURAGED:** ${result.metadata.reason}\n`;
      }

      if (result.metadata.alternatives && result.metadata.alternatives.length > 0) {
        output += `   📝 **Use instead:** ${result.metadata.alternatives.join(', ')}\n`;
      }

      if (result.metadata.docs) {
        output += `   📖 **Docs:** ${result.metadata.docs}\n`;
      }

      output += `\n`;
    }

    // Show properties
    result.details.properties.forEach((prop: ValueObject) => {
      const desc = prop.description ? ` (${prop.description})` : '';
      output += `   - ${prop.prop}: ${prop.value}${desc}\n`;
    });

    const usage = usageClass(result);
    const label = usage === result.name ? 'Usage' : 'Usage (replacement)';
    output += usage ? `   ${label}: <div class="${usage}">...</div>\n\n` : '\n';
  });

  return output;
}
