// The Design canvas draws each x-import inside a host wrapper, <div class="sc-host-x" style="display: contents"> (its
// dc-runtime.js), so a mounted list item is no longer its list's child, nor its neighbour's sibling: a dialtone-css
// selector that walks from a group to its items (.d-text-list > li for the markers, li + li for the gap,
// .d-breadcrumbs__item:first-child and :not(:last-of-type) for the separators) stops matching. hostRules repeats each such
// rule through the wrapper, right after it (the same @media or @scope, the same place in the cascade), at the same
// specificity:
//   P > B           → P > :where(.sc-host-x) > B
//   :where(A + B)   → :where(.sc-host-x:has(> A) + .sc-host-x) > :where(B)        (and ~)
//   B:first-child   → :where(.sc-host-x):first-child > B                         (any structural pseudo-class, :not() too)
// where B is an element a mounted component draws as its root, or a part's block (roots: its classes and tags). A rule
// that only walks down to B (P B) holds as it is: display: contents keeps the wrapper out of the boxes, not out of the
// DOM. Any other way into B (A + B written outside :where) is returned as unhandled: the build stops on it.
import postcss from 'postcss';

const HOST = 'sc-host-x';
const WRAP = `:where(.${HOST})`;
const STRUCT = ':(?:first|last|only)-(?:child|of-type)|:nth-(?:last-)?(?:child|of-type)\\([^)]*\\)';
const STRUCT_RE = new RegExp(`:not\\((?:${STRUCT})\\)|${STRUCT}`, 'g');
const ONE_STRUCT = new RegExp(`^(?:${STRUCT})$`);
// The structural pseudo-classes of a compound that the wrapper can't take: a filtered one, :nth-child(2 of S), whose
// filter would test the wrapper; and one inside a :not() with more in it, :not(:first-child, :last-child), which would
// come apart. Quoted attribute values are text, so they're blanked first.
function cantMove (sel) {
  const compound = sel.replace(/"[^"]*"|'[^']*'/g, '""');
  if ((compound.match(STRUCT_RE) ?? []).some(p => /\(.*\sof\s/.test(p))) return true;
  for (let i = compound.indexOf(':not('); i >= 0; i = compound.indexOf(':not(', i + 1)) {
    let depth = 0;
    let j = i + 4;
    for (; j < compound.length; j++) {
      if (compound[j] === '(') depth++;
      else if (compound[j] === ')' && --depth === 0) break;
    }
    const arg = compound.slice(i + 5, j);
    if (new RegExp(STRUCT).test(arg) && !ONE_STRUCT.test(arg)) return true;
  }
  return false;
}

// A selector's compounds and the combinators between them, split at depth 0 (outside parentheses, brackets, quotes).
function split (sel) {
  const parts = [];
  const combs = [];
  let cur = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < sel.length; i++) {
    const ch = sel[i];
    if (quote) { cur += ch; if (ch === quote && sel[i - 1] !== '\\') quote = null; continue; }
    if (ch === '"' || ch === '\'') { quote = ch; cur += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (depth === 0 && /[>+~\s]/.test(ch)) {
      let j = i;
      let comb = ' ';
      while (j < sel.length && /[>+~\s]/.test(sel[j])) { if (!/\s/.test(sel[j])) comb = sel[j]; j++; }
      if (cur) { parts.push(cur); combs.push(comb); cur = ''; }
      i = j - 1;
      continue;
    }
    cur += ch;
  }
  if (cur) parts.push(cur);
  return { parts, combs };
}
const join = ({ parts, combs }) => parts.map((p, i) => (i ? combs[i - 1] : '') + p).join('');

// Whether a compound names an element a mounted component draws as its root: its classes (conditions in :not(), :has(),
// :is() and :where() aside) all a root's or modifiers of one (d-text-list__item--custom-marker), so not an element of
// another component that also carries one (DtSegmentedControl's item with d-btn--active); or, with no class, its tag.
// A compound that is one plain :where(X) or :is(X) is read as X.
function isRoot (compound, roots) {
  // :where(<one compound, parentheses of its own included>) and what follows it: that compound.
  const w = whereOf(compound);
  if (w && items(w[0]).length === 1 && split(w[0]).parts.length === 1) return isRoot(w[0] + w[1], roots);
  const plain = /^:(?:where|is)\(([^(),>+~\s]*)\)(.*)$/.exec(compound);
  const c = plain ? plain[1] + plain[2] : compound;
  const bare = c.replace(/:(?:not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g, '');
  const cls = (bare.match(/\.[A-Za-z0-9_-]+/g) ?? []).map(x => x.slice(1));
  if (cls.length) return cls.every(x => roots.classes.has(x) || roots.classes.has(x.replace(/--.*$/, '')));
  const tag = /^([a-z][a-z0-9-]*)/.exec(bare)?.[1];
  return !!tag && roots.tags.has(tag);
}
// A selector list's items, split at commas at depth 0.
const items = (list) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
};

// A compound's pseudo-element at its end (:before, ::marker), apart: [compound, pseudo-element].
const PSEUDO_EL = /(::?(?:before|after|first-line|first-letter)|::[\w-]+(?:\([^)]*\))?)$/;
const apart = (c) => { const m = PSEUDO_EL.exec(c); return m ? [c.slice(0, m.index), m[1]] : [c, '']; };
// A compound that is :where(<a selector with combinators>) and what follows it: [inner, rest], else null.
const whereOf = (c) => {
  if (!c.startsWith(':where(')) return null;
  let depth = 0;
  for (let i = 6; i < c.length; i++) {
    if (c[i] === '(') depth++;
    if (c[i] === ')' && --depth === 0) return [c.slice(7, i), c.slice(i + 1)];
  }
  return null;
};
// The selector through the wrapper (variant: '' when it needs none), and the original as it must read so it doesn't
// reach a wrapped item it never meant to (orig: inside its own wrapper every item is a first and last child), or null
// when it walks into a root in a way this can't repeat.
export function hostSelector (sel, roots) {
  const { parts, combs } = split(sel);
  const orig = [...parts];
  // The compounds as written: parts and orig are rewritten step by step.
  const written = [...parts];
  let changed = false;
  for (let i = 0; i < parts.length; i++) {
    const c = parts[i];
    const pre = i ? combs[i - 1] : null;
    // P > :where(X, Y) is P > :where(X), P > :where(Y) (DtSegmentedControl's dividers: the active item, and the one
    // after it): each through the wrapper on its own, at the same specificity.
    const wl = i ? whereOf(c) : null;
    if (wl && items(wl[0]).length > 1) {
      // From the selector as written: each item's run takes every compound through the wrapper once.
      const expanded = items(wl[0]).map(it => join({ parts: [...written.slice(0, i), `:where(${it})${wl[1]}`, ...written.slice(i + 1)], combs }));
      const each = expanded.map(s => hostSelector(s, roots));
      if (each.includes(null)) return null;
      if (!each.some(x => x.variant)) continue;
      const origSel = each.every((x, j) => x.orig === expanded[j]) ? sel : each.map(x => x.orig).join(',');
      return { variant: each.map((x, j) => x.variant || expanded[j]).join(','), orig: origSel };
    }
    // :where(A + B) (Dialtone's li + li; :is(.d-btn--active, :hover) + an item): both wrapped, the left one holding A.
    const w1 = whereOf(c);
    const sp = w1 && items(w1[0]).length === 1 ? split(w1[0]) : null;
    if (sp?.parts.length === 2 && /^[+~]$/.test(sp.combs[0]) && isRoot(sp.parts[1], roots)) {
      parts[i] = `:where(.${HOST}:has(>${sp.parts[0]})${sp.combs[0]}.${HOST})>:where(${sp.parts[1]})${w1[1]}`;
      changed = true;
      continue;
    }
    // :where(P > B) (or a list of them): the same, inside the :where, item by item.
    const w = whereOf(c);
    if (w && split(w[0]).parts.length > 1) {
      const each = items(w[0]).map(s => hostSelector(s, roots));
      if (each.includes(null)) return null;
      if (each.some(x => x.variant)) {
        parts[i] = `:where(${each.map((x, j) => x.variant || items(w[0])[j]).join(',')})${w[1]}`;
        orig[i] = `:where(${each.map(x => x.orig).join(',')})${w[1]}`;
        changed = true;
      }
      continue;
    }
    if (!isRoot(c, roots)) continue;
    const pseudos = c.match(STRUCT_RE) ?? [];
    if (pseudos.length && cantMove(c)) return null;
    // Written inside :where(<one compound>) a structural pseudo-class counts for nothing: on the wrapper it stays inside
    // :where() (DtSegmentedControl's divider, :where(item:not(:first-child)), against the one that hides it).
    const wr = whereOf(c);
    if (pseudos.length && wr && items(wr[0]).length === 1) {
      parts[i] = `:where(.${HOST}${(wr[0].match(STRUCT_RE) ?? []).join('')})${(wr[1].match(STRUCT_RE) ?? []).join('')}>:where(${wr[0].replace(STRUCT_RE, '') || '*'})${wr[1].replace(STRUCT_RE, '')}`;
      const [main, el] = apart(c);
      orig[i] = `${main}:not(${WRAP}>*)${el}`;
      changed = true;
    } else if (pseudos.length) {
      parts[i] = `${WRAP}${pseudos.join('')}>${c.replace(STRUCT_RE, '') || '*'}`;
      const [main, el] = apart(c);
      orig[i] = `${main}:not(${WRAP}>*)${el}`;
      changed = true;
    } else if (pre === '>') {
      parts[i] = `${WRAP}>${c}`;
      changed = true;
    } else if (pre === '+' || pre === '~') return null;
  }
  return changed ? { variant: join({ parts, combs }), orig: join({ parts: orig, combs }) } : { variant: '', orig: sel };
}

// roots: { classes: Set, tags: Set }. Returns the stylesheet with the repeated rules, the selectors added, and the
// selectors it couldn't repeat.
export function hostRules (css, roots) {
  const ast = postcss.parse(css);
  const added = [];
  const unhandled = [];
  ast.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
    // A rule already through the wrapper (the one just added after its original, which the walk visits next).
    if (rule.selector.includes(`.${HOST}`)) return;
    const out = [];
    const origs = [];
    for (const sel of rule.selectors) {
      const v = hostSelector(sel, roots);
      if (v === null) { unhandled.push(sel); origs.push(sel); continue; }
      origs.push(v.orig);
      if (v.variant) out.push(v.variant);
    }
    if (!out.length) return;
    added.push(...out);
    if (origs.some((s, i) => s !== rule.selectors[i])) rule.selectors = origs;
    rule.after(rule.clone({ selectors: out }));
  });
  return { css: ast.toString(), added, unhandled };
}

// The roots of a build's mounted components (lib/mounted.mjs mountedModel): each root's tag and classes (a modifier of
// one counts as it: isRoot), and each part block's (the nodes that hold a part's slot, under pc).
export function hostRoots (model) {
  const classes = new Set();
  const tags = new Set();
  for (const c of model.comps) {
    tags.add(c.root.tag);
    for (const x of c.root.classes) classes.add(x);
    const f = c.slots.find(s => s.k === 'f');
    if (!f || !c.slots.some(s => s.p)) continue;
    let inside = f.h;
    for (const i of (c.pc ?? '').split('.').filter(Boolean)) inside = inside[+i].h;
    for (const b of inside) {
      if (b.t) { tags.add(b.t); for (const x of b.c) classes.add(x); }
    }
  }
  return { classes, tags };
}
