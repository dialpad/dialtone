// Hand-written section files (templates/compose.md, templates/utilities.md, written beside the README as
// project/compose.md and project/utilities.md) and the checks that keep them true against dialtone-css as built: every
// class they name must be a selector in bundle.css, and each claim the utility primer makes about what a class sets
// must hold. A Dialtone release that renames a utility or changes what it sets fails the build here instead of leaving
// the docs wrong.
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

export const SECTIONS = ['compose.md', 'utilities.md'];
export const readSection = (templatesDir, name) => fs.readFileSync(path.join(templatesDir, name), 'utf8').trim();

// What the primer says each class sets. `state` is the pseudo-class a prefixed class applies on; `important` is the
// primer's claim that utilities win over inline styles; `none` names a form the primer says doesn't exist.
export const UTILITY_CLAIMS = [
  { cls: 'd-bgc-secondary', props: ['background-color'], important: true },
  { cls: 'd-bar-400', props: ['border-radius'], value: /--dt-size-radius-400/ },
  { cls: 'd-bbsr-400', props: ['border-start-start-radius', 'border-start-end-radius'] },
  { cls: 'd-plc-center', props: ['place-content'] },
  { cls: 'd-cg-200', props: ['column-gap'] },
  { cls: 'd-rg-200', props: ['row-gap'] },
  { cls: 'd-px-300', props: ['padding-inline'], value: /--dt-spacing-300/ },
  { cls: 'd-py-200', props: ['padding-block'] },
  { cls: 'd-pis-200', props: ['padding-inline-start'] },
  { cls: 'd-mis-200', props: ['margin-inline-start'] },
  { cls: 'd-baw2', props: ['border-width'] },
  { cls: 'd-o25', props: ['opacity'] },
  { cls: 'd-w100p', props: ['inline-size'] },
  { cls: 'd-r-200', props: ['inset-inline-end'], same: 'd-iie-200' },
  { cls: 'd-l-200', props: ['inset-inline-start'], same: 'd-iis-200' },
  { cls: 'd-ff-mono', props: ['font-family'] },
  { cls: 'd-ff-row-nowrap', props: ['flex-flow'] },
  { cls: 'h:d-bgc-secondary', state: ':hover', props: ['background-color'] },
  { cls: 'f:d-bgc-secondary', state: ':focus', props: ['background-color'] },
  { cls: 'f:d-bgc-secondary', state: ':focus-within', props: ['background-color'] },
  { cls: 'fv:d-bgc-secondary', state: ':focus-visible', props: ['background-color'] },
  { none: ['d-baw-2', 'd-o-25'] },
];

const selectorOf = (cls, state = '') => `.${cls.replace(/:/g, '\\:')}${state}`;

// Returns the failures (an empty list when every class exists and every claim holds).
export function checkSections (css, texts) {
  const root = postcss.parse(css);
  const rules = new Map();
  root.walkRules(r => { for (const s of r.selectors) (rules.get(s) ?? rules.set(s, []).get(s)).push(r); });
  const failures = [];
  // Every class the sections name, alone or in a list of classes, prefixed or not.
  const named = new Set();
  for (const t of texts) {
    for (const span of t.matchAll(/`([^`]+)`/g)) {
      for (const c of span[1].split(/\s+/)) if (/^(?:[a-z]{1,2}:)?d-[a-z0-9_-]*[a-z0-9]$/.test(c)) named.add(c);
    }
  }
  const exists = (c) => [...rules.keys()].some(s => s === selectorOf(c) || s.startsWith(`${selectorOf(c)}:`) || s.startsWith(`${selectorOf(c)}.`) || s.startsWith(`${selectorOf(c)} `) || s.startsWith(`${selectorOf(c)}[`));
  for (const c of named) if (!exists(c)) failures.push(`README section names ${c}, which bundle.css doesn't define`);
  for (const claim of UTILITY_CLAIMS) {
    if (claim.none) { for (const c of claim.none) if (exists(c)) failures.push(`the primer says ${c} doesn't exist, but bundle.css defines it`); continue; }
    const found = rules.get(selectorOf(claim.cls, claim.state)) ?? [];
    if (!found.length) { failures.push(`the primer's claim about ${claim.cls}${claim.state ?? ''}: no such rule`); continue; }
    const decls = found.flatMap(r => r.nodes.filter(n => n.type === 'decl'));
    for (const p of claim.props) {
      const d = decls.find(x => x.prop === p);
      if (!d) failures.push(`the primer says ${claim.cls}${claim.state ?? ''} sets ${p}, but its rule doesn't`);
      else if (claim.value && !claim.value.test(d.value)) failures.push(`the primer says ${claim.cls} uses ${claim.value}, but it sets ${p}: ${d.value}`);
      else if (claim.important && !d.important) failures.push(`the primer says utilities are !important, but ${claim.cls} isn't`);
    }
    if (claim.same && !found.some(r => r.selectors.includes(selectorOf(claim.same)))) failures.push(`the primer says ${claim.cls} is the same rule as ${claim.same}, but it isn't`);
  }
  return failures;
}
