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
export function clean (html, keep = new Set()) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[a-zA-Z][^>]*>/g, tag => tag.replace(/\s+([^\s"'>/=]+)(?:="([^"]*)")?/g, cleanAttribute(keep)))
    .replace(/(<(pre|textarea)\b[^>]*>[\s\S]*?<\/\2>)|(<[a-zA-Z][^>]*>)|\s{2,}/g,
      (m, kept, element, tag) => kept ?? (tag ? collapseTag(tag) : ' '))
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
export const unresolvedTag = (html) => /<((?:dt|example|[a-z]+)-[a-z0-9-]+|example[a-z0-9]+)[\s>/]/
  .exec(html.replace(/<\/?(?:font-face|color-profile|missing-glyph)[\s>]/g, ''))?.[1];

// Break long one-line markup at tags so it reads in a fence. The break goes inside the tag, before its closing >,
// where it isn't text: a line break between two tags would add a space between inline elements and a line to a <pre>.
export const pretty = (html) => html.replace(/></g, '\n><');

// Ids are kept, so labels, tabs and panels, and SVG gradients still point at each other. Dialtone makes them from
// counters and random strings, so each example's ids are renamed in order of appearance under its own prefix
// (tabs-3-1, tabs-3-2…): the same on every run, and unique across the examples a README or card puts together.
const REF_ATTRS = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'aria-details', 'aria-errormessage', 'aria-flowto', 'list', 'headers', 'form'];
export function normalizeIds (html, prefix) {
  const map = new Map();
  const name = (id) => {
    if (!map.has(id)) map.set(id, `${prefix}-${map.size + 1}`);
    return map.get(id);
  };
  // Defined ids first, in document order, then references to ids that aren't in the example (a teleported layer).
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) name(m[1]);
  const refs = new RegExp(`\\s(${REF_ATTRS.join('|')})="([^"]*)"`, 'g');
  let out = html.replace(/\sid="([^"]+)"/g, (m, id) => ` id="${name(id)}"`);
  out = out.replace(refs, (m, a, v) => ` ${a}="${v.split(/\s+/).filter(Boolean).map(name).join(' ')}"`);
  // SVG references: url(#id) in paint and clip attributes or inline styles, and href="#id" / xlink:href="#id".
  out = out.replace(/url\(#([^)"'\s]+)\)/g, (m, id) => (map.has(id) ? `url(#${map.get(id)})` : m));
  out = out.replace(/(\s(?:xlink:)?href)="#([^"]+)"/g, (m, a, id) => (map.has(id) ? `${a}="#${map.get(id)}"` : m));
  return out;
}

export const idPrefix = (id) => id.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
