#!/usr/bin/env node
// Component APIs and prop combinations from the Combinator's own code at the source commit (render/combinator-lib.mjs):
// its member data (Dialtone's component metadata, with defaults from the Vue prop declarations), its variant banks,
// exclusion rules and prop dependencies, and its template serializer. Nothing drives the Combinator's UI.
//
//   node render/combos.mjs <combinator root> <in.json> <out.json>
//
// in { "mode": "sweep", "components": [{ "page", "name" }], "noSweep": ["DtBox", …] }
//   For each component: its API (props with values and defaults, slots, events; deprecated members left out, as the
//   Combinator hides them by default) and, for a component the Combinator supports, the template of its default preset
//   and one template per prop value changed one at a time from it (enumerated props and booleans). A value the
//   Combinator's rules disable in the default preset is skipped with the reason; a prop that only applies with a
//   boolean parent is changed with that parent on.
// in { "mode": "grid", "grids": [{ "component", "preset", "rows": axis, "cols": axis, "others": [axis] }] },
//   axis { "prop", "label", "values" }
//   A pairwise grid per component (rows × columns, with the other axes' values picked per cell to cover pairs), each
//   cell's template, or the rule that leaves it empty.
import './dom.mjs';
import fs from 'node:fs';
import { loadCombinator } from './combinator-lib.mjs';

const [root, inPath, outPath] = process.argv.slice(2);
const input = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const C = await loadCombinator(root);
const { mod, runtime, docs, norm, registry, documentation } = C;
const MAX_VALUES = 16;

const bankOf = (name) => registry[name];
const presetOf = (bank) => {
  const names = mod.state.listVariantNames(bank);
  return names.includes('default') ? 'default' : names.sort()[0];
};
const hidden = (m) => mod.isDocDeprecated(m) || m.hideControl;
// A value as the API table and the class map show it.
const show = (v) => (v === undefined ? undefined : typeof v === 'string' ? v : typeof v === 'function' ? '(function)' : JSON.stringify(v));
// The values a prop's control offers: its documented values (the selection editor sends the option 'null' as null),
// or true and false. An array or object prop's documented values are its items', not values for the prop: skipped.
const enumValues = (p) => {
  if ((p.types ?? []).some(t => t === 'array' || t === 'object')) return null;
  if (Array.isArray(p.values) && p.values.length > 1) return p.values.map(v => (v === 'null' ? null : v));
  if (p.types?.length === 1 && p.types[0] === 'boolean') return [true, false];
  return null;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The conditions of a rule, as `prop="value"` (or the prop alone for true).
const describe = (rule) => [
  ...Object.entries(rule.when ?? {}).map(([k, c]) => (typeof c === 'function' ? `\`${k}\` (a Combinator condition)` : c === true ? `\`${k}\`` : `\`${k}="${show(c)}"\``)),
  ...Object.entries(rule.whenSlots ?? {}).map(([k]) => `the \`${k}\` slot (a Combinator condition)`),
].join(' and ');
const disablingRule = (info, prop, value, props, slots) => (info.exclusions ?? []).find(r => {
  const vals = r.disableValues?.props?.[prop];
  if (!vals?.map(String).includes(String(value))) return false;
  return mod.rules.getDisabledValues(prop, [r], props, slots).has(String(value));
});

// A prop value that only shows something with a slot another preset of the same bank fills. An icon-only avatar
// draws its #icon slot: the Combinator's rules hide its name and seed, so from the default preset it would render an
// empty canvas. Its own "icon avatar" preset fills the slot (<dt-icon-user />), so that slot comes along.
const COMPANION_SLOTS = { DtAvatar: [{ prop: 'iconOnly', value: true, preset: 'icon avatar', slot: 'icon' }] };
function state (name, preset, set = {}) {
  const m = mod.state.buildVariantState(runtime[name], docs.get(norm(name)), bankOf(name), preset);
  for (const [k, v] of Object.entries(set)) m.options.props[k] = v;
  for (const c of COMPANION_SLOTS[name] ?? []) {
    if (m.options.props[c.prop] !== c.value || m.options.slots?.[c.slot]) continue;
    const from = mod.state.buildVariantState(runtime[name], docs.get(norm(name)), bankOf(name), c.preset);
    if (from.options.slots?.[c.slot]) m.options.slots = { ...m.options.slots, [c.slot]: from.options.slots[c.slot] };
  }
  const disabled = mod.state.computeDisabledMembers(m.info, m.options.props, m.options.slots);
  return {
    m,
    disabled,
    template: () => mod.serializeExampleTemplate({ ...m, disabledMembers: disabled, verbose: false, indentSpaces: 2 }),
  };
}

function api (name) {
  const doc = docs.get(norm(name));
  let info;
  try {
    info = mod.state.buildVariantInfo(runtime[name], doc, bankOf(name), undefined);
  } catch {
    info = mod.getComponentInfo(runtime[name], doc);
  }
  const deps = mod.dependencies.buildDependencyMap(info.props ?? []);
  // A default made by a function, other than an empty list or object, is made per instance (an id like dt12, today's
  // date): shown as generated, not as a value.
  const plain = (v) => Array.isArray(v) || (v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype);
  const generated = (p) => doc.props?.find(x => x.name === p.name)?.defaultValue?.func && !plain(p.defaultValue);
  return {
    props: (info.props ?? []).filter(p => !hidden(p)).map(p => ({
      name: p.name, label: p.label, types: p.types ?? [],
      ...(Array.isArray(p.values) && p.values.length ? { values: p.values.map(show) } : {}),
      ...(p.defaultValue !== undefined ? { default: generated(p) ? '(generated)' : show(p.defaultValue) } : {}),
      ...(p.required ? { required: true } : {}),
      ...(deps.get(p.name) ? { parent: deps.get(p.name) } : {}),
    })),
    slots: (info.slots ?? []).filter(s => !hidden(s)).map(s => s.name),
    events: (info.events ?? []).filter(e => !hidden(e)).map(e => e.name),
    // The Combinator's rules that disable prop values beside others (a muted button can't be primary), those whose
    // conditions are values: { when: { prop: value }, disable: { prop: [values] } }, as the API shows values.
    rules: (info.exclusions ?? [])
      .filter(r => r.disableValues?.props && !r.whenSlots && Object.values(r.when ?? {}).every(v => typeof v !== 'function'))
      .map(r => ({
        when: Object.fromEntries(Object.entries(r.when ?? {}).map(([k, v]) => [k, show(v)])),
        disable: Object.fromEntries(Object.entries(r.disableValues.props).map(([k, vs]) => [k, vs.map(show)])),
      })),
    deprecated: [...(info.props ?? []), ...(info.slots ?? []), ...(info.events ?? [])]
      .filter(m => mod.isDocDeprecated(m)).length,
  };
}

function sweep (name) {
  const bank = bankOf(name);
  const preset = presetOf(bank);
  const base = state(name, preset);
  const { info } = base.m;
  const props = base.m.options.props;
  const slots = base.m.options.slots;
  const deps = mod.dependencies.buildDependencyMap(info.props ?? []);
  const changes = [];
  const skipped = [];
  const bases = { '': base.template() };
  // Each swept prop: its label, its value in the default preset, and the parent turned on to sweep it.
  const swept = {};
  for (const p of (info.props ?? []).filter(x => !hidden(x))) {
    const values = enumValues(p);
    if (!values) continue;
    let parent = {};
    if (base.disabled.has(p.name)) {
      const dep = deps.get(p.name);
      const dp = info.props.find(x => x.name === dep);
      if (dp && enumValues(dp)?.includes(true) && !base.disabled.has(dep) && !props[dep]) parent = { [dep]: true };
      else { skipped.push({ prop: p.label, why: 'inactive in the default preset (a Combinator rule)' }); continue; }
    }
    const pkey = Object.keys(parent).join(',');
    swept[p.name] = {
      label: p.label,
      base: props[p.name] ?? (enumValues(p).includes(false) ? false : null),
      ...(pkey ? { parent: pkey } : {}),
    };
    if (pkey && !bases[pkey]) {
      const b = state(name, preset, parent);
      if (b.disabled.has(p.name)) { skipped.push({ prop: p.label, why: 'inactive in the default preset (a Combinator rule)' }); continue; }
      bases[pkey] = b.template();
    }
    const now = { ...props, ...parent };
    const v0 = props[p.name] ?? p.defaultValue;
    const list = values.filter(v => !same(v, v0) && !(v0 == null && (v === false || v === null)));
    for (const v of list.slice(0, MAX_VALUES)) {
      const rule = disablingRule(info, p.name, v, now, slots);
      if (rule) { skipped.push({ prop: p.label, value: show(v), why: `not with ${describe(rule)} (a Combinator rule)` }); continue; }
      const s = state(name, preset, { ...parent, [p.name]: v });
      if (s.disabled.has(p.name)) { skipped.push({ prop: p.label, value: show(v), why: 'inactive with this value (a Combinator rule)' }); continue; }
      changes.push({ prop: p.name, label: p.label, value: show(v), raw: v, base: pkey, template: s.template() });
      if (changes.at(-1).template === bases[pkey]) changes.at(-1).same = true;
    }
    if (list.length > MAX_VALUES) skipped.push({ prop: p.label, why: `${list.length - MAX_VALUES} more values not swept` });
  }
  return {
    preset,
    defaults: Object.fromEntries(
      Object.entries(props).filter(([, v]) => v !== undefined).map(([k, v]) => [k, show(v)]),
    ),
    swept,
    bases,
    changes,
    skipped,
  };
}

let out;
if (input.mode === 'sweep') {
  const components = [];
  for (const { page, name } of input.components) {
    const doc = docs.get(norm(name));
    if (!doc) { components.push({ page, name, missing: 'no API data' }); continue; }
    const c = { page, name: doc.displayName, api: api(doc.displayName) };
    const bank = bankOf(doc.displayName);
    if (input.noSweep?.includes(doc.displayName)) c.noSweep = 'skipped, as asked';
    else if (!mod.isSupportedComponent(doc.displayName, documentation)) {
      c.noSweep = mod.getUnsupportedComponentReason(doc.displayName);
    }
    else if (!bank || !runtime[doc.displayName]) c.noSweep = 'no Combinator bank';
    else {
      try { c.sweep = sweep(doc.displayName); } catch (e) { c.noSweep = `sweep failed: ${String(e.message ?? e).split('\n')[0]}`; }
    }
    components.push(c);
  }
  out = { combinator: C.combinator, components };
} else if (input.mode === 'grid') {
  // A pairwise grid per component: rows × columns are the two main visual axes; each cell also gets one value of
  // each other axis, picked greedily to cover the most pairs of values not covered yet, among the combinations the
  // Combinator's rules allow. A cell no combination allows is empty, with the rule.
  const grids = [];
  for (const g of input.grids) {
    const axes = [g.rows, g.cols, ...g.others];
    const covered = new Set();
    const pairKeys = (vals) => {
      const keys = [];
      for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) keys.push(`${i}:${show(vals[i])}|${j}:${show(vals[j])}`);
      return keys;
    };
    let total = 0;
    for (let i = 0; i < axes.length; i++) {
      for (let j = i + 1; j < axes.length; j++) total += axes[i].values.length * axes[j].values.length;
    }
    const product = (lists) => lists.reduce((acc, l) => acc.flatMap(a => l.map(v => [...a, v])), [[]]).slice(0, 512);
    // A prop the rules hide in a combination (importance with kind="unstyled") is inactive there, as in the
    // Combinator: the cell stands without it. A combination is left out when a rule disables one of its values, or
    // when another axis's value hides a row or column prop (the grid must show what its row and column say).
    const cells = [];
    for (const a of g.rows.values) {
      for (const b of g.cols.values) {
        const grid = state(g.component, g.preset, { [g.rows.prop]: a, [g.cols.prop]: b });
        let best = null;
        let firstWhy = null;
        for (const rest of product(g.others.map(o => o.values))) {
          const vals = [a, b, ...rest];
          const props = Object.fromEntries(axes.map((x, i) => [x.prop, vals[i]]));
          const s = state(g.component, g.preset, props);
          let why = null;
          for (const [k, v] of Object.entries(props)) {
            if (s.disabled.has(k)) {
              if ((k === g.rows.prop || k === g.cols.prop) && !grid.disabled.has(k)) { why = `\`${axes.find(x => x.prop === k).label}\` is inactive here (a Combinator rule)`; break; }
              continue;
            }
            const rule = disablingRule(s.m.info, k, v, s.m.options.props, s.m.options.slots);
            if (rule) { why = `not with ${describe(rule)} (a Combinator rule)`; break; }
          }
          if (why) { firstWhy ??= why; continue; }
          const active = vals.map((v, i) => (s.disabled.has(axes[i].prop) ? undefined : v));
          const gain = pairKeys(active).filter(k => !k.includes('undefined') && !covered.has(k)).length;
          if (!best || gain > best.gain) best = { active, props, gain, s };
        }
        if (!best) { cells.push({ row: show(a), col: show(b), invalid: firstWhy }); continue; }
        for (const k of pairKeys(best.active)) if (!k.includes('undefined')) covered.add(k);
        cells.push({
          row: show(a), col: show(b),
          props: Object.fromEntries(
            Object.entries(best.props).filter(([k]) => !best.s.disabled.has(k)).map(([k, v]) => [k, show(v)]),
          ),
          inactive: Object.keys(best.props).filter(k => best.s.disabled.has(k)),
          template: best.s.template(),
        });
      }
    }
    grids.push({ component: g.component, cells, pairs: { total, covered: covered.size } });
  }
  out = { grids };
} else throw new Error(`unknown mode ${input.mode}`);
fs.writeFileSync(outPath, `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(input.mode === 'sweep'
  ? {
    components: out.components.length,
    swept: out.components.filter(c => c.sweep).length,
    changes: out.components.reduce((s, c) => s + (c.sweep?.changes.length ?? 0), 0),
  }
  : {
    grids: out.grids.length,
    cells: out.grids.reduce((s, g) => s + g.cells.length, 0),
    empty: out.grids.reduce((s, g) => s + g.cells.filter(c => c.invalid).length, 0),
  }));
