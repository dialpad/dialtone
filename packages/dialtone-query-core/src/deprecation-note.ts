// Not a longer tag name such as `@deprecated-values`: same boundary as scripts/lib/vue-slot-bindings.mjs.
const LEGACY_PREFIX = /^@deprecated(?![\w-])\s*(.*)/s;

/**
 * The deprecation note of a prop or slot: the first line of the first `@deprecated` tag with text, else of the
 * `@deprecated` description prefix that older slot data carries alone. `null` when the item is not deprecated,
 * `''` when it is deprecated with no note. Component search and the CLI word their notices from this.
 */
export function deprecationNote(item: { description?: unknown; tags?: Record<string, unknown> }): string | null {
  const tagged: Array<{ description?: unknown }> = Array.isArray(item.tags?.deprecated) ? item.tags.deprecated : [];
  const legacy = typeof item.description === 'string' ? LEGACY_PREFIX.exec(item.description) : null;
  if (tagged.length === 0 && !legacy) return null;
  // vue-docgen gives a bare `@deprecated` tag a boolean description, so only a non-empty string counts.
  const text = tagged.map(entry => entry?.description)
    .find((description): description is string => typeof description === 'string' && description.trim().length > 0)
    ?? legacy?.[1] ?? '';
  return text.trim().split('\n')[0].trim();
}
