// ============================================================================
// TOKENS SEARCH TOOL
// ============================================================================

import { applySmartFilterKeepingExact, sortExactFirst } from '../utils/filters.js';
import { formatTokenDeprecation } from '../deprecation-entry.js';
import type {
  TokensData,
  TokenData,
  ThemeData,
  Metadata,
  SearchResult,
  SearchPage
} from '../types.js';

/**
 * CSS property words, mapped to the token family the token guide names for them:
 * spacing for padding, margin and gap (negative spacing only for margin), layout
 * for widths and heights, foreground colors and text styles for text. A family
 * match counts as a word match.
 */
const PROPERTY_FAMILIES: Record<string, RegExp> = {
  padding: /^--dt-spacing-(?!.*-negative$)/,
  margin: /^--dt-spacing-/,
  gap: /^--dt-spacing-(?!.*-negative$)/,
  height: /^--dt-layout-/,
  width: /^--dt-layout-/,
  text: /^--dt-(color-foreground|text)-/,
};

/** What follows a whole shadow's name in one of its layer parts, such as `-1-blur`. */
const SHADOW_PART = /^(\d+-)?(blur|spread|color|type|offset-x|offset-y)$/;

/**
 * Shadow layer parts (blur, spread, color...) whose whole shadow also matched.
 * A longer shadow name can be a whole shadow too, such as `--dt-shadow-focus-inset`.
 */
function shadowParts(names: string[]): Set<string> {
  const all = new Set(names);
  return new Set(names.filter(name => {
    if (!name.startsWith('--dt-shadow-')) return false;
    for (let end = name.lastIndexOf('-'); end > 0; end = name.lastIndexOf('-', end - 1)) {
      if (all.has(name.slice(0, end)) && SHADOW_PART.test(name.slice(end + 1))) return true;
    }
    return false;
  }));
}

/**
 * Search design tokens using simple AND-logic (like Dialtone docs site). A CSS
 * property word also matches its token family, unless `propertyWords` is false.
 * With `closestMatches`, when no token matches every word, the tokens whose own
 * text matches the most words return with a note; a `--` token name never does,
 * so a wrong name stays empty.
 */
export function searchTokens(query: string, data: TokensData, options?: { includeHsl?: boolean; closestMatches?: boolean; propertyWords?: boolean }): { results: SearchResult[]; notes: string[] } {
  console.error(`\n[TOKEN SEARCH DEBUG] Query: "${query}"`);
  if (!query.trim()) return { results: [], notes: [] };
  const exactName = query.trim().replace(/^var\(([^)]+)\)$/, '$1').toLowerCase();

  // Normalize query: lowercase, replace hyphens/slashes with spaces. A minus sign
  // before a number is kept, marked with ~, so -8px stays negative.
  const normalized = exactName.replace(/(^|\s)-(?=\.?\d)/g, '$1~').replace(/[/-]/g, ' ');
  const words = normalized.split(/\s+/).filter(w => w.length > 0);

  // Create regex for each word (handle px/rem conversion). A px or rem value
  // must not continue a larger number: 8px is not the end of 48px.
  const regexArray = words.map((word: string) => {
    const negative = word.startsWith('~');
    const unsigned = negative ? word.slice(1) : word;
    // .8rem is 0.8rem, so it gets the same boundary.
    const value = unsigned.replace(/^\.(?=\d)/, '0.');
    const start = /^\d/.test(value) ? `(?<![\\d.])${negative ? '-' : ''}` : '';
    // For px values, match EITHER px OR rem
    if (value.endsWith('px')) {
      const px = parseFloat(value);
      const rem = `${px / 10}rem`;
      const escapedPx = value.replace(/\./g, '\\.');
      const escapedRem = rem.replace(/\./g, '\\.');
      return new RegExp(`${start}(${escapedPx}|${escapedRem})`, 'i');
    }

    // For rem values, match EITHER rem OR px
    if (value.endsWith('rem')) {
      const remValue = parseFloat(value);
      const px = `${remValue * 10}px`;
      const escapedRem = value.replace(/\./g, '\\.');
      const escapedPx = px.replace(/\./g, '\\.');
      return new RegExp(`${start}(${escapedRem}|${escapedPx})`, 'i');
    }

    // For other words, simple regex
    const escaped = unsigned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(escaped, 'i');
  });

  console.error(`[TOKEN SEARCH DEBUG] Words:`, words);

  // Own keys only: a word such as "constructor" is not a property word. A bare
  // property word keeps its literal matches, as "width" finds checkbox width.
  const usesFamilies = options?.propertyWords !== false && words.length > 1;
  const families = words.map(word => usesFamilies && Object.hasOwn(PROPERTY_FAMILIES, word)
    ? PROPERTY_FAMILIES[word] : undefined);
  const queryFamilies = families.filter((family): family is RegExp => family !== undefined);
  // Closest matches count only the token's own text, and no single letters,
  // which match inside almost any name.
  const countable = words.map(word => word.length > 1);
  const fallback = options?.closestMatches && !exactName.startsWith('--');
  const results: SearchResult[] = [];
  let closest: SearchResult[] = [];
  let most = 0;

  // Check each token: ALL words must match somewhere
  for (const [tokenName, themeVariants] of Object.entries(data) as [string, TokenData][]) {
    // Skip component-specific tokens (not general design tokens)
    // Only include tokens that start with --dt- or --base-- (like the docs site does)
    if (!tokenName.startsWith('--dt-') && !tokenName.startsWith('--base--')) {
      continue;
    }

    // Skip HSL decomposition tokens. These are machine-generated for
    // programmatic color manipulation and will be removed in a future release.
    // Pattern: base token + one of (-h, -s, -l, -a, -hsl, -hsla)
    // Only filter color tokens to avoid false positives on non-color tokens.
    if (!options?.includeHsl && /^--dt-.*color.*-(h|s|l|a|hsl|hsla)$/.test(tokenName)) {
      continue;
    }

    // Gather searchable text: token name + all theme values + descriptions
    const searchableTexts = [tokenName.toLowerCase()];

    for (const [themeName, themeData] of Object.entries(themeVariants) as [string, ThemeData][]) {
      if (themeName === 'metadata') continue;
      if (themeData && themeData.value) {
        searchableTexts.push(String(themeData.value).toLowerCase());
      }
      if (themeData && themeData.description) {
        searchableTexts.push(String(themeData.description).toLowerCase());
      }
    }

    const combinedText = searchableTexts.join(' ');

    const literal = regexArray.map((regex: RegExp) => regex.test(combinedText));
    const allWordsMatch = literal.every((hit, index) => hit || families[index]?.test(tokenName));
    let matched = 0;
    if (!allWordsMatch) {
      // Closest matches only matter while no token matches every word.
      if (!fallback || results.length > 0) continue;
      matched = literal.filter((hit, index) => hit && countable[index]).length;
      if (matched === 0 || matched < most) continue;
    }

    const metadata = themeVariants['metadata'] as Metadata | undefined;
    const result: SearchResult = {
      type: 'design-token',
      name: tokenName,
      details: {
        allThemes: themeVariants
      },
      metadata: metadata || null
    };
    if (allWordsMatch) {
      results.push(result);
    } else {
      if (matched > most) [most, closest] = [matched, []];
      closest.push(result);
    }
  }

  const showsClosest = results.length === 0 && closest.length > 0;
  if (showsClosest) results.push(...closest);

  console.error(`[TOKEN SEARCH DEBUG] Found ${results.length} raw matches`);

  // Apply smart filter (remove deprecated, swap discouraged with alternatives)
  const { results: filtered, notes } = applySmartFilterKeepingExact(results, data, exactName);
  // The named property's family first, and a shadow's parts after the whole
  // shadow; ties keep source order.
  const parts = shadowParts(filtered.map(result => result.name));
  sortExactFirst(filtered, exactName, name =>
    (queryFamilies.every(family => family.test(name)) ? 0 : 2) + (parts.has(name) ? 1 : 0));
  if (showsClosest && filtered.length > 0) {
    notes.unshift(`No token matched every word of "${query}"; the closest tokens match ${most} of ${words.length} words.`);
  }

  console.error(`[TOKEN SEARCH DEBUG] After filter: ${filtered.length} results\n`);

  return { results: filtered, notes };
}

/**
 * Format token search results with theme variant information
 */
export function formatTokenResults(results: SearchResult[], query: string, page?: SearchPage): string {
  if (results.length === 0) {
    return `No token results found for "${query}".\n\nTry searching with:\n- Token category (e.g., "color", "spacing", "border")\n- Specific value (e.g., "0.8rem")\n- Semantic name (e.g., "primary", "positive", "critical")`;
  }

  let output = page
    ? `Showing ${results.length} of ${page.total} design token${page.total === 1 ? '' : 's'} for "${query}" (results ${page.offset + 1}–${page.offset + results.length}):\n\n`
    : `Found ${results.length} design token${results.length > 1 ? 's' : ''} for "${query}":\n\n`;
  output += `ℹ️  **Note:** Design token values change based on the active theme (light/dark mode, brand variant).\n\n`;

  results.forEach((result: SearchResult, index: number) => {
    output += `${(page?.offset ?? 0) + index + 1}. **${result.name}**\n`;

    // Show metadata warnings if present
    if (result.metadata) {
      if (result.metadata.deprecated) {
        output += `   ⚠️  **DEPRECATED:** ${result.metadata.reason}\n`;
      } else if (result.metadata.discouraged) {
        output += `   ⚠️  **DISCOURAGED:** ${result.metadata.reason}\n`;
      }

      for (const line of formatTokenDeprecation(result.metadata)) {
        output += `   ${line}\n`;
      }

      if (result.metadata.docs) {
        output += `   📖 **Docs:** ${result.metadata.docs}\n`;
      }

      output += `\n`;
    }

    // Show theme variants
    output += `   Theme Variants:\n`;
    const themes = Object.entries(result.details.allThemes).filter(([name]) => name !== 'metadata') as [string, ThemeData][];

    // Show first few themes as examples
    const themesToShow = themes.slice(0, 3);
    themesToShow.forEach(([themeName, themeData]: [string, ThemeData]) => {
      const valueStr = String(themeData?.value ?? 'N/A');
      const descStr = themeData && themeData.description ? String(themeData.description) : '';
      const desc = descStr ? ` - ${descStr}` : '';
      output += `   - ${themeName}: ${valueStr}${desc}\n`;
    });

    if (themes.length > 3) {
      output += `   - ... and ${themes.length - 3} more theme variants\n`;
    }

    // Show usage example
    const hasGradient = themes.some(
      ([, theme]) => typeof theme?.value === 'string' && /(?:linear|radial|conic)-gradient\(/i.test(theme.value),
    );
    const property = /--dt-(spacing|space)-.*-negative$/.test(result.name) ? 'margin'
      : /--dt-(spacing|space)-/.test(result.name) ? 'padding'
      : /--dt-layout-/.test(result.name) ? 'inline-size'
        : /--dt-size-radius-/.test(result.name) ? 'border-radius'
          : /--dt-size-border-/.test(result.name) ? 'border-width'
            : hasGradient ? null
              : /--dt-color-foreground-/.test(result.name) ? 'color'
                : /--dt-color-surface-/.test(result.name) ? 'background-color'
                  : /--dt-color-border-/.test(result.name) ? 'border-color' : null;
    if (property) output += `   Usage: style="${property}: var(${result.name})"\n`;
    else output += `   Usage: var(${result.name}) — choose a property appropriate to this token.\n`;
    output += `   Note: This will automatically use the correct value for the active theme.\n\n`;
  });

  return output;
}
