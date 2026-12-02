// ============================================================================
// COMPONENTS SEARCH TOOL
// ============================================================================

import type { ComponentDocCatalog } from '../component-documentation.js';
import { keywordMatcher, normalizeKeywordText, matchesDiscoveryPhrase, discoveryPhraseCoverage } from '../keyword-matching.js';
import { applySmartFilter } from '../utils/filters.js';
import { directiveIdentifiers } from '../directive-identifiers.js';
import { formatDeprecatedValue, normalizeDeprecatedValues, normalizePropValues, object } from '../deprecation-entry.js';
import { normalizeComponents, normalizeComponentName, compactName, componentNames, componentImportStatement, componentImportNote } from '../component-identity.js';
import type {
  Component,
  ComponentProp,
  ComponentEvent,
  ComponentSlot,
  ComponentImport,
  SearchResult,
  SearchPage,
  ValueObject
} from '../types.js';

/**
 * Split camelCase/PascalCase into words
 * "DtButton" → ["Dt", "Button"]
 */
function splitCamelCase(name: string): string[] {
  return name.replace(/([A-Z])/g, ' $1').trim().split(' ').map(w => w.toLowerCase());
}

/**
 * Remove duplicate components, keeping first occurrence (highest priority)
 */
function removeDuplicates(results: SearchResult[]): SearchResult[] {
  const seen = new Set<string>();
  return results.filter(result => {
    if (seen.has(result.name)) {
      return false;
    }
    seen.add(result.name);
    return true;
  });
}

function toSearchResult(component: Component): SearchResult {
  return {
    type: 'component',
    name: component.displayName,
    details: {
      description: component.description,
      props: component.props || [],
      events: component.events || [],
      slots: component.slots || [],
      identity: component.identity,
      schemaVersion: component.schemaVersion,
    },
    metadata: component.metadata || null
  };
}

/**
 * Search components by name (with camelCase splitting)
 */
function searchByName(regexArray: RegExp[], components: Component[]): SearchResult[] {
  const matches: SearchResult[] = [];

  for (const component of components) {
    const allMatch = componentNames(component).some(name => {
      const nameText = splitCamelCase(name.replace(/[_-]/g, ' ')).join(' ');
      return regexArray.every(regex => regex.test(nameText));
    });
    if (allMatch) {
      matches.push(toSearchResult(component));
    }
  }

  return matches;
}

/**
 * Search components by description
 */
function searchByDescription(regexArray: RegExp[], components: Component[]): SearchResult[] {
  const matches: SearchResult[] = [];

  for (const component of components) {
    const description = (component.description || '').toLowerCase();

    const allMatch = regexArray.every(regex => regex.test(description));
    if (allMatch) {
      matches.push(toSearchResult(component));
    }
  }

  return matches;
}

/**
 * Search components by props
 */
function searchByProps(regexArray: RegExp[], components: Component[]): SearchResult[] {
  const matches: SearchResult[] = [];

  for (const component of components) {
    const propsText: string[] = [];
    for (const prop of component.props || []) {
      propsText.push((prop.name || '').toLowerCase());
      propsText.push((prop.description || '').toLowerCase());
    }
    const combined = propsText.join(' ');

    const allMatch = regexArray.every(regex => regex.test(combined));
    if (allMatch) {
      matches.push(toSearchResult(component));
    }
  }

  return matches;
}

/**
 * Search components by events
 */
function searchByEvents(regexArray: RegExp[], components: Component[]): SearchResult[] {
  const matches: SearchResult[] = [];

  for (const component of components) {
    const eventsText: string[] = [];
    for (const event of component.events || []) {
      eventsText.push((event.name || '').toLowerCase());
    }
    const combined = eventsText.join(' ');

    const allMatch = regexArray.every(regex => regex.test(combined));
    if (allMatch) {
      matches.push(toSearchResult(component));
    }
  }

  return matches;
}

/**
 * Search components by slots
 */
function searchBySlots(regexArray: RegExp[], components: Component[]): SearchResult[] {
  const matches: SearchResult[] = [];

  for (const component of components) {
    const slotsText: string[] = [];
    for (const slot of component.slots || []) {
      slotsText.push((slot.name || '').toLowerCase());
    }
    const combined = slotsText.join(' ');

    const allMatch = regexArray.every(regex => regex.test(combined));
    if (allMatch) {
      matches.push(toSearchResult(component));
    }
  }

  return matches;
}

/** Join discovery phrases only to public records present in the selected dataset. */
function searchByDiscoveryPhrases(query: string, components: Component[], catalog: ComponentDocCatalog | undefined, includeContext: boolean) {
  const match = keywordMatcher(query, { includeContext });
  const words = normalizeKeywordText(query).split(' ').filter(Boolean);
  const queryTokens = [...new Set(words)];
  const coverage = (phrases: string[]) => discoveryPhraseCoverage(queryTokens, phrases);
  const pages = (catalog?.pages ?? []).map(page => ({ page, keywords: match(page.keywords) }))
    .filter(match => match.keywords.length > 0);
  return components.flatMap(component => {
    const identity = component.identity;
    if (identity?.kind !== 'public') return [];
    const names = includeContext ? componentNames(component)
      .map(name => normalizeKeywordText(name).replace(/^dt /, ''))
      .filter(name => matchesDiscoveryPhrase(words, name.split(' '))) : [];
    const matches = pages.filter(({ page }) => page.components.some(reference =>
      reference.relation === 'api' && reference.canonicalName === identity.canonicalName));
    const keywords = [...new Set(matches.flatMap(match => match.keywords))];
    if (!names.length && !keywords.length) return [];
    const result = toSearchResult(component);
    if (catalog && keywords.length) {
      result.details.keywordSource = {
        ...catalog.source,
        docIds: matches.map(({ page }) => page.docId),
        keywords,
        installedCompatibility: 'not_checked',
      };
    }
    // Rank each kind of evidence independently: a short name must not lend
    // name priority to an unrelated keyword that happens to cover more terms.
    return [
      ...(names.length ? [{ result: toSearchResult(component), names, coverage: coverage(names) }] : []),
      ...(keywords.length ? [{ result, names: [], coverage: coverage(keywords) }] : []),
    ];
  }).sort((a, b) => includeContext ? b.coverage - a.coverage || Number(b.names.length > 0) - Number(a.names.length > 0) : 0);
}

function evidenceList(values: string[], limit = 8): string {
  return values.slice(0, limit).join(', ') + (values.length > limit ? ` (+${values.length - limit} more)` : '');
}

// Component-level, so it doesn't depend on which props the preview shows. The formatters
// are exported, so a result may not have come through search: each prop is cleaned here too.
const DEPRECATED_VALUES_SHOWN = 4;
function deprecatedValuesLine(props: ComponentProp[] | undefined): string {
  const entries = (Array.isArray(props) ? props : []).filter(object).flatMap(prop => (normalizePropValues(prop).deprecatedValues ?? [])
    .map(entry => `${prop.name}=${formatDeprecatedValue({ ...entry, note: undefined })}`));
  return entries.length ? `   **Deprecated values:** ${evidenceList(entries, DEPRECATED_VALUES_SHOWN)}\n\n` : '';
}

function legacyNote(component: Component): string | null {
  const metadata = component.metadata;
  if (metadata?.deprecated) {
    return `${component.displayName} is deprecated. ${metadata.replacement ?? metadata.reason ?? ''}`.trim();
  }
  if (metadata?.discouraged) {
    const advice = metadata.alternatives?.length ? `Use ${metadata.alternatives.join(', ')} instead.` : (metadata.reason ?? '');
    return `${component.displayName} is discouraged. ${advice}`.trim();
  }
  return null;
}

/**
 * Search Vue components by name, curated page keywords, description, props, events, and slots
 */
export function searchComponents(query: string, components: Component[], catalog?: ComponentDocCatalog, { includePartialContext = true }: { includePartialContext?: boolean } = {}): { results: SearchResult[]; notes: string[]; exactMatch: boolean; warning: string | null } {
  if (directiveIdentifiers(query).length > 0) {
    return {
      results: [],
      notes: ['Directive identifiers are not component names. Search documentation for the directive contract and registration.'],
      exactMatch: false,
      warning: null,
    };
  }
  components = normalizeDeprecatedValues(normalizeComponents(components));
  console.error(`\n[COMPONENT SEARCH DEBUG] Query: "${query}"`);

  // Normalize query: split camelCase, lowercase, replace hyphens/slashes with spaces
  const normalized = query
    .replace(/([a-z])([A-Z])/g, '$1 $2')  // split camelCase: DtButton → Dt Button
    .toLowerCase()
    .replace(/[/-]/g, ' ');
  const words = normalized.split(/\s+/).filter(w => w.length > 0);

  // Create regex for each word with WORD BOUNDARIES
  const regexArray = words.map((word: string) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i');
  });

  console.error(`[COMPONENT SEARCH DEBUG] Words:`, words);

  // Complete matches lead; partial contextual phrases supplement API-text matches.
  const target = normalizeComponentName(query);
  const candidates = target ? components.filter(c => componentNames(c).some(name => normalizeComponentName(name) === target)) : [];
  const discovery = searchByDiscoveryPhrases(query, components, catalog, candidates.length === 0);
  const queryTokenCount = new Set(normalizeKeywordText(query).split(' ').filter(Boolean)).size;
  const keywordMatches = discovery.filter(match => match.coverage === queryTokenCount).map(match => match.result);
  const contextMatches = includePartialContext
    ? discovery.filter(match => match.coverage < queryTokenCount).map(match => match.result) : [];
  const nameMatches = searchByName(regexArray, components);
  const descriptionMatches = searchByDescription(regexArray, components);
  const propsMatches = searchByProps(regexArray, components);
  const eventsMatches = searchByEvents(regexArray, components);
  const slotsMatches = searchBySlots(regexArray, components);

  console.error(`[COMPONENT SEARCH DEBUG] Bucket results: name=${nameMatches.length}, desc=${descriptionMatches.length}, props=${propsMatches.length}, events=${eventsMatches.length}, slots=${slotsMatches.length}`);

  // Combine in priority order
  const combined = [
    ...nameMatches,
    ...keywordMatches,
    ...descriptionMatches,
    ...propsMatches,
    ...eventsMatches,
    ...slotsMatches,
    ...contextMatches,
  ];

  // Remove duplicates (keep first occurrence)
  const deduplicated = removeDuplicates(combined);

  console.error(`[COMPONENT SEARCH DEBUG] After deduplication: ${deduplicated.length} results`);

  // Exact name first (DLT-3639). An explicit request for a deprecated or
  // discouraged component still returns it, with a note, instead of silently
  // substituting a different component. Those need their full name ("DtIcon",
  // "dt-icon"), so a generic word like "icon" doesn't lead with legacy UI.
  const match = candidates.find(c => c.displayName === query.trim()) ?? (candidates.length === 1 ? candidates[0] : null);
  // A note means the match is deprecated or discouraged.
  const note = match ? legacyNote(match) : null;
  const exact = match && (!note || compactName(query) === compactName(match.displayName)) ? match : null;
  console.error(`[COMPONENT SEARCH DEBUG] Exact match: ${exact ? exact.displayName : 'none'}`);

  // Apply smart filter (remove deprecated, swap discouraged with alternatives)
  const componentsData: { [key: string]: Component } = {};
  components.forEach((c: Component) => { componentsData[c.displayName] = c; });
  // Keep the exact match out of the filter so it isn't dropped, swapped, or counted.
  const rest = deduplicated.filter(r => r.name !== exact?.displayName);
  const { results: filtered, notes: filterNotes } = applySmartFilter(rest, componentsData);

  console.error(`[COMPONENT SEARCH DEBUG] After filter: ${filtered.length} results\n`);

  // The note also covers a bare "icon": DtIcon is filtered out, but the note
  // still points to its replacement.
  // removeDuplicates also drops the exact match if the filter swapped it back in.
  const results = exact ? removeDuplicates([toSearchResult(exact), ...filtered]) : filtered;
  // Add note if no name matches but other buckets have results
  const searchNotes: string[] = [];
  if (!exact && nameMatches.length === 0 && results.length > 0) {
    searchNotes.push(`No component named '${query}'; component candidates match names in context/${catalog ? 'keywords/' : ''}description/props/events/slots`);
  }
  const keywords = [...new Set<string>(results.flatMap(result => result.details.keywordSource?.keywords ?? []))];
  if (catalog && keywords.length) {
    searchNotes.unshift(`Curated keyword matches: ${evidenceList(keywords)}. Source: bundled documentation (${catalog.source.versionScope}; SHA256 ${catalog.source.hash}); installed compatibility is not checked.`);
  }
  const named = discovery.filter(match => match.names.length > 0 && !match.result.details.keywordSource && results.includes(match.result));
  if (named.length) searchNotes.push(`Public names recognized in context: ${evidenceList(named.map(match => match.result.name))}. Retrieve exact component details to check the API.`);
  const allNotes = [...(note ? [note] : []), ...searchNotes, ...filterNotes];
  return { results, notes: allNotes, exactMatch: exact !== null, warning: note };
}

function deprecatedWarning(reason?: string): string {
  return reason ? `   ⚠️  **DEPRECATED:** ${reason}\n` : `   ⚠️  **DEPRECATED**\n`;
}

/** Deprecation note from the `@deprecated` tag, or from the description prefix that older slot data carries. */
function deprecationSuffix(item: { description?: string; tags?: Record<string, unknown> }): string {
  const tagged = Array.isArray(item.tags?.deprecated) ? item.tags.deprecated as Array<{ description?: unknown }> : [];
  const legacy = /^@deprecated\b\s*(.*)/s.exec(item.description ?? '');
  if (tagged.length === 0 && !legacy) return '';
  // vue-docgen gives a bare `@deprecated` tag a boolean description, so only a non-empty string counts.
  const text = tagged.map(entry => entry?.description)
    .find((description): description is string => typeof description === 'string' && description.trim().length > 0)
    ?? legacy?.[1] ?? '';
  const note = text.trim().split('\n')[0].trim();
  return note ? ` (deprecated: ${note})` : ' (deprecated)';
}

/**
 * Bundled data is generated from the standalone package and cannot see the app's install, so its
 * import routes name `@dialpad/dialtone-vue` only. Installed-mode routes are already verified.
 */
export function bundledImportRouteNote(identity?: { imports?: ComponentImport[] }): string | undefined {
  if (!identity?.imports?.some((route: ComponentImport) => route.verification === 'source-export')) return undefined;
  return 'Apps that install `@dialpad/dialtone` import from `@dialpad/dialtone/vue` instead (`@dialpad/dialtone/vue3` before 9.173).';
}

/**
 * Format component search results
 */
export function formatComponentResults(results: SearchResult[], query: string, page?: SearchPage): string {
  if (results.length === 0) {
    return `No components found for "${query}".\n\nTry searching with:\n- Component name (e.g., "button", "modal", "avatar")\n- Partial name (e.g., "badge", "card")\n- Component feature (e.g., "dropdown", "tooltip")`;
  }

  let output = page
    ? `Showing ${results.length} of ${page.total} component${page.total === 1 ? '' : 's'} for "${query}" (results ${page.offset + 1}–${page.offset + results.length}):\n\n`
    : `Found ${results.length} component${results.length > 1 ? 's' : ''} for "${query}":\n\n`;

  let umbrellaRouteShown = false;
  results.forEach((result: SearchResult, index: number) => {
    output += `${(page?.offset ?? 0) + index + 1}. **${result.name}**\n`;

    // Show metadata warnings if present
    if (result.metadata) {
      if (result.metadata.deprecated) {
        output += deprecatedWarning(result.metadata.reason);
      }

      if (result.metadata.replacement) {
        output += `   📝 **Use instead:** ${result.metadata.replacement}\n`;
      }

      if (result.metadata.docs) {
        output += `   📖 **Docs:** ${result.metadata.docs}\n`;
      }

      output += `\n`;
    }

    // Show description
    if (result.details.description) {
      output += `   ${result.details.description}\n\n`;
    }

    // Show key props (up to 5)
    if (result.details.props && result.details.props.length > 0) {
      output += `   **Props (first ${Math.min(5, result.details.props.length)} of ${result.details.props.length}):**\n`;
      const propsToShow = result.details.props.slice(0, 5);
      propsToShow.forEach((prop: ComponentProp) => {
        const typeName = prop.type?.name || 'unknown';
        const values = prop.values ? ` Options: ${prop.values.slice(0, 3).join(', ')}${prop.values.length > 3 ? '...' : ''}` : '';
        output += `   • \`${prop.name}\` (${typeName})${deprecationSuffix(prop)}${values}\n`;
        if (prop.description) {
          output += `     ${prop.description}\n`;
        }
      });

      if (result.details.props.length > 5) {
        output += `   • ... and ${result.details.props.length - 5} more props\n`;
      }
      output += `\n`;
    }
    output += deprecatedValuesLine(result.details.props);

    // Show events if any
    if (result.details.events && result.details.events.length > 0) {
      output += `   **Events:** ${result.details.events.map((e: ComponentEvent) => e.name).slice(0, 3).join(', ')}`;
      if (result.details.events.length > 3) {
        output += ` (${result.details.events.length - 3} more)`;
      }
      output += `\n\n`;
    }

    // Show slots if any
    if (result.details.slots && result.details.slots.length > 0) {
      output += `   **Slots:** ${result.details.slots.map((s: ComponentSlot) => `${s.name}${deprecationSuffix(s)}`).slice(0, 3).join(', ')}`;
      if (result.details.slots.length > 3) {
        output += ` (${result.details.slots.length - 3} more)`;
      }
      output += `\n\n`;
    }

    const statement = componentImportStatement(result.details.identity);
    if (!statement) {
      output += `   ${componentImportNote(result.details.identity)}\n\n`;
      return;
    }
    output += `   **Usage:**\n   \`\`\`vue\n   ${statement}\n   \`\`\`\n`;
    // Name the umbrella route once per response, not under every result.
    const routeNote = umbrellaRouteShown ? undefined : bundledImportRouteNote(result.details.identity);
    if (routeNote) {
      output += `   ${routeNote}\n`;
      umbrellaRouteShown = true;
    }
    output += `\n`;
  });

  return output;
}

/**
 * Sort unified results by tier, then metadata status, then name
 * Priority: Tier 1 > Tier 2, Clean > Discouraged > Deprecated
 */
export function sortUnifiedResults(results: SearchResult[]): SearchResult[] {
  return results.sort((a: SearchResult, b: SearchResult) => {
    // First sort by tier (1 comes before 2)
    if ((a.tier || 0) !== (b.tier || 0)) {
      return (a.tier || 0) - (b.tier || 0);
    }

    // Within same tier, sort by metadata status
    const getMetadataScore = (result: SearchResult): number => {
      if (!result.metadata) return 0; // Clean (no metadata) = highest priority
      if (result.metadata.deprecated) return 2; // Deprecated = lowest priority
      if (result.metadata.discouraged) return 1; // Discouraged = middle priority
      return 0; // Clean
    };

    const aScore = getMetadataScore(a);
    const bScore = getMetadataScore(b);

    if (aScore !== bScore) {
      return aScore - bScore;
    }

    // Finally sort alphabetically by name
    return a.name.localeCompare(b.name);
  });
}

/**
 * Format unified results (all types in one list, no tiers)
 */
export function formatUnifiedResults(results: SearchResult[], query: string): string {
  if (results.length === 0) {
    return `No results found for "${query}".\n\nTry searching with:\n- CSS properties (e.g., "padding", "display", "flex")\n- Values (e.g., "8px", "0.8rem", "100%")\n- Token names (e.g., "color", "spacing", "border")\n- Component names (e.g., "button", "modal", "avatar")`;
  }

  let output = `Found ${results.length} result${results.length > 1 ? 's' : ''} for "${query}":\n\n`;

  // Format all results in order
  results.forEach((result: SearchResult, index: number) => {
    output += formatSingleResult(result, index + 1);
  });

  return output;
}

/**
 * Format a single result (utility class, token, or component)
 */
export function formatSingleResult(result: SearchResult, index: number): string {
  let output = `${index}. **${result.name}** _(${result.type})_\n`;

  // Show metadata warnings if present
  if (result.metadata) {
    if (result.metadata.deprecated) {
      output += deprecatedWarning(result.metadata.reason);
    }
    if (result.metadata.discouraged) {
      output += `   ⚠️  **DISCOURAGED:** ${result.metadata.reason || 'Consider alternatives'}\n`;
    }
    if (result.metadata.replacement) {
      output += `   📝 **Use instead:** ${result.metadata.replacement}\n`;
    }
    if (result.metadata.docs) {
      output += `   📖 **Docs:** ${result.metadata.docs}\n`;
    }
    output += `\n`;
  }

  // Format based on type
  if (result.type === 'utility-class') {
    // Show properties
    if (result.details.properties && result.details.properties.length > 0) {
      result.details.properties.forEach((prop: ValueObject) => {
        output += `   • \`${prop.prop}\`: \`${prop.value}\``;
        if (prop.description) {
          output += ` (${prop.description})`;
        }
        output += `\n`;
      });
    }
    output += `\n`;
  } else if (result.type === 'design-token') {
    // Show token values (first theme only for brevity)
    if (result.details.allThemes) {
      const themes = Object.keys(result.details.allThemes);
      if (themes.length > 0) {
        const firstTheme = themes[0];
        const themeData = result.details.allThemes[firstTheme];
        output += `   • Value: \`${themeData.value}\``;
        if (themeData.description) {
          output += ` (${themeData.description})`;
        }
        output += `\n`;
        if (themes.length > 1) {
          output += `   • Available in ${themes.length} theme${themes.length > 1 ? 's' : ''}\n`;
        }
      }
    }
    output += `\n`;
  } else if (result.type === 'component') {
    // Show description
    if (result.details.description) {
      output += `   ${result.details.description}\n\n`;
    }

    // Show key props (up to 3 for brevity in unified view)
    if (result.details.props && result.details.props.length > 0) {
      output += `   **Key Props:** `;
      const propsToShow = result.details.props.slice(0, 3);
      output += propsToShow.map((p: ComponentProp) => `\`${p.name}\``).join(', ');
      if (result.details.props.length > 3) {
        output += ` (+${result.details.props.length - 3} more)`;
      }
      output += `\n\n`;
    }
    output += deprecatedValuesLine(result.details.props);
  }

  return output;
}
