// components/bundle.js for the design system: one React component, DialtoneProduct.Icon, that draws any of Dialtone's
// icons by name as inline SVG with currentColor, the same markup DtIcon renders (d-icon d-icon--<name> d-icon--size-*).
// Icons come from the published @dialpad/dialtone-icons that ships with the source's Dialtone version (render/).
import fs from 'node:fs';
import path from 'node:path';

const SIZES = ['100', '200', '300', '400', '500', '600', '700', '800'];

// components: every component bundle.js exports, in the header's order (Icon and the mounted ones, lib/mounted.mjs).
export function buildIcons ({ iconsDir, keywordsPath, namespace, version, components = ['Icon'] }) {
  const icons = {};
  for (const file of fs.readdirSync(iconsDir).filter(f => f.endsWith('.svg')).sort()) {
    const name = file.replace(/\.svg$/, '');
    const svg = fs.readFileSync(path.join(iconsDir, file), 'utf8');
    const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1];
    const label = /data-name="([^"]+)"/.exec(svg)?.[1] ?? name;
    const body = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg)?.[1]?.trim();
    if (!viewBox || !body) throw new Error(`unreadable icon ${file}`);
    icons[name] = { v: viewBox, n: label, b: body };
  }
  // keywords-icons.json: { categories: { <category>: { <name>: [keywords] } } }
  const raw = fs.existsSync(keywordsPath) ? JSON.parse(fs.readFileSync(keywordsPath, 'utf8')) : {};
  const keywords = {};
  const category = {};
  for (const [cat, entries] of Object.entries(raw.categories ?? {})) {
    for (const [n, kws] of Object.entries(entries)) { keywords[n] = kws; category[n] = cat; }
  }
  const names = Object.keys(icons);

  const js = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace, components: components.map(name => ({ name })) })} */
/* Dialtone icons (@dialpad/dialtone-icons ${version}), ${names.length} of them. Generated: do not edit. */
(function () {
  var ICONS = ${JSON.stringify(icons)};
  var SIZES = ${JSON.stringify(SIZES)};
  function kebab (s) { return String(s || '').replace(/^DtIcon/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\\s_]+/g, '-').toLowerCase(); }
  // Some icons carry their own <clipPath id="a">: each drawn icon gets its own ids, so two icons never share one.
  var seq = 0;
  function ownIds (body, n) {
    if (body.indexOf(' id="') < 0) return body;
    var p = 'dt-icon-' + n + '-';
    return body.replace(/ id="([^"]+)"/g, ' id="' + p + '$1"').replace(/url\\(#([^)]+)\\)/g, 'url(#' + p + '$1)').replace(/href="#([^"]+)"/g, 'href="#' + p + '$1"');
  }
  function Icon (props) {
    var React = window.React;
    var n = React.useState(function () { return ++seq; })[0];
    var name = kebab(props.name);
    var icon = ICONS[name];
    if (!icon) { if (window.console) console.warn('[DialtoneProduct.Icon] no icon named "' + props.name + '"'); return null; }
    var size = SIZES.indexOf(String(props.size)) >= 0 ? String(props.size) : '200';
    var label = props.ariaLabel || props['aria-label'];
    return React.createElement('svg', {
      className: 'd-icon d-icon--' + name + ' d-icon--size-' + size + (props.className ? ' ' + props.className : ''),
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: icon.v,
      role: 'img',
      'aria-hidden': label ? undefined : 'true',
      'aria-label': label || undefined,
      'data-name': icon.n,
      dangerouslySetInnerHTML: { __html: ownIds(icon.b, n) }
    });
  }
  Icon.displayName = 'Icon';
  window.${namespace} = Object.assign(window.${namespace} || {}, { Icon: Icon, iconNames: Object.keys(ICONS) });
})();
`;

  const dts = `// ${namespace}: the components in components/bundle.js (${components.join(', ')}). Every other component in this system is dialtone-css markup.
export interface IconProps {
  /** The icon's name, kebab-case, as listed in components/Icon/README.md: "phone", "close", "arrow-right". */
  name: string;
  /** Dialtone's icon size stop. "100" is the smallest, "200" (the default) fits body text, "800" the largest. */
  size?: ${SIZES.map(s => `'${s}'`).join(' | ')};
  /** An accessible name. Without one the icon is decorative (aria-hidden). */
  ariaLabel?: string;
  className?: string;
}
/** A Dialtone icon by name, drawn as inline SVG in currentColor: set its color with a foreground token on its parent. */
export declare function Icon (props: IconProps): any;
`;

  const common = ['phone', 'video', 'message', 'mail', 'user', 'users', 'settings', 'search', 'close', 'check', 'plus', 'trash', 'edit', 'info', 'alert-circle', 'bell', 'calendar', 'star', 'lock', 'arrow-right'].filter(n => icons[n]);
  const preview = `<!-- @dsCard group="Components" height=260 subtitle="${names.length} Dialtone icons by name, inline SVG in currentColor" -->
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; }
  .grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--dt-spacing-300); padding: var(--dt-spacing-400); background: var(--dt-color-surface-primary); color: var(--dt-color-foreground-primary); }
  .cell { display: flex; flex-direction: column; align-items: center; gap: var(--dt-spacing-100); }
  .name { color: var(--dt-color-foreground-tertiary); }
</style>
</head>
<body>
<div id="root" class="grid dt-text-body-md"></div>
<script>
  (function () {
    var h = window.React.createElement, Icon = window.${namespace}.Icon;
    var names = ${JSON.stringify(common)};
    window.ReactDOM.createRoot(document.getElementById('root')).render(h(window.React.Fragment, null, names.map(function (n) {
      return h('div', { className: 'cell', key: n }, h(Icon, { name: n, size: '400' }), h('span', { className: 'name dt-text-label-xs' }, n));
    })));
  })();
</script>
</body>
</html>
`;

  const kw = (n) => (keywords[n] ?? []).slice(0, 4).join(', ');
  const groups = {};
  for (const n of names) (groups[category[n] ?? 'other'] ??= []).push(n);
  const readme = `# Icon

Dialtone's icons (@dialpad/dialtone-icons ${version}) by name, as inline SVG in \`currentColor\`, with Dialtone's icon classes.

On a canvas, after the system's \`components/bundle.js\` is loaded:

\`\`\`html
<x-import component-from-global-scope="${namespace}.Icon" name="phone" size="300"></x-import>
\`\`\`

- **name:** one of the ${names.length} names below (kebab-case).
- **size:** \`${SIZES.join('`, `')}\` (Dialtone's \`d-icon--size-*\` stops); \`200\` by default.
- **aria-label:** an accessible name; without it the icon is decorative.
- **Color** follows the text color: set it on the parent with a foreground token (\`--dt-color-foreground-secondary\`), or let a Dialtone component set it.

## Names, by Dialtone's icon categories

${Object.entries(groups).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([cat, ns]) => `### ${cat}\n\n${ns.map(n => `- \`${n}\`${kw(n) ? `: ${kw(n)}` : ''}`).join('\n')}`).join('\n\n')}
`;
  return { js, dts, preview, readme, count: names.length, names };
}
