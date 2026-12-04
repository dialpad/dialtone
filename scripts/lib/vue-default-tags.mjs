/**
 * vue-docgen-api records a prop default as source text, so a default set from a
 * constant shows the constant's name. A JSDoc @default tag on that prop gives the
 * value to show instead, for the docs API table and the CLI/MCP lookup data.
 * It also supplies a default docgen can't see, such as one spread in from a shared
 * prop constant. `dialtone-combinator:check-controls` compares every documented
 * default with the runtime default, so a tag can't invent one that code doesn't have.
 */
export function applyDefaultTags (doc) {
  doc.props?.forEach((prop) => {
    const tagged = prop.tags?.default?.[0]?.description;
    if (typeof tagged === 'string' && tagged.trim()) {
      prop.defaultValue = { ...prop.defaultValue, func: false, value: tagged.trim() };
    }
  });
  return doc;
}
