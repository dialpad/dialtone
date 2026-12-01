/**
 * vue-docgen-api records a prop default as source text, so a default set from a
 * constant shows the constant's name. A JSDoc @default tag on that prop gives the
 * value to show instead, for the docs API table and the CLI/MCP lookup data.
 * A tag never invents a default: props without one in code are left alone.
 */
export function applyDefaultTags (doc) {
  doc.props?.forEach((prop) => {
    const tagged = prop.tags?.default?.[0]?.description;
    if (prop.defaultValue && typeof tagged === 'string' && tagged.trim()) {
      prop.defaultValue = { ...prop.defaultValue, func: false, value: tagged.trim() };
    }
  });
  return doc;
}
