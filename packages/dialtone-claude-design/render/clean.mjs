// Shared output cleanup for the renderers: what a design canvas keeps of a rendered Dialtone component.

// Vue's comments and fragment markers, data-qa, empty attributes, and classes the system's CSS doesn't style go;
// whitespace runs collapse. Kept: Dialtone's d-* and dt-* classes, the positioning library's tippy-* classes, and
// any other class bundle.css defines (`keep`): dialtone-css styles sr-only, base-button__button, ProseMirror and the
// scroller's classes too, and dropping sr-only shows a screen-reader-only label (the filter pill's "Show: All").
// Dialtone's mode islands (data-dt-mode="dark" from a content-mode prop or DtModeIsland) become this system's theme
// boundaries: bundle.css declares every token under [data-theme], not [data-dt-mode]. data-dt-contrast and
// data-dt-material go: the system has no contrast or material themes.
// Attributes are rewritten inside start tags only, one attribute at a time: text and attribute values that look like
// one (a code sample's class="container", the word name) stay. The browser writes every value in double quotes.
// Whitespace in <pre> and <textarea> is content, so those keep theirs.
const cleanAttribute = (keep) => (m, name, value) => {
  if (name === 'data-qa' || /^data-v-[a-f0-9]+$/.test(name) || /^data-dt-(contrast|material)$/.test(name)) return '';
  if (name === 'data-dt-mode' && /^(dark|light)$/.test(value)) return ` data-theme="${value}"`;
  if (/^(style|class|title|name)$/.test(name) && !value) return '';
  if (name === 'class') {
    const kept = value.split(/\s+/).filter(x => x && (/^(d|dt|tippy)-/.test(x) || keep.has(x)));
    return kept.length ? ` class="${kept.join(' ')}"` : '';
  }
  return m;
};
// Inside a start tag, a whitespace run can only sit in an attribute value. A field shows its value and placeholder as
// written: those keep theirs. Elsewhere it changes nothing (an SVG path's d), and collapsing it keeps the card
// grids inside their size budget.
const collapseTag = (tag) => tag.replace(/( (?:value|placeholder)="[^"]*")|\s{2,}/g, (m, shown) => shown ?? ' ');
// The whitespace step alone: what the mounted check does to the runtime's markup to compare it with Dialtone's.
export const collapseSpace = (html) => html.replace(/(<(pre|textarea)\b[^>]*>[\s\S]*?<\/\2>)|(<[a-zA-Z][^>]*>)|\s{2,}/g,
  (m, kept, element, tag) => kept ?? (tag ? collapseTag(tag) : ' '));
export function clean (html, keep = new Set()) {
  return collapseSpace(html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[a-zA-Z][^>]*>/g, tag => tag.replace(/\s+([^\s"'>/=]+)(?:="([^"]*)")?/g, cleanAttribute(keep))))
    .trim();
}

// Every class the system's CSS styles, so cleanup keeps the ones without a d- prefix: sr-only and the rest, and the
// state variants, which the CSS writes with an escaped colon (.h\:d-bgc-moderate-opaque is the class h:d-bgc-moderate-opaque).
export const cssClassSet = (css) => new Set(
  [...css.matchAll(/\.(-?(?:[a-zA-Z_]|\\.)(?:[a-zA-Z0-9_-]|\\.)*)/g)].map(m => m[1].replace(/\\(.)/g, '$1')),
);

// A component tag left in rendered markup is a page-local component that didn't resolve: <example-tabs>, or
// <exampleprofilecard> when the page writes <ExampleProfileCard /> (the browser lowercases it). SVG's own hyphenated
// elements aren't.
export const unresolvedTag = (html) => /<([a-z]+-[a-z0-9-]+|example[a-z0-9]+)[\s>/]/
  .exec(html.replace(/<\/?(?:font-face|color-profile|missing-glyph)[\s>]/g, ''))?.[1];

// Break long one-line markup at tags so it reads in a fence. The break goes inside the tag, before its closing >,
// where it isn't text: a line break between two tags would add a space between inline elements and a line to a <pre>.
export const pretty = (html) => html.replace(/></g, '\n><');

// Ids are kept, so labels, tabs and panels, and SVG gradients still point at each other. Dialtone makes them from
// counters and random strings, so each example's ids are renamed in order of appearance under its own prefix
// (tabs-3-1, tabs-3-2…): the same on every run, and unique across the examples a README or card puts together.
export const REF_ATTRS = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'aria-details', 'aria-errormessage', 'aria-flowto', 'list', 'headers', 'form'];
// later: the ids inside these matches are named after the others (an icon's own ids, inside its svg). byClass: an id on
// an element with a Dialtone class is named by that class, whatever comes before it: its block's element class
// (banner-d-notice__message) before a class other elements share (d-text).
// An id that holds a mounted text prop's stand-in (dt-panel-«id»: DtTabPanel's id from its id prop) is kept as it is,
// so the text is read back from it; Dialtone never makes one. The exemption isn't scoped to mounted renders:
// browser-render.mjs calls this too, so a docs example's own id holding « » would also stay as written.
const STAND = /«[^»]*»/;
export function normalizeIds (html, prefix, later = null, byClass = false) {
  const map = new Map();
  let n = 0;
  const name = (id) => {
    if (STAND.test(id)) return id;
    if (!map.has(id)) map.set(id, `${prefix}-${++n}`);
    return map.get(id);
  };
  const used = new Set();
  for (const tag of byClass ? html.match(/<[a-zA-Z][^>]*>/g) ?? [] : []) {
    const id = /\sid="([^"]+)"/.exec(tag)?.[1];
    const ds = (/\sclass="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/).filter(x => /^d-/.test(x));
    const cls = ds.find(x => x.includes('__')) ?? ds[0];
    if (!id || !cls || map.has(id) || STAND.test(id)) continue;
    let key = `${prefix}-${cls}`;
    for (let k = 2; used.has(key); k++) key = `${prefix}-${cls}-${k}`;
    used.add(key);
    map.set(id, key);
  }
  const ids = (s) => [...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const last = new Set(later ? [...html.matchAll(later)].flatMap(m => ids(m[0])) : []);
  // Defined ids first, in document order, then references to ids that aren't in the example (a teleported layer), then
  // the later ones.
  const refs = new RegExp(`\\s(${REF_ATTRS.join('|')})="([^"]*)"`, 'g');
  for (const id of ids(html)) if (!last.has(id)) name(id);
  for (const m of html.matchAll(refs)) for (const r of m[2].split(/\s+/).filter(Boolean)) if (!last.has(r)) name(r);
  for (const id of last) name(id);
  let out = html.replace(/\sid="([^"]+)"/g, (m, id) => ` id="${name(id)}"`);
  out = out.replace(refs, (m, a, v) => ` ${a}="${v.split(/\s+/).filter(Boolean).map(name).join(' ')}"`);
  // SVG references: url(#id) in paint and clip attributes or inline styles, and href="#id" / xlink:href="#id".
  out = out.replace(/url\(#([^)"'\s]+)\)/g, (m, id) => (map.has(id) ? `url(#${map.get(id)})` : m));
  out = out.replace(/(\s(?:xlink:)?href)="#([^"]+)"/g, (m, a, id) => (map.has(id) ? `${a}="#${map.get(id)}"` : m));
  return out;
}

export const idPrefix = (id) => id.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
