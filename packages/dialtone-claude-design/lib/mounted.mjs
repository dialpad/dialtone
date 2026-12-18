// Mounted components: DialtoneProduct.Box, .Stack, .Text, .Button and the others in components/bundle.js, generated
// from Dialtone's own renders. Each component is data: its bare render (tag, classes, attributes) and, per prop value,
// what that value changes on the root, read from a browser render of the Vue component at that value
// (render/browser-render.mjs, the same render as the cards). One small runtime turns the data and a canvas's props into
// a React element with the same markup, so a design built from them maps to <dt-box>, <dt-button> and the rest prop
// for prop. index.d.ts gets each component's props, every listed value as a union, so the canvas's properties panel
// shows menus and toggles.
//
// Slot props: a named slot that Dialtone's docs fill with one icon (<dt-icon-phone :size="iconSize" />) is an icon
// name prop (IconName), and one they fill with plain text only is a text prop; the runtime draws the icon or the text
// in the slot's own markup (DtButton's <span class="d-btn__icon d-btn__icon--left">), at the size Dialtone gives it.
// A slot that holds other markup (a card's header, a notice's action) stays out, with its reason. What a component
// draws around a slot, the order of its slots, and what filling them changes on the root (DtButton's
// d-btn--icon-only with no label, d-btn--vertical with a block icon) are read from renders with every combination of
// its slots filled; what each prop value changes is then read again with the slots filled and with each "mode" on, a
// boolean that swaps the root's classes (DtButton's link), so values that act differently there are recorded there.
//
// Checks (checkMounted): the runtime, run with React 18.3.1 (the artboard's), renders every prop value, every slot
// combination, each value in each of those contexts, and each static instance in the component's own docs examples,
// and its markup must match Dialtone's render: tag, classes, attributes and what's inside, slot markup included.
// index.d.ts must parse, and each union must equal the values the data holds.
import vm from 'node:vm';
import { setting, DEPRECATED_VALUES } from './combos.mjs';
import { normalizeIds, idPrefix, collapseSpace, REF_ATTRS } from '../render/clean.mjs';

export const MOUNTED_PREFIX = 'mounted/';

// DtAvatar's initials: Dialtone's extractInitialsFromName (packages/dialtone-vue/components/Avatar/Utils.js), ported
// as written (only that function). The runtime runs this text; checkInitialsSource stops the build when the function
// in Dialtone's file (source: its text at the ref, or null when it's gone) reads anything else: the port is redone, not
// left behind. Anything else in the file doesn't count.
export const INITIALS_SOURCE = String.raw`export const extractInitialsFromName = (fullName) => {
  if (typeof fullName !== 'string' || !fullName.trim()) return '';

  // sanitize fullName by leaving only letters, numbers and spaces
  fullName = fullName.replace(/[^\p{L}\p{N}\s]/gu, '');

  const names = fullName.trim().split(/\s+/g);

  return names.length === 1
    ? names.join('').substring(0, 2)
    : names.filter((_, index) => (index === 0 || index === names.length - 1))
      .map(name => name.slice(0, 1).toUpperCase())
      .join('');
};`;
const INITIALS_FN = INITIALS_SOURCE.replace(/^export const extractInitialsFromName = /, '').replace(/;\s*$/, '');
const initialsOf = new Function(`return ${INITIALS_FN};`)();
const INITIALS_DECLARATION = /^export const extractInitialsFromName = [\s\S]*?^};$/m;
export const checkInitialsSource = (source) => (INITIALS_DECLARATION.exec(source ?? '')?.[0] === INITIALS_SOURCE ? []
  : [`mounted: Dialtone's extractInitialsFromName changed (components/Avatar/Utils.js): port it again (INITIALS_SOURCE in lib/mounted.mjs), then rebuild`]);

// A failed fill render is Dialtone refusing that fill only when Dialtone said why: the render raised at least one
// warning, and none is Vue's own (a prop check, a missing prop, an attribute it didn't take). A timeout, a failure
// with no warning, or one Vue warned about fails the build instead: the output can't depend on how busy the runner
// was. Both the flat and the tree model read refusals through this. rec: a render's record ({ error, warnings }).
const VUE_WARNING = /^(?:error: )?(?:\[Vue warn\]|Invalid prop|Missing required prop|Extraneous non-props attributes)/;
const refusedRender = (rec) => Boolean(rec?.error) && (rec.warnings?.length ?? 0) > 0
  && rec.warnings.every(w => !VUE_WARNING.test(w));

// The renders' ids are renamed per render (render/clean.mjs normalizeIds: mounted-toggle-base-1, …-doc-0-1). Every
// render of one component gets its ids renamed again under the component's name (toggle-1), in the same order of
// appearance, so its data, its docs instances and the check agree. byId: the mounted renders, changed in place.
const ICON_SVG = /<svg\b[^>]*\sclass="(?:[^"]*\s)?d-icon(?:\s[^"]*)?"[^>]*>[\s\S]*?<\/svg>/g;
export function stableIds (byId) {
  for (const [id, r] of byId) {
    if (!r.html || !id.startsWith(MOUNTED_PREFIX)) continue;
    const name = id.slice(MOUNTED_PREFIX.length).split('/')[0];
    // An id by its element's Dialtone class where it has one, so the same in every render; an icon's own ids last: the
    // bundle's Icon draws them, and some icons have none (DtBanner's kinds).
    r.html = normalizeIds(r.html, idPrefix(name), ICON_SVG, true);
  }
  return byId;
}
// An item rendered inside its group (inside: { tpl, at }, DtTextListItem in DtTextList): each of its renders becomes the
// element at `at` in the group's (element children by place, from the group's root), as if rendered alone. byId: the
// renders, changed in place; plan: mountedItems's.
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const htmlOf = (n) => (n.tag === undefined ? escText(n.text)
  : `<${n.tag}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')}>${VOID.has(n.tag) ? '' : `${n.children.map(htmlOf).join('')}</${n.tag}>`}`);
export function unwrapInside (byId, plan) {
  for (const c of plan.filter(x => x.inside)) {
    for (const [id, r] of byId) {
      if (!r.html || r.unwrapped || !id.startsWith(`${MOUNTED_PREFIX}${c.name}/`)) continue;
      let n = parseNodes(r.html).find(x => x.tag !== undefined);
      for (const i of c.inside.at) n = n?.children.filter(x => x.tag !== undefined)[i];
      // Once: a later pass's call leaves this render as it is.
      r.unwrapped = true;
      if (n) r.html = htmlOf(n);
      else { r.error = `mounted: ${c.component} isn't at ${c.inside.at.join('.')} in its group's render`; delete r.html; }
    }
  }
  return byId;
}
// What each mounted component is rendered with: a stand-in for children, so a check can see where they land.
const CONTENT = '<span>A</span><span>B</span>';
// A component's stand-in children: its own (content: DtTextList's list items, the only children it takes), else CONTENT.
const contentOf = (c) => c.content ?? CONTENT;
// Attributes a component passes to its root as given (Vue's attribute fallthrough), besides its props and class.
const PASS_ATTR = /^(aria-[a-z-]+|data-[a-z0-9-]+|id|role|title)$/;
// Named slots a component can have as props at most (each combination of them is rendered).
const MAX_SLOTS = 6;
const camel = (s) => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

// The root element of rendered markup: tag, attributes (class among them, values decoded: React writes an apostrophe
// as &#x27;, a browser's render as it is) and what's inside.
export function parseRoot (html) {
  const m = /^<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>/.exec(html ?? '');
  if (!m) return null;
  const close = `</${m[1]}>`;
  if (!html.endsWith(close)) return null;
  const attrs = {};
  for (const a of m[2].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)) attrs[a[1]] = decode(a[2] ?? '');
  return { tag: m[1].toLowerCase(), attrs, inner: html.slice(m[0].length, html.length - close.length) };
}
const classesOf = (root) => (root.attrs.class ?? '').split(/\s+/).filter(Boolean);
const ones = (bits) => [...bits].filter(x => x === '1').length;
const maskIdOf = (c, bits) => (bits === c.baseBits ? c.baseId : c.masks.find(m => m.bits === bits)?.id);
// A slot's sample drawn on its own: its icon, or its text.
const isIcon = (s) => (nodes) => nodes.length === 1 && nodes[0].tag === 'svg' && classesOf(nodes[0]).includes(`d-icon--${s.sample}`);
const isText = (s) => (nodes) => nodes.length === 1 && nodes[0].text !== undefined
  && nodes[0].text.trim() === s.sample;

// Rendered markup as a tree: { tag, attrs, children } and { text }. Comments go; a void or self-closed element has no
// children.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00a0' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITY[e.toLowerCase()] ?? m));
export function parseNodes (html) {
  const top = { children: [] };
  const stack = [top];
  // eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|([^<]+)/g;
  for (const m of (html ?? '').matchAll(re)) {
    if (m[1]) {
      const tag = m[1].toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      const attrs = {};
      for (const a of m[3].matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
      const el = { tag, attrs, children: [] };
      stack[stack.length - 1].children.push(el);
      if (!m[4] && !VOID.has(tag)) stack.push(el);
    } else if (m[5] !== undefined) stack[stack.length - 1].children.push({ text: decode(m[5]) });
  }
  return top.children;
}
const styleOf = (s) => Object.fromEntries((s ?? '').split(';').map(d => d.trim()).filter(Boolean).map(d => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()]; }));
const styleKeyOf = (s) => JSON.stringify(Object.entries(styleOf(s)).sort());
const sameStyle = (a, b) => styleKeyOf(a) === styleKeyOf(b);
// Nodes as one string to compare: attributes sorted, classes sorted (only those in keep, when given), style
// declarations sorted, and ids numbered in the order they appear (an icon's own clip-path ids), the references to them
// (aria-describedby) with them. sizeless: an icon's
// size class as one placeholder, so markup that differs only in its icons' sizes compares the same.
export function normNodes (nodes, { keep = null, sizeless = false } = {}) {
  const ids = new Map();
  const id = (v) => { if (!ids.has(v)) ids.set(v, `id${ids.size}`); return ids.get(v); };
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const value = (k, v) => {
    if (k === 'class') {
      let cs = v.split(/\s+/).filter(Boolean);
      if (keep) cs = cs.filter(x => keep.has(x));
      if (sizeless) cs = cs.map(x => (/^d-icon--size-/.test(x) ? 'd-icon--size-*' : x));
      return cs.sort().join(' ');
    }
    if (k === 'style') return Object.entries(styleOf(v)).sort().map(([p, x]) => `${p}: ${x};`).join(' ');
    if (k === 'id') return id(v);
    if (REF_ATTRS.includes(k)) return v.split(/\s+/).filter(Boolean).map(id).join(' ');
    return v.replace(/url\(#([^)]+)\)/g, (m, x) => `url(#${id(x)})`).replace(/^#(.+)$/, (m, x) => (k === 'href' || k === 'xlink:href' ? `#${id(x)}` : m));
  };
  const one = (n) => (n.tag === undefined ? esc(n.text) : `<${n.tag}${Object.keys(n.attrs).sort().map(k => ` ${k}="${esc(value(k, n.attrs[k]))}"`).join('')}>${n.children.map(one).join('')}</${n.tag}>`);
  return nodes.map(one).join('');
}
// A parsed root's id and reference attributes with everything below it, ids renamed in one namespace: a root's
// aria-describedby is compared with the ids it points at, not apart from them.
export function scopedMarkup (root, opts) {
  const attrs = Object.fromEntries(Object.entries(root.attrs).filter(([k]) => k === 'id' || REF_ATTRS.includes(k)));
  return normNodes([{ tag: root.tag, attrs, children: parseNodes(root.inner) }], opts);
}
// An element without its children: what a wrapper is in the data.
const shell = (el) => ({ t: el.tag, c: (el.attrs.class ?? '').split(/\s+/).filter(Boolean), a: Object.fromEntries(Object.entries(el.attrs).filter(([k]) => k !== 'class')) });
const wrap = (w, content) => w.reduceRight((inner, s) => [{ tag: s.t, attrs: { ...s.a, ...(s.c.length ? { class: s.c.join(' ') } : {}) }, children: inner }], content);
// An icon Dialtone draws (an svg with d-icon and its name and size classes) as the bundle's Icon takes it: { i: <its
// name>, z: <its size> }; else null.
const iconOf = (n) => {
  if (n.tag !== 'svg') return null;
  const cs = (n.attrs.class ?? '').split(/\s+/);
  const z = cs.find(x => x.startsWith('d-icon--size-'));
  const i = cs.find(x => x.startsWith('d-icon--') && x !== z);
  return cs.includes('d-icon') && i && z ? { i: i.slice(8), z: z.slice(13) } : null;
};
// What one icon changes against another: its name (i) and size (z) (DtNotice's close icon without show-close).
const iconDelta = (a, b) => ({ ...(a.i !== b.i ? { i: a.i } : {}), ...(a.z !== b.z ? { z: a.z } : {}) });
const iconSize = (nodes) => {
  for (const n of nodes) {
    if (n.tag === 'svg') { const m = /(?:^|\s)d-icon--size-([\w-]+)/.exec(n.attrs.class ?? ''); return m ? m[1] : null; }
    if (n.children) { const s = iconSize(n.children); if (s !== undefined) return s; }
  }
  return undefined;
};

// A number prop's change with its value as {v} in the style declaration that holds it (DtText's
// --dt-text-line-clamp: N). A number that lands anywhere else isn't placed, so its samples differ and the build fails.
function withPlaceholder (d, v) {
  if (!d.s?.style) return d;
  return { ...d, s: { ...d.s, style: Object.entries(styleOf(d.s.style)).map(([prop, x]) => `${prop}: ${x === v ? '{v}' : x};`).join(' ') } };
}
// What one render changes on the root against another: tag (t), classes added (a) and removed (r), attributes set (s)
// and unset (u).
function rootDelta (root, from) {
  const d = {};
  if (root.tag !== from.tag) d.t = root.tag;
  const rc = classesOf(root);
  const bc = classesOf(from);
  const add = rc.filter(x => !bc.includes(x));
  const rm = bc.filter(x => !rc.includes(x));
  if (add.length) d.a = add;
  if (rm.length) d.r = rm;
  const set = {};
  for (const [k, val] of Object.entries(root.attrs)) if (k !== 'class' && from.attrs[k] !== val) set[k] = val;
  const unset = Object.keys(from.attrs).filter(k => k !== 'class' && !(k in root.attrs));
  if (Object.keys(set).length) d.s = set;
  if (unset.length) d.u = unset;
  return d;
}

// Markup a component always draws, whatever is filled (DtEmptyState's content block), as data: elements { t, c, a, h },
// text as strings, a text prop as { x: <its name> } where its stand-in lands, and an element that holds only an optional
// text prop marked o: <its name>, drawn only when that prop is set. Each text prop must land once, as a whole text.
// holes (a component whose slots sit inside that markup, treeModel): { first: node → slot key, skip: nodes } marks each
// slot's run in the render; the run's first node becomes { s: <its key> } and the rest are left out. There an icon is
// { i, z } (iconOf), drawn by the bundle's Icon; a text prop may be a whole attribute's value (ax: { <attribute>: <its
// name> }, DtAvatar's image src); and holes.choice (node → { keys, options }) makes a node one of several contents,
// { k: <keys>, c: <options>, d: <that node> }: the first option whose key is set, else the node (DtAvatar's image, else
// icon, else initials). An initials text (f) lands as Dialtone's initials of its stand-in.
function partTree (nodes, texts, errors, component, holes = null) {
  const seen = new Map();
  const count = (t) => seen.set(t.n, (seen.get(t.n) ?? 0) + 1);
  const walk = (ns) => ns.flatMap(n => {
    if (holes?.first.has(n)) return [{ s: holes.first.get(n) }];
    if (holes?.skip.has(n)) return [];
    const choice = holes?.choice?.get(n);
    if (choice) {
      return [{ k: choice.keys, c: choice.options.map(o => (o.s !== undefined ? o : one(o)[0])), d: one(n)[0] }];
    }
    return one(n);
  });
  const one = (n) => {
    const icon = holes && iconOf(n);
    if (icon) return [icon];
    if (n.tag === undefined) {
      const t = texts.find(x => (x.f ? initialsOf(x.stand) : x.stand) === n.text);
      if (t) { count(t); return [{ x: t.n }]; }
      for (const x of texts) if (n.text.includes(x.stand)) seen.set(x.n, 2);
      return [n.text];
    }
    const a = Object.fromEntries(Object.entries(n.attrs).filter(([k]) => k !== 'class'));
    const ax = {};
    for (const [k, v] of Object.entries(a)) {
      const t = texts.find(x => !x.f && x.stand === v);
      if (t) { ax[k] = t.n; delete a[k]; count(t); }
    }
    for (const x of texts) if (Object.values(a).some(v => v.includes(x.stand))) seen.set(x.n, 2);
    const el = { t: n.tag, c: (n.attrs.class ?? '').split(/\s+/).filter(Boolean), a, ...(Object.keys(ax).length ? { ax } : {}), h: walk(n.children) };
    // Optional: it holds only an optional text prop, or only one element that does (DtInput's description).
    const sole = el.h.length === 1 ? el.h[0] : null;
    // Not for initials: Dialtone draws their element empty (DtAvatar's, with no name).
    const only = sole?.x
      ? texts.find(x => x.n === sole.x && !x.required && !x.f)
      : sole?.o ? texts.find(x => x.n === sole.o) : null;
    if (only) el.o = only.n;
    return [el];
  };
  const h = walk(nodes);
  for (const t of texts) if (seen.get(t.n) !== 1) errors.push(`mounted: ${component} draws ${t.label} ${seen.get(t.n) ? 'somewhere other than as one text' : 'nowhere'} in the markup it always draws`);
  // Beside slots at the top, an optional element there would move them; markup that is the whole inside can hold one.
  if (!holes && h.some(n => n.o)) errors.push(`mounted: ${component} draws an optional text prop's element at the top of the markup it always draws`);
  return h;
}
// That markup as nodes (beside the slots: no holes), with the optional text props in on set, each text prop as its
// stand-in.
const partNodes = (h, on, texts) => h.filter(n => typeof n === 'string' || n.x || !n.o || on.has(n.o)).flatMap(n => (typeof n === 'string' ? [{ text: n }]
  : n.x ? [{ text: texts.find(t => t.n === n.x).stand }]
    : [{ tag: n.t, attrs: { ...n.a, ...(n.c.length ? { class: n.c.join(' ') } : {}) }, children: partNodes(n.h, on, texts) }]));
// A render's elements in that markup, by their place in it ("0.1": the first node's second child), or null where the
// render draws it differently (another shape or text). A slot hole takes holeLen(<its key>) nodes, kept by key in
// the result's holes; a text prop's text, by name, in texts ('' where it draws none). A choice is the option pick(<the
// choice>) gives (-1: its d), at "<place>~<option or d>".
function partEls (h, on, nodes, holeLen = null, pick = null) {
  const out = new Map();
  out.holes = new Map();
  out.texts = new Map();
  const walk = (hs, ns, at) => {
    const want = hs.filter(n => typeof n === 'string' || n.x || !n.o || on.has(n.o));
    let i = 0;
    for (const w of want) {
      let x = w;
      let seg = String(hs.indexOf(w));
      if (x.k) { const j = pick ? pick(x) : -1; x = j < 0 ? x.d : x.c[j]; seg += `~${j < 0 ? 'd' : j}`; }
      if (x.s !== undefined) {
        const k = holeLen ? holeLen(x.s) : 0;
        out.holes.set(x.s, ns.slice(i, i + k));
        i += k;
        continue;
      }
      if (x.x) { const n = ns[i]; out.texts.set(x.x, n?.text ?? ''); if (n?.text !== undefined) i++; continue; }
      const n = ns[i++];
      if (!n) return false;
      if (typeof x === 'string') { if (n.text !== x) return false; continue; }
      if (n.tag === undefined) return false;
      const p = `${at}${at ? '.' : ''}${seg}`;
      out.set(p, n);
      if (x.i) { if (!iconOf(n)) return false; continue; }
      if (!walk(x.h, n.children, p)) return false;
    }
    return i === ns.length;
  };
  return walk(h, nodes, '') ? out : null;
}
// The nodes a render adds to another's: the other's nodes, in order, around one run of new ones; else null. key: how
// nodes compare (by default all of them; insertedRun falls back to shapeOf).
function added (nodes, from, key = (n) => normNodes([n])) {
  const k = nodes.length - from.length;
  if (k < 1) return null;
  const a = nodes.map(key);
  const b = from.map(key);
  for (let i = 0; i <= b.length; i++) if (b.every((x, j) => x === a[j < i ? j : j + k])) return nodes.slice(i, i + k);
  return null;
}
// Where each slot's markup sits in a render with these slots filled: its first node and how many.
function runsOf (c, slots, bits) {
  let at = 0;
  return slots.map(o => {
    const n = o.k === 'f' || bits[c.keys.indexOf(o.key)] === '1' ? o.count : o.always ? wrap(o.w, []).length : 0;
    at += n;
    return { o, at: at - n, n };
  });
}
// What a render changes in the markup a component always draws against another with the same slots filled (bits): per
// element, by its place, what rootDelta reads, empty where nothing changes. Null if anything else differs (sizeless:
// icons' sizes aside), or that markup differs in shape or text.
function fixedDelta (c, sm, from, to, bits, sizeless = false) {
  if (sm.tree) return treeDelta(c, sm, from, to, bits, sizeless);
  const { at, n, o } = runsOf(c, sm.slots, bits).find(r => r.o.k === 'f');
  const a = parseNodes(from.inner);
  const b = parseNodes(to.inner);
  const outside = (ns) => [...ns.slice(0, at), ...ns.slice(at + n)];
  if (a.length !== b.length || normNodes(outside(a), { sizeless }) !== normNodes(outside(b), { sizeless })) return null;
  const on = new Set((c.texts ?? []).filter(t => t.required || bits[c.keys.indexOf(t.key)] === '1').map(t => t.n));
  const ea = partEls(o.h, on, a.slice(at, at + n));
  const eb = partEls(o.h, on, b.slice(at, at + n));
  if (!ea || !eb) return null;
  return Object.fromEntries([...eb].map(([p, el]) => [p, rootDelta(el, ea.get(p))]));
}

// fixedDelta where the slots sit inside that markup (treeModel): the markup is the whole inside, each filled slot's own
// markup is the same in both renders (sizeless: icons' sizes aside), and the elements around them are read by place.
function treeDelta (c, sm, from, to, bits, sizeless) {
  const o = sm.slots.find(x => x.k === 'f');
  const on = new Set((c.texts ?? []).filter(t => t.required || bits[c.keys.indexOf(t.key)] === '1').map(t => t.n));
  const len = holeLength(c, sm, bits);
  const ea = partEls(o.h, on, parseNodes(from.inner), len, picker(c, bits));
  const eb = partEls(o.h, on, parseNodes(to.inner), len, picker(c, bits));
  if (!ea || !eb) return null;
  const out = {};
  // A filled slot draws the same, or the same content in wrappers whose classes or attributes the value changes
  // (DtRadio's label at disabled): kept by slot and wrapper, @<key>.<its place>.
  for (const [k, ns] of eb.holes) {
    const was = ea.holes.get(k);
    if (normNodes(ns, { sizeless }) === normNodes(was, { sizeless })) continue;
    const s = sm.slots.find(x => x.key === k);
    const into = (nodes) => {
      const els = [];
      let cur = nodes;
      for (let j = 0; j < s.w.length; j++) {
        if (cur.length !== 1 || cur[0].tag === undefined) return null;
        els.push(cur[0]);
        cur = cur[0].children;
      }
      return { els, content: cur };
    };
    const [a, b] = [into(was), into(ns)];
    if (!a || !b || normNodes(a.content, { sizeless }) !== normNodes(b.content, { sizeless })) return null;
    b.els.forEach((el, j) => { const d = rootDelta(el, a.els[j]); if (Object.keys(d).length) out[`@${k}.${j}`] = d; });
  }
  for (const [p, el] of eb) out[p] = iconOf(el) ? iconDelta(iconOf(el), iconOf(ea.get(p))) : rootDelta(el, ea.get(p));
  return out;
}
// How many nodes each slot hole draws with these slots filled: its wrapper and content, or nothing.
const holeLength = (c, sm, bits) => (key) => {
  const s = sm.slots.find(x => x.key === key);
  return bits[c.keys.indexOf(key)] === '1' ? wrap(s.w, s.content ?? []).length : 0;
};

// The named slots a component's docs examples fill: each fill, with the <template> tag that opens it.
const openTag = (tag) => new RegExp(`<${tag}(?=[\\s/>])((?:\\s+[^\\s=>/]+(?:="[^"]*")?)*)\\s*(/?)>`, 'g');
// What's inside an element whose open tag ends at `from`, up to its matching close tag (nested ones counted).
function elementContent (template, tag, from) {
  const re = new RegExp(`<${tag}(?=[\\s/>])(?:[^>"]|"[^"]*")*?(/?)>|</${tag}\\s*>`, 'g');
  re.lastIndex = from;
  let depth = 1;
  for (let m = re.exec(template); m; m = re.exec(template)) {
    if (m[0].startsWith('</')) { if (--depth === 0) return template.slice(from, m.index); } else if (!m[1]) depth++;
  }
  return null;
}
const SLOT_TEMPLATE = /(<template\s+(?:#|v-slot:)([\w-]+)(?:="[^"]*")?\s*>)([\s\S]*?)<\/template>/g;
export function slotFills (tag, examples) {
  const out = [];
  for (const e of examples) {
    const t = e.template ?? '';
    for (const m of t.matchAll(openTag(tag))) {
      if (m[2]) continue;
      const inner = elementContent(t, tag, m.index + m[0].length) ?? '';
      for (const s of inner.matchAll(SLOT_TEMPLATE)) out.push({ heading: e.heading, slot: s[2], open: s[1], body: s[3].trim().replace(/\s+/g, ' ') });
    }
  }
  return out;
}
// One Dialtone icon component, alone: <dt-icon-phone :size="iconSize" />.
const ICON_FILL = /^<dt-icon-([a-z0-9]+(?:-[a-z0-9]+)*)(\s[^>]*?)?\s*\/?>(?:\s*<\/dt-icon-\1\s*>)?$/;
const iconForm = (body) => body.replace(ICON_FILL, (m, n, rest) => `<dt-icon-*${rest ?? ''}/>`).replace(/\s+\/>$/, '/>');
// A named slot: an icon slot (a docs example fills it with one icon; the first that takes its size from the slot's
// scope, else the first), a text slot (every fill is plain text), or left out with the reason.
export function classifySlot (name, fills) {
  const mine = fills.filter(f => f.slot === name);
  if (!mine.length) return { reason: 'no docs example fills it' };
  const icons = mine.filter(f => ICON_FILL.test(f.body));
  if (icons.length) {
    const scope = (f) => /="\{([^}]*)\}"/.exec(f.open)?.[1].split(',').map(s => s.trim()).filter(Boolean) ?? [];
    const sized = icons.find(f => scope(f).some(v => new RegExp(`:size="${v}"`).test(f.body))) ?? icons[0];
    const other = [...new Set(mine.filter(f => !ICON_FILL.test(f.body)).map(f => f.body.split(/[\s>/]/)[0]))];
    return { kind: 'icon', open: sized.open, body: sized.body, sample: ICON_FILL.exec(sized.body)[1], other };
  }
  if (mine.every(f => !/[<{]/.test(f.body))) return { kind: 'text', open: mine[0].open, body: mine[0].body, sample: mine[0].body };
  return { reason: `holds markup (${mine.find(f => /[<{]/.test(f.body)).body.split(/[\s>]/)[0]}…)` };
}

// A bound attribute whose value is a literal (:size="100", :circle="true", :as="'ul'"): the literal, else null.
const boundLiteral = (v) => {
  if (v === undefined) return null;
  if (/^-?\d+(\.\d+)?$/.test(v) || v === 'true' || v === 'false') return v;
  const q = /^'([^'\\]*)'$/.exec(v);
  return q ? q[1] : null;
};
// The static instances of a component in its docs page's examples: each attribute a prop at a listed value (written
// as text, or bound to a literal), or an attribute the root takes as given; each named slot one of its slot props,
// filled the way that slot's sample is; children replaced by the stand-in. Anything else leaves the instance out,
// counted.
function docInstances (c, examples, props) {
  const out = [];
  const skipped = [];
  const seen = new Set();
  for (const e of examples) {
    const t = e.template ?? '';
    for (const m of t.matchAll(openTag(c.tag))) {
      const attrs = [...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(a => [a[1], a[2]]);
      const set = {};
      const fills = {};
      let why = null;
      for (const [k0, v0] of attrs) {
        let k = k0;
        let v = v0;
        // A prop written camelCase (linkKind="warning") is the same prop.
        const prop = (x) => props.find(q => q.label === x || q.name === x);
        const text = (x) => (c.texts ?? []).find(q => q.label === x || q.n === x);
        if (k.startsWith(':')) {
          k = k.slice(1);
          v = boundLiteral(v0);
          if (v === null || (!prop(k) && !text(k))) { why = `bound ${k0}`; break; }
        } else if (/^[@#]|^v-/.test(k)) { why = `bound ${k}`; break; }
        if (k === 'class') { set.class = v ?? ''; continue; }
        if (text(k) && c.stands?.[text(k).label] !== undefined) { why = `sets ${text(k).label}, a picture the renders can't load`; break; }
        // The docs write it as HTML: keep the text it stands for (the reference render escapes it again).
        if (text(k)) { set[text(k).label] = decode(v ?? ''); continue; }
        const p = prop(k);
        if (p) {
          const val = p.kind === 'boolean' ? (v === undefined || v === '' || v === 'true' ? 'true' : v) : v;
          if (!p.values.includes(val)) { why = `${k}="${v}" isn't a listed value`; break; }
          set[p.label] = val;
        } else if (k === 'id') { why = 'sets its own id, which the renders rename'; break; }
        else if (REF_ATTRS.includes(k)) { why = `points ${k} at an id, which the renders rename`; break; }
        else if (PASS_ATTR.test(k)) set[k] = v ?? '';
        else { why = `attribute ${k}`; break; }
      }
      const inner = m[2] ? '' : elementContent(t, c.tag, m.index + m[0].length);
      if (!why && inner === null) why = 'no closing tag';
      if (!why) {
        for (const s of inner.matchAll(SLOT_TEMPLATE)) {
          // Children in a named slot (DtEmptyState's body): the stand-in, as for a default slot.
          if (s[2] === c.childSlot && s[2] !== 'default') { set.children = '1'; continue; }
          const slot = c.slots.find(x => x.name === s[2]);
          const body = s[3].trim().replace(/\s+/g, ' ');
          if (!slot) { why = s[2] === 'default' ? 'a #default template' : `fills the ${s[2]} slot, which isn't a prop`; break; }
          if (slot.kind === 'part') { why = `fills its ${s[2]} part`; break; }
          if (slot.kind === 'icon') {
            if (!ICON_FILL.test(body) || iconForm(body) !== iconForm(slot.body) || s[1] !== slot.open) { why = `fills ${s[2]} another way (${body.slice(0, 60)})`; break; }
            set[slot.label] = ICON_FILL.exec(body)[1];
          } else {
            if (/[<{]/.test(body)) { why = `fills ${s[2]} with markup`; break; }
            set[slot.label] = body;
          }
          fills[slot.name] = { open: s[1], body };
        }
      }
      if (!why) {
        const rest = inner.replace(SLOT_TEMPLATE, '').trim();
        if (rest) {
          if (!(c.defaultSlot ?? c.hasDefault)) why = 'content with no default slot';
          else set.children = '1';
        }
      }
      if (why) { skipped.push(`${e.heading || '(untitled)'}: ${why}`); continue; }
      const key = JSON.stringify(Object.entries(set).sort());
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ heading: e.heading, set, fills });
    }
  }
  return { out, skipped };
}

// The render items of the first pass: per component a bare render, one per combination of its slots, one per prop
// value, and one per docs instance. config: [{ component, name, tag, page, leave?, with?, samples? }].
// leave: { <prop>: reason }, a prop left out of the mounted component. with: { <prop>: { <other prop>: value } }, a prop
// Dialtone renders only beside another (DtText's size needs a variant): its values are rendered with those set, and
// what a value changes is read against a render with only those set. samples: { <prop>: [values] }, for a prop that
// lists none: a string prop becomes a union of the samples (DtStack's as: a tag from a list, so a canvas can't name
// any element), and a number prop stays a number, checked at each sample, whose change must be the same at each with
// the value in its place (DtText's max-lines: a class and --dt-text-line-clamp: N).
export function mountedItems (config, apis, docs) {
  const items = [];
  const plan = [];
  const errors = [];
  for (const c of config) {
    const api = apis.find(a => a.name === c.component)?.api;
    if (!api) { errors.push(`mounted: no API for ${c.component}`); continue; }
    const page = docs.find(d => d.name === c.page);
    if (!page) errors.push(`mounted: no docs page ${c.page} for ${c.component}`);
    const props = [];
    const leftOut = [];
    const keyProps = [];
    for (const k of c.provide ?? []) if (!api.props.some(p => p.label === k)) errors.push(`mounted: ${c.component} has no prop ${k} to hand its items`);
    // leave: a prop, or one value of it (prop="value": DtSplitButton's start-icon-position="top"), with its reason.
    for (const k of Object.keys(c.leave ?? {})) {
      const one = /^([\w-]+)="([^"]*)"$/.exec(k);
      if (!one) { if (!api.props.some(p => p.label === k)) errors.push(`mounted: ${c.component} has no prop ${k} to leave out`); continue; }
      if (!api.props.some(p => p.label === one[1] && (p.values ?? []).map(String).includes(one[2]))) errors.push(`mounted: ${c.component} has no prop ${one[1]} with the value ${one[2]} to leave out`);
    }
    for (const k of Object.keys(c.with ?? {})) if (!api.props.some(p => p.label === k)) errors.push(`mounted: ${c.component} has no prop ${k} to render with others`);
    for (const k of Object.keys(c.samples ?? {})) if (!api.props.some(p => p.label === k && !p.values?.length)) errors.push(`mounted: ${c.component} has no prop ${k} without values to sample`);
    // steps: values for a prop that lists none, offered as its values (a menu), each rendered and checked as Dialtone
    // draws it: a number Dialtone clamps and marks at its ends (DtProgressBar's value, --complete at 100).
    for (const k of Object.keys(c.steps ?? {})) if (!api.props.some(p => p.label === k && !p.values?.length)) errors.push(`mounted: ${c.component} has no prop ${k} without values to step`);
    for (const k of Object.keys(c.set ?? {})) if (!api.props.some(p => p.label === k)) errors.push(`mounted: ${c.component} has no prop ${k} to set`);
    // Text props (text: [labels]): a string prop that lists no values and that the component draws as text
    // (DtEmptyState's header-text), drawn where its stand-in lands in the renders. A required one is set in every
    // render; an optional one is filled or not, as a slot is. needs: [labels], a text Dialtone's API no longer marks
    // required but that the component still warns without, except in a navigation group (DtTab's panel-id), so every
    // render sets it, as when it was required.
    const texts = [];
    // initials: { text, by, samples }: a string prop Dialtone draws as its initials (DtAvatar's full-name), how many
    // set by another prop (by: size), rendered with each sample name; the first is its stand-in.
    const ini = c.initials;
    for (const label of [...(c.text ?? []), ...(ini ? [ini.text] : [])]) {
      const p = api.props.find(x => x.label === label);
      if (!p || p.values?.length || !(p.types ?? []).includes('string')) { errors.push(`mounted: ${c.component} has no string prop ${label} that lists no values, to draw as text`); continue; }
      const n = p.name ?? camel(label);
      // stands: { <label>: <stand-in> }, for a text the renders must load (DtAvatar's image-src: a picture).
      texts.push({ key: `text:${n}`, label, n, required: !!p.required || !!c.needs?.includes(label), ...(ini?.text === label ? { stand: ini.samples[0], f: 'initials' } : { stand: c.stands?.[label] ?? `«${label}»` }) });
    }
    if (ini && !api.props.some(p => p.label === ini.by)) errors.push(`mounted: ${c.component} has no prop ${ini.by} its initials depend on`);
    for (const p of api.props) {
      if (texts.some(t => t.label === p.label)) continue;
      if (c.leave?.[p.label]) { leftOut.push({ prop: p.label, reason: c.leave[p.label] }); continue; }
      const types = p.types ?? [];
      const steps = p.values?.length ? null : c.steps?.[p.label];
      const samples = steps ?? c.samples?.[p.label];
      // A prop typed only boolean is a toggle, even where the API lists true and false (DtButton's circle).
      const kind = types.length === 1 && types[0] === 'boolean' ? 'boolean' : p.values?.length || steps ? 'enum' : samples ? (types.includes('number') && !types.includes('string') ? 'number' : 'enum') : types.includes('boolean') ? 'boolean' : null;
      // A prop a group hands its items (provide) that lists no values (DtSegmentedControl's model-value): a key prop, a
      // text field that isn't drawn, only handed on.
      if (!kind && c.provide?.includes(p.label) && types.includes('string')) { keyProps.push({ name: p.name ?? camel(p.label), label: p.label, default: p.default }); continue; }
      if (!kind) { leftOut.push({ prop: p.label, reason: `lists no values (${types.join(', ') || 'no type'})` }); continue; }
      const dep = DEPRECATED_VALUES[c.component]?.[p.name];
      let values = kind === 'boolean' ? ['true', 'false'] : (p.values?.length ? p.values : samples).map(String);
      for (const v of values.filter(x => dep?.values.includes(x))) {
        leftOut.push({ prop: p.label, value: v, reason: dep.why });
      }
      values = values.filter(x => !dep?.values.includes(x));
      // A listed null (DtLink's tone) is the prop unset: the properties panel shouldn't offer "null" as a value.
      for (const v of values.filter(x => x === 'null')) leftOut.push({ prop: p.label, value: v, reason: 'the same as leaving it unset' });
      values = values.filter(x => x !== 'null');
      const leaveOne = (x) => c.leave?.[`${p.label}="${x}"`];
      for (const v of values.filter(leaveOne)) leftOut.push({ prop: p.label, value: v, reason: leaveOne(v) });
      values = values.filter(x => !leaveOne(x));
      const ctx = c.with?.[p.label] ?? null;
      // bound: typed number, not string (DtAvatar's family): Vue takes a value only bound, :family="5".
      const bound = kind === 'number' || (types.includes('number') && !types.includes('string'));
      props.push({ name: p.name ?? camel(p.label), label: p.label, kind, bound, sampled: !p.values?.length && kind !== 'boolean', default: p.default, ctx, ctxId: ctx ? `${MOUNTED_PREFIX}${c.name}/${p.label}/with` : null, values: values.map((v, i) => ({ value: v, id: `${MOUNTED_PREFIX}${c.name}/${p.label}/${i}` })) });
    }
    // A value one of Dialtone's rules disables beside the defaults (DtButton's kind="muted" beside importance="primary";
    // its render fails) is rendered with one other prop changed, the first change in the API's order that no rule
    // disables, and what it changes is read against a render with only that change (api.rules: the Combinator's).
    const rules = api.rules ?? [];
    const defaults = Object.fromEntries(api.props.map(p => [p.name, String(p.default)]));
    const disabled = (S) => rules.some(r => Object.entries(r.when).every(([k, v]) => S[k] === v)
      && Object.entries(r.disable).some(([k, vs]) => vs.includes(S[k])));
    for (const p of props) {
      if (p.kind === 'number' || p.ctx) continue;
      for (const v of p.values) {
        const S = { ...defaults, [p.name]: v.value };
        if (!disabled(S)) continue;
        const alt = props.filter(q => q !== p && q.kind !== 'number' && !q.ctx).flatMap(q => q.values.filter(x => x.value !== defaults[q.name]).map(x => [q, x.value])).find(([q, x]) => !disabled({ ...S, [q.name]: x }));
        if (!alt) continue;
        v.with = { [alt[0].label]: alt[1] };
        v.withId = `${MOUNTED_PREFIX}${c.name}/with/${alt[0].label}=${alt[1]}`;
      }
    }
    // from: { group, unset, take }: what an item takes from its group (DtSegmentedControlItem from DtSegmentedControl,
    // which Dialtone hands on by inject). take: { <item prop>: <group prop> } (its size: a prop only the group sets,
    // rendered by setting it on the group; its own disabled: the runtime ORs the group's in), or { <item prop>:
    // [<group prop>, <item text prop>] } (selected: the group's model-value is the item's value). Those only the group
    // sets are props of the item (g), out of its index.d.ts and panel. unset: the group's attributes in every render
    // (another item selected). m: for the runtime, [item prop, group prop, s(et) | o(r) | e(quals) <item text prop>].
    let from = null;
    if (c.from) {
      const gc = config.find(x => x.name === c.from.group);
      const gapi = gc && apis.find(a => a.name === gc.component)?.api;
      if (!gapi) errors.push(`mounted: ${c.component} takes from ${c.from.group}, which isn't a mounted component`);
      if (!c.inside?.tpl.includes('%g')) errors.push(`mounted: ${c.component} takes from its group, so its inside template needs %g for the group's attributes`);
      from = { g: c.from.group, m: [], ...(c.from.slot ? { slot: c.from.slot } : {}) };
      for (const [ip, gs] of Object.entries(gapi ? c.from.take : {})) {
        const gl = Array.isArray(gs) ? gs[0] : gs;
        if (!(gc.provide ?? []).includes(gl)) { errors.push(`mounted: ${c.component} takes ${gl} from ${c.from.group}, which doesn't hand it on (provide)`); continue; }
        if (Array.isArray(gs)) {
          const tx = texts.find(t => t.label === gs[1]);
          if (!tx) { errors.push(`mounted: ${c.component} has no text prop ${gs[1]} to match ${c.from.group}'s ${gl}`); continue; }
          props.push({ name: camel(ip), label: ip, kind: 'boolean', bound: false, sampled: false, default: 'false', ctx: null, ctxId: null, g: { eq: gl, x: tx.key }, values: ['true', 'false'].map((v, i) => ({ value: v, id: `${MOUNTED_PREFIX}${c.name}/${ip}/${i}` })) });
          from.m.push([camel(ip), camel(gl), 'e', tx.n]);
          continue;
        }
        const own = props.find(p => p.label === ip);
        if (own) {
          if (own.kind !== 'boolean') { errors.push(`mounted: ${c.component}'s own ${ip} isn't a toggle the group's can be added to`); continue; }
          from.m.push([own.name, camel(gl), 'o']);
          continue;
        }
        const gp = gapi.props.find(p => p.label === gl);
        // A Boolean of the group's (DtTabGroup's outlined) is a toggle of the item's.
        const bool = (gp?.types ?? []).length === 1 && gp.types[0] === 'boolean';
        const gvals = bool ? ['true', 'false'] : (gp?.values ?? []).map(String);
        if (!gvals.length) { errors.push(`mounted: ${c.component} takes ${gl} from ${c.from.group}, which lists no values for it`); continue; }
        props.push({ name: camel(ip), label: ip, kind: bool ? 'boolean' : 'enum', bound: false, sampled: false, default: bool ? String(gp.default ?? 'false') : gp.default, ctx: null, ctxId: null, g: { to: gl }, values: gvals.map((v, i) => ({ value: v, id: `${MOUNTED_PREFIX}${c.name}/${ip}/${i}` })) });
        from.m.push([camel(ip), camel(gl), 's']);
      }
    }
    // Slots: the named ones as props (icon or text), and the default one as children; or, for a component with no
    // default slot, the named one the config gives (children: 'body', DtEmptyState's).
    const fills = slotFills(c.tag, page?.examples ?? []);
    const slots = [];
    const slotsLeftOut = [];
    const defaultSlot = (api.slots ?? []).includes('default');
    if (c.children && (defaultSlot || c.children === 'default' || !(api.slots ?? []).includes(c.children))) errors.push(`mounted: ${c.component} can't take children in a ${c.children} slot: ${defaultSlot ? 'it has a default slot' : 'it has no such slot'}`);
    const childSlot = c.children ?? (defaultSlot ? 'default' : null);
    // Parts (parts: { <slot>: <Part> }): each fills its slot, drawn where it's placed (Card.Header), its children the
    // stand-in in the renders.
    for (const s of Object.keys(c.parts ?? {})) if (s === 'default' ? !childSlot : !(api.slots ?? []).includes(s)) errors.push(`mounted: ${c.component} has no ${s} slot for its ${c.parts[s]} part`);
    for (const s of api.slots ?? []) {
      if (s === 'default' || s === c.children) continue;
      if (c.parts?.[s]) { slots.push({ name: s, label: kebab(s), kind: 'part', part: c.parts[s], open: `<template #${s}>`, body: contentOf(c) }); continue; }
      const k = classifySlot(s, fills);
      if (!k.kind) { slotsLeftOut.push({ slot: s, reason: k.reason }); continue; }
      const label = kebab(s);
      // A text prop of the same name (DtRadioGroup's legend) draws it: the slot is left out.
      if (texts.some(t => t.label === label)) { slotsLeftOut.push({ slot: s, reason: `its ${label} text prop draws it` }); continue; }
      if (api.props.some(p => p.label === label || p.name === s)) { errors.push(`mounted: ${c.component}'s ${s} slot and a prop share the name ${label}`); continue; }
      slots.push({ name: s, label, prop: camel(label), ...k });
    }
    const asProps = slots.filter(s => s.kind !== 'part').length;
    if (asProps > MAX_SLOTS) errors.push(`mounted: ${c.component} has ${asProps} slots as props, over ${MAX_SLOTS}`);
    // hasDefault: it takes children (in its default slot or in childSlot).
    const hasDefault = !!childSlot;
    const keys = [...slots.map(s => s.name), ...texts.filter(t => !t.required).map(t => t.key), ...(hasDefault ? ['default'] : [])];
    const fillTemplates = (fill, given = {}) => `${slots.filter(s => fill.has(s.name)).map(s => `${given[s.name]?.open ?? s.open}${given[s.name]?.body ?? s.body}</template>`).join('')}${hasDefault && fill.has('default') ? (childSlot === 'default' ? contentOf(c) : `<template #${childSlot}>${contentOf(c)}</template>`) : ''}`;
    // Text props as attributes: the required ones always, the others when filled; each its stand-in, or the text given.
    const textAttrs = (fill, given = {}) => texts.filter(t => t.required || fill.has(t.key)).map(t => `${t.label}="${(given[t.key]?.text ?? t.stand).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`);
    // set: { <prop>: <its attribute> }, in every render that doesn't set that prop (DtToast's :open="true"), so the
    // mounted one draws it so.
    const setAttrs = (attrs) => Object.entries(c.set ?? {}).filter(([k]) => !attrs.some(a => new RegExp(`^:?${k}(=|$)`).test(a))).map(([, a]) => a);
    // inside: { tpl, at }: an item Dialtone renders only in its group (DtTextListItem in DtTextList) renders in tpl, at %;
    // unwrapInside takes it out of the group's render again.
    // An item that takes from its group (from): a prop only the group sets goes on the group (%g), the rest on the item.
    const tpl = (attrs, fill = new Set(['default']), given) => {
      const group = { ...(c.from?.unset ?? {}) };
      const mine = !from ? attrs : attrs.filter(a => {
        const m = /^:?([\w-]+)(?:="([^"]*)")?$/.exec(a);
        const gp = m && props.find(p => p.g && p.label === m[1]);
        if (!gp) return true;
        const v = m[2] ?? 'true';
        if (gp.g.to) group[gp.g.to] = v;
        else if (v === 'true') group[gp.g.eq] = given?.[gp.g.x]?.text ?? texts.find(t => t.key === gp.g.x).stand;
        return false;
      });
      const all = [...mine, ...setAttrs(mine), ...textAttrs(fill, given)];
      const own = `<${c.tag}${all.length ? ` ${all.join(' ')}` : ''}>${fillTemplates(fill, given)}</${c.tag}>`;
      // true and false as the build writes a toggle (outlined, :outlined="false"): Vue takes no string for a Boolean.
      const ga = Object.entries(group).map(([k, v]) => (v === 'true' || v === 'false' ? setting(k, v) : `${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`)).join(' ');
      return c.inside ? c.inside.tpl.replace('%g', () => ga).replace('%', () => own) : own;
    };
    const fillOf = (bits) => new Set(keys.filter((k, i) => bits[i] === '1'));
    const baseBits = keys.map(k => (k === 'default' ? '1' : '0')).join('');
    // childFills: what the docs put in a named children slot (DtEmptyState's body: a dt-stack of dt-buttons).
    const childFills = c.children ? fills.filter(f => f.slot === c.children).map(f => f.body) : [];
    // pickFrom: { text, props, unless }: props that, unset, take one of their values picked from a text prop's text (the
    // same text, the same value), unless one of `unless` (a text or slot prop) is set. DtAvatar's family and variant from
    // its full name, a picture's avatar as set (the system's own function, not Dialtone's seed).
    let pick = null;
    if (c.pickFrom) {
      const x = texts.find(t => t.label === c.pickFrom.text);
      if (!x) errors.push(`mounted: ${c.component} picks from ${c.pickFrom.text}, which isn't one of its text props`);
      for (const l of c.pickFrom.props) if (!props.some(p => p.label === l && p.kind !== 'boolean' && p.values.length)) errors.push(`mounted: ${c.component} has no prop ${l} with values to pick`);
      const unless = (c.pickFrom.unless ?? [])
        .map(l => texts.find(t => t.label === l) ?? slots.find(s => s.label === l));
      (c.pickFrom.unless ?? []).forEach((l, i) => { if (!unless[i]) errors.push(`mounted: ${c.component} has no text or slot prop ${l} to pick unless`); });
      if (x && unless.every(Boolean)) {
        pick = {
          x: x.n,
          xl: x.label,
          p: c.pickFrom.props.map(l => props.find(p => p.label === l)?.name).filter(Boolean),
          u: unless.map(o => o.n ?? o.prop),
          ul: c.pickFrom.unless ?? [],
        };
      }
    }
    const entry = { ...c, baseId: `${MOUNTED_PREFIX}${c.name}/base`, props, leftOut, slots, slotsLeftOut, hasDefault, defaultSlot, childSlot, texts, childFills, keys, baseBits, masks: [], ...(pick ? { pick } : {}), keyProps, ...(from ? { fr: from } : {}) };
    // An item that takes from its group, composed as a canvas composes it: three items (a, b, c) in the group, b
    // selected; then each prop the group sets (its size, its disabled) at another value. Checked whole against Dialtone.
    entry.groupChecks = [];
    const gc = from && config.find(x => x.name === c.from.group);
    const gapi = gc && apis.find(a => a.name === gc.component)?.api;
    if (gapi) {
      const eq = from.m.find(x => x[2] === 'e');
      const eqLabel = eq ? c.from.take[props.find(p => p.name === eq[0]).label][0] : null;
      // Values a stand-in marks («b»): the renames keep an id made from one (DtTab's aria-controls="dt-panel-«b»").
      const vals = ['«a»', '«b»', '«c»'];
      const sets = [{ ...(eqLabel ? { [eqLabel]: vals[1] } : {}) }];
      for (const gs of Object.values(c.from.take)) {
        if (Array.isArray(gs)) continue;
        const gp = gapi.props.find(p => p.label === gs);
        const other = (gp?.values ?? []).map(String).find(v => v !== String(gp.default)) ?? (gp?.types?.includes('boolean') ? 'true' : null);
        if (other !== null) sets.push({ ...sets[0], [gs]: other });
      }
      const tx = eq && texts.find(t => t.n === eq[3]);
      const itemOf = (v) => `<${c.tag} ${texts.filter(t => t.required || t === tx).map(t => `${t.label}="${t === tx ? v : t.stand}"`).join(' ')}>${v.toUpperCase()}</${c.tag}>`;
      // In the group's slot the items go in (from.slot: DtTabGroup's tabs, its List part), else its children.
      const inSlot = (h) => (c.from.slot ? `<template #${c.from.slot}>${h}</template>` : h);
      sets.forEach((s, i) => {
        const groupSet = Object.fromEntries(Object.entries(gc.set ?? {})
          .map(([k, a]) => [k, /="([^"]*)"/.exec(a)?.[1]]));
        const gattrs = Object.entries({ ...groupSet, ...s }).map(([k, v]) => setting(k, v));
        const id = `${MOUNTED_PREFIX}${gc.name}/items/${c.name}/${i}`;
        entry.groupChecks.push({ id, group: s, values: vals });
        items.push({ id, template: `<${gc.tag}${gattrs.length ? ` ${gattrs.join(' ')}` : ''}>${inSlot(vals.map(itemOf).join(''))}</${gc.tag}>` });
      });
    }
    items.push({ id: entry.baseId, template: tpl([], fillOf(baseBits)) });
    for (let m = 0; m < 2 ** keys.length; m++) {
      const bits = m.toString(2).padStart(keys.length, '0');
      if (bits === baseBits) continue;
      const id = `${MOUNTED_PREFIX}${c.name}/fill/${bits}`;
      entry.masks.push({ bits, id });
      items.push({ id, template: tpl([], fillOf(bits)) });
    }
    // choice: [<optional text prop or slot>…], one of which Dialtone draws in one place, the first one set (DtAvatar's
    // image-src, then its icon; else what it draws with none).
    entry.choiceKeys = (c.choice ?? []).map(x => texts.find(t => t.label === x && !t.required)?.key ?? slots.find(s => s.name === x && s.kind !== 'part')?.name);
    for (const [i, k] of entry.choiceKeys.entries()) if (!k) errors.push(`mounted: ${c.component}'s choice names ${c.choice[i]}, which is neither an optional text prop nor a slot prop`);
    // The initials: each sample name, bare and at each value of the prop that sets how many.
    entry.initialsItems = [];
    const by = ini && props.find(p => p.label === ini.by);
    const iniText = texts.find(t => t.f);
    if (by && iniText) {
      ini.samples.forEach((sample, i) => {
        for (const v of [null, ...by.values.map(x => x.value)]) {
          const id = `${MOUNTED_PREFIX}${c.name}/initials/${i}/${v ?? 'base'}`;
          entry.initialsItems.push({ id, sample, value: v });
          items.push({ id, template: tpl(v === null ? [] : [by.bound ? `:${by.label}="${v}"` : setting(by.label, v)], new Set([iniText.key, ...(hasDefault ? ['default'] : [])]), { [iniText.key]: { text: sample } }) });
        }
      });
    }
    const withBases = new Set();
    for (const p of props) {
      const ctxAttrs = Object.entries(p.ctx ?? {}).map(([k, v]) => setting(k, v));
      if (p.ctxId) items.push({ id: p.ctxId, template: tpl(ctxAttrs) });
      for (const v of p.values) {
        const w = Object.entries(v.with ?? {}).map(([k, x]) => setting(k, x));
        if (v.withId && !withBases.has(v.withId)) {
          withBases.add(v.withId);
          items.push({ id: v.withId, template: tpl(w) });
        }
        // A number prop is bound (:max-lines="2"), so Vue gets a number.
        items.push({ id: v.id, template: tpl([...ctxAttrs, ...w, p.bound ? `:${p.label}="${v.value}"` : setting(p.label, v.value)]) });
      }
    }
    const valueProps = props.map(p => ({ ...p, values: p.values.map(v => v.value) }));
    const { out, skipped } = docInstances(entry, page?.examples ?? [], valueProps);
    entry.docs = out.map((d, i) => ({ heading: d.heading, set: d.set, id: `${MOUNTED_PREFIX}${c.name}/doc/${i}` }));
    entry.docsSkipped = skipped;
    out.forEach((d, i) => {
      const attrs = Object.entries(d.set).filter(([k]) => k !== 'children' && !slots.some(s => s.label === k) && !texts.some(t => t.label === k)).map(([k, v]) => {
        const p = props.find(x => x.label === k);
        return p ? (p.bound ? `:${k}="${v}"` : setting(k, v)) : `${k}="${v}"`;
      });
      const set = texts.filter(t => d.set[t.label] !== undefined);
      const fill = new Set([...Object.keys(d.fills), ...set.map(t => t.key), ...(d.set.children ? ['default'] : [])]);
      const given = { ...d.fills, ...Object.fromEntries(set.map(t => [t.key, { text: d.set[t.label] }])) };
      items.push({ id: entry.docs[i].id, template: tpl(attrs, fill, given) });
    });
    entry.tpl = tpl;
    entry.fillOf = fillOf;
    plan.push(entry);
  }
  return { items, plan, errors };
}

// The slots as the first pass's renders give them: the wrapper markup around each slot's content (none: straight in
// the root), the order Dialtone draws them in, each icon slot's size, and per combination of filled slots what it
// changes on the root. Combinations that change it the same way share a state; each state's representative is the
// combination with the most slots filled, the one values are read against in the second pass.
function slotModel (c, byId) {
  const errors = [];
  const get = (id) => { const r = byId.get(id); return r && !r.error ? parseRoot(r.html) : null; };
  const base = get(c.baseId);
  if (!base) return { errors: [`mounted: ${c.component} bare render failed: ${byId.get(c.baseId)?.error ?? 'unreadable markup'}`] };
  const content = parseNodes(contentOf(c));
  const contentNorm = normNodes(content);
  const isChildren = (nodes) => normNodes(nodes) === contentNorm;
  // The wrapper chain from these nodes down to the content, or null.
  const chainOf = (nodes, is) => {
    const w = [];
    let cur = nodes;
    for (;;) {
      if (is(cur)) return { w, content: cur };
      if (cur.length !== 1 || cur[0].tag === undefined) return null;
      w.push(shell(cur[0]));
      cur = cur[0].children;
    }
  };
  const out = { slots: [], masks: {}, states: 1, reps: [c.baseBits], refused: [], errors };
  // A slot or the children inside markup it always draws (DtCheckbox's label between its input and its messages): the
  // tree model; if that fails too, this model's reason comes first.
  const inTree = (why) => {
    const t = treeModel(c, byId, get, base);
    if (t.errors.length) t.errors.unshift(why);
    return t;
  };
  // Parts draw their blocks where they're placed: the tree model finds each block.
  if (c.parts) return inTree(`mounted: ${c.component} has parts, which only the tree model draws`);
  const baseNodes = parseNodes(base.inner);
  const maskId = (bits) => maskIdOf(c, bits);
  // A text prop Dialtone draws as a whole attribute of its root, bare or with everything filled
  // (DtSegmentedControlItem's value as data-value, its label as aria-label): the runtime sets that attribute from it.
  const full0 = get(maskId('1'.repeat(c.keys.length))) ?? base;
  const rootTexts = {};
  // Or inside one, with text around it (DtTabPanel's id in id="dt-panel-«id»"): [<its name>, before, after].
  for (const t of c.texts ?? []) {
    for (const r of [base, full0]) {
      for (const [k, v] of Object.entries(r.attrs)) {
        if (k === 'class' || !v.includes(t.stand)) continue;
        const at = v.indexOf(t.stand);
        // Drawn in the bare render without the text (DtTab's label: aria-label=""): kept as drawn when it's unset.
        const keep = base.attrs[k] !== undefined && !base.attrs[k].includes(t.stand);
        rootTexts[k] = v === t.stand && !keep ? t.n
          : [t.n, v.slice(0, at), v.slice(at + t.stand.length), ...(keep ? [1] : [])];
      }
    }
  }
  if (Object.keys(rootTexts).length) out.rootTexts = rootTexts;
  const withoutRootTexts = (x) => (out.rootTexts
    ? { ...x, attrs: Object.fromEntries(Object.entries(x.attrs).filter(([k]) => !rootTexts[k])) }
    : x);
  const rootTextNames = Object.values(rootTexts).map(x => (Array.isArray(x) ? x[0] : x));
  const texts = (c.texts ?? []).filter(t => !rootTextNames.includes(t.n));
  let children = null;
  const bitsWith = (names) => c.keys.map(k => (names.includes(k) ? '1' : '0')).join('');
  // What it draws whatever is filled (DtEmptyState's content block): the bare render's nodes besides its children, one
  // run before or after them.
  let fixed = baseNodes;
  if (c.hasDefault) {
    // The children: the whole of it, else (beside that markup) one node wrapping them or a run of them.
    let ch = chainOf(baseNodes, isChildren);
    let at = 0;
    let count = baseNodes.length;
    for (let i = 0; !ch && i < baseNodes.length; i++) {
      const one = chainOf([baseNodes[i]], isChildren);
      if (one?.w.length) [ch, at, count] = [one, i, 1];
      else if (normNodes(baseNodes.slice(i, i + content.length)) === contentNorm) {
        [ch, at, count] = [{ w: [], content }, i, content.length];
      }
    }
    if (!ch) return inTree(`mounted: ${c.component} doesn't render its children as given`);
    if (at && at + count < baseNodes.length) return inTree(`mounted: ${c.component} draws markup on both sides of its children`);
    fixed = [...baseNodes.slice(0, at), ...baseNodes.slice(at + count)];
    children = { key: 'default', k: 'c', w: ch.w, content };
    // With nothing filled, Dialtone draws that markup alone, or with the children's wrapper empty (DtBadge's label):
    // always drawn. A fill Dialtone refuses (its render fails) tells nothing here.
    const zero = get(maskId(bitsWith([])));
    let zn = zero ? parseNodes(zero.inner) : null;
    if (zn && fixed.length) {
      const side = at ? zn.slice(0, fixed.length) : zn.slice(zn.length - fixed.length);
      if (normNodes(side) !== normNodes(fixed)) return inTree(`mounted: ${c.component} with nothing filled draws its markup differently`);
      zn = at ? zn.slice(fixed.length) : zn.slice(0, zn.length - fixed.length);
    }
    if (zn?.length && ch.w.length && normNodes(zn) === normNodes(wrap(ch.w, []))) children.always = true;
    else if (zn?.length) return inTree(`mounted: ${c.component} renders markup with no slot filled`);
  }
  const named = [];
  for (const s of c.slots) {
    const id = maskId(bitsWith([s.name, ...(c.hasDefault ? ['default'] : [])]));
    const r = get(id);
    if (!r) { errors.push(`mounted: ${c.component} render with ${s.name} failed: ${byId.get(id)?.error ?? 'unreadable markup'}`); continue; }
    // The slot's markup: what this render adds to the bare one's, in one node.
    const rest = added(parseNodes(r.inner), baseNodes);
    const found = rest?.length === 1 ? chainOf(rest, s.kind === 'icon' ? isIcon(s) : isText(s)) : null;
    if (!found) return inTree(`mounted: ${c.component} doesn't draw its ${s.name} slot in markup the runtime can draw`);
    const z = s.kind === 'icon' ? iconSize(found.content) : undefined;
    if (s.kind === 'icon' && !z) { errors.push(`mounted: ${c.component}'s ${s.name} icon has no size class`); continue; }
    named.push({ key: s.name, k: s.kind === 'icon' ? 'i' : 't', n: s.prop, w: found.w, content: found.content, ...(z ? { z } : {}) });
  }
  if (errors.length) return out;
  const all = [...named, ...(children ? [children] : [])];
  const expected = (o) => wrap(o.w, o.content);
  // The order: from the render with every slot filled, each top-level node matched to the one slot it draws; the
  // markup it always draws is as many nodes as in the bare render, where no slot matches.
  const full = get(maskId('1'.repeat(c.keys.length)));
  if (!full) { errors.push(`mounted: ${c.component} render with every slot filled failed`); return out; }
  const fullNodes = parseNodes(full.inner);
  const left = [...all];
  let part = null;
  for (let pos = 0; pos < fullNodes.length;) {
    const hit = left.filter(o => {
      const e = expected(o);
      return normNodes(fullNodes.slice(pos, pos + e.length)) === normNodes(e);
    });
    if (hit.length === 1) {
      out.slots.push({ ...hit[0], count: expected(hit[0]).length });
      left.splice(left.indexOf(hit[0]), 1);
      pos += expected(hit[0]).length;
      continue;
    }
    if (hit.length || part || !fixed.length) break;
    part = { key: '#fixed', k: 'f', w: [], count: fixed.length, h: partTree(fullNodes.slice(pos, pos + fixed.length), texts, errors, c.component) };
    out.slots.push(part);
    pos += fixed.length;
  }
  if (left.length || (fixed.length && !part) || out.slots.reduce((n, o) => n + o.count, 0) !== fullNodes.length) {
    return inTree(`mounted: ${c.component} with every slot filled doesn't draw each slot once, as it does alone`);
  }
  if (texts.length && !part) errors.push(`mounted: ${c.component} draws its text props nowhere the runtime can draw`);
  if (errors.length) { out.slots = []; return out; }
  // Every combination: the filled slots in that order, the markup it always draws with the text props filled, and what
  // it changes on the root. One Dialtone refuses (its render fails: DtEmptyState with neither body text nor a body) is
  // left out, reported.
  const on = (o, bits) => o.k === 'f' || bits[c.keys.indexOf(o.key)] === '1';
  const textsOn = (bits) => texts.filter(t => !t.required && bits[c.keys.indexOf(t.key)] === '1');
  const stateOf = new Map([['{}', 0]]);
  for (const bits of [c.baseBits, ...c.masks.map(m => m.bits)]) {
    const r = get(maskId(bits));
    const failed = byId.get(maskId(bits))?.error;
    // The bare render and the one with everything filled must render (read above); any other may be refused, when
    // Dialtone said why (refusedRender).
    const refused = refusedRender(byId.get(maskId(bits)));
    if (!r && refused && bits !== c.baseBits && /0/.test(bits)) { out.refused.push({ bits, error: failed.split('\n')[0] }); continue; }
    if (!r) { errors.push(`mounted: ${c.component} render with slots ${bits} failed`); continue; }
    const filled = out.slots.filter(o => o.k !== 'f' && on(o, bits));
    const drawn = out.slots.flatMap(o => (o.k === 'f' ? partNodes(o.h, new Set(textsOn(bits).map(t => t.n)), texts) : on(o, bits) ? expected(o) : o.always ? wrap(o.w, []) : []));
    if (normNodes(parseNodes(r.inner)) !== normNodes(drawn)) { errors.push(`mounted: ${c.component} with ${[...filled.map(o => o.key), ...textsOn(bits).map(t => t.n)].join(', ') || 'nothing'} filled draws its slots differently than alone`); continue; }
    // The root attributes a text prop draws aren't a fill's change: the runtime sets them from the prop.
    const d = rootDelta(withoutRootTexts(r), withoutRootTexts(base));
    const key = JSON.stringify(d);
    if (!stateOf.has(key)) stateOf.set(key, stateOf.size);
    out.masks[bits] = { delta: d, state: stateOf.get(key) };
  }
  // The runtime tells combinations apart by their slots only: a text prop that changes the root isn't drawn.
  const bySlots = new Map();
  for (const [bits, m] of Object.entries(out.masks)) {
    const k = out.slots.filter(o => o.k !== 'f').map(o => bits[c.keys.indexOf(o.key)]).join('');
    if (bySlots.has(k) && bySlots.get(k) !== JSON.stringify(m.delta)) errors.push(`mounted: ${c.component}'s text props change its root, which the runtime doesn't draw`);
    bySlots.set(k, JSON.stringify(m.delta));
  }
  out.states = stateOf.size;
  out.reps = [...Array(out.states)].map((x, s) => Object.keys(out.masks)
    .filter(b => out.masks[b].state === s)
    .sort((a, b) => ones(b) - ones(a) || a.localeCompare(b))[0]);
  return out;
}

// A node's shape: its tag and its children's shapes, or its text; classes and attributes aside (a fill's change there is
// its e).
const shapeOf = (n) => (n.tag === undefined ? JSON.stringify(n.text) : `<${n.tag}>${n.children.map(shapeOf).join('')}</>`);
// The nodes a render adds to another's anywhere in the tree: where one child differs in shape (the same tag), look
// inside it; where one list is longer, the run added there (added), compared in full, else by shape (DtItemLayout's
// title, whose fill also adds a class to the subtitle beside it). Null where they differ otherwise.
export function insertedRun (a, b) {
  if (a.length !== b.length) return added(a, b) ?? added(a, b, shapeOf);
  const diff = a.map((n, i) => (shapeOf(n) === shapeOf(b[i]) ? -1 : i)).filter(i => i >= 0);
  if (diff.length !== 1) return null;
  const [x, y] = [a[diff[0]], b[diff[0]]];
  if (x.tag === undefined || x.tag !== y.tag) return null;
  return insertedRun(x.children, y.children);
}
// A node's shape with each icon Dialtone draws known by its name (one icon in place of another of the same shape).
const iconShape = (n) => {
  if (n.tag === undefined) return JSON.stringify(n.text);
  const icon = iconOf(n);
  return icon ? `<icon ${icon.i}>` : `<${n.tag}>${n.children.map(iconShape).join('')}</>`;
};
// Where a render draws one node in place of another's (DtAvatar's icon in place of its initials, DtSplitButton's end
// icon in place of its chevron): looks inside an element with the same tag in both (its classes may differ:
// DtAvatar's canvas once a picture loads), else that node in each, an icon by its name; null where they differ
// otherwise.
export function replaced (a, b) {
  if (a.length !== b.length) return null;
  const diff = a.map((n, i) => (iconShape(n) === iconShape(b[i]) ? -1 : i)).filter(i => i >= 0);
  if (diff.length !== 1) return null;
  const [x, y] = [a[diff[0]], b[diff[0]]];
  if (x.tag !== undefined && x.tag === y.tag && !(iconOf(x) && iconOf(y))) return replaced(x.children, y.children);
  return { from: x, to: y };
}
// Which option of a choice a fill draws: the first whose key it sets (-1: none, the default).
const picker = (c, bits) => (x) => x.k.findIndex(k => bits[c.keys.indexOf(k)] === '1');
// The node of the drawn markup at a place partEls gives ("0.1~d.0": through a choice's default).
const nodeAt = (h, p) => p.split('.').reduce((hs, seg, j, a) => {
  const [i, o] = seg.split('~');
  const n = o === undefined ? hs[+i] : o === 'd' ? hs[+i].d : hs[+i].c[+o];
  return j === a.length - 1 ? n : n.h;
}, h);
// The first run of k sibling nodes anywhere in the tree that is() takes, or null.
function findRun (nodes, is, k) {
  for (let i = 0; i + k <= nodes.length; i++) if (is(nodes.slice(i, i + k))) return nodes.slice(i, i + k);
  for (const n of nodes) if (n.children) { const r = findRun(n.children, is, k); if (r) return r; }
  return null;
}
// Slots and children inside markup a component always draws (DtCheckbox's label between its input and its messages,
// DtInput's icons inside its field): the whole inside is that markup (a 'f' slot), with a hole where each slot goes.
// A slot's place and markup: what the render with every slot filled has that the one with every slot but that one
// doesn't, one run of nodes in one place, its wrapper chain then its content. A wrapper Dialtone draws even when the
// slot is empty is then part of the markup around it. Every fill must draw that markup with its filled slots in their
// holes, the same around them; what a fill changes on the root is its state, as in the flat model.
function treeModel (c, byId, get, base) {
  const errors = [];
  const out = { slots: [], masks: {}, states: 1, reps: [c.baseBits], refused: [], errors, tree: true };
  const texts = c.texts ?? [];
  const content = parseNodes(contentOf(c));
  const contentNorm = normNodes(content);
  const maskId = (bits) => maskIdOf(c, bits);
  const chainOf = (nodes, is) => {
    const w = [];
    let cur = nodes;
    for (;;) {
      if (is(cur)) return { w, content: cur };
      if (cur.length !== 1 || cur[0].tag === undefined) return null;
      w.push(shell(cur[0]));
      cur = cur[0].children;
    }
  };
  // The markup is read from the render with every slot filled, but a choice's (which draws its default there).
  const choiceKeys = c.choiceKeys ?? [];
  const fullBits = c.keys.map(k => (choiceKeys.includes(k) ? '0' : '1')).join('');
  const withBit = (k, v) => [...fullBits].map((b, i) => (c.keys[i] === k ? v : b)).join('');
  const full = get(maskId(fullBits));
  if (!full) { errors.push(`mounted: ${c.component} render with every slot filled failed: ${byId.get(maskId(fullBits))?.error ?? 'unreadable markup'}`); return out; }
  const fullNodes = parseNodes(full.inner);
  const defs = [...c.slots.filter(s => !choiceKeys.includes(s.name)).map(s => ({ key: s.name, s })), ...(c.hasDefault ? [{ key: 'default' }] : [])];
  const runs = [];
  // A choice: each option is the node its render draws in place of the default (one place for all); a slot option is
  // its wrapper chain and content, drawn in its hole.
  let choice = null;
  if (choiceKeys.length) {
    const options = [];
    let at = null;
    for (const k of choiceKeys) {
      const r = get(maskId(withBit(k, '1')));
      const rep = r && replaced(fullNodes, parseNodes(r.inner));
      if (!rep || (at && rep.from !== at)) { errors.push(`mounted: ${c.component} doesn't draw its ${k} content in one place, instead of what it draws without`); break; }
      at = rep.from;
      const s = c.slots.find(x => x.name === k);
      if (!s) { options.push(rep.to); continue; }
      const found = chainOf([rep.to], s.kind === 'icon' ? isIcon(s) : isText(s));
      const z = found && s.kind === 'icon' ? iconSize(found.content) : undefined;
      if (!found || (s.kind === 'icon' && !z)) { errors.push(`mounted: ${c.component} draws its ${k} slot where the runtime can't find it`); break; }
      runs.push({ key: k, k: s.kind === 'icon' ? 'i' : 't', n: s.prop, w: found.w, content: found.content, ...(z ? { z } : {}), nodes: [] });
      options.push({ s: k });
    }
    if (errors.length) return out;
    choice = new Map([[at, { keys: choiceKeys, options }]]);
  }
  for (const d of defs) {
    const bits = withBit(d.key, '0');
    const off = get(maskId(bits));
    // A slot prop's sample, else (children, a part) the stand-in content.
    const prop = d.s && d.s.kind !== 'part';
    const is = prop ? (d.s.kind === 'icon' ? isIcon(d.s) : isText(d.s)) : (ns) => normNodes(ns) === contentNorm;
    let run = off ? insertedRun(fullNodes, parseNodes(off.inner)) : null;
    let found = run && chainOf(run, is);
    // Dialtone refuses the fullest fill without this slot but not every fill (DtSplitButton refuses a start icon with
    // no label, not an empty start button): the slot's run is read from the fullest pair of fills, with it and without,
    // that both render, and found again in the full render.
    if (!off && refusedRender(byId.get(maskId(bits)))) {
      const i = c.keys.indexOf(d.key);
      const pairs = [c.baseBits, ...c.masks.map(m => m.bits)].filter(b => b[i] === '1' && choiceKeys.every(k => b[c.keys.indexOf(k)] === '0'))
        .map(b => [b, `${b.slice(0, i)}0${b.slice(i + 1)}`]).filter(([on, no]) => maskId(on) && maskId(no) && get(maskId(on)) && get(maskId(no)))
        .sort((x, y) => ones(y[0]) - ones(x[0]));
      for (const [on, no] of pairs) {
        const r0 = insertedRun(parseNodes(get(maskId(on)).inner), parseNodes(get(maskId(no)).inner));
        if (!r0 || !chainOf(r0, is)) continue;
        const key = normNodes(r0);
        run = findRun(fullNodes, (ns) => normNodes(ns) === key, r0.length);
        found = run && chainOf(run, is);
        break;
      }
    }
    // Dialtone refuses it without this slot (DtCheckbox without a label): the slot is always filled, so its wrappers
    // are part of the markup around it, and its hole is its content alone, found where it is.
    if (!off && !found && refusedRender(byId.get(maskId(bits)))) {
      run = findRun(fullNodes, is, prop ? 1 : content.length);
      found = run && { w: [], content: run };
    }
    if (!off && !found) { errors.push(`mounted: ${c.component} render without its ${d.key} slot failed: ${byId.get(maskId(bits))?.error ?? 'unreadable markup'}`); continue; }
    if (!found) { errors.push(`mounted: ${c.component} draws its ${d.key} slot where the runtime can't find it`); continue; }
    const z = d.s?.kind === 'icon' ? iconSize(found.content) : undefined;
    if (d.s?.kind === 'icon' && !z) { errors.push(`mounted: ${c.component}'s ${d.key} icon has no size class`); continue; }
    const p = d.s?.part ?? (d.key === 'default' ? c.parts?.default : undefined);
    runs.push({ key: d.key, k: prop ? (d.s.kind === 'icon' ? 'i' : 't') : 'c', ...(prop ? { n: d.s.prop } : {}), ...(p ? { p } : {}), w: found.w, content: found.content, ...(z ? { z } : {}), nodes: run });
  }
  if (errors.length) return out;
  const holes = {
    first: new Map(runs.filter(r => r.nodes.length).map(r => [r.nodes[0], r.key])),
    skip: new Set(runs.flatMap(r => r.nodes.slice(1))),
    choice,
  };
  const h = partTree(fullNodes, texts, errors, c.component, holes);
  if (errors.length) return out;
  // A part's block (sec): the node that holds its hole among the children of the deepest element holding every part's
  // (pc: that element's place; the top level for one part's or DtCard's). The component draws what comes before the
  // first block and its children (the parts) there; so each block holds one part, and the blocks come last.
  const pathOf = (ns, key) => {
    for (const [i, n] of ns.entries()) {
      if (n.s === key) return [i];
      const p = n.h ? pathOf(n.h, key) : null;
      if (p) return [i, ...p];
    }
    return null;
  };
  const parts = runs.filter(r => r.p);
  // A plain default slot beside the parts (DtTabGroup's panels after its tablist part): its hole sits among the
  // blocks, so it counts in finding their element, and its children are drawn at its place (out.pd).
  const plain = parts.length && !parts.some(r => r.key === 'default') ? runs.find(r => r.key === 'default' && r.k === 'c') : null;
  const anchors = plain ? [...parts, plain] : parts;
  if (parts.length) {
    const paths = anchors.map(r => pathOf(h, r.key));
    let depth = 0;
    while (depth < Math.min(...paths.map(p => p.length)) - 1 && paths.every(p => p[depth] === paths[0][depth])) depth++;
    const pc = paths[0].slice(0, depth);
    const inside = pc.reduce((ns, i) => ns[i].h, h);
    const secs = paths.map(p => p[depth]);
    parts.forEach((r, j) => { r.sec = secs[j]; });
    if (new Set(secs).size < anchors.length || anchors.length !== inside.length - Math.min(...secs)) {
      errors.push(`mounted: ${c.component} draws markup between or after its parts, or two parts in one block`);
      return out;
    }
    if (pc.length) out.pc = pc.join('.');
    if (plain) out.pd = secs.at(-1);
  }
  out.slots = [{ key: '#fixed', k: 'f', w: [], h }, ...runs.map(({ nodes, ...r }) => { void nodes; return { ...r, in: 1 }; })];
  const textsOn = (bits) => texts.filter(t => !t.required && bits[c.keys.indexOf(t.key)] === '1');
  // Each fill: the same elements around its slots (what the holes hold, the render check compares), what it changes on
  // those elements (e, by place, against the markup as the fullest fill draws it: DtNotice's icon without a title) and
  // on the root, its state (the bare render's first: state 0). The runtime looks a fill up by its slots and its optional
  // text props.
  const stateOf = new Map();
  for (const bits of [c.baseBits, ...c.masks.map(m => m.bits)]) {
    const r = get(maskId(bits));
    const failed = byId.get(maskId(bits))?.error;
    if (!r && refusedRender(byId.get(maskId(bits))) && bits !== c.baseBits && /0/.test(bits)) {
      out.refused.push({ bits, error: failed.split('\n')[0] });
      continue;
    }
    if (!r) { errors.push(`mounted: ${c.component} render with slots ${bits} failed`); continue; }
    const textNames = new Set(textsOn(bits).map(t => t.n));
    const els = partEls(h, textNames, parseNodes(r.inner), holeLength(c, out, bits), picker(c, bits));
    if (!els) {
      const filled = [...runs.filter(o => bits[c.keys.indexOf(o.key)] === '1').map(o => o.key), ...textsOn(bits).map(t => t.n)];
      errors.push(`mounted: ${c.component} with ${filled.join(', ') || 'nothing'} filled draws the markup around its slots differently`);
      continue;
    }
    const e = {};
    for (const [p, el] of els) {
      const x = nodeAt(h, p);
      // An attribute a text prop sets is read with its stand-in, as the fullest fill draws it.
      const ax = Object.fromEntries(Object.entries(x.ax ?? {}).map(([k, n]) => [k, texts.find(t => t.n === n).stand]));
      const dd = x.i ? iconDelta(iconOf(el), x) : rootDelta(el, { tag: x.t, attrs: { ...x.a, ...ax, ...(x.c.length ? { class: x.c.join(' ') } : {}) } });
      if (Object.keys(dd).length) e[p] = dd;
    }
    const d = rootDelta(r, base);
    const key = JSON.stringify([d, e]);
    if (!stateOf.has(key)) stateOf.set(key, stateOf.size);
    out.masks[bits] = { delta: d, state: stateOf.get(key), ...(Object.keys(e).length ? { e } : {}) };
  }
  // The component can't see its parts (the runtime takes each as placed): placing one must change nothing else.
  const leaks = new Set();
  for (const [bits, m] of Object.entries(out.masks)) {
    for (const r of parts) {
      const i = c.keys.indexOf(r.key);
      const on = bits[i] === '0' && out.masks[`${bits.slice(0, i)}1${bits.slice(i + 1)}`];
      if (on && JSON.stringify([m.delta, m.e ?? {}]) !== JSON.stringify([on.delta, on.e ?? {}])) leaks.add(r.key);
    }
  }
  for (const k of leaks) errors.push(`mounted: ${c.component} draws other markup with its ${k} part placed or not`);
  if (errors.length) { out.slots = []; return out; }
  out.states = stateOf.size;
  out.reps = [...Array(out.states)].map((x, s) => Object.keys(out.masks)
    .filter(b => out.masks[b].state === s)
    .sort((a, b) => ones(b) - ones(a) || a.localeCompare(b))[0]);
  return out;
}

// What each prop value changes at the bare render (the first pass), leaving out a value whose render fails or that
// changes what is inside the root, but for the classes and attributes of the markup it always draws (sm: the slot
// model), kept by each element's place (e0).
function baseValues (c, byId, base, sm = null) {
  const part = sm?.slots.some(o => o.k === 'f');
  const leftOut = [];
  const props = [];
  const errors = [];
  for (const p of c.props) {
    const values = [];
    const deltas = {};
    const ids = {};
    let from = base;
    if (p.ctxId) {
      const cr = byId.get(p.ctxId);
      from = cr && !cr.error ? parseRoot(cr.html) : null;
      if (!from) { leftOut.push({ prop: p.label, reason: `render with ${JSON.stringify(p.ctx)} failed: ${cr?.error ?? 'unreadable markup'}` }); continue; }
    }
    const withs = {};
    const e0 = {};
    for (const v of p.values) {
      const r = byId.get(v.id);
      const root = r && !r.error ? parseRoot(r.html) : null;
      const w = v.withId ? byId.get(v.withId) : null;
      const wroot = w && !w.error ? parseRoot(w.html) : null;
      const at = v.with ? ` with ${Object.entries(v.with).map(([k, x]) => `${k}="${x}"`).join(' ')}` : '';
      if (!root || (v.withId && !wroot)) { leftOut.push({ prop: p.label, value: v.value, reason: `render failed${at}: ${(root ? w : r)?.error ?? 'unreadable markup'}` }); continue; }
      if (root.inner !== base.inner) {
        const fx = part ? fixedDelta(c, sm, wroot ?? from, root, c.baseBits) : null;
        if (!fx) { leftOut.push({ prop: p.label, value: v.value, reason: `changes what is inside the root${at}` }); continue; }
        e0[v.value] = fx;
      }
      const d = rootDelta(root, wroot ?? from);
      values.push(v.value);
      ids[v.value] = v.id;
      if (v.with) withs[v.value] = v.with;
      if (Object.keys(d).length) deltas[v.value] = d;
    }
    if (!values.length) { leftOut.push({ prop: p.label, reason: 'no value renders' }); continue; }
    // A number prop: each sample's change with the value as {v}; they must all be the same change, which then covers
    // any whole number.
    let template = null;
    if (p.kind === 'number') {
      const forms = values.map(v => JSON.stringify(withPlaceholder(deltas[v] ?? {}, v)));
      if (values.length < 2 || new Set(forms).size !== 1 || !forms[0].includes('{v}')) { errors.push(`mounted: ${c.component} ${p.label}: its samples (${values.join(', ')}) don't change the root the same way with the value in its place, so no one change covers every number`); continue; }
      template = JSON.parse(forms[0]);
    }
    props.push({
      name: p.name, label: p.label, kind: p.kind, sampled: p.sampled, default: p.default, ctx: p.ctx,
      values, deltas, ids, template, withs, renders: p.values, ...(part ? { e0 } : {}), ...(p.g ? { g: p.g } : {}),
    });
  }
  return { props, leftOut, errors };
}
// A mode: a boolean whose true swaps classes on the root (removes one, or changes the tag), as DtButton's link does; or
// one the config names (modes: [<prop>]) whose true changes what another prop does (DtSegmentedControlItem's disabled:
// a selected item is tabbable only when it isn't disabled).
const modesOf = (props, c) => props.filter(p => p.kind === 'boolean' && !p.ctx && p.values.includes('true') && (p.deltas.true?.r || p.deltas.true?.t || (c.modes ?? []).includes(p.label))).map(p => p.name);

// The second pass: after the first pass's renders, each prop value again in each context, a state of the slots (its
// representative combination) and each set of modes on; for a mode, in each state with the other modes off. Returns
// the items; each plan entry gets its contexts.
export function mountedContexts (plan, byId) {
  const items = [];
  const errors = [];
  for (const c of plan) {
    c.contexts = [];
    const base = byId.get(c.baseId);
    const root = base && !base.error ? parseRoot(base.html) : null;
    if (!root) continue;
    const sm = slotModel(c, byId);
    if (sm.errors.length) continue;
    const bv = baseValues(c, byId, root, sm);
    const modes = modesOf(bv.props, c);
    const measured = bv.props.filter(p => p.kind !== 'number' && !p.ctx);
    const M = modes.length;
    for (let s = 0; s < sm.states; s++) {
      for (let mb = 0; mb < 2 ** M; mb++) {
        const bits = M ? mb.toString(2).padStart(M, '0') : '';
        if (sm.reps[s] === c.baseBits && mb === 0) continue;
        const key = `${s}|${bits}`;
        const on = modes.filter((m, i) => bits[i] === '1');
        const modeAttr = (except) => on.filter(m => m !== except).map(m => setting(bv.props.find(p => p.name === m).label, 'true'));
        const fill = c.fillOf(sm.reps[s]);
        const ctx = { key, mask: sm.reps[s], modes: on, baseId: `${MOUNTED_PREFIX}${c.name}/ctx/${key}`, ids: {}, bases: {} };
        items.push({ id: ctx.baseId, template: c.tpl(modeAttr(), fill) });
        for (const p of measured) {
          // A mode is read with the other modes on, never with itself on (DtTab's selected draws otherwise in an
          // outlined group): the runtime applies each mode with those before it as they are.
          if (on.includes(p.name)) continue;
          for (const [i, v] of p.values.entries()) {
            const id = `${ctx.baseId}/${p.label}/${i}`;
            ctx.ids[`${p.name}=${v}`] = id;
            // A value rendered beside another change (its with) is read against this context with that change.
            const w = Object.entries(p.withs[v] ?? {}).map(([k, x]) => setting(k, x));
            if (w.length) {
              const wid = `${ctx.baseId}/with/${Object.entries(p.withs[v]).map(([k, x]) => `${k}=${x}`).join(',')}`;
              if (!items.some(x => x.id === wid)) items.push({ id: wid, template: c.tpl([...modeAttr(), ...w], fill) });
              ctx.bases[`${p.name}=${v}`] = wid;
            }
            // Bound where Vue takes the value only so (DtAvatar's family: a number).
            const bound = c.props.find(x => x.name === p.name)?.bound;
            items.push({ id, template: c.tpl([...modeAttr(p.name), ...w, bound ? `:${p.label}="${v}"` : setting(p.label, v)], fill) });
          }
        }
        c.contexts.push(ctx);
      }
    }
    if (c.contexts.length && bv.props.some(p => p.kind === 'number' || p.ctx)) errors.push(`mounted: ${c.component} has slot states or modes and a number prop or a prop rendered beside another, which the runtime reads only at the bare render`);
  }
  return { items, errors };
}

// The data, from both passes' renders: the bare render, the slots, and per prop value what it changes on the root,
// per context where that differs, and the icon sizes it sets. A value whose render fails, or that changes what is
// inside the root (beyond its icons' sizes), is left out of the union with its reason (a prop with no value left is
// left out); so is a prop no value of which changes anything. The build reports them.
export function mountedModel (plan, byId) {
  const errors = [];
  const comps = [];
  for (const c of plan) {
    const b = byId.get(c.baseId);
    const base = b && !b.error ? parseRoot(b.html) : null;
    if (!base) { errors.push(`mounted: ${c.component} bare render failed: ${b?.error ?? 'unreadable markup'}`); continue; }
    const legacy = !c.keys;
    const sm = legacy ? null : slotModel({ ...c, masks: c.masks ?? [] }, byId);
    if (legacy && base.inner !== contentOf(c)) errors.push(`mounted: ${c.component} doesn't render its children as given`);
    if (sm?.errors.length) { errors.push(...sm.errors); continue; }
    // Initials: how many each value of their prop draws (none, the first, all), read from the first sample name's
    // renders; '' is with that prop unset.
    if (c.initialsItems?.length && sm?.tree) {
      const t = c.texts.find(x => x.f);
      const f = sm.slots.find(o => o.k === 'f');
      const findX = (hs) => {
        for (const x of hs) {
          if (x.x === t.n) return x;
          const r = findX(x.k ? [...x.c, x.d] : x.h ?? []);
          if (r) return r;
        }
        return null;
      };
      const node = findX(f.h);
      const bits = c.keys.map(k => (k === t.key || k === 'default' ? '1' : '0')).join('');
      const ini = initialsOf(c.initialsItems[0].sample);
      const forms = {};
      for (const it of c.initialsItems.filter(x => x.sample === c.initialsItems[0].sample)) {
        const r = byId.get(it.id);
        const root = r && !r.error ? parseRoot(r.html) : null;
        const els = root
          ? partEls(f.h, new Set([t.n]), parseNodes(root.inner), holeLength(c, sm, bits), picker(c, bits))
          : null;
        const text = els?.texts.get(t.n);
        const form = text === '' ? 'none' : text === ini ? 'all' : text === ini[0] ? 'first' : null;
        if (!form) errors.push(`mounted: ${c.component} draws ${t.label}'s initials ${it.value === null ? 'bare' : `at ${c.initials.by}="${it.value}"`} in a way the runtime doesn't: ${root ? JSON.stringify(text ?? null) : r?.error ?? 'no render'}`);
        else forms[it.value ?? ''] = form;
      }
      node.i = { p: c.props.find(p => p.label === c.initials.by)?.name ?? camel(c.initials.by), f: forms };
    }
    const bv = baseValues(c, byId, base, sm);
    errors.push(...bv.errors);
    const leftOut = [...c.leftOut, ...bv.leftOut];
    const modes = modesOf(bv.props, c);
    const order = sm?.slots ?? [];
    const slotIndex = (key) => order.findIndex(o => o.key === key);
    const part = order.some(o => o.k === 'f');
    const drop = new Map();
    // A value whose render fails in one context only (one of Dialtone's rules refuses it there: a circle link) keeps
    // its change from the bare render there; each is reported.
    const notRead = [];
    // ef: per value, what it changes in the markup the component always draws, by element, as JSON: read at the bare
    // render (e0) and in each context, and the same wherever the element is drawn.
    const asJson = (fx) => Object.fromEntries(Object.entries(fx).map(([k, d]) => [k, JSON.stringify(d)]));
    for (const p of bv.props) {
      p.x = {};
      p.i = {};
      p.ef = Object.fromEntries(Object.entries(p.e0 ?? {}).map(([v, fx]) => [v, asJson(fx)]));
    }
    for (const ctx of c.contexts ?? []) {
      const cr = byId.get(ctx.baseId);
      const croot = cr && !cr.error ? parseRoot(cr.html) : null;
      if (!croot) { errors.push(`mounted: ${c.component} render in context ${ctx.key} failed: ${cr?.error ?? 'unreadable markup'}`); continue; }
      const filled = order.filter(o => o.k !== 'f' && ctx.mask[c.keys.indexOf(o.key)] === '1');
      const textsOn = (c.texts ?? []).filter(t => !t.required && ctx.mask[c.keys.indexOf(t.key)] === '1').map(t => t.n);
      for (const p of bv.props) {
        for (const v of p.values) {
          const id = ctx.ids[`${p.name}=${v}`];
          if (!id) continue;
          const r = byId.get(id);
          const root = r && !r.error ? parseRoot(r.html) : null;
          const where = `${ctx.modes.length ? `with ${ctx.modes.join(', ')} on and ` : ''}${filled.map(o => o.key).join(', ') || 'nothing'} filled`;
          // Against this context, or this context with the value's with where it has one.
          const wb = ctx.bases?.[`${p.name}=${v}`] ? byId.get(ctx.bases[`${p.name}=${v}`]) : cr;
          const wroot = wb && !wb.error ? parseRoot(wb.html) : null;
          if (!root || !wroot) { notRead.push(`${p.label}="${v}" ${where}: ${((root ? wb : r)?.error ?? 'unreadable markup').split('\n')[0].slice(0, 160)}`); continue; }
          const cnodes = parseNodes(wroot.inner);
          const nodes = parseNodes(root.inner);
          const fx = part ? fixedDelta(c, sm, wroot, root, ctx.mask, true) : null;
          if (part ? !fx : normNodes(nodes, { sizeless: true }) !== normNodes(cnodes, { sizeless: true })) { drop.set(`${p.label}=${v}`, `changes what is inside the root ${where}`); continue; }
          for (const [k, d] of Object.entries(fx ?? {})) {
            const seen = (p.ef[v] ??= {})[k];
            if (seen !== undefined && seen !== JSON.stringify(d)) errors.push(`mounted: ${c.component} ${p.label}="${v}" changes its ${k} element differently with ${ctx.modes.length ? `${ctx.modes.join(', ')} on and ` : ''}${[...filled.map(o => o.key), ...textsOn].join(', ') || 'nothing'} filled`);
            else p.ef[v][k] = JSON.stringify(d);
          }
          // Icon sizes, slot by slot (the top-level nodes are the filled slots' markup, the markup it always draws, and
          // an always-drawn wrapper's when its slot is empty, in order).
          // Where the slots sit inside the markup it always draws (sm.tree), each icon slot's markup is read from its hole.
          const holeNodes = sm?.tree ? partEls(order.find(o => o.k === 'f').h, new Set((c.texts ?? []).filter(t => t.required || ctx.mask[c.keys.indexOf(t.key)] === '1').map(t => t.n)), nodes, holeLength(c, sm, ctx.mask), picker(c, ctx.mask))?.holes : null;
          let pos = 0;
          for (const o of order) {
            const at = pos;
            const on = o.k === 'f' || filled.includes(o);
            if (!sm?.tree) pos += on ? o.count : o.always ? wrap(o.w, []).length : 0;
            if (!on || o.k !== 'i') continue;
            const z = iconSize(sm?.tree ? holeNodes?.get(o.key) ?? [] : nodes.slice(at, at + o.count));
            const si = slotIndex(o.key);
            if (z === o.z) continue;
            p.i[v] ??= {};
            if (p.i[v][si] !== undefined && p.i[v][si] !== z) errors.push(`mounted: ${c.component} ${p.label}="${v}" sets ${o.key}'s icon to different sizes in different contexts`);
            p.i[v][si] = z;
          }
          const d = rootDelta(root, wroot);
          if (JSON.stringify(d) !== JSON.stringify(p.deltas[v] ?? {})) (p.x[ctx.key] ??= {})[v] = d;
        }
      }
    }
    // Every icon slot's size, for every value that changes one, comes from a context that fills it.
    const props = [];
    for (const p of bv.props) {
      for (const [key, reason] of drop) {
        const [label, v] = [key.slice(0, key.indexOf('=')), key.slice(key.indexOf('=') + 1)];
        if (label !== p.label || !p.values.includes(v)) continue;
        leftOut.push({ prop: p.label, value: v, reason });
        p.values = p.values.filter(x => x !== v);
        delete p.deltas[v];
        delete p.ids[v];
        delete p.i[v];
        delete p.ef[v];
        for (const x of Object.values(p.x)) delete x[v];
      }
      for (const k of Object.keys(p.x)) if (!Object.keys(p.x[k]).length) delete p.x[k];
      if (!p.values.length) { leftOut.push({ prop: p.label, reason: 'no value renders in every context' }); continue; }
      // A switch that can't turn on (DtAvatar's interactive) isn't offered.
      if (p.kind === 'boolean' && !p.values.includes('true')) { leftOut.push({ prop: p.label, reason: 'its true is left out, so it changes nothing' }); continue; }
      // e: per value, the elements it changes in the markup the component always draws.
      const e = {};
      for (const v of p.values) {
        const changed = Object.entries(p.ef[v] ?? {}).filter(([, d]) => d !== '{}');
        if (changed.length) e[v] = Object.fromEntries(changed.map(([k, d]) => [k, JSON.parse(d)]));
      }
      const changes = Object.keys(p.deltas).length || Object.keys(p.x).length || Object.keys(p.i).length || p.template
        || Object.keys(e).length;
      // A prop a group hands its items (DtSegmentedControl's disabled) changes them, if not the group itself.
      if (!changes && !(c.provide ?? []).includes(p.label)) { leftOut.push({ prop: p.label, reason: 'changes nothing a canvas shows' }); continue; }
      const { renders, e0, ef, ...rest } = p;
      void renders; void e0; void ef;
      props.push(Object.keys(e).length ? { ...rest, e } : rest);
    }
    // A mode whose true is left out (DtAvatar's interactive, where it changes the icon's wrapper) is no mode. Contexts
    // are keyed by state and the modes on (2|0): the rest are keyed again without it, and those with it on go.
    const kept = modes.filter(m => props.some(p => p.name === m));
    if (kept.length < modes.length) {
      for (const p of props) {
        const x = {};
        for (const [k, d] of Object.entries(p.x ?? {})) {
          const [s, bits] = k.split('|');
          const on = modes.filter((m, i) => bits[i] === '1');
          if (!on.some(m => !kept.includes(m))) x[`${s}|${kept.map(m => (on.includes(m) ? '1' : '0')).join('')}`] = d;
        }
        p.x = x;
      }
    }
    // A docs instance that sets a value the component doesn't take is left out with that reason.
    const docs = [];
    const docsSkipped = [...(c.docsSkipped ?? [])];
    // A text drawn in an id or a reference to one (DtTabPanel's id and tab-id): an instance that sets it has its ids
    // renamed in the renders, so it can't be compared.
    const idTexts = Object.entries(sm?.rootTexts ?? {}).filter(([k]) => k === 'id' || REF_ATTRS.includes(k)).map(([, x]) => (Array.isArray(x) ? x[0] : x));
    for (const d of c.docs ?? []) {
      const off = Object.entries(d.set).find(([k, v]) => {
        const ap = c.props.find(x => x.label === k);
        return ap && !props.some(p => p.label === k && p.values.includes(v));
      });
      const idSet = (c.texts ?? []).find(t => idTexts.includes(t.n)
        && d.set[t.label] !== undefined && d.set[t.label] !== t.stand);
      if (off) docsSkipped.push(`${d.heading || '(untitled)'}: ${off[0]}="${off[1]}" isn't a value it takes`);
      else if (idSet) docsSkipped.push(`${d.heading || '(untitled)'}: sets ${idSet.label}, drawn in an id or a reference to one, which the renders rename`);
      else docs.push(d);
    }
    comps.push({
      name: c.name, component: c.component, tag: c.tag, baseId: c.baseId,
      root: { tag: base.tag, classes: classesOf(base), attrs: Object.fromEntries(Object.entries(base.attrs).filter(([k]) => k !== 'class')) },
      props, leftOut, notRead, modes: kept,
      slots: order.map(o => (o.k === 'f' ? { key: o.key, k: o.k, w: [], h: o.h } : { key: o.key, k: o.k, ...(o.n ? { n: o.n } : {}), w: o.w, ...(o.z ? { z: o.z } : {}), ...(o.always ? { al: 1 } : {}), ...(o.in ? { in: 1 } : {}), ...(o.p ? { p: o.p, sec: o.sec } : {}), ...(o.k !== 'c' ? { label: c.slots.find(s => s.name === o.key).label, sample: c.slots.find(s => s.name === o.key).sample, other: c.slots.find(s => s.name === o.key).other ?? [] } : {}) })),
      ...(sm?.tree ? { tree: 1 } : {}), ...(sm?.pc ? { pc: sm.pc } : {}), ...(sm?.pd !== undefined ? { pd: sm.pd } : {}), ...(c.content ? { content: c.content } : {}), ...(c.initialsItems?.length ? { initials: { by: c.initials.by, items: c.initialsItems } } : {}), keys: c.keys ?? ['default'], baseBits: c.baseBits ?? '1', masks: sm?.masks ?? {}, masksIds: Object.fromEntries((c.masks ?? []).map(m => [m.bits, m.id])),
      hasDefault: c.hasDefault ?? true, slotsLeftOut: c.slotsLeftOut ?? [], contexts: c.contexts ?? [],
      texts: c.texts ?? [], children: c.children ?? null, childFills: c.childFills ?? [], refused: sm?.refused ?? [],
      docs, docsSkipped,
      // What `set` gives a mounted prop in every render (DtAvatar's family 1): the checks give the runtime the same.
      setValues: Object.fromEntries(Object.entries(c.set ?? {})
        .map(([k, a]) => [k, /="([^"]*)"/.exec(a)?.[1]])
        .filter(([k, v]) => v !== undefined && props.some(p => p.label === k))),
      ...(c.pick ? { pick: c.pick } : {}),
      ...(sm?.rootTexts ? { ra: sm.rootTexts } : {}),
      // A group: the props it hands its items (provide; a key prop lists no values), with their defaults. An item:
      // what it takes from its group (fr) and the composed renders to check it by.
      keyProps: c.keyProps ?? [],
      ...(c.provide ? { pv: Object.fromEntries(c.provide.map(l => { const k = (c.keyProps ?? []).find(x => x.label === l); const p = props.find(x => x.label === l); return [k?.name ?? p?.name ?? camel(l), String(k ? (k.default === undefined || k.default === 'undefined' ? '' : k.default) : p?.default ?? '')]; })) } : {}),
      ...(c.fr ? { fr: { g: c.fr.g, m: c.fr.m.filter(x => x[2] !== 's' || props.some(p => p.name === x[0])), ...(c.fr.slot ? { slot: c.fr.slot } : {}) } } : {}),
      groupChecks: c.groupChecks ?? [],
    });
  }
  return { comps, errors };
}

// A slot combination's key in the runtime: one bit per slot, in the order they're drawn (the markup it always draws: 1).
const runtimeBits = (c, bits) => c.slots.map(o => (o.k === 'f' ? '1' : bits[c.keys.indexOf(o.key)])).join('');
// The runtime data of one component: its root, its props, and when it has slots their markup, what filling them
// changes, and its modes. A component whose only slot is its children, straight in the root, has no slot data.
function specOf (c) {
  const plain = c.slots.length === 0 || (c.slots.length === 1 && c.slots[0].k === 'c' && !c.slots[0].w.length && !Object.values(c.masks).some(m => Object.keys(m.delta).length));
  // w: the props a value takes effect beside (Text's size, beside a variant): unset, the runtime skips it. e: what a
  // value changes in the markup the component always draws (DtEmptyState's content block), by element.
  const nameOf = (label) => c.props.find(q => q.label === label)?.name ?? label;
  const p = Object.fromEntries(c.props.map(pr => [pr.name, pr.kind === 'number' ? { k: 'n', d: pr.template } : {
    k: pr.kind === 'boolean' ? 'b' : 'e', u: pr.values, d: pr.deltas,
    ...(Object.keys(pr.x ?? {}).length ? { x: pr.x } : {}),
    ...(Object.keys(pr.i ?? {}).length ? { i: pr.i } : {}),
    // A slot's wrapper by the slot's place in s (@<key>.<j> → @<index>.<j>).
    ...(pr.e ? { e: Object.fromEntries(Object.entries(pr.e).map(([v, d]) => [v, Object.fromEntries(Object.entries(d).map(([k, x]) => [k.startsWith('@') ? `@${c.slots.findIndex(o => o.key === k.slice(1).split('.')[0])}.${k.split('.')[1]}` : k, x]))])) } : {}),
    ...(pr.ctx ? { w: Object.keys(pr.ctx).map(nameOf) } : {}),
  }]));
  const spec = { t: c.root.tag, c: c.root.classes, a: c.root.attrs, p };
  // A text or slot prop named as an attribute the root passes on (title): its own, not the root's.
  const taken = [...(c.texts ?? []).map(t => t.n), ...c.slots.filter(o => o.n).map(o => o.n)]
    .filter(n => PASS_ATTR.test(n));
  if (taken.length) spec.k = taken;
  // Props a text picks when they're unset (pickFrom): the text's prop, the props, and the props that stop it.
  if (c.pick) spec.pk = { x: c.pick.x, p: c.pick.p, u: c.pick.u };
  // Root attributes a text prop is the whole of: { <attribute>: <its name> }.
  if (c.ra) spec.ra = c.ra;
  // A group's props handed to its items, with defaults; an item's [prop, group prop, s | o | e, text prop] from it.
  if (c.pv) spec.pv = c.pv;
  if (c.fr) spec.fr = c.fr;
  // Modes, with or without slots (a plain component's state is 0).
  if (c.modes.length) spec.m = c.modes;
  if (plain) return spec;
  // Slots inside that markup (tree): one bit per slot or optional text prop, in qk's order (a slot by its place in s, a
  // text prop as { x: <its name> }), and what the fill changes in that markup by place, third.
  const q = {};
  for (const [bits, m] of Object.entries(c.masks)) {
    if (c.tree) {
      if (Object.keys(m.delta).length || m.state || m.e) q[bits] = [m.delta, m.state, ...(m.e ? [m.e] : [])];
      continue;
    }
    if (Object.keys(m.delta).length || m.state) q[runtimeBits(c, bits)] = [m.delta, m.state];
  }
  // A key by its place: a slot by its index in s, a text prop as { x: <its name> }.
  const textRef = (k) => ({ x: c.texts.find(t => t.key === k).n });
  const slotIndex = (k) => c.slots.findIndex(o => o.key === k);
  if (c.tree) spec.qk = c.keys.map(k => (slotIndex(k) >= 0 ? slotIndex(k) : textRef(k)));
  // A slot hole in the markup it always draws ({ s: <key> }) names its slot by its place in s; a slot drawn there is in.
  // A choice's keys: a slot by its place in s, a text prop as { x: <its name> }.
  const keyRef = (k) => (slotIndex(k) >= 0 ? { s: slotIndex(k) } : textRef(k));
  const holed = (h) => h.map(n => {
    if (n && n.s !== undefined) return { s: slotIndex(n.s) };
    if (n && n.k) return { k: n.k.map(keyRef), c: holed(n.c), d: holed([n.d])[0] };
    if (n && n.h) return { ...n, h: holed(n.h) };
    return n;
  });
  spec.s = c.slots.map(o => (o.k === 'f' ? { k: 'f', h: holed(o.h) } : { k: o.k, ...(o.n ? { n: o.n } : {}), w: o.w, ...(o.z ? { z: o.z } : {}), ...(o.al ? { al: 1 } : {}), ...(o.in ? { in: 1 } : {}), ...(o.p ? { p: o.p, sec: o.sec, ...(o.key === 'default' ? { ch: 1 } : {}) } : {}) }));
  if (Object.keys(q).length) spec.q = q;
  if (c.pc) spec.pc = c.pc;
  // A plain default slot beside the parts: its place among their blocks, where its children are drawn.
  if (c.pd !== undefined) spec.pd = c.pd;
  return spec;
}

// The nodes its parts' blocks are among: the children of the element that holds them all (pc), or the top level.
const partBlocks = (c) => (c.pc ?? '').split('.').filter(Boolean).reduce((ns, i) => ns[+i].h, c.slots.find(o => o.k === 'f').h);

// The runtime and its data: one classic script part, appended to components/bundle.js. iconNames: the icons the
// bundle's Icon draws, the type of an icon slot prop (IconName in index.d.ts).
export const andList = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const ticked = (a) => andList(a.map(x => `\`${x}\``));
// What an item takes from its group: "shows selected when its `value` is the group's `model-value`, and takes the
// group's `size` and `disabled`".
// The state an item's key gives it: "shows selected", but "is shown" (DtTabPanel).
const shows = (state) => (state === 'shown' ? 'is shown' : `shows ${state}`);
const itemTakes = (c) => {
  const eq = c.fr.m.filter(m => m[2] === 'e').map(m => `${shows(m[0])} when its \`${c.texts.find(t => t.n === m[3]).label}\` is the group's \`${kebab(m[1])}\``);
  const own = c.fr.m.filter(m => m[2] !== 'e').map(m => kebab(m[1]));
  return [...eq, own.length ? `takes the group's ${ticked(own)}` : ''].filter(Boolean).join(', and ');
};
const groupSentence = (c) => `Inside a ${c.fr.g} it ${itemTakes(c)}.`;
// The README's Mounted line on its text props: drawn as text, or setting a root attribute (DtSegmentedControlItem's
// value and label set its data-value and aria-label).
export function textsLine (c) {
  const texts = c.texts ?? [];
  if (!texts.length) return '';
  const attrOf = (t) => Object.entries(c.ra ?? {}).find(([, n]) => (Array.isArray(n) ? n[0] : n) === t.n)?.[0];
  const drawn = texts.filter(t => !attrOf(t));
  const attrs = texts.filter(attrOf);
  const required = texts.filter(t => t.required).map(t => t.label);
  const parts = [
    drawn.length ? `${ticked(drawn.map(t => t.label))} ${drawn.length > 1 ? 'are its text' : 'is its text'}, as written` : '',
    attrs.length ? `${ticked(attrs.map(t => t.label))} ${attrs.length > 1 ? 'set' : 'sets'} its ${ticked(attrs.map(attrOf))}` : '',
  ].filter(Boolean);
  return ` ${parts.join('; ')}${required.length ? ` (${c.component} requires ${ticked(required)})` : ''}.`;
}
// The README's Mounted line on a group and its items: an item goes inside its group and takes from it; a group's key
// prop picks the item it marks, and its items take its other props.
export function groupLine (c, comps) {
  if (c.fr) return ` Put it inside a ${c.fr.g}: it ${itemTakes(c)}.`;
  return comps.filter(x => x.fr?.g === c.name).map(x => {
    const eq = x.fr.m.filter(m => m[2] === 'e').map(m => `Its \`${kebab(m[1])}\` picks the ${x.name} inside it whose \`${x.texts.find(t => t.n === m[3]).label}\` it is: that one ${shows(m[0])}`);
    const own = x.fr.m.filter(m => m[2] !== 'e').map(m => kebab(m[1]));
    const takes = own.length ? `every ${x.name} inside takes its ${ticked(own)}` : '';
    return ` ${[...eq, takes].filter(Boolean).join(', and ')}.`;
  }).join('');
}
export function mountedBundle (model, namespace, iconNames = []) {
  const data = Object.fromEntries(model.comps.map(c => [c.name, specOf(c)]));
  const js = `/* ${namespace}.${model.comps.map(c => c.name).join(', .')}: Dialtone's ${model.comps.map(c => c.component).join(', ')} as Dialtone renders them, from data. Generated: do not edit. */
(function () {
  var DATA = ${JSON.stringify(data)};
  var PASS = ${PASS_ATTR.toString()};
  var REACT_ATTR = { 'for': 'htmlFor', 'tabindex': 'tabIndex', 'readonly': 'readOnly', 'colspan': 'colSpan', 'rowspan': 'rowSpan',
    'autocomplete': 'autoComplete', 'autofocus': 'autoFocus', 'maxlength': 'maxLength', 'minlength': 'minLength', 'spellcheck': 'spellCheck',
    'inputmode': 'inputMode', 'enterkeyhint': 'enterKeyHint', 'contenteditable': 'contentEditable', 'crossorigin': 'crossOrigin',
    'srcset': 'srcSet', 'datetime': 'dateTime', 'accesskey': 'accessKey' };
  // A field's value and checked as where it starts, so a canvas can type in it and tick it (the same markup).
  var FIELD_ATTR = { 'value': 'defaultValue', 'checked': 'defaultChecked' };
  // SVG's camelCase attributes: the renders' markup is parsed lowercase, and an SVG element takes only the camelCase name.
  'viewBox preserveAspectRatio gradientTransform gradientUnits patternContentUnits patternTransform patternUnits clipPathUnits maskContentUnits maskUnits markerHeight markerUnits markerWidth pathLength refX refY spreadMethod startOffset stdDeviation textLength lengthAdjust'
    .split(' ').forEach(function (n) { REACT_ATTR[n.toLowerCase()] = n; });
  var BOOL_ATTR = /^(disabled|checked|readonly|required|hidden|selected|multiple|open|autofocus|inert)$/;
  var own = Object.prototype.hasOwnProperty;
  function flag (v) { return v === true || v === 'true' || v === ''; }
  function camel (s) { return s.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); }); }
  function styleObject (s) {
    var o = {};
    String(s).split(';').forEach(function (d) {
      var i = d.indexOf(':');
      if (i < 1) return;
      var k = d.slice(0, i).trim();
      o[k.indexOf('--') === 0 ? k : camel(k)] = d.slice(i + 1).trim();
    });
    return o;
  }
  // Attributes as React takes them: class as className, style as an object, boolean attributes as true; on a field
  // (tag), value and checked as where it starts.
  function reactAttrs (cls, attrs, tag) {
    var out = {};
    var field = /^(input|textarea|select)$/.test(tag || '');
    if (cls.length) out.className = cls.join(' ');
    for (var k in attrs) out[(field && FIELD_ATTR[k]) || REACT_ATTR[k] || k] = k === 'style' ? styleObject(attrs[k]) : BOOL_ATTR.test(k) && attrs[k] === '' ? true : attrs[k];
    // A field starts at its value and checked (so a canvas can type in it and tick it); keyed by them, it starts again
    // when either prop changes on the canvas, rather than keeping the state it first drew.
    if (field) out.key = 'f' + (out.defaultChecked ? '1' : '0') + ':' + (out.defaultValue === undefined ? '' : String(out.defaultValue));
    return out;
  }
  // A number prop's change, from its template: {v} in its style becomes the number.
  function fill (t, n) {
    var d = {}, k;
    for (k in t) d[k] = t[k];
    if (t.s) { d.s = {}; for (k in t.s) d.s[k] = String(t.s[k]).replace(/\\{v\\}/g, n); }
    return d;
  }
  function has (c) {
    if (c === undefined || c === null || c === false || c === '') return false;
    if (typeof c === 'string') return c.trim() !== '';
    if (Array.isArray(c)) return c.some(has);
    return true;
  }
  var warned = {};
  function warn (msg) { if (!warned[msg] && window.console) { warned[msg] = true; window.console.warn('[${namespace}] ' + msg); } }
  // A change to an element ({ t, c, a }): its tag (t), classes added (a) and removed (r), attributes set (s) and unset (u).
  function change (el, d) {
    if (!d) return;
    if (d.t) el.t = d.t;
    if (d.r) el.c = el.c.filter(function (c) { return d.r.indexOf(c) < 0; });
    if (d.a) d.a.forEach(function (c) { if (el.c.indexOf(c) < 0) el.c.push(c); });
    if (d.s) for (var s in d.s) el.a[s] = d.s[s];
    if (d.u) d.u.forEach(function (u) { delete el.a[u]; });
  }
  function text (v) { return v === undefined || v === null || v === false ? '' : String(v); }${model.comps.some(c => c.initials) ? `
  // Dialtone's extractInitialsFromName, as written (components/Avatar/Utils.js).
  var initialsOf = ${INITIALS_FN};` : ''}
  // Props a text picks when they're unset (DtAvatar's family and variant from its full name), unless one of spec.pk.u is
  // set: one of each prop's values, the same for the same text. Each prop hashes the trimmed text apart (FNV-1a, its
  // place in the list as the start), so two names that share a family needn't share a variant.
  function picked (props, spec) {
    var seed = text(props[spec.pk.x]).trim();
    if (seed === '' || spec.pk.u.some(function (x) { return text(props[x]).trim() !== ''; })) return props;
    var out = {}, k;
    for (k in props) out[k] = props[k];
    spec.pk.p.forEach(function (pn, j) {
      if (text(out[pn]) !== '') return;
      var h = (2166136261 ^ (j + 1)) >>> 0;
      for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      out[pn] = spec.p[pn].u[h % spec.p[pn].u.length];
    });
    return out;
  }
  function make (name, spec) {
    function Component (props) {
      var React = window.React;
      // An item takes from its group what Dialtone's group hands on (DtSegmentedControlItem: selected, size, disabled);
      // outside one it draws as Dialtone does with no group.
      if (spec.fr) { var gv = React.useContext(groupOf(spec.fr.g)); if (gv) props = taken(props, gv, spec.fr.m); }
      // A group hands those props to its items, an unset one at its default, through the context around what it draws.
      var hand = null;
      if (spec.pv) { hand = {}; for (var hk in spec.pv) hand[hk] = props[hk] === undefined || props[hk] === null ? spec.pv[hk] : props[hk]; }
      function handed (x) { return hand ? React.createElement(groupOf(name).Provider, { value: hand }, x) : x; }
      if (spec.pk) props = picked(props, spec);
      var NS = window.${namespace} || {};
      var root = { t: spec.t, c: spec.c.slice(), a: {} };
      var sizes = {};
      // What prop values change in the markup it always draws, by each element's place.
      var inner = {};
      var k;
      for (k in spec.a) root.a[k] = spec.a[k];
      function apply (d) { change(root, d); }
      // The markup it always draws (DtEmptyState's content block): text props in their place, an element that holds
      // only an optional one drawn when it is set, and each element as the props change it. With parts, the element
      // that holds them (pc, '' the top level) stops at the first part's block (pf), where its children (the parts) go;
      // a part draws its own block (only).
      function part (nodes, at, only) {
        var out = [];
        nodes.forEach(function (n, i) {
          var path = at ? at + '.' + i : String(i);
          if (only !== undefined && i !== only) return;
          if (only === undefined && at === pc && pf >= 0 && i >= pf) { if (i === pf) out.push.apply(out, placed()); return; }
          out.push.apply(out, node(n, path, only === i ? partCls : null));
        });
        return out;
      }
      // One node of that markup at its place. A choice draws its first option set, else its default (DtAvatar's image,
      // icon, initials), at <place>~<option or d>.
      function node (n, path, cls) {
        if (typeof n === 'string') return [n];
        if (n.k) {
          for (var q = 0; q < n.k.length; q++) if (n.k[q].s !== undefined ? filled[n.k[q].s] : text(props[n.k[q].x]) !== '') return node(n.c[q], path + '~' + q, cls);
          return node(n.d, path + '~d', cls);
        }
        if (n.s !== undefined) { var se = slotEl(slots[n.s], n.s, cls); return se !== undefined ? [se] : []; }
        // A text prop, or its initials: as many as the value of their prop draws (none, the first, all).
        if (n.x) {
          if (!n.i) return [text(props[n.x])];
          var form = n.i.f[props[n.i.p] === undefined || props[n.i.p] === null ? '' : String(props[n.i.p])] || n.i.f[''];
          var all = initialsOf(text(props[n.x]));
          return [form === 'none' ? '' : form === 'first' ? (all[0] || '') : all];
        }
        // An icon it draws, by name and size, as fill and prop values change them.
        if (n.i) {
          var icon = { i: n.i, z: n.z };
          (inner[path] || []).forEach(function (d) { if (d.i) icon.i = d.i; if (d.z) icon.z = d.z; });
          return [React.createElement(NS.Icon, { name: icon.i, size: icon.z })];
        }
        if (n.o && text(props[n.o]) === '') return [];
        var el = { t: n.t, c: n.c.slice(), a: {} };
        for (var j in n.a) el.a[j] = n.a[j];
        // An attribute a text prop sets (DtAvatar's image src), when it's set.
        for (var ax in n.ax || {}) if (text(props[n.ax[ax]]) !== '') el.a[ax] = text(props[n.ax[ax]]);
        (inner[path] || []).forEach(function (d) { change(el, d); });
        if (cls) el.c.push(cls);
        return [React.createElement.apply(React, [el.t, reactAttrs(el.c, el.a, el.t)].concat(part(n.h, path)))];
      }
      // Slots: which are filled (a slot prop's icon name or text, or children), and what that changes on the root. A
      // part's slot changes nothing outside its own block (the build checks), so the children stand for it.
      var slots = spec.s, filled = null, state = 0, pf = -1, pc = spec.pc || '', partKids = null, partCls = null;
      if (slots) {
        slots.forEach(function (s) { if (s.p && (pf < 0 || s.sec < pf)) pf = s.sec; });
        filled = slots.map(function (s) {
          if (s.k === 'f') return true;
          if (s.k === 'c') return has(props.children);
          var v = props[s.n];
          if (v === undefined || v === null || String(v).trim() === '') return false;
          if (s.k === 'i' && (NS.iconNames || []).indexOf(String(v)) < 0) { warn(name + ': ' + s.n + '="' + v + '" is not one of the icon names'); return false; }
          return String(v);
        });
        var bits = spec.qk ? spec.qk.map(function (x) { return typeof x === 'number' ? filled[x] : text(props[x.x]) !== ''; }) : filled;
        var q = spec.q && spec.q[bits.map(function (f) { return f ? '1' : '0'; }).join('')];
        if (q) { apply(q[0]); state = q[1]; }
        // What the fill changes in the markup it always draws, before what prop values change there.
        if (q && q[2]) for (k in q[2]) inner[k] = [q[2][k]];
      }
      // A prop's value: its change in this context where that differs, else its change on the bare component.
      function pick (k, ctx) {
        var v = props[k];
        var p = spec.p[k];
        if (v === undefined || v === null || (v === '' && p.k !== 'b')) return null;
        if (p.k === 'n') {
          if (!/^[1-9][0-9]*$/.test(String(v))) { warn(name + ': ' + k + '="' + v + '" is not a whole number, 1 or more'); return null; }
          apply(fill(p.d, String(v)));
          return null;
        }
        var key = p.k === 'b' ? (flag(v) ? 'true' : 'false') : String(v);
        if (p.u.indexOf(key) < 0) { warn(name + ': ' + k + '="' + v + '" is not one of its values'); return null; }
        if (p.w && p.w.some(function (n) { return props[n] === undefined || props[n] === null || props[n] === ''; })) {
          warn(name + ': ' + k + ' takes effect only beside ' + p.w.join(' and '));
          return null;
        }
        apply(p.x && p.x[ctx] && own.call(p.x[ctx], key) ? p.x[ctx][key] : p.d[key]);
        if (p.i && p.i[key]) for (var si in p.i[key]) sizes[si] = p.i[key][si];
        if (p.e && p.e[key]) for (var pe in p.e[key]) (inner[pe] = inner[pe] || []).push(p.e[key][pe]);
        return key;
      }
      var modes = spec.m || [], off = '', on = '';
      modes.forEach(function () { off += '0'; });
      // Each mode in the context of the modes before it, as they are, and those after it off.
      modes.forEach(function (mk, i) { on += pick(mk, state + '|' + on + off.slice(i)) === 'true' ? '1' : '0'; });
      for (k in spec.p) if (modes.indexOf(k) < 0) pick(k, state + '|' + on);
      if (props.className) root.c.push(props.className);
      // A text prop that is a whole root attribute (DtSegmentedControlItem's value as data-value): as the prop gives it.
      // Or inside one, with text around it (DtTabPanel's id: dt-panel-<id>): [its name, before, after].
      for (k in spec.ra || {}) {
        var ra = spec.ra[k], rn = typeof ra === 'string' ? ra : ra[0];
        // Unset: gone, unless the bare render draws it without the text (ra[3]: DtTab's aria-label="").
        if (props[rn] === undefined || props[rn] === null) { if (typeof ra === 'string' || !ra[3]) delete root.a[k]; }
        else root.a[k] = typeof ra === 'string' ? text(props[rn]) : ra[1] + text(props[rn]) + ra[2];
      }
      var out = reactAttrs(root.c, root.a, root.t);
      // An attribute it takes as a prop is drawn where Dialtone draws it (DtNotice's role), not passed to the root.
      for (k in props) if (PASS.test(k) && !own.call(spec.p, k) && (spec.k || []).indexOf(k) < 0) out[k] = props[k];
      if (!slots) return handed(React.createElement(root.t, out, props.children));
      // A slot's markup when filled: its content in its wrappers (a part's: the part's children, and its class on the
      // outer one). A wrapper Dialtone always draws (al) is drawn empty when the slot is; otherwise an empty slot draws
      // nothing (undefined).
      function slotEl (s, i, cls) {
        var f = s.p ? has(partKids) : filled[i];
        if (!f && !s.al) return undefined;
        var el = !f ? null : s.p ? partKids : s.k === 'c' ? props.children : s.k === 'i' ? React.createElement(NS.Icon, { name: f, size: sizes[i] || s.z }) : f;
        // Each wrapper as prop values change it (@<slot>.<its place>: DtRadio's label at disabled).
        for (var j = s.w.length - 1; j >= 0; j--) {
          var w = { t: s.w[j].t, c: s.w[j].c.slice(), a: {} };
          for (var wa in s.w[j].a) w.a[wa] = s.w[j].a[wa];
          (inner['@' + i + '.' + j] || []).forEach(function (d) { change(w, d); });
          el = React.createElement(w.t, reactAttrs(j === 0 && cls ? w.c.concat(cls) : w.c, w.a, w.t), el);
        }
        return el;
      }
      var kids = [root.t, out], fh = null;
      slots.forEach(function (s, i) {
        if (s.k === 'f') { fh = s.h; kids.push.apply(kids, part(s.h, '')); return; }
        // A slot inside the markup it always draws is drawn there, in its hole.
        if (s.in) return;
        var el = slotEl(s, i);
        if (el !== undefined) kids.push(el);
      });
      var el = React.createElement.apply(React, kids);
      if (pf < 0) return el;
      // The nodes its parts' blocks are among (pc's children, or the top level).
      function blocks () {
        var inside = fh;
        if (pc) pc.split('.').forEach(function (x) { inside = inside[+x].h; });
        return inside;
      }
      // Its children: its parts where the canvas placed them, and each block Dialtone draws with its slot empty (Notice's
      // actions with its close button, Card's content) whose part isn't among them, drawn here in block order. Children
      // that aren't parts are the default part's when it isn't placed (a Notice's text: its message), as in Dialtone.
      function placed () {
        var all = flat(props.children), seen = {}, loose = [], out = [], left = [], inside = blocks(), dsi = -1;
        all.forEach(function (k) { var si = partOf(k); if (si >= 0) seen[slots[si].sec] = 1; else loose.push(k); });
        slots.forEach(function (s, si) { if (s.ch) dsi = si; });
        var looseIn = dsi >= 0 && !seen[slots[dsi].sec] && loose.length > 0;
        for (var sec = pf; sec < inside.length; sec++) if (!seen[sec] && (inside[sec].s === undefined || (looseIn && sec === slots[dsi].sec))) left.push(sec);
        function block (sec) { partKids = looseIn && sec === slots[dsi].sec ? loose : null; partCls = null; return part(inside, pc, sec); }
        all.forEach(function (k) {
          var si = partOf(k);
          // A child that isn't a part, beside a plain default slot (DtTabGroup's panels): after the blocks before it.
          if (si < 0) { if (!looseIn) { if (spec.pd !== undefined) while (left.length && left[0] < spec.pd) out.push.apply(out, block(left.shift())); out.push(k); } return; }
          while (left.length && left[0] < slots[si].sec) out.push.apply(out, block(left.shift()));
          out.push(k);
        });
        while (left.length) out.push.apply(out, block(left.shift()));
        return out;
      }
      // Its parts draw their blocks from this render: what its props change there, and their own children and class.
      function draw (si, pp) {
        partKids = pp.children;
        partCls = pp.className || null;
        return part(blocks(), pc, slots[si].sec)[0];
      }
      return handed(React.createElement(contextOf(name).Provider, { value: draw }, el));
    }
    // Which part a child is (its slot's place in s), or -1. The Design canvas hands each x-import over inside its host
    // wrapper (<div class="sc-host-x" style="display: contents">): the part is the one inside, and the wrapper stays.
    // And it draws each through its own forwardRef stand-in with the part's statics copied (dc-runtime.js lo()), so a
    // part is known by its __part mark as well as by itself.
    function partOf (k) {
      var x = k && k.type === 'div' && k.props && k.props.className === 'sc-host-x' && window.React.isValidElement(k.props.children) ? k.props.children : k;
      var t = x && x.type;
      for (var si = 0; si < (spec.s || []).length; si++) if (spec.s[si].p && t && (t === Component[spec.s[si].p] || t.__part === name + '.' + spec.s[si].p)) return si;
      return -1;
    }
    Component.displayName = name;
    // Each part: its slot's block, drawn where it's placed, by the component around it.
    (spec.s || []).forEach(function (s, si) {
      if (!s.p) return;
      var P = function (pp) { var draw = window.React.useContext(contextOf(name)); return draw ? draw(si, pp) : null; };
      P.displayName = name + '.' + s.p;
      P.__part = name + '.' + s.p;
      Component[s.p] = P;
    });
    return Component;
  }
  // Children as a flat list (arrays and fragments opened).
  function flat (c) {
    var out = [];
    window.React.Children.toArray(c).forEach(function (k) { if (k && k.type === window.React.Fragment) out.push.apply(out, flat(k.props.children)); else out.push(k); });
    return out;
  }
  // One React context per component with parts, made at its first render (React loads before the canvas renders).
  var contexts = {};
  function contextOf (name) { return contexts[name] || (contexts[name] = window.React.createContext(null)); }
  // One per group that hands props to its items (spec.pv), read by its items (spec.fr.g).
  var groups = {};
  function groupOf (name) { return groups[name] || (groups[name] = window.React.createContext(null)); }
  // An item's props with what it takes from its group: s(et) it to the group's, o(r) the group's into its own toggle,
  // e(quals): true when the group's value is the item's text prop (DtSegmentedControlItem: model-value === value).
  function taken (props, gv, m) {
    var out = {};
    for (var k in props) out[k] = props[k];
    m.forEach(function (x) {
      if (x[2] === 's') out[x[0]] = gv[x[1]];
      else if (x[2] === 'o') out[x[0]] = flag(props[x[0]]) || flag(gv[x[1]]);
      else out[x[0]] = gv[x[1]] !== undefined && gv[x[1]] !== null && text(gv[x[1]]) === text(props[x[3]]);
    });
    return out;
  }
  var add = {};
  for (var n in DATA) add[n] = make(n, DATA[n]);
  window.${namespace} = Object.assign(window.${namespace} || {}, add);
})();
`;
  const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, '\\\'')}'`;
  const iconSlots = model.comps.some(c => c.slots.some(o => o.k === 'i'));
  const alias = iconSlots ? `/** The name of one of Dialtone's icons, as components/Icon/README.md lists them. */\nexport type IconName = ${iconNames.map(q).join(' | ')};\n` : '';
  const dts = model.comps.map(c => {
    const lines = c.props.filter(p => !p.g).map(p => {
      const def = p.default && p.default !== 'null' ? ` Default \`${p.default}\`.` : '';
      const pair = p.ctx ? ` Set it with ${Object.keys(p.ctx).map(k => `\`${k}\``).join(' and ')}.` : '';
      const note = p.kind === 'number' ? ' A whole number, 1 or more.' : p.sampled ? ` ${c.component} takes any; the system mounts these.` : '';
      const type = p.kind === 'boolean' || p.kind === 'number' ? p.kind : p.values.map(q).join(' | ');
      // The default as a standard tag too, for a properties panel that reads one (DtToast's show-close is on unless set).
      const tag = def ? ` @default ${p.kind === 'boolean' || p.kind === 'number' ? p.default : q(p.default)}` : '';
      const picks = c.pick?.p.includes(p.name) ? ` Unset, it's picked from \`${c.pick.xl}\` (the same text, the same value)${c.pick.ul.length ? `, unless ${c.pick.ul.map(l => `\`${l}\``).join(' or ')} is set` : ''}.` : '';
      return `  /** ${c.component} \`${p.label}\`.${def}${picks}${pair}${note}${tag} */\n  ${p.name}?: ${type};`;
    });
    // A text prop is drawn as text, or as a whole attribute of the root (ra: DtSegmentedControlItem's value as data-value).
    for (const t of c.texts ?? []) {
      const ra = Object.entries(c.ra ?? {}).find(([, n]) => (Array.isArray(n) ? n[0] : n) === t.n);
      const attr = ra?.[0];
      // Inside the attribute with text around it (DtTabPanel's id: id="dt-panel-<id>").
      const shape = Array.isArray(ra?.[1]) ? ` (\`${attr}="${ra[1][1]}<${t.label}>${ra[1][2]}"\`)` : '';
      lines.push(`  /** ${c.component} \`${t.label}\`: ${attr ? `drawn ${shape ? 'in' : 'as'} its \`${attr}\`${shape}` : 'its text'}${t.required ? `, which ${c.component} requires` : ''}. */\n  ${t.n}?: string;`);
    }
    // A key prop a group hands its items: which item it marks (DtSegmentedControl's model-value: the selected one's value).
    for (const k of c.keyProps ?? []) {
      const marks = model.comps.filter(x => x.fr?.g === c.name).flatMap(x => x.fr.m.filter(m => m[2] === 'e' && m[1] === k.name).map(m => `the ${x.name} whose \`${x.texts.find(t => t.n === m[3]).label}\` it is ${shows(m[0])}`));
      lines.push(`  /** ${c.component} \`${k.label}\`${marks.length ? `: ${marks.join('; ')}` : ''}. */\n  ${k.name}?: string;`);
    }
    for (const o of c.slots.filter(x => x.k === 'i' || x.k === 't')) {
      lines.push(o.k === 'i'
        ? `  /** ${c.component}'s \`${o.key}\` slot: an icon by name, drawn in the slot at the size ${c.component} gives it. */\n  ${o.n}?: IconName;`
        : `  /** ${c.component}'s \`${o.key}\` slot: its text. */\n  ${o.n}?: string;`);
    }
    const rootTag = `<${c.root.tag}${c.root.classes.length ? ` class="${c.root.classes.join(' ')}"` : ''}>`;
    const ex = exampleOf(c);
    const parts = c.slots.filter(o => o.p).sort((a, b) => a.sec - b.sec);
    const box = parts.length ? partBlocks(c) : null;
    // A part's block: the element that holds its slot, or the slot's own wrapper.
    const block = (o) => { const el = box[o.sec].s === undefined ? box[o.sec] : o.w[0]; return el ? ` (<${el.t}${el.c.length ? ` class="${el.c.join(' ')}"` : ''}>)` : ''; };
    const kids = parts.length ? `Its parts, in order: ${parts.map(o => `${c.name}.${o.p}`).join(', ')}` : `${c.children ? `What goes in its \`${c.children}\` slot` : 'What goes inside'}: markup, text or other components`;
    return `export interface ${c.name}Props {
${lines.map(l => `${l}\n`).join('')}  /** More classes on its root, such as a Dialtone utility class. */
  className?: string;${c.hasDefault || parts.length ? `
  /** ${kids}. */
  children?: any;` : ''}
}
/** ${c.component} as Dialtone renders it (${rootTag} and its modifier classes).${c.fr ? ` ${groupSentence(c)}` : ''} On a canvas: ${ex} */
export declare function ${c.name} (props: ${c.name}Props): any;${parts.length ? `
export interface ${c.name}PartProps {
  /** More classes on the part's block, such as a Dialtone utility class. */
  className?: string;
  /** What goes inside: markup, text or other components. */
  children?: any;
}
export declare namespace ${c.name} {
${parts.map(o => `  /** ${c.component}'s \`${o.key}\` slot, drawn where it's placed${block(o)}. */\n  function ${o.p} (props: ${c.name}PartProps): any;`).join('\n')}
}` : ''}`;
  }).join('\n');
  return { js, dts: `${alias}${dts}\n`, names: model.comps.map(c => c.name) };
}

// A short x-import for a component: up to three of its props. Box, Stack and Text at chosen values; any other as a docs
// instance writes it, all of its props, the one with the fewest among those that fill an icon slot (else among all),
// with its children as "Label".
export function exampleOf (c, namespace = 'DialtoneProduct') {
  const PICK = { Stack: { direction: 'row', gap: '200', align: 'center' }, Box: { padding: '300', surface: 'secondary', 'border-radius': '400' }, Text: { as: 'p', variant: 'body-md', tone: 'secondary' } };
  if (PICK[c.name]) {
    const pick = Object.entries(PICK[c.name])
      .filter(([k, v]) => c.props.some(p => p.label === k && p.values.includes(v)));
    const body = c.name === 'Text' ? 'Text' : '…';
    return `<x-import component-from-global-scope="${namespace}.${c.name}"${pick.map(([k, v]) => ` ${k}="${v}"`).join('')}>${body}</x-import>`;
  }
  const iconLabels = (c.slots ?? []).filter(o => o.k === 'i').map(o => o.label);
  const textLabels = (c.texts ?? []).map(t => t.label);
  const known = (k, v) => c.props.some(p => p.label === k && !p.g && p.values.includes(v))
    || (c.slots ?? []).some(o => o.label === k) || textLabels.includes(k)
    || (c.keyProps ?? []).some(x => x.label === k);
  const propsOf = (d) => Object.entries(d.set).filter(([k, v]) => k !== 'children' && k !== 'class' && (textLabels.includes(k) || (!PASS_ATTR.test(k) && known(k, v))));
  // Its text props are its content: they don't count toward the three.
  const counted = (d) => propsOf(d).filter(([k]) => !textLabels.includes(k)).length;
  const fits = (c.docs ?? []).filter(d => counted(d) <= 3 && Object.entries(d.set).every(([k, v]) => k === 'children' || k === 'class' || PASS_ATTR.test(k) || known(k, v)));
  const pool = fits.some(d => iconLabels.some(l => d.set[l])) ? fits.filter(d => iconLabels.some(l => d.set[l])) : fits;
  const doc = [...pool].sort((a, b) => counted(a) - counted(b))[0];
  const set = doc ? propsOf(doc) : [];
  const ordered = [...set.filter(([k]) => !iconLabels.includes(k)), ...set.filter(([k]) => iconLabels.includes(k))];
  // Its parts, in their blocks' order.
  const parts = (c.slots ?? []).filter(o => o.p).sort((a, b) => a.sec - b.sec);
  const body = parts.length ? parts.map(o => `<x-import component-from-global-scope="${namespace}.${c.name}.${o.p}">…</x-import>`).join('')
    : doc?.set.children ? (c.children ? '…' : 'Label') : '';
  // A boolean as the canvas takes it ({{ true }}); text on one line.
  // A literal is HTML-escaped: the docs attribute was decoded, and a quote in it would end the attribute.
  const value = (k, v) => (c.props.some(p => p.label === k && p.kind === 'boolean') ? `{{ ${v} }}`
    : v.replace(/\s+/g, ' ').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  return `<x-import component-from-global-scope="${namespace}.${c.name}"${ordered.map(([k, v]) => ` ${k}="${value(k, v)}"`).join('')}>${body}</x-import>`;
}

// The role check's data for rule mount-fit (lib/roles.mjs mountFit): per mounted component with no attributes on its
// root, the root's base class (its first), tag and other classes (defaults), and the prop value each class or tag
// stands for. Only a value that adds one class (dropping only defaults), or only sets the tag, is read back, the first
// value per class (Stack's justify space-around over around); a number prop when its one class comes with only its
// style variable. A boolean's value is written as the canvas takes it ({{ true }}).
// A component with slot markup (DtButton) also gets its root's own attributes, the prop value each attribute value
// stands for (type="submit", disabled), its slots in order with their wrapper's Dialtone classes, and the classes each
// combination of filled slots adds (d-btn--icon-only); one whose slots aren't each in one wrapper (markup it always
// draws, DtEmptyState's, has none), or whose root has attributes and no slots, isn't read back.
export function mountFitData (model) {
  const out = {};
  for (const c of model.comps) {
    const slotted = (c.slots ?? []).some(o => o.k !== 'c' || o.w.length);
    if (!slotted && Object.keys(c.root.attrs).length) continue;
    if (slotted && (c.slots.some(o => o.w.length !== 1) || Object.values(c.masks).some(m => Object.keys(m.delta).some(k => k !== 'a')))) continue;
    // Its base: the first Dialtone class (DtButton's root starts with base-button__button, which markup leaves out).
    const base = c.root.classes.find(x => /^d-/.test(x)) ?? c.root.classes[0];
    if (!base) continue;
    const defaults = c.root.classes.filter(x => x !== base);
    const classes = {};
    const tags = {};
    const numbers = {};
    // drops: the defaults a class's value drops; absent: the value that only drops a default (its missing class).
    const drops = {};
    const absent = {};
    for (const p of c.props) {
      // A value Dialtone renders only beside another prop (Text's size, beside a variant) isn't read back alone; nor
      // is a prop only an item's group sets (SegmentedControlItem's selected).
      if (p.ctx || p.g) continue;
      if (p.kind === 'number') {
        const t = p.template ?? {};
        const v = /^\s*(--[a-z0-9-]+)\s*:\s*\{v\}\s*;?\s*$/.exec(t.s?.style ?? '')?.[1];
        if (v && t.a?.length === 1 && Object.keys(t).every(k => k === 'a' || k === 's') && Object.keys(t.s).length === 1) numbers[t.a[0]] = [p.label, v];
        continue;
      }
      for (const v of p.values) {
        const d = p.deltas[v];
        if (!d) continue;
        const keys = Object.keys(d);
        const value = p.kind === 'boolean' ? `{{ ${v} }}` : v;
        if (keys.length === 1 && d.t) tags[d.t] ??= [p.label, value];
        else if (d.a?.length === 1 && keys.every(k => k === 'a' || k === 'r') && (d.r ?? []).every(x => defaults.includes(x))) {
          if (!classes[d.a[0]]) {
            classes[d.a[0]] = [p.label, value];
            if (d.r?.length) drops[d.a[0]] = d.r;
          }
        } else if (keys.length === 1 && d.r?.length === 1 && defaults.includes(d.r[0])) {
          absent[d.r[0]] ??= [p.label, value];
        }
      }
    }
    out[c.name] = { base, tag: c.root.tag, defaults, classes, tags, numbers, drops, absent };
    if (!slotted) continue;
    const attrValues = {};
    for (const p of c.props.filter(x => !x.g)) {
      for (const v of p.values) {
        const s = p.deltas[v]?.s;
        if (!s || Object.keys(p.deltas[v]).length !== 1 || Object.keys(s).length !== 1) continue;
        const [k, val] = Object.entries(s)[0];
        attrValues[`${k}=${val}`] ??= [p.label, p.kind === 'boolean' ? `{{ ${v} }}` : v];
      }
    }
    const presence = {};
    for (const [bits, m] of Object.entries(c.masks)) if (m.delta.a) presence[runtimeBits(c, bits)] = m.delta.a;
    // iconSizes: the icon sizes a prop value draws, by slot index, where it differs from the slot's own size (z).
    const iconSizes = {};
    for (const p of c.props.filter(x => !x.g)) {
      for (const [v, sizes] of Object.entries(p.i ?? {})) (iconSizes[p.label] ??= {})[p.kind === 'boolean' ? `{{ ${v} }}` : v] = sizes;
    }
    Object.assign(out[c.name], {
      attrs: c.root.attrs, attrValues, presence, iconSizes,
      slots: c.slots.map(o => ({
        k: o.k, ...(o.label ? { label: o.label } : {}), ...(o.z ? { z: o.z } : {}),
        classes: o.w[0].c.filter(x => /^d-/.test(x)).sort(),
      })),
    });
  }
  return out;
}

// The defaults bundle.css styles only inside another class (base-button__button, inside a toast's actions): rule
// mount-fit doesn't look inside another component, so markup that leaves one out renders the same there.
export function withInert (fit, css) {
  const firsts = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(s => s.trim().split(/\s*[\s>+~]\s*/)[0]);
  const alone = (cls) => firsts.some(s => new RegExp(`\\.${cls}(?![\\w-])`).test(s));
  return Object.fromEntries(Object.entries(fit)
    .map(([name, f]) => [name, { ...f, inert: f.defaults.filter(d => !alone(d)) }]));
}

// index.d.ts parses (esbuild's TypeScript parser), each mounted component has its <Comp>Props and function, every
// prop's type is its values as a union of string literals (or boolean), the same values the data holds, an icon slot
// prop is IconName and a text slot prop string, and IconName is the icon names. A member line in any other shape is
// an error, so the reading below can't skip one. esbuild: the esbuild package.
export function checkTypes ({ dts, model, esbuild, iconNames = null }) {
  const errors = [];
  try { esbuild.transformSync(dts, { loader: 'ts' }); } catch (e) { errors.push(`index.d.ts doesn't parse: ${String(e.message ?? e).split('\n').slice(0, 3).join(' ')}`); }
  const interfaces = new Map([...dts.matchAll(/^export interface (\w+) \{\n([\s\S]*?)\n\}$/gm)].map(m => [m[1], m[2]]));
  const functions = new Set([...dts.matchAll(/^export declare function (\w+) \(/gm)].map(m => m[1]));
  const NAMESPACE = /^export declare namespace (\w+) \{\n([\s\S]*?)\n\}$/gm;
  const namespaces = new Map([...dts.matchAll(NAMESPACE)].map(m => [m[1], m[2]]));
  const LITERAL = /'((?:\\.|[^'\\])*)'/g;
  const UNION = /^'(?:\\.|[^'\\])*'(?: \| '(?:\\.|[^'\\])*')*$/;
  const typeOf = (t) => {
    if (t === 'boolean' || t === 'number') return t;
    if (!UNION.test(t)) return null;
    return [...t.matchAll(LITERAL)].map(m => m[1].replace(/\\(.)/g, '$1'));
  };
  if (model.comps.some(c => (c.slots ?? []).some(o => o.k === 'i'))) {
    const a = /^export type IconName = (.+);$/m.exec(dts);
    const names = a && UNION.test(a[1]) ? typeOf(a[1]) : null;
    if (!names) errors.push('index.d.ts: no IconName union');
    else if (iconNames && JSON.stringify(names) !== JSON.stringify(iconNames)) errors.push(`index.d.ts: IconName has ${names.length} names, the bundle's Icon ${iconNames.length}`);
  }
  for (const c of model.comps) {
    const body = interfaces.get(`${c.name}Props`);
    if (body === undefined) { errors.push(`index.d.ts: no ${c.name}Props`); continue; }
    if (!functions.has(c.name)) errors.push(`index.d.ts: no function ${c.name}`);
    for (const o of (c.slots ?? []).filter(x => x.p)) {
      if (!new RegExp(`^ {2}function ${o.p} \\(props: ${c.name}PartProps\\): any;$`, 'm').test(namespaces.get(c.name) ?? '')) errors.push(`index.d.ts: no part ${c.name}.${o.p}`);
    }
    const members = new Map();
    for (const line of body.split('\n')) {
      if (/^\s*\/\*\*.*\*\/$/.test(line)) continue;
      const m = /^ {2}(\w+)(\??): (.+);$/.exec(line);
      if (!m) { errors.push(`index.d.ts: ${c.name}Props has a line it can't read: ${line.slice(0, 80)}`); continue; }
      members.set(m[1], { optional: m[2] === '?', type: m[3] });
    }
    for (const p of c.props) {
      const m = members.get(p.name);
      // A prop only its group sets (DtSegmentedControlItem's selected and size) isn't the item's to set.
      if (p.g) { if (m) errors.push(`index.d.ts: ${c.name}Props has ${p.name}, which only its group sets`); continue; }
      if (!m) { errors.push(`index.d.ts: ${c.name}Props has no ${p.name}`); continue; }
      if (!m.optional) errors.push(`index.d.ts: ${c.name}Props.${p.name} isn't optional`);
      const t = typeOf(m.type);
      const want = p.kind === 'boolean' || p.kind === 'number' ? p.kind : p.values;
      if (JSON.stringify(t) !== JSON.stringify(want)) errors.push(`index.d.ts: ${c.name}Props.${p.name} is ${JSON.stringify(t)}, the data has ${JSON.stringify(want)}`);
    }
    const slotProps = (c.slots ?? []).filter(o => o.k === 'i' || o.k === 't');
    for (const o of slotProps) {
      const m = members.get(o.n);
      const want = o.k === 'i' ? 'IconName' : 'string';
      if (!m) errors.push(`index.d.ts: ${c.name}Props has no ${o.n}`);
      else if (!m.optional || m.type !== want) errors.push(`index.d.ts: ${c.name}Props.${o.n} is ${m.type}${m.optional ? '' : ' (required)'}, its slot takes ${want}`);
    }
    const texts = c.texts ?? [];
    for (const t of texts) {
      const m = members.get(t.n);
      if (!m) errors.push(`index.d.ts: ${c.name}Props has no ${t.n}`);
      else if (!m.optional || m.type !== 'string') errors.push(`index.d.ts: ${c.name}Props.${t.n} is ${m.type}${m.optional ? '' : ' (required)'}, its text prop takes string`);
    }
    // A key prop a group hands its items (DtSegmentedControl's model-value): a string.
    for (const k of c.keyProps ?? []) {
      const m = members.get(k.name);
      if (!m) errors.push(`index.d.ts: ${c.name}Props has no ${k.name}`);
      else if (!m.optional || m.type !== 'string') errors.push(`index.d.ts: ${c.name}Props.${k.name} is ${m.type}${m.optional ? '' : ' (required)'}, a key prop takes string`);
    }
    const extra = [...members.keys()].filter(k => !c.props.some(p => p.name === k && !p.g) && !slotProps.some(o => o.n === k) && !texts.some(t => t.n === k) && !(c.keyProps ?? []).some(x => x.name === k) && !['className', 'children'].includes(k));
    if (extra.length) errors.push(`index.d.ts: ${c.name}Props has ${extra.join(', ')}, which the data doesn't`);
  }
  return errors;
}

// Every value the API lists for a mounted prop is in its union, unless it is left out with a reason (mountedModel);
// every named slot the API lists is a slot prop or left out with a reason.
export function checkUnions ({ model, apis }) {
  const errors = [];
  for (const c of model.comps) {
    const api = apis.find(a => a.name === c.component)?.api;
    for (const ap of api?.props ?? []) {
      // A text prop, or a key prop a group hands its items (DtSegmentedControl's model-value): any text.
      if ((c.texts ?? []).some(t => t.label === ap.label)) continue;
      if ((c.keyProps ?? []).some(k => k.label === ap.label)) continue;
      const p = c.props.find(x => x.label === ap.label);
      const out = c.leftOut.filter(l => l.prop === ap.label);
      if (!p) { if (!out.some(l => !l.value)) errors.push(`mounted: ${c.name} ${ap.label} is neither mounted nor left out with a reason`); continue; }
      // A sampled prop (one the API lists no values for) is held to its samples.
      const listed = ap.values?.length ? ap.values.map(String) : p.sampled ? p.values : ['true', 'false'];
      for (const v of listed) if (!p.values.includes(v) && !out.some(l => l.value === v)) errors.push(`mounted: ${c.name} ${ap.label}="${v}" is missing from its union`);
      for (const v of p.values) if (!listed.includes(v)) errors.push(`mounted: ${c.name} ${ap.label}="${v}" isn't a value the API lists`);
    }
    for (const s of (api?.slots ?? []).filter(x => x !== 'default' && x !== c.children)) {
      if (!(c.slots ?? []).some(o => o.key === s) && !(c.slotsLeftOut ?? []).some(l => l.slot === s)) errors.push(`mounted: ${c.name}'s ${s} slot is neither a prop nor left out with a reason`);
    }
  }
  return errors;
}

// Runs the runtime with React and compares each render with Dialtone's: the bare component, every slot combination,
// every prop value (and in each context, where it has them), and each docs instance.
// react, server: React 18.3.1 and react-dom/server (render/node_modules), so the runtime renders as on a canvas.
// keep: the classes bundle.css defines. Dialtone's renders went through the build's cleanup, which keeps only those (a
// docs demo's own class, a breakpoint class), and the runtime passes a canvas's classes on as given: both sides are
// compared on the classes the system styles.
export function checkMounted ({ js, namespace, model, byId, React, server, keep = null }) {
  const errors = [];
  const window = { React, console: { warn: (m) => errors.push(`mounted: runtime warned: ${m}`) } };
  vm.runInNewContext(js, { window });
  const ns = window[namespace] ?? {};
  // The stand-in children as React elements: <span>A</span><span>B</span>, or the component's own (DtTextList's items).
  const elementsOf = (ns) => ns.map((n, i) => (n.tag === undefined
    ? n.text
    : React.createElement(n.tag, { key: i, ...n.attrs }, ...elementsOf(n.children))));
  const content = (c) => elementsOf(parseNodes(contentOf(c)));
  let checked = 0;
  const compare = (c, id, set, what) => {
    const r = byId.get(id);
    const want = r && !r.error ? parseRoot(r.html) : null;
    if (!want) return;
    const props = {};
    // A prop `set` gave the render, given to the runtime too (it would pick DtAvatar's family from the name).
    for (const [k, v] of Object.entries({ ...(c.setValues ?? {}), ...set })) {
      if (k === 'children' || k.startsWith('#')) continue;
      const p = c.props.find(x => x.label === k);
      const o = (c.slots ?? []).find(x => x.label === k);
      const t = (c.texts ?? []).find(x => x.label === k);
      if (k === 'class') props.className = v;
      else if (p) props[p.name] = p.kind === 'boolean' ? v === 'true' : p.kind === 'number' ? Number(v) : v;
      else if (o) props[o.n] = v;
      else if (t) props[t.n] = v;
      else props[k] = v;
    }
    // Whitespace runs collapsed, as the renders' cleanup leaves Dialtone's (a page shows them as one space).
    // Its parts, in their blocks' order, each filled one with the stand-in; a block Dialtone draws empty (DtCard's
    // content) is the component's to draw. The bare render's children have no part: the default part's.
    const parts = (c.slots ?? []).filter(o => o.p).sort((a, b) => a.sec - b.sec);
    // A default slot that isn't a part (DtTabGroup's panels, after its tablist part): its children after the parts.
    const plainDefault = parts.length && c.hasDefault && !parts.some(o => o.key === 'default');
    const kids = !parts.length ? (set.children ? content(c) : []) : [...parts.flatMap(o => {
      if (!(o.key === 'default' ? set.children : set[`#${o.key}`])) return [];
      return o.key === 'default' && id === c.baseId ? content(c) : [React.createElement(ns[c.name][o.p], null, ...content(c))];
    }), ...(plainDefault && set.children ? content(c) : [])];
    const html = collapseSpace(server.renderToStaticMarkup(React.createElement(ns[c.name], props, ...kids)));
    const got = parseRoot(html);
    checked++;
    const diffs = [];
    if (!got) diffs.push(`unreadable markup ${html.slice(0, 80)}`);
    else {
      if (got.tag !== want.tag) diffs.push(`tag ${got.tag}, Dialtone ${want.tag}`);
      const kept = (x) => classesOf(x).filter(y => !keep || keep.has(y)).sort().join(' ');
      const gc = kept(got);
      const wc = kept(want);
      if (gc !== wc) diffs.push(`classes "${gc}", Dialtone "${wc}"`);
      const keys = [...new Set([...Object.keys(got.attrs), ...Object.keys(want.attrs)])].filter(k => k !== 'class' && !REF_ATTRS.includes(k)).sort();
      for (const k of keys) {
        const same = k === 'style' ? sameStyle(got.attrs[k], want.attrs[k]) : got.attrs[k] === want.attrs[k];
        if (!same) diffs.push(`${k}="${got.attrs[k] ?? '(none)'}", Dialtone "${want.attrs[k] ?? '(none)'}"`);
      }
      const gi = scopedMarkup(got, { keep });
      const wi = scopedMarkup(want, { keep });
      if (gi !== wi) {
        let i = 0;
        while (i < gi.length && gi[i] === wi[i]) i++;
        diffs.push(`content differs at "${gi.slice(Math.max(0, i - 40), i + 60)}", Dialtone "${wi.slice(Math.max(0, i - 40), i + 60)}"`);
      }
    }
    if (diffs.length) errors.push(`mounted: ${c.name} ${what}: ${diffs.join('; ')}`);
  };
  // The text props every render sets (the required ones), at their stand-ins.
  const required = (c) => Object.fromEntries((c.texts ?? []).filter(t => t.required).map(t => [t.label, t.stand]));
  // The slot props, text props and children a combination of filled slots sets.
  const fillSet = (c, bits) => {
    const set = required(c);
    for (const [i, k] of (c.keys ?? ['default']).entries()) {
      if (bits[i] !== '1') continue;
      if (k === 'default') { set.children = '1'; continue; }
      const t = (c.texts ?? []).find(x => x.key === k);
      if (t) { set[t.label] = t.stand; continue; }
      const o = c.slots.find(x => x.key === k);
      if (o?.p) set[`#${k}`] = '1';
      else if (o) set[o.label] = o.sample;
    }
    return set;
  };
  for (const c of model.comps) {
    if (typeof ns[c.name] !== 'function') { errors.push(`mounted: ${namespace}.${c.name} isn't in the bundle`); continue; }
    const baseSet = { ...required(c), ...(c.hasDefault === false ? {} : { children: '1' }) };
    compare(c, c.baseId, baseSet, 'with no props');
    for (const [bits, id] of Object.entries(c.masksIds ?? {})) compare(c, id, fillSet(c, bits), `with ${Object.keys(fillSet(c, bits)).join(', ') || 'nothing'} filled`);
    for (const p of c.props) for (const v of p.values) compare(c, p.ids[v], { ...baseSet, ...(p.ctx ?? {}), ...(p.withs?.[v] ?? {}), [p.label]: v }, `${p.label}="${v}"${p.ctx || p.withs?.[v] ? ` with ${JSON.stringify({ ...p.ctx, ...p.withs?.[v] })}` : ''}`);
    for (const ctx of c.contexts ?? []) {
      // A context with a mode that isn't one any more (its true left out) draws nothing the runtime draws.
      if (ctx.modes.some(m => !c.modes.includes(m))) continue;
      const modeSet = Object.fromEntries(ctx.modes.map(m => [c.props.find(p => p.name === m)?.label ?? kebab(m), 'true']));
      const set = { ...fillSet(c, ctx.mask), ...modeSet };
      compare(c, ctx.baseId, set, `in context ${ctx.key} ${JSON.stringify(set)}`);
      for (const p of c.props) {
        for (const v of p.values) {
          const id = ctx.ids[`${p.name}=${v}`];
          if (!id) continue;
          const s = { ...set };
          if (ctx.modes.includes(p.name)) delete s[p.label];
          compare(c, id, { ...s, ...(p.withs?.[v] ?? {}), [p.label]: v }, `${p.label}="${v}" in context ${ctx.key} ${JSON.stringify({ ...set, ...p.withs?.[v] })}`);
        }
      }
    }
    for (const d of c.docs) {
      const r = byId.get(d.id);
      // mountedModel keeps every docs instance it takes; one whose Dialtone render failed has nothing to compare against.
      if (!r || r.error) errors.push(`mounted: ${c.name} docs "${d.heading || '(untitled)'}": not checked, Dialtone's render failed (${r?.error ?? 'no render'})`);
      else compare(c, d.id, { ...required(c), ...d.set }, `docs "${d.heading || '(untitled)'}" ${JSON.stringify(d.set)}`);
    }
    // Initials: each sample name, bare and at each value of their prop, against Dialtone's.
    const ini = (c.texts ?? []).find(t => t.f);
    for (const it of c.initials?.items ?? []) compare(c, it.id, { ...required(c), [ini.label]: it.sample, ...(it.value === null ? {} : { [c.initials.by]: it.value }) }, `initials of "${it.sample}"${it.value === null ? '' : ` at ${c.initials.by}="${it.value}"`}`);
    // An item that takes from its group, composed: the group's runtime around three of it (the second selected, then
    // each prop the group sets at another value), whole, against Dialtone's render of the same. What one item draws
    // beside another (DtSegmentedControlItem: tabbable only when selected and not disabled) shows only here.
    for (const g of c.groupChecks ?? []) {
      const r = byId.get(g.id);
      if (!r?.html || r.error) { errors.push(`mounted: ${c.name} in ${c.fr.g} ${JSON.stringify(g.group)}: Dialtone's render failed: ${r?.error ?? 'none'}`); continue; }
      const gp = Object.fromEntries(Object.entries(g.group).map(([k, v]) => [camel(k), v]));
      const tx = (c.texts ?? []).find(t => t.n === c.fr.m.find(x => x[2] === 'e')?.[3]);
      const reqT = Object.fromEntries((c.texts ?? []).filter(t => t.required && t !== tx).map(t => [t.n, t.stand]));
      const items = g.values.map(v => React.createElement(
        ns[c.name], { key: v, ...reqT, ...(tx ? { [tx.n]: v } : {}) }, v.toUpperCase(),
      ));
      // In the group's part for that slot (DtTabGroup.List), when the items go in one.
      const gm = model.comps.find(x => x.name === c.fr.g);
      const slotPart = c.fr.slot && gm?.slots.find(o => o.key === c.fr.slot)?.p;
      const kids = slotPart ? [React.createElement(ns[c.fr.g][slotPart], { key: 'p' }, ...items)] : items;
      const got = collapseSpace(server.renderToStaticMarkup(React.createElement(ns[c.fr.g], gp, ...kids)));
      const want = collapseSpace(r.html);
      checked++;
      const norm = (h) => normNodes(parseNodes(h), { keep });
      if (norm(got) !== norm(want)) errors.push(`mounted: ${c.name} in ${c.fr.g} ${JSON.stringify(g.group)}: ${got.slice(0, 400)}, Dialtone ${want.slice(0, 400)}`);
    }
  }
  return { errors, checked };
}
