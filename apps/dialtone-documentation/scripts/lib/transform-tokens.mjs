/**
 * Transform <all-tokens /> into categorized markdown tables.
 *
 * Data source: packages/dialtone-tokens/dist/doc.json
 * Merges base + theme tokens for each mode (matching the Vue component logic
 * in docs/.vuepress/baseComponents/tokens/utilities.js:21).
 *
 * Outputs both Light and Dark mode sections with categorized token tables.
 * Descriptions are included when available. Tokens with a deprecation record
 * (size, space and success tokens) are listed separately, with what to use instead.
 */

import { escapeTableCell, capitalize } from './utils.mjs';

let tokenDocs = null;

export function setTokenDocs (docs) {
  tokenDocs = docs || null;
}

/**
 * One cell from a deprecated token's replacements: per context, the token to use
 * (≈ with the value change, "manual" when the migration won't make it) or the gap.
 */
function useInstead (replacements) {
  return replacements.map(({ context, token, note, automated, valueChange }) => {
    const label = context === 'any' ? '' : `${context}: `;
    if (token === null) return `${label}no token (${note})`;
    const notes = [automated === true ? '' : 'manual', valueChange ? `≈ ${valueChange}` : ''].filter(Boolean);
    return `${label}\`${token}\`${notes.length ? ` (${notes.join('; ')})` : ''}`;
  }).join('; ');
}

/**
 * Group theme tokens by category → subcategory, and collect deprecated tokens apart.
 * Filters out base/root tokens.
 * Returns { categories: Map<string, Map<string, {name, value, description}[]>>, deprecated: {name, value, useInstead}[] }.
 */
function groupTokensByCategory (theme) {
  const categories = new Map();
  const deprecated = [];
  for (const [tokenPath, formats] of Object.entries(theme)) {
    const cssVar = formats['css/variables'];
    if (!cssVar) continue;

    // Filter base/root tokens (matches utilities.js isBaseToken)
    if (tokenPath.endsWith('base') || tokenPath.endsWith('root')) continue;

    // Tokens with a deprecation record go in their own table, not the current ones.
    if (cssVar.replacements) {
      deprecated.push({ name: cssVar.name, value: cssVar.value != null ? String(cssVar.value) : '', useInstead: useInstead(cssVar.replacements) });
      continue;
    }

    const parts = tokenPath.split('/');
    const category = parts[0] || 'other';
    const subcategory = parts.length > 2 ? parts[1] : 'general';

    if (!categories.has(category)) categories.set(category, new Map());
    const subcats = categories.get(category);
    if (!subcats.has(subcategory)) subcats.set(subcategory, []);
    subcats.get(subcategory).push({
      name: cssVar.name,
      value: cssVar.value != null ? String(cssVar.value) : '',
      description: cssVar.description || '',
    });
  }
  return { categories, deprecated };
}

/**
 * Render the full token catalog as markdown lines.
 * Outputs both light and dark mode sections.
 * @returns {string[]}
 */
export function transformAllTokens () {
  if (!tokenDocs) return ['<!-- all-tokens: token data not loaded -->'];

  const modes = [
    { label: 'Light', base: 'base-light', theme: 'dp-light' },
    { label: 'Dark', base: 'base-dark', theme: 'dp-dark' },
  ];

  const lines = [];
  for (const mode of modes) {
    const combined = { ...(tokenDocs[mode.base] || {}), ...(tokenDocs[mode.theme] || {}) };
    if (!Object.keys(combined).length) continue;

    lines.push(`## ${mode.label} mode`, '');
    const { categories, deprecated } = groupTokensByCategory(combined);
    for (const [category, subcats] of categories) {
      lines.push(`### ${capitalize(category)}`, '');
      for (const [subcategory, tokens] of subcats) {
        lines.push(`#### ${capitalize(subcategory)}`, '');

        const hasDescriptions = tokens.some(t => t.description);
        if (hasDescriptions) {
          lines.push('| Token | Description | Value |');
          lines.push('| --- | --- | --- |');
          for (const token of tokens) {
            lines.push(`| \`${token.name}\` | ${escapeTableCell(token.description)} | ${escapeTableCell(token.value || '')} |`);
          }
        } else {
          lines.push('| Token | Value |');
          lines.push('| --- | --- |');
          for (const token of tokens) {
            lines.push(`| \`${token.name}\` | ${escapeTableCell(token.value || '')} |`);
          }
        }
        lines.push('');
      }
    }

    if (deprecated.length) {
      lines.push('### Deprecated: use instead', '');
      lines.push('Deprecated in Dialtone 10. Where a token\'s replacement depends on how it is used, each context is listed.', '');
      lines.push('| Token | Value | Use instead |');
      lines.push('| --- | --- | --- |');
      for (const token of deprecated) {
        lines.push(`| \`${token.name}\` | ${escapeTableCell(token.value)} | ${escapeTableCell(token.useInstead)} |`);
      }
      lines.push('');
    }
  }

  return lines;
}
