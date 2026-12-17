// Step 3 of the component cards: per component, an API table, a class map and a capped pairwise grid, from the
// Combinator's own code and data (render/combos.mjs) and the browser renders (render/browser-render.mjs).
//   API table   props with their values and defaults, slots and events (deprecated members left out, as the
//               Combinator hides them).
//   Class map   the Combinator's default preset rendered, then one prop value changed at a time: the classes each
//               value adds or removes, and on which element (and the attributes it changes).
//   Grid        the visual axes (props whose values change classes) crossed pairwise from the default preset: rows ×
//               columns on the card, the other axes picked per cell; up to MAX_COMBOS of its cells, deduped by
//               rendered markup, go in the README.

export const COMBO_PREFIX = 'combo/';
// Caps, set so step 3 adds 100-200 KB to the system: values per axis, axes per grid, the cell markup a grid is shaped
// for (2 × 2 at least) and the most a card shows (a grid of bigger cells stays out of the card, its cells still feed
// the README), and the README's combinations (one at least).
export const MAX_AXIS_VALUES = 6;
const MAX_COLS = 5;
export const MAX_AXES = 4;
export const GRID_BYTES = 1800;
export const CARD_GRID_BYTES = 4 * 1024;
export const MAX_COMBOS = 8;
export const COMBOS_BYTES = 1024;
const MAX_API_VALUES = 12;

export const code = (s) => `\`${s}\``;
// Prop values Dialtone 10's docs deprecate while its component metadata still lists them: marked in the API table,
// kept out of the class map's lines and the grids, and listed under the class map with what to use instead.
export const DEPRECATED_VALUES = {
  DtButton: { kind: { values: ['inverted'], why: 'deprecated in Dialtone 10 (button docs): for inverted styling put the button in a theme boundary, `data-theme="dark"` or `"light"` on a container (Dialtone\'s v-dt-mode)' } },
};
const deprecatedValue = (component, prop, raw) => (
  DEPRECATED_VALUES[component]?.[prop]?.values.includes(raw) ? DEPRECATED_VALUES[component][prop] : null
);
// A value as render/combos.mjs reports it: strings as they are, the rest as JSON (true, null).
const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
// A prop set to a value, as a template writes it: `size="300"`, `circle`, `:circle="false"`, `:open="null"`.
export const setting = (label, value) => (value === 'true' ? label : value === 'false' || value === 'null' ? `:${label}="${value}"` : `${label}="${value}"`);

// ---------------------------------------------------------------- markup diff
const SVG_INNER = new Set(['path', 'g', 'defs', 'clippath', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'use', 'mask', 'lineargradient', 'radialgradient', 'stop', 'symbol', 'title', 'desc', 'text', 'tspan', 'filter', 'pattern', 'image', 'foreignobject']);
// Attributes that hold ids (renamed per render) or classes (compared on their own).
const SKIP_ATTRS = new Set(['class', 'id', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'aria-details', 'aria-errormessage', 'aria-flowto', 'list', 'headers', 'form']);

// The elements of rendered markup in document order (an icon's SVG internals left out): tag, classes, attributes,
// and a key, the tag and its first block or element class (button.d-btn, span.d-btn__label).
export function elements (html, prefix = '') {
  const out = [];
  for (const m of html.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)((?:\s[^>]*?)?)\s*\/?>/g)) {
    const tag = m[1].toLowerCase();
    if (SVG_INNER.has(tag) || /^fe[a-z]/.test(tag)) continue;
    const attrs = new Map();
    for (const a of m[2].matchAll(/\s([^\s=/>]+)(?:="([^"]*)")?/g)) attrs.set(a[1], prefix ? (a[2] ?? '').split(prefix).join('#') : (a[2] ?? ''));
    const classes = (attrs.get('class') ?? '').split(/\s+/).filter(Boolean);
    const base = classes.find(c => /^d-/.test(c) && !c.includes('--')) ?? classes.find(c => !c.includes('--'));
    out.push({ tag, classes, attrs, key: base ? `${tag}.${base}` : tag });
  }
  return out;
}

// Elements paired in order by key, preferring pairs whose classes agree most (two buttons in a notice); the rest were
// added or removed.
const similarity = (x, y) => {
  const all = new Set([...x.classes, ...y.classes]);
  return all.size ? x.classes.filter(c => y.classes.includes(c)).length / all.size : 1;
};
function align (a, b) {
  const n = a.length;
  const m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const score = (i, j) => (a[i].key === b[j].key ? 1 + similarity(a[i], b[j]) : -1);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = Math.max(L[i + 1][j], L[i][j + 1], score(i, j) > 0 ? L[i + 1][j + 1] + score(i, j) : -1);
    }
  }
  const pairs = [];
  const onlyA = [];
  const onlyB = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const s = score(i, j);
    if (s > 0 && L[i][j] === L[i + 1][j + 1] + s) { pairs.push([a[i++], b[j++]]); continue; }
    if (L[i + 1][j] >= L[i][j + 1]) onlyA.push(a[i++]); else onlyB.push(b[j++]);
  }
  onlyA.push(...a.slice(i));
  onlyB.push(...b.slice(j));
  // An element whose block class changed (d-btn to d-link) is still the same element: pair leftovers by tag, in order.
  // Counted before pairing: splicing onlyB as pairs form would make a second same-tag leftover look unmatched.
  const restA = [];
  const tagCount = (list) => list.reduce((n, z) => n.set(z.tag, (n.get(z.tag) ?? 0) + 1), new Map());
  const [countA, countB] = [tagCount(onlyA), tagCount(onlyB)];
  for (const x of onlyA) {
    const k = onlyB.findIndex(y => y.tag === x.tag);
    if (k >= 0 && countA.get(x.tag) === countB.get(x.tag)) pairs.push([x, onlyB.splice(k, 1)[0]]);
    else restA.push(x);
  }
  return { pairs, removed: restA, added: onlyB };
}

// What changes from one render to another: per element, classes added and removed and attributes added, removed or
// changed; and elements added or removed. `layer` leaves out inline styles (a layer's position).
export function diff (baseHtml, html, { basePrefix = '', prefix = '', layer = false } = {}) {
  const { pairs, removed, added } = align(elements(baseHtml, basePrefix), elements(html, prefix));
  const els = [];
  for (const [x, y] of pairs) {
    const add = y.classes.filter(c => !x.classes.includes(c));
    const remove = x.classes.filter(c => !y.classes.includes(c));
    const names = new Set([...x.attrs.keys(), ...y.attrs.keys()].filter(k => !SKIP_ATTRS.has(k) && !(layer && k === 'style')));
    const attrs = { add: [], remove: [], change: [] };
    for (const k of names) {
      if (!x.attrs.has(k)) attrs.add.push(k);
      else if (!y.attrs.has(k)) attrs.remove.push(k);
      else if (x.attrs.get(k) !== y.attrs.get(k)) attrs.change.push(k);
    }
    if (add.length || remove.length || attrs.add.length || attrs.remove.length || attrs.change.length) {
      els.push({ key: x.key, add, remove, attrs });
    }
  }
  return { els, added: added.map(e => e.key), removed: removed.map(e => e.key) };
}

const counted = (keys) => {
  const n = new Map();
  for (const k of keys) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].map(([k, c]) => `${code(k)}${c > 1 ? ` ×${c}` : ''}`).join(', ');
};
// classesOnly: the class changes on elements both renders have, the signature of a visual change (an element shown or
// hidden, like a label or a layer, isn't one).
const MAX_PARTS = 4;
export function formatDiff (d, { classesOnly = false } = {}) {
  const parts = [];
  for (const e of d.els) {
    const bits = [...e.add.map(c => `+${code(c)}`), ...e.remove.map(c => `−${code(c)}`)];
    if (!classesOnly) {
      const at = [...e.attrs.add.map(a => `+${code(a)}`), ...e.attrs.remove.map(a => `−${code(a)}`), ...e.attrs.change.map(a => `${code(a)} changed`)];
      if (at.length) bits.push(`attributes ${at.join(' ')}`);
    }
    if (bits.length) parts.push(`${code(e.key)} ${bits.join(' ')}`);
  }
  if (classesOnly) return parts.join('; ');
  // The same change on several elements (a datepicker's weekdays) is one part; a change that touches many elements
  // is summed up after the first few.
  const grouped = [...parts.reduce((acc, p) => acc.set(p, (acc.get(p) ?? 0) + 1), new Map())].map(([p, n]) => (n > 1 ? `${p} (×${n})` : p));
  const shown = grouped.slice(0, MAX_PARTS);
  if (grouped.length > MAX_PARTS) shown.push(`and ${parts.length - grouped.slice(0, MAX_PARTS).reduce((s, p) => s + (Number(/\(×(\d+)\)$/.exec(p)?.[1]) || 1), 0)} more elements change`);
  if (d.added.length) shown.push(`adds ${d.added.length > 6 ? `${d.added.length} elements` : counted(d.added)}`);
  if (d.removed.length) shown.push(`removes ${d.removed.length > 6 ? `${d.removed.length} elements` : counted(d.removed)}`);
  return shown.join('; ');
}

// ---------------------------------------------------------------- API table
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
export function apiSection (apis) {
  const blocks = [];
  for (const c of apis) {
    // Props that only pass extra classes to a part (label-class) are listed together after the table.
    const classProps = c.api.props.filter(p => /-class$/.test(p.label) && !p.values?.length);
    const rows = c.api.props.filter(p => !classProps.includes(p)).map(p => {
      const bool = p.values?.length === 2 && p.values.includes('true') && p.values.includes('false');
      const values = p.values?.length && !bool
        ? `${p.values.slice(0, MAX_API_VALUES).map(v => `${code(cell(v))}${deprecatedValue(c.name, p.name, v) ? ' (deprecated)' : ''}`).join(', ')}${p.values.length > MAX_API_VALUES ? `, … (${p.values.length} in all)` : ''}`
        : bool ? 'boolean' : cell(p.types.join(' | ') || 'any');
      const dflt = p.required ? 'required' : p.default !== undefined && p.default !== '' ? code(cell(p.default.length > 40 ? `${p.default.slice(0, 39)}…` : p.default)) : '';
      return `| ${code(p.label)} | ${values}${p.parent ? ` (only with ${code(p.parent)})` : ''} | ${dflt} |`;
    });
    const tail = [
      classProps.length ? `Extra classes on a part: ${classProps.map(p => code(p.label)).join(', ')}.` : '',
      c.api.slots.length ? `Slots: ${c.api.slots.map(code).join(', ')}.` : '',
      c.api.events.length ? `Events: ${c.api.events.map(code).join(', ')}.` : '',
    ].filter(Boolean).join(' ');
    blocks.push(`### ${c.name}\n\n${rows.length ? `| Prop | Values | Default |\n|---|---|---|\n${rows.join('\n')}\n\n` : ''}${tail}`.trimEnd());
  }
  return `## Vue API\n\nFrom Dialtone's component metadata, with defaults from the Vue components. Deprecated props, slots and events are left out, as the Combinator hides them. On a canvas a prop is a class or an attribute in the markup: see the class map.\n\n${blocks.join('\n\n')}`;
}

// ---------------------------------------------------------------- class map
// sweep: render/combos.mjs's sweep for one component; byId: render results; returns the README section, the visual
// axes for the grid and counts.
export function classMap (c, byId) {
  const s = c.sweep;
  const id = (k) => `${COMBO_PREFIX}${c.name}/${k}`;
  const prefixOf = (k) => `${id(k).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}-`;
  const ok = (r) => r && r.html && (!r.error || /^Missing required prop/.test(r.error));
  const lines = [];
  const noChange = [];
  const rejected = [];
  const outcomes = {};
  const groups = new Map();
  const deprecatedLines = [];
  s.changes.forEach((ch, i) => {
    const baseKey = `base${ch.base ? `+${ch.base}` : ''}`;
    const base = byId.get(id(baseKey));
    const label = setting(ch.label, ch.value);
    const at = ch.base ? ` (with ${ch.base.split(',').map(code).join(', ')})` : '';
    const dep = deprecatedValue(c.name, ch.prop, ch.raw);
    if (dep) { deprecatedLines.push(`- ${code(label)}${at}: ${dep.why}.`); return; }
    if (ch.same) { noChange.push(code(label)); return; }
    const r = byId.get(id(i));
    if (!ok(base)) return;
    if (!ok(r)) {
      if (r?.error === 'rendered nothing') lines.push({ prop: ch.prop, text: `- ${code(label)}${at}: renders nothing.` });
      else rejected.push(`- ${code(label)}${at}: Dialtone rejects it in the default preset: "${(r?.error ?? 'no render').replace(/^error: /, '').slice(0, 110)}${(r?.error ?? '').length > 110 ? '…' : ''}"`);
      return;
    }
    const host = diff(base.html, r.html, { basePrefix: prefixOf(baseKey), prefix: prefixOf(i) });
    const layer = diff(base.layers ?? '', r.layers ?? '', { basePrefix: prefixOf(baseKey), prefix: prefixOf(i), layer: true });
    const text = [formatDiff(host), formatDiff(layer) && `in the open layer: ${formatDiff(layer)}`].filter(Boolean).join('; ');
    if (!text) { noChange.push(code(label)); return; }
    // A value that hides the component (Input's hidden) isn't a look to show in a grid.
    if (!ch.base && r.box?.height !== 0) {
      const sig = formatDiff(host, { classesOnly: true });
      if (sig) (outcomes[ch.prop] ??= []).push({ value: ch.raw, shown: ch.value, sig, bytes: r.html.length });
    }
    // Values whose change differs only by the value itself (d-btn--{value}) share a line.
    const tpl = typeof ch.raw === 'string' && ch.raw.length > 1
      ? text.replace(new RegExp(`(?<=[-_])${ch.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\`_-])`, 'g'), '{value}')
      : text;
    const gk = `${ch.prop}\u0000${ch.base}\u0000${tpl}`;
    if (!groups.has(gk)) {
      groups.set(gk, { prop: ch.prop, label: ch.label, at, tpl, text, values: [] });
      lines.push({ prop: ch.prop, group: gk });
    }
    groups.get(gk).values.push(ch.value);
  });
  const out = lines.map(l => {
    if (l.text) return l.text;
    const g = groups.get(l.group);
    if (g.values.length === 1) return `- ${code(setting(g.label, g.values[0]))}${g.at}: ${g.text}`;
    if (g.tpl !== g.text) return `- ${code(`${g.label}="{value}"`)}${g.at}, for ${g.values.map(code).join(', ')}: ${g.tpl}`;
    return `- ${g.values.map(v => code(setting(g.label, v))).join(', ')}${g.at}: ${g.text}`;
  });
  const skippedRules = s.skipped.filter(x => x.value !== undefined).map(x => `- ${code(setting(x.prop, x.value))}: ${x.why}.`);
  const notSwept = s.skipped.filter(x => x.value === undefined).map(x => `${code(x.prop)} (${x.why})`);
  const baseTemplate = s.bases[''].replace(/\s+/g, ' ').replace(/> </g, '><');
  const parts = [
    `## Class map\n\nThe Combinator's ${code(s.preset)} preset, ${code(baseTemplate.length > 160 ? `${baseTemplate.slice(0, 159)}…` : baseTemplate)}, rendered with one prop changed at a time: the classes each value adds (+) or removes (−), on which element (\`tag.class\`), and the attributes it changes. Use the same classes to show a variant in markup.`,
    out.join('\n'),
    deprecatedLines.length ? `Deprecated, not shown:\n\n${deprecatedLines.join('\n')}` : '',
    rejected.length ? `Rejected by Dialtone:\n\n${rejected.join('\n')}` : '',
    skippedRules.length ? `Left out by the Combinator's rules:\n\n${skippedRules.join('\n')}` : '',
    noChange.length ? `No change to the rendered markup: ${noChange.join(', ')}.` : '',
    notSwept.length ? `Not swept: ${notSwept.join(', ')}.` : '',
  ].filter(Boolean);
  return { text: parts.join('\n\n'), outcomes, counts: { changes: s.changes.length, lines: out.length, rejected: rejected.length } };
}

// The visual axes: props whose values change the component's own classes, each value kept once per distinct change,
// the default preset's value first. Enumerations with the most values first, then two-value props, in API order.
export function visualAxes (c, outcomes) {
  const axes = [];
  for (const [prop, list] of Object.entries(outcomes)) {
    const sw = c.sweep.swept[prop];
    if (!sw || sw.parent) continue;
    const seen = new Set(['']);
    const picked = [sw.base];
    for (const o of list) if (!seen.has(o.sig)) { seen.add(o.sig); picked.push(o.value); }
    if (picked.length < 2) continue;
    // In the order the API lists them (size 100 to 500), the default preset's value kept.
    const api = c.api.props.find(p => p.name === prop)?.values ?? [];
    const rank = (v) => { const i = api.indexOf(String(v)); return i < 0 ? -1 : i; };
    const keep = [sw.base, ...picked.slice(1, MAX_AXIS_VALUES)];
    const values = keep.sort((x, y) => rank(x) - rank(y));
    axes.push({
      prop,
      label: sw.label,
      base: sw.base,
      values,
      dropped: Math.max(0, picked.length - MAX_AXIS_VALUES),
      bytes: Math.max(...list.map(o => o.bytes)),
    });
  }
  const order = Object.keys(c.sweep.swept);
  axes.sort((a, b) => (
    (Math.min(b.values.length, 3) - Math.min(a.values.length, 3))
    || (b.values.length - a.values.length)
    || (order.indexOf(a.prop) - order.indexOf(b.prop))
  ));
  return axes.slice(0, MAX_AXES);
}

// Rows × columns that keep a grid's cell markup under GRID_BYTES: the longer axis is cut first, to 2 values at least.
export function gridShape (axes) {
  const [rows, cols] = axes;
  const cellBytes = Math.max(...axes.map(a => a.bytes), 1);
  const maxCells = Math.max(4, Math.floor(GRID_BYTES / cellBytes));
  let r = rows.values.length;
  let k = Math.min(cols.values.length, MAX_COLS);
  while (r * k > maxCells && (r > 2 || k > 2)) { if (r >= k && r > 2) r--; else k--; }
  return {
    rows: { ...rows, values: rows.values.slice(0, r) },
    cols: { ...cols, values: cols.values.slice(0, k) },
    others: axes.slice(2),
  };
}

// ---------------------------------------------------------------- the card's grid and the README's combinations
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// A value as a grid label: booleans as on and off, an unset value as default.
const shownValue = (v) => (v === 'true' || v === true ? 'on' : v === 'false' || v === false ? 'off' : v == null || v === 'null' ? 'default' : String(v));
// A row or column label: a boolean names its prop (disabled on), other values stand alone (critical).
const axisValue = (axis, v) => (v === true || v === false || v === 'true' || v === 'false' ? `${axis.label} ${shownValue(v)}` : shownValue(v));
export function gridCard (g, rendered) {
  const others = g.others.map(o => o.label);
  const head = `Combinations: ${g.rows.label} × ${g.cols.label}${others.length ? `, some cells also setting ${others.join(' or ')}` : ''}`;
  const cells = [];
  let height = 40;
  for (const row of g.rows.values) {
    let rowMax = 0;
    let captioned = false;
    cells.push(`<span class="label dt-text-label-xs">${esc(axisValue(g.rows, row))}</span>`);
    for (const col of g.cols.values) {
      const cl = g.cells.find(x => x.row === show(row) && x.col === show(col));
      const r = cl && rendered.get(cl);
      if (!r) { cells.push('<span class="label dt-text-label-xs">—</span>'); continue; }
      rowMax = Math.max(rowMax, r.box?.height ?? 40);
      // The other axes, where they differ from the default preset.
      const set = g.others.filter(o => cl.props[o.prop] !== undefined && cl.props[o.prop] !== show(o.base)).map(o => `${o.label} ${shownValue(cl.props[o.prop])}`);
      if (set.length) captioned = true;
      cells.push(`<figure class="cell"><div>${r.html}</div>${set.length ? `<figcaption class="label dt-text-label-xs">${esc(set.join(' · '))}</figcaption>` : ''}</figure>`);
    }
    height += rowMax + (captioned ? 36 : 8) + 16;
  }
  const header = ['<span></span>', ...g.cols.values.map(v => `<span class="label dt-text-label-xs">${esc(axisValue(g.cols, v))}</span>`)].join('');
  return {
    html: `<section class="example"><span class="label dt-text-label-xs">${esc(head)}</span>\n<div class="grid grid-${g.cols.values.length}">${header}${cells.join('')}</div></section>\n`,
    height,
  };
}

// Up to MAX_COMBOS rendered cells, deduped by markup (against each other and the README's other examples), picked to
// cover the most pairs of values, within COMBOS_BYTES.
export function comboList (g, rendered, seen, signature) {
  const axes = [g.rows, g.cols, ...g.others];
  const cand = g.cells.filter(cl => rendered.get(cl));
  const covered = new Set();
  const picked = [];
  let bytes = 0;
  const pairs = (cl) => {
    const v = axes.filter(a => cl.props[a.prop] !== undefined).map(a => `${a.prop}=${cl.props[a.prop]}`);
    const out = [];
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) out.push(`${v[i]}|${v[j]}`);
    return out;
  };
  while (picked.length < MAX_COMBOS) {
    let best = null;
    for (const cl of cand) {
      if (picked.includes(cl)) continue;
      const sig = signature(rendered.get(cl).html);
      if (seen.has(sig)) continue;
      const gain = pairs(cl).filter(p => !covered.has(p)).length;
      if (!best || gain > best.gain) best = { cl, gain, sig };
    }
    if (!best) break;
    const html = rendered.get(best.cl).html;
    if (bytes + html.length > COMBOS_BYTES && picked.length) break;
    bytes += html.length;
    seen.add(best.sig);
    for (const p of pairs(best.cl)) covered.add(p);
    picked.push(best.cl);
  }
  // Headed by the row and column values, and the other axes where they differ from the default preset.
  const named = (cl) => axes.filter(
    (a, i) => cl.props[a.prop] !== undefined && (i < 2 || cl.props[a.prop] !== show(a.base)),
  );
  return picked.map(cl => ({ heading: named(cl).map(a => setting(a.label, cl.props[a.prop])).join(', '), html: rendered.get(cl).html }));
}
