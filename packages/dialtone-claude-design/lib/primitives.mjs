// The primitives' class map: how DtStack, DtBox and DtText render on a canvas, prop by prop, so a design built from
// their markup maps to Dialtone code. Each configured prop is rendered at every value its API lists (the same browser
// render as the cards, render/browser-render.mjs), and each render's root classes are compared with a render that
// leaves the prop unset. Only the list of props is configuration (generate.mjs PRIMITIVES); the classes come from the
// renders, and a value that renders no class, or a class bundle.css doesn't define, fails the build.
//
// Also the data for the role check's stack-fit warning: what each Stack class sets, read from bundle.css (the
// .d-stack rule's custom properties name the CSS property each modifier feeds).
import postcss from 'postcss';
import { setting } from './combos.mjs';

export const PRIM_PREFIX = 'prim/';
const MAX_SHOWN = 8;

const rootClasses = (html) => {
  const m = /<[a-z][\w-]*\b[^>]*?\sclass="([^"]*)"/i.exec(html ?? '');
  return m ? m[1].split(/\s+/).filter(Boolean) : [];
};
const rootTag = (html) => (/<[a-z][\w-]*\b[^>]*>/i.exec(html ?? '') ?? [''])[0];
const minus = (a, b) => a.filter(x => !b.includes(x));

// The render items: per primitive a bare render, one render per configured prop and value, and one example.
export function primitiveItems (config, apis) {
  const items = [];
  const plan = [];
  const errors = [];
  for (const p of config) {
    const api = apis.find(a => a.name === p.component)?.api;
    if (!api) { errors.push(`primitives: no API for ${p.component}`); continue; }
    const tpl = (attrs) => `<${p.tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}>${p.content}</${p.tag}>`;
    const entry = { ...p, exampleProps: p.example, props: [], baseId: `${PRIM_PREFIX}${p.component}/base`, exampleId: `${PRIM_PREFIX}${p.component}/example` };
    items.push({ id: entry.baseId, template: tpl([]) });
    for (const label of p.props) {
      const prop = api.props.find(x => x.label === label);
      if (!prop) { errors.push(`primitives: ${p.component} has no prop ${label}`); continue; }
      const values = prop.values?.length ? prop.values : (prop.types ?? []).includes('boolean') ? ['true'] : null;
      if (!values) { errors.push(`primitives: ${p.component} ${label} lists no values`); continue; }
      const vals = values.map((v, i) => ({ value: v, id: `${PRIM_PREFIX}${p.component}/${label}/${i}` }));
      for (const v of vals) items.push({ id: v.id, template: tpl([setting(label, v.value)]) });
      entry.props.push({ label, default: prop.default, values: vals });
    }
    for (const [k, v] of Object.entries(p.example)) {
      const prop = api.props.find(x => x.label === k);
      if (!prop || (prop.values?.length && !prop.values.includes(v))) errors.push(`primitives: ${p.component} example ${k}="${v}" isn't a value its API lists`);
    }
    entry.exampleTemplate = tpl(Object.entries(p.example).map(([k, v]) => setting(k, v)));
    items.push({ id: entry.exampleId, template: entry.exampleTemplate });
    plan.push(entry);
  }
  return { items, plan, errors };
}

// A class pattern for a prop: the class each value gives as one prefix, the value (as written, or with its last "-"
// doubled, as DtText's variant body-md gives d-text-body--md) and one suffix. The pattern that fits the most values
// wins; the values it doesn't fit are listed.
const TRANSFORMS = [(v) => v, (v) => v.replace(/-([^-]+)$/, '--$1')];
function patternOf (entries) {
  let best = null;
  for (const [t, f] of TRANSFORMS.entries()) {
    const counts = new Map();
    for (const e of entries) {
      if (e.classes.length !== 1) continue;
      const tv = f(e.value);
      const i = e.classes[0].lastIndexOf(tv);
      if (i < 0) continue;
      const key = `${e.classes[0].slice(0, i)}\u0000${e.classes[0].slice(i + tv.length)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, n] of counts) if (!best || n > best.n) best = { t, f, key, n };
  }
  if (!best || best.n < 2) return null;
  const [prefix, suffix] = best.key.split('\u0000');
  const fits = (e) => e.classes.length === 1 && e.classes[0] === `${prefix}${best.f(e.value)}${suffix}`;
  return { prefix, suffix, doubled: best.t === 1, fits };
}

// The map, from the renders. Each prop's entries: the value, the classes it adds to the bare render (its default's
// class, when the bare render already carries it, is the one the other values remove).
export function primitiveMap (plan, byId, cssClasses) {
  const errors = [];
  const comps = [];
  for (const c of plan) {
    const base = byId.get(c.baseId);
    if (!base || base.error || !base.html) { errors.push(`primitives: ${c.component} bare render failed: ${base?.error ?? 'empty'}`); continue; }
    const baseCls = rootClasses(base.html);
    if (!baseCls.includes(c.base)) errors.push(`primitives: ${c.component} renders without ${c.base}`);
    const props = [];
    for (const p of c.props) {
      const rendered = p.values.map(v => ({ ...v, r: byId.get(v.id) }));
      const failed = rendered.filter(v => !v.r || v.r.error || !v.r.html);
      if (failed.length) { errors.push(`primitives: ${c.component} ${p.label}: ${failed.map(v => `"${v.value}" ${v.r?.error ?? 'empty'}`).join(', ')}`); continue; }
      const raw = rendered.map(v => {
        const cls = rootClasses(v.r.html);
        return { value: v.value, added: minus(cls, baseCls), removed: minus(baseCls, cls) };
      });
      const nonDefault = raw.filter(e => e.added.length || e.removed.length);
      const shared = nonDefault.length
        ? nonDefault.map(e => e.removed).reduce((a, b) => a.filter(x => b.includes(x)))
        : [];
      const entries = raw.map(e => ({
        value: e.value,
        classes: e.added.length ? e.added : (e.value === p.default ? shared : []),
        isDefault: e.value === p.default,
      }));
      for (const e of entries) {
        if (!e.classes.length && !e.isDefault) errors.push(`primitives: ${c.component} ${p.label}="${e.value}" renders no class`);
        for (const cls of e.classes) if (!cssClasses.has(cls)) errors.push(`primitives: ${c.component} ${p.label}="${e.value}" renders ${cls}, which bundle.css doesn't define`);
      }
      props.push({ label: p.label, default: p.default, entries, pattern: patternOf(entries) });
    }
    const ex = byId.get(c.exampleId);
    if (!ex || ex.error || !ex.html) errors.push(`primitives: ${c.component} example render failed: ${ex?.error ?? 'empty'}`);
    comps.push({ ...c, baseClasses: baseCls, baseTag: /^<([a-z][\w-]*)/i.exec(rootTag(base.html))?.[1] ?? 'div', props, example: { template: c.exampleTemplate, root: rootTag(ex?.html), classes: rootClasses(ex?.html) } });
  }
  return { comps, errors };
}

const code = (s) => `\`${s}\``;
const valueList = (vals) => (vals.length <= MAX_SHOWN ? vals.map(code).join(', ') : `${vals.slice(0, 3).map(code).join(', ')} … ${vals.slice(-2).map(code).join(', ')} (${vals.length} in all)`);

// One line per prop: its class pattern and the values it fits, the default, and any value with its own class.
function propLine (c, p) {
  const shown = (e) => (e.classes.length ? e.classes.map(code).join(' ') : `no class (\`${c.base}\` alone)`);
  const def = p.entries.find(e => e.isDefault);
  const defText = def ? `; default ${code(def.value)}${def.classes.length ? ` (${def.classes.map(code).join(' ')})` : ', no class'}` : '';
  if (p.pattern) {
    const fit = p.entries.filter(e => p.pattern.fits(e));
    const rest = p.entries.filter(e => !p.pattern.fits(e) && !(e.isDefault && !e.classes.length));
    // The value shown: the one the component's example sets, else the middle of the values that fit.
    const choices = fit.filter(e => !e.isDefault);
    const ex = choices.find(e => e.value === c.exampleProps?.[p.label])
      ?? choices[Math.floor(choices.length / 2)] ?? fit[0];
    const shape = `${p.pattern.prefix}<value>${p.pattern.suffix}`;
    const how = p.pattern.doubled ? ' with the value\'s last `-` doubled' : '';
    return `- ${code(p.label)}: ${code(shape)}${how}, such as ${code(`${p.label}="${ex.value}"`)} → ${code(ex.classes[0])}; values ${valueList(fit.map(e => e.value))}${defText}${rest.length ? `; also ${rest.map(e => `${code(e.value)} → ${shown(e)}`).join(', ')}` : ''}.`;
  }
  return `- ${code(p.label)}: ${p.entries.filter(e => !(e.isDefault && !e.classes.length)).map(e => `${code(e.value)} → ${shown(e)}`).join(', ')}${defText}.`;
}

export function primitivesSection (map, { intro, perComponent }) {
  const blocks = map.comps.map(c => {
    const head = `**${c.title}** (${code(c.component)}; with no props it renders ${code(`<${c.baseTag} class="${c.baseClasses.join(' ')}">`)})${perComponent[c.component] ? `: ${perComponent[c.component]}` : ''}`;
    const lines = c.props.map(p => propLine(c, p));
    const ex = `Example: ${code(c.example.template)} renders ${code(c.example.root)}.`;
    return [head, '', ...lines, '', ex].join('\n');
  });
  return [intro, ...blocks].join('\n\n');
}

// What each Stack class sets, for the role check: the .d-stack rule's var() properties name what each custom property
// feeds (--stack-direction → flex-direction); a modifier's custom properties and plain declarations then give
// { property: value } per class. Responsive (breakpoint) variants and align-self are left out.
export function stackDeclarations (bundleCss, map) {
  const stack = map.comps.find(c => c.base === 'd-stack');
  if (!stack) return null;
  const classes = new Set(stack.props.flatMap(p => p.entries.flatMap(e => e.classes)));
  const feeds = {};
  const decls = {};
  postcss.parse(bundleCss).walkRules(rule => {
    for (const sel of rule.selectors) {
      const m = /^\.(d-stack(?:--[a-z0-9-]+)?)$/.exec(sel.trim());
      if (!m) continue;
      if (m[1] === 'd-stack') rule.walkDecls(d => { const v = /^var\((--stack-[a-z]+)\)$/.exec(d.value); if (v) feeds[v[1]] = d.prop; });
      else if (classes.has(m[1])) rule.walkDecls(d => { (decls[m[1]] ??= {})[d.prop] = d.value; });
    }
  });
  const out = {};
  for (const [cls, ds] of Object.entries(decls)) {
    out[cls] = {};
    for (const [prop, value] of Object.entries(ds)) out[cls][prop.startsWith('--stack-') ? feeds[prop] ?? prop : prop] = value;
  }
  const base = {};
  postcss.parse(bundleCss).walkRules(rule => {
    if (rule.selectors.map(s => s.trim()).includes('.d-stack')) rule.walkDecls(d => { if (d.prop.startsWith('--stack-')) base[feeds[d.prop] ?? d.prop] = d.value; });
  });
  return { base, classes: out };
}

// The data for the role check's fold-back warning: the editor's properties panel writes an inline gap or padding over
// a Stack or Box class, and the check names the class at the nearest spacing stop. Each prop's stops are its values'
// classes (from the map) with the px of the spacing token each class's rule sets (from bundle.css); a class whose rule
// sets no spacing token fails the build, so no stop is guessed.
export const FOLD_PROPS = { DtStack: ['gap'], DtBox: ['padding', 'padding-inline', 'padding-block'] };
export function foldStops (bundleCss, map, spacingPx) {
  const tokens = {};
  postcss.parse(bundleCss).walkRules(rule => {
    for (const sel of rule.selectors) {
      const m = /^\.(d-(?:stack|box)--[a-z0-9-]+)$/.exec(sel.trim());
      if (!m) continue;
      rule.walkDecls(d => {
        const v = /^var\((--dt-spacing-[a-z0-9-]+)\)$/.exec(d.value.trim());
        if (v) tokens[m[1]] = v[1];
      });
    }
  });
  const data = {};
  const errors = [];
  for (const [component, labels] of Object.entries(FOLD_PROPS)) {
    const comp = map.comps.find(c => c.component === component);
    if (!comp) { errors.push(`fold-back: ${component} isn't in the primitives' map`); continue; }
    for (const label of labels) {
      const p = comp.props.find(x => x.label === label);
      if (!p) { errors.push(`fold-back: ${component} has no ${label} prop in the primitives' map`); continue; }
      const stops = [];
      for (const e of p.entries.filter(x => x.classes.length === 1)) {
        const cls = e.classes[0];
        const token = tokens[cls];
        if (!token || spacingPx[token] == null) { errors.push(`fold-back: ${cls} (${component} ${label}="${e.value}") sets no spacing token in bundle.css`); continue; }
        stops.push({ class: cls, token, px: spacingPx[token] });
      }
      if (!stops.length) errors.push(`fold-back: no ${component} ${label} classes`);
      (data[comp.base] ??= {})[label] = stops.sort((a, b) => a.px - b.px);
    }
  }
  return { data, errors };
}
