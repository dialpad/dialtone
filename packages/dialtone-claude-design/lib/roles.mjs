// Dialtone role rules for designs made with the Dialtone Product Design System, and a checker for them.
// One source for two readers: role-check.mjs runs the checks on saved or exported HTML; generate.mjs puts RULES'
// `readme` lines in the README, so whoever designs on a canvas reads the same list. On a canvas the list is guidance:
// the checks themselves run outside the editor, on HTML.
//
// The rules restate Dialtone's own guidance: the use-dialtone skill (semantic color tokens; base colors are
// deprecated; spacing, layout, border and radius tokens; logical properties; no raw values in CSS), the "Color in
// product" docs (foreground for text and icons, surfaces for backgrounds, borders, chart colors for charts) and
// dialtone-css's own component recipes (a checkbox takes its unchecked background and disabled border from the inputs
// family). The accessibility rules (name, ids, focus, contrast) are WCAG 2.2 AA basics a static check can see.

export const RULES = [
  { id: 'role', severity: 'error', readme: 'Each color in its role. Text `color` takes `--dt-color-foreground-*` (links `--dt-color-link-*`). Backgrounds take `--dt-color-surface-*`; a 1px separator may use a `--dt-color-border-*` color. Borders, outlines and inset rings take `--dt-color-border-*`. Buttons take only `--dt-action-color-*` and fields only `--dt-inputs-color-*`. Checkboxes take `--dt-checkbox-color-*`, plus the two inputs tokens Dialtone\'s own checkbox uses: `--dt-inputs-color-background-default` unchecked and `--dt-inputs-color-border-disabled` disabled. Focus rings take `--dt-shadow-focus`. Icon `fill` and `stroke` take foreground tokens, and other shapes in a graphic may take surface or border tokens; chart marks take `--dt-color-chart-*`, inside an element named as a chart (`class="calls-chart"`, `aria-label="Calls per day chart"`; the word chart, graph or legend stands on its own, so `barchart` or `sparkline` alone doesn\'t count); brand colors (`--dt-color-brand-*`) appear only in brand marks. A color token never sets a size.' },
  { id: 'component-first', severity: 'error', readme: 'Controls are Dialtone markup, not hand-built: a `<button>` carries `d-btn` or its component\'s own class (`d-chip__close`, `d-tablist__item`), not just a utility like `d-p-200`; a text field `d-input`, a checkbox `d-checkbox`, a radio `d-radio`, a link `d-link`. Copy the markup from the component\'s README.' },
  { id: 'component-override', severity: 'error', readme: 'No inline style for color, spacing or type on a Dialtone component (an element with its class): use its modifier classes, or say what it can\'t do.' },
  { id: 'legacy-class', severity: 'error', readme: 'No deprecated or legacy classes: pixel-named utilities (`d-ml8`, `d-h32`), `d-stack8` and `d-flow8`, `d-input--error`, the CSS-only tab (`d-tab`, `d-tab--selected`). Use the Dialtone 10 names; tabs are DtTab\'s `d-tablist__item` buttons. For an inverted look, use a theme boundary, not `d-btn--inverted` or `d-tablist--inverted` (Dialtone 10 deprecates them).' },
  { id: 'base-color', severity: 'error', readme: 'No base colors, as tokens (`--dt-color-purple-600`, `--dt-color-black-900`) or as utilities (`d-bgc-purple-100`, `d-fc-black-900`): Dialtone deprecates them because they ignore brand and contrast modes. If no semantic token fits, don\'t pick one: name the part that needs a color, for a product designer to decide.' },
  { id: 'raw-color', severity: 'error', readme: 'No raw colors: no hex, `rgb()`, `hsl()`, `oklch()` or named colors. `transparent` and `currentColor` are fine.' },
  { id: 'raw-size', severity: 'error', readme: 'No raw sizes: padding, margins and gaps from `--dt-spacing-*`, widths and heights from `--dt-layout-*`, radii from `--dt-size-radius-*`, border widths from `--dt-size-border-*`. Only the artboard frame\'s own width and height are px. A copied open frame keeps the positions Dialtone measured for it (its `transform`, `inset` and sizes): those are part of the frame.' },
  { id: 'type', severity: 'error', readme: 'Text by class: a text style (`dt-text-body-md` and the rest), `dt-typography-button-*` on buttons, `dt-typography-inputs-*` in fields. No raw font sizes, weights or line heights.' },
  { id: 'font-shorthand', severity: 'warning', readme: 'Not `font: var(--dt-text-…)`: it renders, but the editor\'s Text style menu only sees the class.' },
  { id: 'logical', severity: 'warning', readme: 'Logical properties and classes: `padding-inline-start`, `margin-inline-end`, `inset-inline-start`, `text-align: start`, and `d-mis-*`, `d-pie-*`; not left and right (`d-ml-*`, `d-pr-*`).' },
  { id: 'deprecated', severity: 'error', readme: 'No deprecated tokens: `--dt-space-*`, the numbered `--dt-size-*` steps (negatives and percentages too), the `--dt-typography-*` composites other than button and inputs, or any token Dialtone marks deprecated.' },
  { id: 'unknown-token', severity: 'error', readme: 'Only tokens that exist: every `var(--dt-…)` must be one the system defines.' },
  { id: 'unknown-class', severity: 'warning', readme: 'Only classes the system defines: every `d-*` and `dt-*` class must be in `components/bundle.css` or a component\'s markup. On a control (a button, field or link) an unknown class is an error.' },
  { id: 'frame-text', severity: 'warning', readme: 'The artboard root has a text style class (`dt-text-body-md`): Dialtone\'s CSS sets the root font size to 10px.' },
  { id: 'name', severity: 'error', readme: 'Every control has a name a screen reader can read: its text, an `aria-label`, or an `aria-labelledby` that points at text on the artboard. An icon-only button needs an `aria-label` ("Remove Unread"); a field needs a `<label for>` or an `aria-label`. A placeholder isn\'t a name.' },
  { id: 'ids', severity: 'error', readme: 'Every id is unique, and every `for`, `aria-labelledby`, `aria-describedby` and `aria-controls` points at an id that\'s on the artboard. When you copy an example more than once, give each copy its own ids and update the references, `url(#…)` in SVGs included.' },
  { id: 'focus', severity: 'error', readme: 'Never hide the focus ring: no `outline: none` or `box-shadow: none` on `:focus` or `:focus-visible` unless the same rule draws another visible indicator.' },
  { id: 'contrast', severity: 'error', readme: 'Text and its background reach 4.5:1 in both themes (3:1 for 24px text, or 18.66px bold). Pick the pair by role, then check the ratio: some of Dialtone\'s own pairs miss it, such as warning text on the warning surface.' },
  { id: 'stack-fit', severity: 'warning', readme: 'Rows and columns are Stacks, not inline flex: a `display: flex` element whose direction, gap, alignment and wrap Stack can set is a Stack with them, mounted where the system has it or written as `d-stack` with those classes (`d-stack d-stack--row d-stack--gap-200`; the map is in `compose.md`). Keep inline flex only for what they can\'t set.' },
  { id: 'mounted-props', severity: 'error', readme: 'A mounted component (`<x-import component-from-global-scope="DialtoneProduct.Stack">`) takes only its own props, at a value its README lists: `gap="200"`, not `gap="12px"`; booleans as `{{ true }}` or `{{ false }}`.' },
  { id: 'mounted-style', severity: 'warning', readme: 'No inline style on a mounted component: its spacing, surface and type are props, and what they can\'t set goes on a wrapping element.' },
  { id: 'mount-fit', severity: 'warning', readme: 'Mount Stack, Box and Text where the system has them: in a canvas file, a `d-stack`, `d-box` or `d-text` element whose classes are all its props\' (`d-stack d-stack--row d-stack--gap-200`), on a tag its `as` lists and with no inline style, is the mounted one instead (`<x-import component-from-global-scope="DialtoneProduct.Stack" direction="row" gap="200">`), so the properties panel can edit it. The same goes for a mounted component with slots, such as Button: a `d-btn` whose children are its slots\' markup, an icon in its `d-btn__icon` span and a label, is `<x-import component-from-global-scope="DialtoneProduct.Button" importance="outlined" start-icon="phone">Call</x-import>`. Markup stays for what the props can\'t set, and inside a component\'s own markup.' },
  { id: 'fold-back', severity: 'warning', readme: 'No inline spacing over a Stack or Box class: an inline `gap` on a `d-stack`, or `padding`, `padding-inline` or `padding-block` on a `d-box` (what the properties panel writes), is the class at the nearest spacing stop instead, in place of the class it overrode; the same goes for a Stack\'s inline direction, alignment or wrap.' },
];
const RULE = Object.fromEntries(RULES.map(r => [r.id, r]));

const BASE_HUES = 'neutral|black|white|berry|blue|coral|gold|green|indigo|magenta|olive|purple|red|tan|teal';
const BASE_UTILITY = new RegExp(`^d-(bgc|fc|bc|bgg-from|bgg-to)-(${BASE_HUES})-\\d+$`);
export const tokenFamily = (name) => { // name: --dt-…
  let m;
  if ((m = /^--dt-color-(foreground|surface|border|link|brand|chart)-/.exec(name))) return m[1];
  if (new RegExp(`^--dt-color-(${BASE_HUES})(-|$)`).test(name)) return 'base';
  if ((m = /^--dt-(action|inputs|checkbox)-color-(foreground|background|border)-/.exec(name))) return `${m[1]}-${m[2]}`;
  if (/^--dt-shadow-/.test(name)) return 'shadow';
  if (/^--dt-color-/.test(name)) return 'color-other';
  return 'other';
};
const isColorFamily = (fam) => !['other', 'shadow'].includes(fam);

// Which property is being set, by role.
const propRole = (prop) => {
  if (/^(color|caret-color|text-decoration-color|-webkit-text-fill-color)$/.test(prop)) return 'text';
  if (/^background(-color)?$/.test(prop)) return 'background';
  if (/^(border|outline|column-rule)(-(block|inline|top|right|bottom|left)(-(start|end))?)?(-color)?$/.test(prop) || prop === 'outline-color' || prop === 'box-shadow') return 'border';
  if (/^(fill|stroke)$/.test(prop)) return 'graphic';
  if (prop === 'accent-color') return 'accent';
  return null;
};

// Allowed families per property role and element context. Buttons, fields and checkboxes take only their own
// component tokens, as Dialtone's button, input and checkbox CSS do. A separator may paint a border color as its
// background, as Dialtone's tabs, segmented control and progress bar do.
const COMPONENT = {
  button: { text: ['action-foreground'], background: ['action-background'], border: ['action-border', 'shadow'], graphic: ['action-foreground'] },
  field: { text: ['inputs-foreground'], background: ['inputs-background'], border: ['inputs-border', 'shadow'], graphic: ['inputs-foreground'] },
  // Dialtone's checkbox takes its unchecked background and disabled border from the inputs family.
  checkbox: { text: ['checkbox-foreground'], background: ['checkbox-background', 'inputs-background'], border: ['checkbox-border', 'inputs-border', 'shadow'], graphic: ['checkbox-foreground'], accent: ['checkbox-background'] },
};
const allowed = (role, ctx) => {
  for (const k of ['button', 'field', 'checkbox']) if (ctx[k]) return new Set(COMPONENT[k][role] ?? []);
  const a = new Set();
  if (role === 'text') { a.add('foreground'); if (ctx.link) a.add('link'); }
  if (role === 'background') { a.add('surface'); if (ctx.separator) a.add('border'); if (ctx.chart) a.add('chart'); if (ctx.brand) a.add('brand'); }
  if (role === 'border') { a.add('border'); a.add('shadow'); }
  if (role === 'graphic') { a.add('foreground'); a.add('surface'); a.add('border'); if (ctx.chart) a.add('chart'); if (ctx.brand) a.add('brand'); }
  if (role === 'accent') { a.add('checkbox-background'); }
  return a;
};
const where = (ctx) => (ctx.button ? 'on a button' : ctx.field ? 'in a field' : ctx.checkbox ? 'on a checkbox' : 'here');

// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const SIZE_PROP = /^(padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left|width|height|min-width|max-width|min-height|max-height|inline-size|block-size|min-inline-size|max-inline-size|min-block-size|max-block-size|border-radius|border(-[a-z]+)*-radius|border(-[a-z]+)*-width|outline-width|outline-offset|flex-basis)(-[a-z-]+)?$/;
const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(/i;
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const NAMED_COLOR = /(^|[\s,(])(white|black|red|green|blue|gray|grey|silver|yellow|orange|purple|pink|navy|teal|maroon|olive|lime|aqua|fuchsia)(?=$|[\s,)])/i;
const PHYSICAL = /^(margin|padding|border)-(left|right)(-|$)|^(left|right)$|^border-(top|bottom)-(left|right)-radius$/;
// A non-zero length: 0px is no size at all.
const RAW_LENGTH = /(^|[^\w.-])(-?(?:\d*\.)?\d+)(px|rem|em)\b/g;
const hasRawLength = (v) => [...v.matchAll(RAW_LENGTH)].some(m => Number(m[2]) !== 0);

// The parts of a value that aren't inside var(…) (raw values hide there).
const outsideVars = (v) => { let out = ''; let depth = 0; let i = 0;
  while (i < v.length) { if (v.startsWith('var(', i)) { depth++; i += 4; continue; } if (depth && v[i] === '(') depth++; else if (depth && v[i] === ')') depth--; else if (!depth) out += v[i]; i++; }
  return out; };

// ---------------------------------------------------------------- colors, for the contrast rule
// themes: { light: Map(--dt-x → raw value), dark: … } from bundle.css. A color resolves through var() to hex, rgb()
// or oklch(); anything else (relative colors, color-mix, gradients) isn't measured.
export function themeMapsFromCss (css) {
  const maps = {};
  for (const m of css.matchAll(/(?:^|\n)((?::root, )?\[data-theme="(light|dark)"\]) \{\n([\s\S]*?)\n\}/g)) {
    const map = new Map();
    for (const d of m[3].matchAll(/^\s*(--[a-z0-9-]+):\s*(.*);$/gm)) map.set(d[1], d[2]);
    maps[m[2]] = map;
  }
  return maps;
}
const resolveVar = (value, map, depth = 0) => {
  if (depth > 20) return null;
  return value.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (m, name, fallback) => {
    const v = map.get(name);
    if (v != null) return resolveVar(v, map, depth + 1) ?? m;
    return fallback != null ? fallback.trim() : m;
  });
};
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function parseColor (s) {
  const v = s.trim().toLowerCase().replace(/\s*!important$/, '');
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m;
  if ((m = /^#([0-9a-f]{3,8})$/.exec(v))) {
    const h = m[1].length <= 4 ? [...m[1]].map(c => c + c).join('') : m[1];
    if (![6, 8].includes(h.length)) return null;
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255,
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  const alphaOf = (x) => (x == null ? 1 : x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x));
  if ((m = /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(v))) {
    const ch = (x) => (x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x) / 255);
    return { r: ch(m[1]), g: ch(m[2]), b: ch(m[3]), a: alphaOf(m[4]) };
  }
  if ((m = /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(v))) {
    const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    const C = parseFloat(m[2]);
    const H = (parseFloat(m[3]) * Math.PI) / 180;
    const a = C * Math.cos(H);
    const b = C * Math.sin(H);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return {
      r: gamma(clamp01(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s2)),
      g: gamma(clamp01(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s2)),
      b: gamma(clamp01(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s2)),
      a: alphaOf(m[4]),
    };
  }
  return null;
}
const over = (top, under) => ({
  r: top.r * top.a + under.r * (1 - top.a),
  g: top.g * top.a + under.g * (1 - top.a),
  b: top.b * top.a + under.b * (1 - top.a),
  a: 1,
});
const luminance = (c) => 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b);
export const contrastRatio = (fg, bg) => {
  const [x, y] = [luminance(fg), luminance(bg)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export function resolveColor (value, map) {
  const r = resolveVar(value, map);
  return r && !/var\(/.test(r) ? parseColor(r) : null;
}

// decls: [{ prop, value, ctx: {button, field, checkbox, link, chart, brand, frame}, where, group, sel?, runtime? }]
// themes (optional): theme maps from themeMapsFromCss(), for the contrast rule.
export function checkStyles (decls, { defined, deprecated = new Set(), themes } = {}) {
  const findings = [];
  const add = (id, d, msg) => findings.push({
    rule: id,
    severity: RULE[id].severity,
    where: d.where,
    prop: d.prop,
    value: d.value,
    message: msg,
  });
  for (const d of decls) {
    const prop = d.prop.toLowerCase();
    const value = d.value;
    const bare = outsideVars(value);
    const tokens = [...value.matchAll(/var\(\s*(--dt-[a-z0-9-]+)/g)].map(m => m[1]);
    for (const t of tokens) {
      if (defined && !defined.has(t)) { add('unknown-token', d, `${t} isn't defined by the system`); continue; }
      if (/^--dt-space-/.test(t) || /^--dt-size-\d+$/.test(t) || deprecated.has(t)) { add('deprecated', d, `${t} is deprecated`); continue; }
      const fam = tokenFamily(t);
      if (fam === 'base') { add('base-color', d, `${t} is a base color; use the semantic token for this role`); continue; }
      if (SIZE_PROP.test(prop) && isColorFamily(fam)) { add('role', d, `${t} is a color token on ${prop}, a size`); continue; }
      const role = propRole(prop);
      if (!role || fam === 'other' || fam === 'color-other') continue;
      if (role === 'border' && prop === 'box-shadow' && fam === 'shadow') continue;
      const ok = allowed(role, d.ctx);
      if (!ok.has(fam)) add('role', d, `${t} is a ${fam.replace('-', ' ')} token on ${prop}; ${prop} ${where(d.ctx)} takes ${[...ok].filter(f => f !== 'shadow').map(f => f.replace('-', ' ')).join(', ') || 'no color token'}`);
    }
    // A url(#…) reference (a gradient or pattern paint) names an element, not a color: its #id isn't a hex value.
    const paint = bare.replace(/url\([^)]*\)/gi, '');
    if (RAW_COLOR.test(paint) || (propRole(prop) && NAMED_COLOR.test(paint))) add('raw-color', d, 'raw color value');
    if (SIZE_PROP.test(prop) || prop === 'transform') {
      const exempt = (d.ctx.frame && /^(width|height)$/.test(prop)) || d.runtime;
      if (!exempt && prop !== 'transform' && hasRawLength(bare)) add('raw-size', d, 'raw size; use a spacing, layout, radius or border token');
    }
    if (/^(font-size|font-weight|line-height|letter-spacing|font-family)$/.test(prop) && !tokens.length && !/^(inherit|initial|unset|normal)$/.test(value.trim())) add('type', d, 'raw type value; use a text style class');
    if (prop === 'font' && /var\(--dt-(text|typography)-/.test(value)) add('font-shorthand', d, 'set the text style with its class instead');
    else if (prop === 'font' && !tokens.length && !/^(inherit|initial|unset)$/.test(value.trim())) add('type', d, 'raw font; use a text style class');
    if (!d.runtime && (PHYSICAL.test(prop) || (/^(text-align|float|clear)$/.test(prop) && /\b(left|right)\b/.test(value)))) add('logical', d, 'physical direction; use the logical property or value');
  }
  // Per rule or element: a focus style that hides the ring, and text on a background below AA.
  const groups = new Map();
  for (const d of decls) if (d.group != null) (groups.get(d.group) ?? groups.set(d.group, []).get(d.group)).push(d);
  for (const list of groups.values()) {
    const get = (re) => list.filter(d => re.test(d.prop.toLowerCase()));
    const none = (d) => /^(none|0|0px)(\s*!important)?$/i.test(d.value.trim());
    if (/:focus/.test(list[0].sel ?? '')) {
      const outlineOff = get(/^outline(-style|-width)?$/).some(none);
      const shadowOff = get(/^box-shadow$/).some(none);
      const shadowOn = get(/^box-shadow$/).some(d => !none(d));
      const outlineOn = get(/^outline(-style|-width|-color)?$/).some(d => !none(d));
      // A border draws only with a width: `border: 0 solid …` or `border-width: 0` draws nothing.
      const zeroWidth = (d) => /^(border|border-[a-z-]*width)$/.test(d.prop.toLowerCase())
        && /^(0|0px)(\s|$)/.test(d.value.trim());
      const borderOn = get(/^border(-[a-z-]+)?$/).some(d => !none(d) && !zeroWidth(d));
      if ((outlineOff && !shadowOn && !borderOn) || (shadowOff && !outlineOn && !borderOn)) add('focus', list[0], `${list[0].sel} hides the focus indicator and draws none in its place`);
    }
    if (themes) {
      const fg = get(/^color$/).at(-1);
      const bg = get(/^background(-color)?$/).at(-1);
      if (fg && bg) {
        const large = get(/^font-size$/).some(d => parseFloat(resolveVar(d.value, themes.light ?? new Map())) >= 24);
        const min = large ? 3 : 4.5;
        const misses = [];
        for (const [theme, map] of Object.entries(themes)) {
          const b = resolveColor(bg.value, map);
          const f = resolveColor(fg.value, map);
          if (!b || !f || b.a < 1) continue;
          const ratio = contrastRatio(f.a < 1 ? over(f, b) : f, b);
          if (ratio < min) misses.push(`${theme[0].toUpperCase()}${theme.slice(1)} ${ratio.toFixed(2)}:1`);
        }
        if (misses.length) add('contrast', fg, `${fg.value} on ${bg.value}: ${misses.join(', ')}, under ${min}:1`);
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------- HTML → declarations and elements
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SVG_INTERNAL = new Set(['svg', 'path', 'g', 'circle', 'rect', 'line', 'polyline', 'polygon', 'defs', 'use', 'title', 'br', 'clippath', 'lineargradient', 'radialgradient', 'stop', 'mask', 'symbol', 'ellipse', 'text', 'tspan', 'pattern', 'filter']);
const parseDecls = (text) => text.split(';').map(s => s.trim()).filter(Boolean).map(s => {
  const i = s.indexOf(':');
  return i > 0 ? { prop: s.slice(0, i).trim(), value: s.slice(i + 1).trim() } : null;
}).filter(Boolean);
const attr = (attrs, name) => { const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(attrs); return m ? (m[2] ?? m[3]) : null; };
// A chart drawn in HTML puts its bars in the chart's graphic and its swatches in a legend. Chart context is an element
// (or an ancestor) whose class, id or aria-label names a chart, graph or legend as a whole word, in any case or as a
// camelCase part ("chart-title", "bar-chart", "GRAPH: Calls", "callsChart", "Legend"; not "typography", "configure",
// "hero-graphic", "isGraphical" or a BEM "__legend" part), or a <figure> or role="img" element labelled by one
// (aria-labelledby="calls-chart-title"). A figure, role="img" or <svg> alone isn't enough: a photo, a status dot or an
// icon isn't a chart. aria-labelledby counts only on the graphic itself, so a section the chart's title labels isn't
// all chart. The README's role rule tells Claude to name a chart this way.
const CHART_WORD = /(?:^|[^A-Za-z_])(?:charts?|graphs?|legends?)(?![a-z])/i;
const CHART_CAMEL = /[a-z](?:Charts?|Graphs?|Legends?)(?![a-z])/;
const isChartName = (s) => CHART_WORD.test(s) || CHART_CAMEL.test(s);
const isChartRegion = (e) => isChartName(e.cls) || ['id', 'aria-label'].some(a => isChartName(e.attrs?.[a] ?? ''))
  || ((e.tag === 'figure' || e.role === 'img') && isChartName(e.attrs?.['aria-labelledby'] ?? ''));
// In a stylesheet, a rule whose selector has a chart-named class or id.
const chartSelector = (sel) => [...sel.matchAll(/[.#]([\w-]+)/g)].some(m => isChartName(m[1]));
// What a selector targets, read without its :not(…) groups (input:not([type=checkbox]) is a field, not a checkbox).
const ctxFromSelector = (selIn) => { const sel = selIn.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''); return {
  button: /button|btn|\[role=["']?button/i.test(sel),
  // A checkbox input (input[type=checkbox], .d-checkbox) takes the checkbox's roles, not a field's.
  field: !/checkbox/i.test(sel) && /input|textarea|select|field/i.test(sel),
  checkbox: /checkbox/i.test(sel),
  link: /(^|[\s>+~,(])a([.#:[\s>+~,)]|$)|:link|:visited/i.test(sel),
  chart: chartSelector(sel),
  brand: /brand|logo|cover/i.test(sel),
  separator: /(^|[\s>+~,])hr\b|divider|separator/i.test(sel),
  frame: false,
}; };

// Inline styles a Dialtone component sets on its own parts at runtime, captured with the markup: they aren't the
// author's sizes. Floating UI and tippy place an open layer with position, inset, margin and a translate; the
// multi-select pads its input past its chips; the virtual scroller and the slider place their items; Collapsible
// sizes its anchor from its max-width prop. `captured` (from the generator's role data) holds the exact classes and
// style of every runtime-styled element in Dialtone's own rendered markup, so a copy of it passes.
const RUNTIME_INLINE = [
  { within: /(^|\s)d-combobox-multi-select__(input-wrapper|chip-wrapper)(\s|$)/, on: /./, props: ['padding-inline-start', 'top', 'min-height', 'height', 'min-width'] },
  { on: /(^|\s)d-combobox-multi-select__chip-wrapper(\s|$)/, props: ['top'] },
  { on: /(^|\s)vue-recycle-scroller__item-(view|wrapper)(\s|$)/, props: ['transform', 'min-width', 'min-height'] },
  { on: /(^|\s)d-slider__(mark|indicator)(\s|$)/, props: ['transform', 'inset-inline-start', 'width'] },
  { on: /(^|\s)(tippy-box|tippy-svg-arrow|d-popover__dialog)(\s|$)/, props: ['max-width', 'left', 'transform', 'min-inline-size', 'max-inline-size', 'inline-size'] },
];
const POSITIONED = (decls) => decls.some(d => d.prop === 'position' && /absolute|fixed/.test(d.value)) && decls.some(d => /^(inset|top|left|right|bottom)$/.test(d.prop)) && decls.some(d => d.prop === 'transform' && /translate/.test(d.value));
const POSITION_PROPS = /^(inset|top|left|right|bottom|transform|margin)$/;

// Collects every style declaration in an HTML or .dc.html document, with its element context.
export function stylesFromHtml (html, file, opts) {
  return walkHtml(html, file, opts).decls;
}

// Every element in the design's scope (inside <x-dc> when the file has one, else the whole body), with its classes,
// its inline style declarations, its text, the attributes the name and id rules read, and whether it's the artboard
// frame (the first element in scope).
export function elementsFromHtml (html, file, opts) {
  return walkHtml(html, file, opts).elements;
}

// An interactive artboard's script can compute a class: class="{{saveClass}}" with saveClass: 'd-btn' + (… ? ' d-btn--primary' : '')
// in its renderVals(). Put every class that property's expression can give in its place, so the rules see them. A
// binding whose property isn't found stays as written, and the element's control rules are skipped.
export function resolveBoundClasses (html) {
  const script = (html.match(/<script[^>]*data-dc-script[^>]*>([\s\S]*?)<\/script>/i) ?? [])[1] ?? '';
  return html.replace(/class="\{\{\s*([\w.]+)\s*\}\}"/g, (all, name) => {
    const key = name.split('.').pop();
    const m = script.match(new RegExp(`(?:^|[\\s,{])${key}\\s*:\\s*([^\\n]+)`));
    if (!m) return all;
    const classes = [...m[1].matchAll(/'([^']*)'|"([^"]*)"/g)].flatMap(x => (x[1] ?? x[2]).trim().split(/\s+/))
      .filter(c => /^[a-z][\w-]*$/i.test(c) && !/-$/.test(c));
    return classes.length ? `class="${[...new Set(classes)].join(' ')}"` : all;
  });
}

const NAME_ATTRS = ['id', 'for', 'href', 'title', 'alt', 'value', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant'];
export const styleKey = (classes, style) => `${[...classes].sort().join(' ')}|${parseDecls(style).map(d => `${d.prop}:${d.value}`).join(';')}`;

// An attribute in a start tag: its name, then an optional quoted or bare value.
const ATTR = /([^\s"'=<>/`]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
function walkHtml (htmlIn, file, { captured } = {}) {
  const html = resolveBoundClasses(htmlIn);
  const elements = [];
  const hasXdc = /<x-dc[\s>]/i.test(html);
  let firstInScope = true;
  const decls = [];
  let group = 0;
  const lineAt = (i) => html.slice(0, i).split('\n').length;
  // <style> blocks: plain rules (no nesting).
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const css = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
    for (const r of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = r[1].trim();
      if (/^@/.test(sel)) continue;
      const g = group++;
      for (const d of parseDecls(r[2])) decls.push({ ...d, ctx: ctxFromSelector(sel), sel, group: g, where: `${file}:${lineAt(m.index)} ${sel}` });
    }
  }
  // Elements and inline styles, with the element and its ancestors as context.
  const body = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, m => ' '.repeat(m.length));
  const stack = [];
  const ids = [];
  let frameSeen = false;
  let last = 0;
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    // Text since the last tag belongs to every open element, unless it's hidden from assistive technology.
    const text = body.slice(last, m.index).replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
    last = m.index + m[0].length;
    const top = stack[stack.length - 1];
    if (text.trim() && !top?.hidden) for (const e of stack) e.text += text;
    // Text straight inside the open element (rule mount-fit reads a slot's text).
    if (text.trim() && top) top.own += text;
    const [, close, tagRaw, attrs, selfClose] = m;
    const tag = tagRaw.toLowerCase();
    if (close) {
      const i = stack.lastIndexOf(stack.findLast(e => e.tag === tag));
      if (i >= 0) stack.length = i;
      continue;
    }
    const style = attr(attrs, 'style');
    // SVG presentation attributes (fill="…", stroke="…") are colors too: read them as declarations. Not inside
    // Dialtone's own icon and illustration artwork (an svg with d-icon or d-illustration), which designs copy as is.
    const artwork = stack.some(e => e.tag === 'svg' && /(^|\s)d-(icon|illustration)(\s|$)/.test(e.cls))
      || (tag === 'svg' && /(^|\s)d-(icon|illustration)(\s|$)/.test(attr(attrs, 'class') ?? ''));
    const presentation = artwork ? [] : ['fill', 'stroke'].map(p => ({ prop: p, value: attr(attrs, p) })).filter(d => d.value != null);
    const styleDecls = [...(style ? parseDecls(style) : []), ...presentation];
    const el = {
      tag, role: attr(attrs, 'role'), type: (attr(attrs, 'type') ?? '').toLowerCase(), cls: attr(attrs, 'class') ?? '', text: '',
      attrs: Object.fromEntries(NAME_ATTRS.map(n => [n, attr(attrs, n)]).filter(([, v]) => v != null)),
      hidden: !!top?.hidden || attr(attrs, 'aria-hidden') === 'true' || /(?:^|\s)hidden(?=[\s=/]|$)/.test(attrs) || styleDecls.some(d => d.prop === 'display' && /^none/.test(d.value)) || tag === 'template',
      label: stack.findLast(e => e.tag === 'label'),
      // Its attributes as written, its child elements and its own text, for rule mount-fit's slots.
      raw: attrs, kids: [], own: '',
    };
    if (top) top.kids.push(el);
    const chain = [...stack, el];
    const inScope = hasXdc ? (chain.some(e => e.tag === 'x-dc') && !chain.some(e => e.tag === 'helmet') && tag !== 'x-dc')
      : chain.some(e => e.tag === 'body') && tag !== 'body';
    if (inScope && el.attrs.id) ids.push({ id: el.attrs.id, where: `${file}:${lineAt(m.index)} <${tag}>` });
    if (inScope && !SVG_INTERNAL.has(tag) && tag !== 'script' && tag !== 'style') {
      elements.push({
        tag, type: el.type, role: el.role, classes: el.cls.split(/\s+/).filter(Boolean),
        style: styleDecls, frame: firstInScope, node: el,
        attrNames: [...attrs.matchAll(ATTR)].map(a => a[1].toLowerCase()),
        // Inside DtProse (d-prose), plain HTML is the point: it styles rendered Markdown and CMS content.
        prose: stack.some(e => /(^|\s)d-prose(\s|$)/.test(e.cls)),
        ancestors: stack.map(e => e.cls).join(' '),
        where: `${file}:${lineAt(m.index)} <${tag}${el.cls ? ` class="${el.cls.slice(0, 60)}"` : ''}>`,
      });
      firstInScope = false;
    }
    if (styleDecls.length && inScope) {
      const ctx = {
        button: chain.some(e => e.tag === 'button' || e.role === 'button' || /\bd-btn\b/.test(e.cls)),
        field: chain.some(e => ['input', 'textarea', 'select'].includes(e.tag) && e.type !== 'checkbox' && e.type !== 'radio'),
        checkbox: chain.some(e => e.type === 'checkbox' || e.role === 'checkbox' || /checkbox/.test(e.cls)),
        link: chain.some(e => e.tag === 'a'),
        chart: chain.some(isChartRegion),
        brand: chain.some(e => /brand|logo/i.test(e.cls)),
        separator: el.tag === 'hr' || el.role === 'separator' || /divider|separator/i.test(el.cls),
        // The artboard frame is the first element with a style attribute; presentation attributes alone don't make one.
        frame: !!style && !frameSeen,
      };
      if (style) frameSeen = true;
      const ancestors = stack.map(e => e.cls).join(' ');
      const positioned = POSITIONED(styleDecls);
      const isCaptured = !!style && captured?.has(styleKey(el.cls.split(/\s+/).filter(Boolean), style));
      const g = group++;
      for (const d of styleDecls) {
        const p = d.prop.toLowerCase();
        const runtime = isCaptured || (positioned && POSITION_PROPS.test(p))
          || RUNTIME_INLINE.some(r => (
            r.props.includes(p) && (!r.on || r.on.test(el.cls)) && (!r.within || r.within.test(ancestors))
          ));
        decls.push({ ...d, ctx, group: g, runtime, where: `${file}:${lineAt(m.index)} <${tag}${el.cls ? ` class="${el.cls}"` : ''}>` });
      }
    }
    if (!VOID.has(tag) && !selfClose) stack.push(el);
  }
  return { decls, elements, ids };
}

// The id rules: unique ids, and references that resolve. Reads every element in scope, SVG parts included.
export function idsFromHtml (html, file) {
  return walkHtml(html, file).ids;
}

// ---------------------------------------------------------------- markup rules (classes, elements, names, ids)
const TEXT_INPUT = new Set(['', 'text', 'email', 'search', 'tel', 'url', 'password', 'number', 'date', 'time']);
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const OVERRIDE_PROP = /^(color|background(-color)?|border(-[a-z-]+)?|outline(-[a-z]+)?|box-shadow|padding(-[a-z-]+)?|margin(-[a-z-]+)?|gap|font(-[a-z]+)?|line-height|letter-spacing)$/;
const PHYSICAL_CLASS = /^d-(ml|mr|pl|pr|l|r)-(.+)$/;
// Inline styles a Dialtone component sets on its own parts at runtime, so they aren't overrides: DtComboboxMultiSelect
// pads its input past the chips it shows.
const OVERRIDE_RUNTIME = [
  { within: /(^|\s)d-combobox-multi-select__input-wrapper(\s|$)/, props: ['padding-inline-start'] },
];
const LOGICAL_TWIN = { ml: 'mis', mr: 'mie', pl: 'pis', pr: 'pie', l: 'iis', r: 'iie' };
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const CONTROL_ROLES = /^(button|link|tab|checkbox|radio|switch|menuitem|menuitemcheckbox|menuitemradio|option|combobox|slider|spinbutton|textbox|searchbox|treeitem)$/;
const REF_ATTRS = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant'];
const isControl = (el) => {
  if (el.role) return CONTROL_ROLES.test(el.role);
  if (['button', 'select', 'textarea'].includes(el.tag)) return true;
  if (el.tag === 'a') return el.node?.attrs.href != null;
  if (el.tag === 'input') return el.type !== 'hidden';
  return false;
};

// The Stack classes an inline flex container could be instead, or null when Stack's classes can't set what it does.
// stack: { base: { property: value }, classes: { 'd-stack--row': { 'flex-direction': 'row', 'align-items': 'center' }, … } }
// from the build (lib/primitives.mjs stackDeclarations, read from bundle.css). A container's own CSS defaults stand
// for what it leaves out: a row, stretched, packed at the start, no gap, no wrap.
const FLEX_SET = /^(display|flex-direction|gap|align-items|justify-content|flex-wrap)$/;
const FLEX_OTHER = /^(flex-flow|row-gap|column-gap|place-content|place-items|align-content)$/;
const NORMAL = {
  'align-items': { 'flex-start': 'start', 'flex-end': 'end', normal: 'stretch', initial: 'stretch' },
  'justify-content': { 'flex-start': 'start', 'flex-end': 'end', normal: 'start', initial: 'start', left: 'start' },
};
const norm = (prop, v) => (v == null ? v : NORMAL[prop]?.[v] ?? v);
export function stackFit (style, stack) {
  if (!stack) return null;
  const get = (p) => style.filter(d => d.prop.toLowerCase() === p).map(d => d.value.trim().toLowerCase()).at(-1);
  if (get('display') !== 'flex' || style.some(d => FLEX_OTHER.test(d.prop.toLowerCase()))) return null;
  const want = {
    'flex-direction': get('flex-direction') ?? 'row',
    'align-items': norm('align-items', get('align-items') ?? 'normal'),
    'justify-content': norm('justify-content', get('justify-content') ?? 'normal'),
    gap: get('gap') ?? '0',
    'flex-wrap': get('flex-wrap') ?? 'nowrap',
  };
  const now = Object.fromEntries(Object.entries(stack.base).map(([p, v]) => [p, norm(p, v)]));
  now['flex-wrap'] = 'nowrap';
  // Single-purpose classes first; a class that also sets something already settled must leave it as wanted.
  const classes = Object.entries(stack.classes).sort(([, a], [, b]) => Object.keys(a).length - Object.keys(b).length);
  const out = ['d-stack'];
  const settled = new Set();
  for (const prop of ['flex-direction', 'align-items', 'justify-content', 'gap', 'flex-wrap']) {
    if (!(now[prop] === want[prop] || (prop === 'gap' && /^0(px)?$/.test(want.gap) && /^0(px)?$/.test(now.gap ?? '')))) {
      const keeps = (ds) => Object.entries(ds)
        .every(([p, v]) => p === prop || !settled.has(p) || norm(p, v) === want[p]);
      const hit = classes.find(([, ds]) => norm(prop, ds[prop]) === want[prop] && keeps(ds));
      if (!hit) return null;
      out.push(hit[0]);
      for (const [p, v] of Object.entries(hit[1])) now[p] = norm(p, v);
    }
    settled.add(prop);
  }
  return out;
}

// The class an inline style on a Stack or Box should be (the properties panel writes inline gap and padding over the
// classes). fold: { 'd-stack': { gap: [{ class, token, px }] }, 'd-box': { padding, 'padding-inline', 'padding-block' } }
// from the build (lib/primitives.mjs foldStops); stack: what each Stack class sets. Returns one finding per declaration
// it can fold: the class at the nearest stop (a tie takes the smaller), and the class of the same prop it replaces.
const toPx = (v, stops) => {
  const t = /^var\((--dt-spacing-[a-z0-9-]+)\)$/.exec(v)?.[1];
  if (t) return stops.find(s => s.token === t)?.px ?? null;
  const n = /^(-?\d*\.?\d+)(px)?$/.exec(v);
  return n && (n[2] || parseFloat(n[1]) === 0) ? parseFloat(n[1]) : null;
};
const nearest = (px, stops) => stops
  .reduce((best, s) => (Math.abs(s.px - px) < Math.abs(best.px - px) ? s : best), stops[0]);
export function foldBack (el, { fold, stack }) {
  const base = ['d-stack', 'd-box'].find(b => el.classes.includes(b));
  if (!base || !fold?.[base]) return [];
  const out = [];
  for (const d of el.style) {
    const prop = d.prop.toLowerCase();
    const value = d.value.trim().toLowerCase();
    // Box's padding shorthand with two values is its block and inline padding.
    const parts = base === 'd-box' && prop === 'padding' && value.split(/\s+/).length === 2
      ? value.split(/\s+/).map((v, i) => [i ? 'padding-inline' : 'padding-block', v])
      : [[prop, value]];
    const picks = [];
    for (const [p, v] of parts) {
      const stops = fold[base][p];
      if (!stops?.length) continue;
      const px = toPx(v, stops);
      if (px == null) continue;
      const s = nearest(px, stops);
      const old = el.classes.find(c => c !== s.class && stops.some(x => x.class === c));
      picks.push(`${s.class} (${s.px}px${s.px === px ? '' : `, the nearest stop to ${px}px`})${old ? ` in place of ${old}` : ''}`);
    }
    // A Stack's direction, alignment or wrap: the class that sets just that (single-purpose first).
    if (!picks.length && base === 'd-stack' && stack && /^(flex-direction|align-items|justify-content|flex-wrap)$/.test(prop)) {
      const hit = Object.entries(stack.classes)
        .sort(([, a], [, b]) => Object.keys(a).length - Object.keys(b).length)
        .find(([, ds]) => norm(prop, ds[prop]) === norm(prop, value));
      if (hit) picks.push(hit[0]);
    }
    if (picks.length) {
      const kind = base === 'd-stack' ? 'Stack' : 'Box';
      out.push({ prop: d.prop, value: d.value, message: `inline ${d.prop}: ${d.value} on a ${kind}: use ${picks.join(' and ')}, and drop ${d.prop} from the style` });
    }
  }
  return out;
}

// data: { componentBases: [d-btn, …], deprecatedClasses: { cls: 'use …' }, knownClasses: Set, buttonClasses: Set,
// stack: what each Stack class sets (stackFit), fold: the Stack and Box spacing stops (foldBack) }; ids: from the same
// walk.
export function checkMarkup (
  elements,
  { componentBases = [], deprecatedClasses = {}, knownClasses, buttonClasses, stack, fold } = {},
  ids,
) {
  const findings = [];
  const add = (id, el, msg, severity = RULE[id].severity) => findings.push({ rule: id, severity, where: el.where, prop: 'class', value: el.classes.join(' '), message: msg });
  const isComponent = (c) => componentBases.some(b => c === b || c.startsWith(`${b}--`) || c.startsWith(`${b}__`));
  // A button's own class: one Dialtone itself puts on a <button> (d-btn, d-chip__close, d-tablist__item, a clickable
  // d-avatar), from the role data; without that list, a component base or part. Never a utility like d-p-200, and
  // never another component's class (<button class="d-card">).
  const isButtonClass = (c) => (buttonClasses ? buttonClasses.has(c) : c === 'd-btn' || /^d-btn--/.test(c) || isComponent(c) || /__/.test(c));
  const byId = new Map(elements.filter(e => e.node?.attrs.id).map(e => [e.node.attrs.id, e]));
  const labelsFor = new Map();
  for (const e of elements) if (e.tag === 'label' && e.node?.attrs.for) labelsFor.set(e.node.attrs.for, e.node.text);
  const nameOf = (el) => {
    const a = el.node?.attrs ?? {};
    if (a['aria-labelledby']) { const t = a['aria-labelledby'].split(/\s+/).map(id => byId.get(id)?.node.text ?? '').join(' ').trim(); if (t) return t; }
    if (a['aria-label']?.trim()) return a['aria-label'].trim();
    // Labelable elements (HTML): a <label for> or a wrapping <label> names them, a button included.
    if (['input', 'select', 'textarea', 'button', 'meter', 'output', 'progress'].includes(el.tag)) {
      if (a.id && labelsFor.get(a.id)?.trim()) return labelsFor.get(a.id).trim();
      if (el.node?.label?.text.trim()) return el.node.label.text.trim();
      if (el.tag === 'input' && /^(submit|button|reset)$/.test(el.type) && a.value) return a.value;
    }
    if (!['input', 'select', 'textarea'].includes(el.tag) && el.node?.text.trim()) return el.node.text.trim();
    return a.title?.trim() ?? '';
  };
  for (const el of elements) {
    const dt = el.classes.filter(c => /^(d|dt)-/.test(c));
    // Every control needs a name, whatever its classes.
    const control = isControl(el);
    if (control && !el.node?.hidden && !nameOf(el)) {
      const what = el.role ?? (el.type ? `${el.tag} (${el.type})` : el.tag);
      add('name', el, `${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what} with no accessible name: give it text, an aria-label, or a label`);
    }
    // A class the script computes that couldn't be read: don't call the control hand-built.
    if (el.classes.some(c => c.startsWith('{{'))) { for (const c of dt) if (deprecatedClasses[c]) add('legacy-class', el, `${c} is deprecated: ${deprecatedClasses[c]}`); continue; }
    if (el.prose && ['a', 'button', 'input', 'textarea', 'select'].includes(el.tag) && !dt.length) continue;
    if (el.tag === 'button' && !el.classes.some(isButtonClass)) add('component-first', el, 'a hand-built <button>: use Dialtone\'s button markup (d-btn) or the component\'s own button class');
    if (el.tag === 'input' && el.type === 'checkbox' && !el.classes.includes('d-checkbox')) add('component-first', el, 'a hand-built checkbox: use Dialtone\'s checkbox markup (d-checkbox)');
    if (el.tag === 'input' && el.type === 'radio' && !el.classes.includes('d-radio')) add('component-first', el, 'a hand-built radio: use Dialtone\'s radio markup (d-radio)');
    if (el.tag === 'input' && TEXT_INPUT.has(el.type) && !el.classes.some(c => c.startsWith('d-input'))) add('component-first', el, 'a hand-built field: use Dialtone\'s input markup (d-input)');
    if ((el.tag === 'textarea' || el.tag === 'select') && !el.classes.some(c => /^d-/.test(c))) add('component-first', el, `a hand-built <${el.tag}>: use Dialtone's markup`);
    // A link takes d-link or a component's own class; a utility alone (d-p-200) is still a plain link.
    if (el.tag === 'a' && !el.classes.some(c => c.startsWith('d-link') || isComponent(c))) add('component-first', el, 'a plain link: use Dialtone\'s link markup (d-link)');
    if (el.classes.some(isComponent)) {
      const over = el.style.filter(d => OVERRIDE_PROP.test(d.prop.toLowerCase()) && !OVERRIDE_RUNTIME.some(r => r.within.test(el.ancestors ?? '') && r.props.includes(d.prop.toLowerCase())));
      if (over.length) add('component-override', el, `inline ${over.map(d => d.prop).join(', ')} on a Dialtone component: use its modifier classes`);
    }
    for (const c of dt) {
      if (deprecatedClasses[c]) add('legacy-class', el, `${c} is deprecated: ${deprecatedClasses[c]}`);
      else if (/^d-(stack|flow)\d+$/.test(c)) add('legacy-class', el, `${c} is deprecated: use d-stack with a gap class (d-stack--gap-*)`);
      if (BASE_UTILITY.test(c)) add('base-color', el, `${c} paints a base color; use the semantic utility or token for the role (d-bgc-secondary, d-fc-primary…)`);
      const p = PHYSICAL_CLASS.exec(c);
      if (p) {
        const twin = `d-${LOGICAL_TWIN[p[1]]}-${p[2]}`;
        add('logical', el, `${c} is physical: use ${knownClasses?.has(twin) ? twin : 'its logical twin'}`);
      }
      if (knownClasses && !knownClasses.has(c)) add('unknown-class', el, `${c} isn't defined by the system`, control ? 'error' : 'warning');
    }
    if (el.frame && !el.classes.some(c => /^(dt-text-|dt-typography-|d-text)/.test(c))) add('frame-text', el, 'the artboard root has no text style class; Dialtone sets the root font size to 10px');
    // A flex container Stack's classes can be: not a control, not a component's own element, not already a Stack.
    if (stack && !control && !el.classes.includes('d-stack') && !el.classes.some(isComponent)) {
      const fit = stackFit(el.style, stack);
      if (fit) {
        const flex = el.style.filter(d => FLEX_SET.test(d.prop.toLowerCase()));
        findings.push({ rule: 'stack-fit', severity: RULE['stack-fit'].severity, where: el.where, prop: 'style', value: flex.map(d => `${d.prop}: ${d.value}`).join('; '), message: `a Stack fits this inline flex: class="${fit.join(' ')}", then drop ${flex.map(d => d.prop).join(', ')} from the style` });
      }
    }
    for (const f of foldBack(el, { fold, stack })) findings.push({ rule: 'fold-back', severity: RULE['fold-back'].severity, where: el.where, prop: f.prop, value: f.value, message: f.message });
  }
  // Ids: unique, and every reference resolves.
  if (ids) {
    const seen = new Map();
    for (const { id, where: w } of ids) {
      if (seen.has(id)) findings.push({ rule: 'ids', severity: 'error', where: w, prop: 'id', value: id, message: `id "${id}" is used again (first at ${seen.get(id)}): give each copy its own ids` });
      else seen.set(id, w);
    }
    for (const el of elements) {
      for (const a of REF_ATTRS) {
        const v = el.node?.attrs[a];
        if (!v) continue;
        for (const id of v.split(/\s+/).filter(Boolean)) if (!seen.has(id)) findings.push({ rule: 'ids', severity: 'error', where: el.where, prop: a, value: id, message: `${a} points at "${id}", which isn't on the artboard` });
      }
    }
  }
  return findings;
}

// Rules mounted-props and mounted-style: each <x-import> of the system's namespace names a component the bundle mounts,
// and each attribute is one of its props (kebab-case) at a listed value. A {{ }} hole is a value from renderVals and
// isn't read; a boolean takes {{ true }}, {{ false }}, "true" or "false"; a number a whole number, 1 or more. Inline
// style on one is flagged. Icon isn't checked here. `class`, `class-name` and `className` are the documented className
// prop (index.d.ts: more classes on its root), which the canvas passes as className.
// mounted: { namespace, components: { Stack: { gap: ['0', …], wrap: 'boolean' }, Text: { 'max-lines': 'number' },
// Button: { 'start-icon': 'icon' } }, icons: [names] }: a slot prop takes an icon name ('icon') or any text ('string').
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const X_IMPORT_ATTRS = /^(component-from-global-scope|class|class-name|classname|aria-[a-z-]+|data-[a-z0-9-]+|id|role|title|key)$/;
export function checkMountedImports (html, file, mounted) {
  if (!mounted) return [];
  const findings = [];
  const lineAt = (i) => html.slice(0, i).split('\n').length;
  const listed = (vals) => (vals.length <= 8 ? vals.join(', ') : `${vals.slice(0, 6).join(', ')} … ${vals.length} in all`);
  const error = (where, prop, value, message) => findings.push({ rule: 'mounted-props', severity: 'error', where, prop, value, message });
  for (const m of html.matchAll(/<x-import\b((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*\/?>/g)) {
    const attrs = [...m[1].matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)]
      .map(a => [a[1].toLowerCase(), a[2] ?? a[3]]);
    const from = attrs.find(([k]) => k === 'component-from-global-scope')?.[1] ?? '';
    const [ns, name] = from.split('.');
    if (ns !== mounted.namespace || name === 'Icon') continue;
    const where = `${file}:${lineAt(m.index)} <x-import ${from}>`;
    const comp = mounted.components[name];
    if (!comp) {
      error(where, undefined, undefined, `${from} isn't in the bundle: it has ${Object.keys(mounted.components).join(', ')} and Icon`);
      continue;
    }
    for (const [k, v] of attrs) {
      if (k === 'style') {
        findings.push({ rule: 'mounted-style', severity: 'warning', where, prop: 'style', value: v, message: `inline style on ${from}: set its spacing, surface and type with its props, and anything else on a wrapping element` });
        continue;
      }
      if (X_IMPORT_ATTRS.test(k)) continue;
      const p = comp[k];
      if (!p) { error(where, k, v, `${from} has no prop ${k}`); continue; }
      if (v === undefined || /^\{\{[\s\S]*\}\}$/.test(v.trim())) continue;
      if (p === 'string') continue;
      if (p === 'icon') {
        if (!(mounted.icons ?? []).includes(v)) error(where, k, v, `${k}="${v}" isn't one of Dialtone's icon names (components/Icon/README.md lists them)`);
        continue;
      }
      if (p === 'boolean') {
        if (!/^(true|false)$/.test(v)) error(where, k, v, `${k} is a boolean: write ${k}="{{ true }}" or ${k}="{{ false }}"`);
        continue;
      }
      if (p === 'number') {
        if (!/^[1-9][0-9]*$/.test(v)) error(where, k, v, `${k} is a whole number, 1 or more`);
        continue;
      }
      if (!p.includes(v)) error(where, k, v, `${k}="${v}" isn't one of ${from}'s values (${listed(p)})`);
    }
  }
  return findings;
}

// Rule mount-fit: markup a mounted component renders the same. fit: per mounted component (lib/mounted.mjs
// mountFitData) its base class, tag, default classes and the prop value each class or tag stands for. An element fits
// when it carries a base, every other class on it is a default or a prop value (one per prop; so a second base never
// fits), its tag is the root's or an `as` value, its attributes are ones an x-import passes, and its only inline style
// is a number prop's variable beside that prop's class. A component with slots (DtButton) also needs its children to
// be its slots' markup (fitSlots), each icon or text read back as its slot prop. Returns { name, props: [[label,
// value]] } or null.
const MOUNT_ATTRS = /^(class|style|id|role|title|aria-[a-z-]+|data-[a-z0-9-]+)$/;
const rawAttrs = (raw) => Object.fromEntries([...(raw ?? '').matchAll(/([^\s"'=<>/`]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)]
  .map(a => [a[1].toLowerCase(), a[2] ?? a[3] ?? a[4] ?? '']));
// A component with slots (fit.slots): its child elements, in order, must each be a slot's wrapper (its Dialtone
// classes exactly), an icon slot's holding one icon (an svg with d-icon--<name>, or a mounted Icon) and a text slot's
// only text, with no text straight inside the root. Returns the filled slots as bits, or null.
function fitSlots (el, f, take) {
  if ((el.node?.own ?? '').trim()) return null;
  const bits = f.slots.map(() => '0');
  let i = 0;
  for (const kid of el.node?.kids ?? []) {
    const kc = (kid.cls ?? '').split(/\s+/).filter(x => /^d-/.test(x)).sort().join(' ');
    while (i < f.slots.length && f.slots[i].classes.join(' ') !== kc) i++;
    if (i >= f.slots.length) return null;
    const s = f.slots[i];
    if (s.k === 'i') {
      if (kid.kids.length !== 1 || kid.own.trim()) return null;
      const icon = kid.kids[0];
      const a = rawAttrs(icon.raw);
      const name = icon.tag === 'svg' ? /(?:^|\s)d-icon--(?!size-)([a-z0-9-]+)/.exec(icon.cls)?.[1]
        : icon.tag === 'x-import' && /\.Icon$/.test(a['component-from-global-scope'] ?? '') ? a.name : null;
      if (!name || !take([s.label, name])) return null;
    } else if (s.k === 't') {
      if (kid.kids.length || !kid.own.trim() || !take([s.label, kid.own.trim()])) return null;
    }
    bits[i++] = '1';
  }
  return bits.join('');
}
export function mountFit (el, fit) {
  const hit = Object.entries(fit ?? {}).find(([, f]) => el.classes.includes(f.base));
  if (!hit) return null;
  const [name, f] = hit;
  const props = new Map();
  const take = ([label, value]) => (props.has(label) ? false : (props.set(label, value), true));
  // Attributes an x-import passes, and on a component with slots its root's own (type="button") or one a prop value
  // sets (disabled, type="submit").
  const attrs = f.slots ? rawAttrs(el.node?.raw) : {};
  for (const a of el.attrNames ?? []) {
    if (MOUNT_ATTRS.test(a)) continue;
    if (!f.slots) return null;
    if (f.attrs[a] === attrs[a]) continue;
    const p = f.attrValues[`${a}=${attrs[a]}`];
    if (!p || !take(p)) return null;
  }
  if (el.tag !== f.tag && !(f.tags[el.tag] && take(f.tags[el.tag]))) return null;
  const vars = new Map();
  const presence = new Set(Object.values(f.presence ?? {}).flat());
  const shown = [];
  for (const c of el.classes) {
    if (c === f.base || f.defaults.includes(c)) continue;
    if (f.classes[c]) { if (!take(f.classes[c])) return null; continue; }
    if (presence.has(c)) { shown.push(c); continue; }
    if (!f.numbers[c]) return null;
    vars.set(f.numbers[c][1], f.numbers[c][0]);
  }
  if (f.slots) {
    const bits = fitSlots(el, f, take);
    if (bits === null) return null;
    // The classes its filled slots add (d-btn--icon-only) are on it, and no others of theirs.
    if (shown.sort().join(' ') !== [...(f.presence[bits] ?? [])].sort().join(' ')) return null;
  }
  for (const d of el.style) {
    const label = vars.get(d.prop.trim());
    if (!label || !/^[1-9][0-9]*$/.test(d.value.trim()) || !take([label, d.value.trim()])) return null;
  }
  if ([...vars.values()].some(label => !props.has(label))) return null;
  return { name, props: [...props] };
}
// In a canvas file only (an export renders a mounted component as the same markup): not the artboard root, not in
// prose, and not inside a component's markup (an ancestor with a component's class or a part class).
export function checkMountFit (elements, { mounted, componentBases = [] } = {}) {
  if (!mounted?.fit) return [];
  const isComponent = (c) => /__/.test(c) || componentBases.some(b => c === b || c.startsWith(`${b}--`));
  const findings = [];
  for (const el of elements) {
    if (el.frame || el.prose || el.classes.some(c => c.startsWith('{{'))) continue;
    if ((el.ancestors ?? '').split(/\s+/).some(isComponent)) continue;
    const m = mountFit(el, mounted.fit);
    if (!m) continue;
    const kept = (el.attrNames ?? []).filter(a => a !== 'class' && a !== 'style' && MOUNT_ATTRS.test(a));
    const keptList = kept.length > 1 ? `${kept.slice(0, -1).join(', ')} and ${kept.at(-1)}` : kept[0];
    const xImport = `<x-import component-from-global-scope="${mounted.namespace}.${m.name}"${m.props.map(([k, v]) => ` ${k}="${v}"`).join('')}>`;
    findings.push({ rule: 'mount-fit', severity: RULE['mount-fit'].severity, where: el.where, prop: 'class', value: el.classes.join(' '), message: `the mounted ${m.name} renders this: ${xImport}${kept.length ? `, keeping its ${keptList}` : ''}, with its children inside` });
  }
  return findings;
}

// Everything the role check finds in one HTML document; mount-fit only in a canvas file.
export function checkHtml (html, file, { defined, deprecated, themes, classData = {}, captured } = {}) {
  const walked = walkHtml(html, file, { captured });
  return [
    ...checkStyles(walked.decls, { defined, deprecated, themes }),
    ...checkMarkup(walked.elements, classData, walked.ids),
    ...checkMountedImports(html, file, classData.mounted),
    ...(/\.dc\.html$/.test(file) ? checkMountFit(walked.elements, classData) : []),
  ];
}

export const readmeChecklist = () => RULES.map((r, i) => `${i + 1}. ${r.readme}`).join('\n');
