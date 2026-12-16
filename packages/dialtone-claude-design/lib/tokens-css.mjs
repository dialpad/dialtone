// tokens.css as Claude Design compiles a system's tokens.json (the type's format.md, "tokens.css as compiled"): one
// block per theme for the colors and shadows, :root for the other families and the font stacks, a class per text
// style. The platform loads it before a card or artboard's own stylesheets, so the local harnesses do too.
export function compileTokensCss (t) {
  const themes = t.color.themes.map(x => x.id);
  const first = themes[0];
  const val = (v) => (typeof v === 'string' && /^\{.+\}$/.test(v) ? `var(--${v.slice(1, -1)})` : v);
  const perTheme = (id) => [...t.color.tokens, ...(t.shadow?.tokens ?? [])].map(tok => {
    const v = typeof tok.value === 'string' ? tok.value : (tok.value[id] ?? tok.value[first]);
    return `  --${tok.name}: ${val(v)};`;
  }).join('\n');
  let css = `:root, [data-theme="${first}"] {\n${perTheme(first)}\n}\n`;
  for (const id of themes.slice(1)) css += `[data-theme="${id}"] {\n${perTheme(id)}\n}\n`;
  const others = ['spacing', 'radius', 'layout', 'borderWidth', 'opacity'].flatMap(k => t[k]?.tokens ?? []);
  css += `:root {\n${others.map(o => `  --${o.name}: ${o.value};`).join('\n')}\n${Object.entries(t.type.families).map(([k, v]) => `  --font-${k}: ${v};`).join('\n')}\n}\n`;
  for (const g of t.type.groups) for (const s of g.styles) css += `.${s.name} { font-family: var(--font-${s.family ?? g.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight}; }\n`;
  return css;
}
