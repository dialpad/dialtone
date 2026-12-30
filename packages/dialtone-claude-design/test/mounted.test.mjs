/**
 * Mounted components (lib/mounted.mjs): the data read from Dialtone's renders, the runtime that turns it and a canvas's
 * props into the same markup, the index.d.ts check, and the role check's x-import rule (lib/roles.mjs).
 * Run: node --test packages/dialtone-claude-design/test/mounted.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { mountedItems, mountedContexts, mountedModel, mountedBundle, checkMounted, scopedMarkup, checkTypes, checkUnions, parseRoot, parseNodes, normNodes, mountFitData, exampleOf, withInert, stableIds, checkInitialsSource, INITIALS_SOURCE, unwrapInside, insertedRun, replaced, textsLine, groupLine } from '../lib/mounted.mjs';
import { checkMountedImports, checkHtml } from '../lib/roles.mjs';
import { react18 } from '../lib/react18.mjs';
import { clean, normalizeIds, idPrefix } from '../render/clean.mjs';

// React 18.3.1, as Claude Design frames cards with (lib/react18.mjs).
const req = createRequire(import.meta.url);
const { React, server } = react18();
const esbuild = req('esbuild');

// A Stack as the renders give it: bare, then one render per value.
const C = '<span>A</span><span>B</span>';
const plan = [{
  component: 'DtStack', name: 'Stack', tag: 'dt-stack', baseId: 'b', leftOut: [], docs: [], docsSkipped: [],
  props: [
    { name: 'direction', label: 'direction', kind: 'enum', default: 'column', values: [{ value: 'column', id: 'd0' }, { value: 'row', id: 'd1' }] },
    { name: 'justify', label: 'justify', kind: 'enum', default: 'start', values: [{ value: 'start', id: 'j0' }, { value: 'end', id: 'j1' }] },
    { name: 'as', label: 'as', kind: 'enum', default: 'div', values: [{ value: 'div', id: 'a0' }, { value: 'ul', id: 'a1' }] },
    { name: 'wrap', label: 'wrap', kind: 'boolean', default: 'false', values: [{ value: 'true', id: 'w0' }, { value: 'false', id: 'w1' }] },
    { name: 'slide', label: 'slide', kind: 'enum', values: [{ value: 'once', id: 's0' }] },
  ],
}, {
  component: 'DtText', name: 'Text', tag: 'dt-text', baseId: 'tb', leftOut: [], docs: [], docsSkipped: [],
  props: [{ name: 'maxLines', label: 'max-lines', kind: 'number', sampled: true, values: [{ value: '1', id: 'm1' }, { value: '2', id: 'm2' }, { value: '3', id: 'm3' }] }],
}];
const clamp = (n) => `<span class="d-text d-text--line-clamp" style="--dt-text-line-clamp: ${n};">${C}</span>`;
const html = {
  b: `<div class="d-stack d-stack--justify-start">${C}</div>`,
  d0: `<div class="d-stack d-stack--justify-start">${C}</div>`,
  d1: `<div class="d-stack d-stack--row d-stack--justify-start">${C}</div>`,
  j0: `<div class="d-stack d-stack--justify-start">${C}</div>`,
  j1: `<div class="d-stack d-stack--justify-end">${C}</div>`,
  a0: `<div class="d-stack d-stack--justify-start">${C}</div>`,
  a1: `<ul class="d-stack d-stack--justify-start">${C}</ul>`,
  w0: `<div class="d-stack d-stack--justify-start d-stack--wrap">${C}</div>`,
  w1: `<div class="d-stack d-stack--justify-start">${C}</div>`,
  s0: `<div class="d-stack d-stack--justify-start"><div>${C}</div></div>`,
  tb: `<span class="d-text">${C}</span>`,
  m1: clamp(1),
  m2: clamp(2),
  m3: clamp(3),
};
const byId = new Map(Object.entries(html).map(([id, h]) => [id, { id, html: h }]));
const model = mountedModel(plan, byId);
const stack = model.comps[0];

describe('mountedModel', () => {
  it('reads what each value changes on the root, and leaves out a value that changes what is inside', () => {
    assert.deepEqual(model.errors, []);
    assert.deepEqual(stack.root, { tag: 'div', classes: ['d-stack', 'd-stack--justify-start'], attrs: {} });
    assert.deepEqual(stack.props.find(p => p.name === 'direction').deltas, { row: { a: ['d-stack--row'] } });
    assert.deepEqual(stack.props.find(p => p.name === 'justify').deltas, { end: { a: ['d-stack--justify-end'], r: ['d-stack--justify-start'] } });
    assert.deepEqual(stack.props.find(p => p.name === 'as').deltas, { ul: { t: 'ul' } });
    assert.equal(stack.props.some(p => p.name === 'slide'), false);
    assert.deepEqual(stack.leftOut, [{ prop: 'slide', value: 'once', reason: 'changes what is inside the root' }, { prop: 'slide', reason: 'no value renders' }]);
    assert.deepEqual(parseRoot('<p class="x">a</p>'), { tag: 'p', attrs: { class: 'x' }, inner: 'a' });
  });
  it('turns a number prop\'s samples into one change with the value in its place', () => {
    assert.deepEqual(model.comps[1].props[0].template, { a: ['d-text--line-clamp'], s: { style: '--dt-text-line-clamp: {v};' } });
  });
});

// A root's reference (aria-describedby) and the ids below it are compared in one namespace: swapping the ids of two
// children changes what the root points at, though each half alone reads the same.
describe('scopedMarkup', () => {
  const root = (html) => scopedMarkup(parseRoot(html));
  it('tells a root pointing at another child from the same one', () => {
    const a = '<div aria-describedby="a"><i id="a"></i><i id="b"></i></div>';
    const swapped = '<div aria-describedby="a"><i id="b"></i><i id="a"></i></div>';
    assert.notEqual(root(a), root(swapped));
    assert.equal(root(a), root('<div aria-describedby="x"><i id="x"></i><i id="y"></i></div>'));
  });
});

describe('the runtime', () => {
  const bundle = mountedBundle(model, 'DialtoneProduct');
  it('renders the same markup as Dialtone at every value', () => {
    const { errors, checked } = checkMounted({ js: bundle.js, namespace: 'DialtoneProduct', model, byId, React, server });
    assert.deepEqual(errors, []);
    assert.equal(checked, 13);
  });
  it('reports a render that differs from Dialtone\'s, on the classes the system styles', () => {
    const changed = new Map(byId);
    changed.set('j1', { id: 'j1', html: `<div class="d-stack d-stack--justify-end d-stack--extra">${C}</div>` });
    const { errors } = checkMounted({ js: bundle.js, namespace: 'DialtoneProduct', model, byId: changed, React, server });
    assert.deepEqual(errors, ['mounted: Stack justify="end": classes "d-stack d-stack--justify-end", Dialtone "d-stack d-stack--extra d-stack--justify-end"']);
    const keep = new Set(['d-stack', 'd-stack--justify-end', 'd-stack--justify-start', 'd-stack--row', 'd-stack--wrap', 'd-text', 'd-text--line-clamp']);
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'DialtoneProduct', model, byId: changed, React, server, keep }).errors, []);
  });
  // React writes an apostrophe in an attribute as &#x27;, the browser's render as it is: the same title. A docs
  // instance whose Dialtone render failed has nothing to compare against, which is an error, not a pass.
  it('compares a docs instance\'s attributes decoded, and reports one whose Dialtone render failed', () => {
    const docs = [
      { id: 'doc1', heading: 'Titled', set: { title: 'It\'s ready' } },
      { id: 'doc2', heading: 'Timed out', set: { direction: 'row' } },
    ];
    const withDocs = { ...model, comps: [{ ...stack, docs }, model.comps[1]] };
    const renders = new Map(byId);
    renders.set('doc1', { id: 'doc1', html: '<div class="d-stack d-stack--justify-start" title="It\'s ready"></div>' });
    renders.set('doc2', { id: 'doc2', error: 'timed out' });
    const { errors } = checkMounted({ js: mountedBundle(withDocs, 'DialtoneProduct').js, namespace: 'DialtoneProduct', model: withDocs, byId: renders, React, server });
    assert.deepEqual(errors, ['mounted: Stack docs "Timed out": not checked, Dialtone\'s render failed (timed out)']);
  });
  it('renders a number past its samples, and ignores one that is not a whole number from 1', () => {
    const warned = [];
    const window = { React, console: { warn: (m) => warned.push(m) } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const { Text } = window.DialtoneProduct;
    assert.equal(server.renderToStaticMarkup(React.createElement(Text, { maxLines: 5 }, 'x')), '<span class="d-text d-text--line-clamp" style="--dt-text-line-clamp:5">x</span>');
    assert.equal(server.renderToStaticMarkup(React.createElement(Text, { maxLines: 0 }, 'x')), '<span class="d-text">x</span>');
    assert.deepEqual(warned, ['[DialtoneProduct] Text: maxLines="0" is not a whole number, 1 or more']);
    assert.match(bundle.dts, /maxLines\?: number;/);
  });
  it('combines props, keeps extra classes, and ignores a value it does not list', () => {
    const warned = [];
    const window = { React, console: { warn: (m) => warned.push(m) } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const { Stack } = window.DialtoneProduct;
    const out = server.renderToStaticMarkup(React.createElement(Stack, { direction: 'row', justify: 'end', wrap: true, as: 'ul', className: 'd-w100p' }, 'x'));
    assert.equal(out, '<ul class="d-stack d-stack--row d-stack--justify-end d-stack--wrap d-w100p">x</ul>');
    assert.equal(server.renderToStaticMarkup(React.createElement(Stack, { direction: 'sideways' }, 'x')), '<div class="d-stack d-stack--justify-start">x</div>');
    assert.deepEqual(warned, ['[DialtoneProduct] Stack: direction="sideways" is not one of its values']);
  });
  // DtText draws a size only beside a variant: the runtime does the same, and says why.
  it('skips a value Dialtone renders only beside another prop when that prop is unset', () => {
    const t = { comps: [{
      name: 'Text', component: 'DtText', root: { tag: 'span', classes: ['d-text'], attrs: {} }, slots: [], masks: {}, modes: [], docs: [], leftOut: [], slotsLeftOut: [],
      props: [
        { name: 'variant', label: 'variant', kind: 'enum', values: ['body-md'], deltas: { 'body-md': { a: ['d-text--body-md'] } } },
        { name: 'size', label: 'size', kind: 'enum', ctx: { variant: 'body-md' }, values: ['300'], deltas: { 300: { a: ['d-text--fs-300'] } } },
      ],
    }] };
    const warned = [];
    const window = { React, console: { warn: (m) => warned.push(m) } };
    req('node:vm').runInNewContext(mountedBundle(t, 'NS').js, { window });
    const draw = (props) => server.renderToStaticMarkup(React.createElement(window.NS.Text, props, 'x'));
    assert.equal(draw({ variant: 'body-md', size: '300' }), '<span class="d-text d-text--body-md d-text--fs-300">x</span>');
    assert.equal(draw({ size: '300' }), '<span class="d-text">x</span>');
    assert.deepEqual(warned, ['[NS] Text: size takes effect only beside variant']);
  });
  // The renders' markup is parsed with lowercase attribute names; an SVG attribute named in camelCase (DtLoader's
  // viewBox) only works in that case, so the runtime writes it so.
  it('writes an SVG attribute in the case SVG needs (viewBox)', () => {
    const root = { tag: 'svg', classes: ['d-l'], attrs: { viewbox: '0 0 20 20', preserveaspectratio: 'none' } };
    const t = { comps: [{ name: 'L', component: 'DtL', root, props: [], slots: [], masks: {}, modes: [], docs: [], leftOut: [], slotsLeftOut: [] }] };
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(mountedBundle(t, 'NS').js, { window });
    assert.equal(server.renderToStaticMarkup(React.createElement(window.NS.L, {})), '<svg class="d-l" viewBox="0 0 20 20" preserveAspectRatio="none"></svg>');
  });
  // An attribute the component takes as a prop (DtNotice's role, which it draws on its content) isn't its root's.
  it('passes an attribute to the root only when the component doesn\'t take it as a prop', () => {
    const t = { comps: [{ name: 'L', component: 'DtL', root: { tag: 'div', classes: ['d-l'], attrs: {} }, props: [{ name: 'role', label: 'role', kind: 'enum', values: ['alert'], deltas: { alert: { a: ['d-l--alert'] } } }], slots: [], masks: {}, modes: [], docs: [], leftOut: [], slotsLeftOut: [] }] };
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(mountedBundle(t, 'NS').js, { window });
    assert.equal(server.renderToStaticMarkup(React.createElement(window.NS.L, { role: 'alert', title: 'T' })), '<div class="d-l d-l--alert" title="T"></div>');
  });
  // A field's attributes as React takes them (autoComplete), with no warning and the same markup. That a canvas can
  // still type in it and tick it is checked by "follows a field's checked prop when it changes on a canvas".
  it('writes a field\'s attributes as React takes them, with no warning', () => {
    const t = { comps: [{ name: 'F', component: 'DtF', root: { tag: 'input', classes: ['d-f'], attrs: { type: 'checkbox', autocomplete: 'off', value: '', checked: '' } }, props: [], slots: [], masks: {}, modes: [], docs: [], leftOut: [], slotsLeftOut: [] }] };
    const warned = [];
    const error = console.error;
    console.error = (...a) => warned.push(a.join(' '));
    try {
      const window = { React, console: { warn: () => {} } };
      req('node:vm').runInNewContext(mountedBundle(t, 'NS').js, { window });
      assert.equal(server.renderToStaticMarkup(React.createElement(window.NS.F, {})), '<input class="d-f" type="checkbox" autoComplete="off" checked="" value=""/>');
    } finally { console.error = error; }
    assert.deepEqual(warned, []);
  });
  // Every prop left out (a component whose props all list no values): its interface still reads, with no empty line.
  it('types a component with no props it mounts', () => {
    const t = { comps: [{ name: 'L', component: 'DtL', root: { tag: 'div', classes: ['d-l'], attrs: {} }, props: [], slots: [], masks: {}, modes: [], docs: [], leftOut: [], slotsLeftOut: [] }] };
    assert.match(mountedBundle(t, 'NS').dts, /export interface LProps \{\n {2}\/\*\* More classes/);
    // A root with no class of its own (DtCheckbox's div) is written as its tag alone.
    assert.match(mountedBundle({ comps: [{ ...t.comps[0], root: { tag: 'div', classes: [], attrs: {} } }] }, 'NS').dts, /as Dialtone renders it \(<div> and/);
  });
  it('types each prop as its values, and the check catches a union that differs from the data', () => {
    assert.deepEqual(checkTypes({ dts: bundle.dts, model, esbuild }), []);
    assert.match(bundle.dts, /direction\?: 'column' \| 'row';/);
    assert.match(bundle.dts, /wrap\?: boolean;/);
    const off = bundle.dts.replace('\'column\' | \'row\'', '\'column\' | \'row\' | \'grid\'');
    assert.deepEqual(checkTypes({ dts: off, model, esbuild }), ['index.d.ts: StackProps.direction is ["column","row","grid"], the data has ["column","row"]']);
    assert.match(checkTypes({ dts: `${bundle.dts}\nexport interface {`, model, esbuild })[0], /^index\.d\.ts doesn't parse/);
  });
});

// A small DtButton, rendered as Dialtone renders one: a top and a start icon slot (each icon in its own span, sized
// by the button's size), a label span, an icon-only class with icons and no label, a vertical one with a top icon and
// a label, and link, which swaps the button's classes for a link's.
const button = (tpl) => {
  const m = /^<dt-button((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-button>$/.exec(tpl);
  const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(x => [x[1].replace(/^:/, ''), x[2] ?? 'true']));
  const slots = {};
  const label = m[2].replace(/<template #(\w+)="\{ iconSize \}"><dt-icon-([a-z-]+) :size="iconSize" \/><\/template>/g, (x, s, n) => { slots[s] = n; return ''; });
  const size = a.size === '200' ? '200' : '300';
  const icon = (n) => `<svg class="d-icon d-icon--${n} d-icon--size-${size}" aria-hidden="true"></svg>`;
  const icons = slots.topIcon || slots.startIcon;
  const cls = a.link === 'true' ? ['d-link', ...(a.size === '200' ? ['d-link--sm'] : [])]
    : ['d-btn', a.importance === 'outlined' ? 'd-btn--outlined' : 'd-btn--primary', ...(a.size === '200' ? ['d-btn--sm'] : []), ...(icons && !label ? ['d-btn--icon-only'] : []), ...(slots.topIcon && label ? ['d-btn--vertical'] : [])];
  return `<button class="base-button__button ${cls.join(' ')}" type="button">${slots.topIcon ? `<span class="d-btn__icon d-btn__icon--top">${icon(slots.topIcon)}</span>` : ''}${slots.startIcon ? `<span class="d-btn__icon d-btn__icon--left">${icon(slots.startIcon)}</span>` : ''}${label ? `<span class="d-btn__label">${label}</span>` : ''}</button>`;
};
const buttonApi = { name: 'DtButton', api: {
  props: [
    { name: 'importance', label: 'importance', types: ['string'], values: ['primary', 'outlined'], default: 'primary' },
    { name: 'size', label: 'size', types: ['string'], values: ['200', '300'], default: '300' },
    { name: 'link', label: 'link', types: ['boolean'], values: ['true', 'false'], default: 'false' },
    { name: 'href', label: 'href', types: ['string'], default: 'null' },
  ],
  slots: ['topIcon', 'startIcon', 'default', 'trailing'],
} };
const buttonDocs = [{ name: 'button', examples: [
  { heading: 'Start icon', template: '<dt-button importance="outlined"><template #startIcon="{ iconSize }"><dt-icon-phone :size="iconSize" /></template>Call</dt-button>' },
  { heading: 'Top icon', template: '<dt-button :size="200"><template #topIcon="{ iconSize }"><dt-icon-video :size="iconSize" /></template>Up</dt-button>' },
  { heading: 'Trailing', template: '<dt-button><template #trailing><dt-badge>2</dt-badge></template>Inbox</dt-button>' },
] }];
// The bundle's Icon, as the icons part of bundle.js draws one.
const ICONS = `window.DialtoneProduct = { iconNames: ['phone', 'video'], Icon: function (p) { return window.React.createElement('svg', { className: 'd-icon d-icon--' + p.name + ' d-icon--size-' + p.size, 'aria-hidden': 'true' }); } };`;
const buildButton = (render = button) => {
  const items = mountedItems([{ component: 'DtButton', name: 'Button', tag: 'dt-button', page: 'button' }], [buttonApi], buttonDocs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, html: render(i.template, i.id) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, html: render(i.template, i.id) });
  return { items, ctx, ids, model: mountedModel(items.plan, ids) };
};

describe('slot props', () => {
  const { items, ctx, ids, model: bm } = buildButton();
  const b = bm.comps[0];
  const bundle = mountedBundle(bm, 'DialtoneProduct', ['phone', 'video']);
  const run = () => {
    const warned = [];
    const window = { React, console: { warn: (m) => warned.push(m) } };
    req('node:vm').runInNewContext(ICONS + bundle.js, { window });
    return { Button: window.DialtoneProduct.Button, warned };
  };
  it('reads each icon slot\'s markup, the slots\' order, what filling them changes, and the link mode', () => {
    assert.deepEqual([items.errors, ctx.errors, bm.errors], [[], [], []]);
    assert.deepEqual(b.slots.map(o => [o.key, o.k, o.z ?? null, o.w.map(w => w.c.join(' '))]), [
      ['topIcon', 'i', '300', ['d-btn__icon d-btn__icon--top']], ['startIcon', 'i', '300', ['d-btn__icon d-btn__icon--left']], ['default', 'c', null, ['d-btn__label']]]);
    assert.deepEqual(b.slotsLeftOut, [{ slot: 'trailing', reason: 'holds markup (<dt-badge…)' }]);
    assert.deepEqual(b.leftOut, [{ prop: 'href', reason: 'lists no values (string)' }]);
    // None, icon only (icons and no label), vertical (a top icon and a label); each read again with link on.
    assert.deepEqual(Object.entries(b.masks).map(([k, m]) => `${k}:${m.state}`).sort(), ['000:0', '001:0', '010:1', '011:0', '100:1', '101:2', '110:1', '111:2']);
    assert.deepEqual([b.modes, b.contexts.map(x => x.key)], [['link'], ['0|0', '0|1', '1|0', '1|1', '2|0', '2|1']]);
    // Each state is read at its fullest combination: both icons and the label where the state allows them.
    assert.deepEqual(b.contexts.map(x => x.mask), ['011', '011', '110', '110', '111', '111']);
    const p = Object.fromEntries(b.props.map(x => [x.name, x]));
    assert.deepEqual(p.size.i, { 200: { 0: '200', 1: '200' } });
    assert.deepEqual(p.link.x['1|0'], { true: { a: ['d-link'], r: ['d-btn', 'd-btn--primary', 'd-btn--icon-only'] } });
    assert.deepEqual(p.importance.x['0|1'], { outlined: {} });
    assert.deepEqual(b.docs.map(d => d.set), [{ importance: 'outlined', 'start-icon': 'phone', children: '1' }, { size: '200', 'top-icon': 'video', children: '1' }]);
    assert.deepEqual(b.docsSkipped, ['Trailing: fills the trailing slot, which isn\'t a prop']);
  });
  it('renders every slot combination, value, context and docs instance as Dialtone does', () => {
    const { errors, checked } = checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model: bm, byId: ids, React, server });
    assert.deepEqual(errors, []);
    // The bare one, 7 slot combinations, 6 values, 6 contexts with 6 values each (4 with link on: not link itself),
    // and 2 docs instances.
    assert.equal(checked, 1 + 7 + 6 + 6 + 3 * 6 + 3 * 4 + 2);
  });
  it('draws an icon prop in its slot at the button\'s size, and drops an icon name it doesn\'t know', () => {
    const { Button, warned } = run();
    const h = (props, ...kids) => server.renderToStaticMarkup(React.createElement(Button, props, ...kids));
    assert.equal(h({ importance: 'outlined', startIcon: 'phone', size: '200' }, 'Call'), '<button class="base-button__button d-btn d-btn--outlined d-btn--sm" type="button"><span class="d-btn__icon d-btn__icon--left"><svg class="d-icon d-icon--phone d-icon--size-200" aria-hidden="true"></svg></span><span class="d-btn__label">Call</span></button>');
    assert.equal(h({ startIcon: 'phone', link: true }), '<button class="base-button__button d-link" type="button"><span class="d-btn__icon d-btn__icon--left"><svg class="d-icon d-icon--phone d-icon--size-300" aria-hidden="true"></svg></span></button>');
    assert.equal(h({ startIcon: 'phones' }, 'Call'), '<button class="base-button__button d-btn d-btn--primary" type="button"><span class="d-btn__label">Call</span></button>');    assert.deepEqual(warned, ['[DialtoneProduct] Button: startIcon="phones" is not one of the icon names']);
  });
  it('catches a slot that draws differently beside another, and types icon slots as IconName', () => {
    const moved = buildButton((t, id) => (id.endsWith('/fill/110') ? button(t).replace('d-btn__icon--left', 'd-btn__icon--left d-x') : button(t)));
    assert.deepEqual(moved.model.errors, ['mounted: DtButton with topIcon, startIcon filled draws its slots differently than alone']);
    assert.deepEqual(checkTypes({ dts: bundle.dts, model: bm, esbuild, iconNames: ['phone', 'video'] }), []);
    assert.match(bundle.dts, /^export type IconName = 'phone' \| 'video';$/m);
    assert.match(bundle.dts, /startIcon\?: IconName;/);
    assert.deepEqual(checkTypes({ dts: bundle.dts.replace('startIcon?: IconName;', 'startIcon?: string;'), model: bm, esbuild, iconNames: ['phone', 'video'] }), ['index.d.ts: ButtonProps.startIcon is string, its slot takes IconName']);
    assert.deepEqual(checkTypes({ dts: bundle.dts, model: bm, esbuild, iconNames: ['phone'] }), ['index.d.ts: IconName has 2 names, the bundle\'s Icon 1']);
  });
  it('renders a value a Dialtone rule disables beside the defaults next to the first value no rule disables', () => {
    const api = { name: 'DtButton', api: { ...buttonApi.api, rules: [{ when: { importance: 'primary' }, disable: { size: ['200'] } }] } };
    const its = mountedItems([{ component: 'DtButton', name: 'Button', tag: 'dt-button', page: 'button' }], [api], buttonDocs);
    const v = its.plan[0].props.find(p => p.name === 'size').values.find(x => x.value === '200');
    assert.deepEqual(v.with, { importance: 'outlined' });
    assert.match(its.items.find(i => i.id === v.id).template, /^<dt-button importance="outlined" size="200">/);
  });
  it('draws a wrapper Dialtone always draws, empty, when its slot is', () => {
    // A badge's label span, there with no label too.
    const badge = (tpl) => {
      const m = /^<dt-badge>([\s\S]*)<\/dt-badge>$/.exec(tpl);
      let icon = '';
      const label = m[1].replace(/<template #startIcon="\{ iconSize \}"><dt-icon-([a-z-]+) :size="iconSize" \/><\/template>/, (x, n) => { icon = n; return ''; });
      return `<span class="d-badge">${icon ? `<span class="d-badge__icon-left"><svg class="d-icon d-icon--${icon} d-icon--size-200" aria-hidden="true"></svg></span>` : ''}<span class="d-badge__label">${label}</span></span>`;
    };
    const its = mountedItems([{ component: 'DtBadge', name: 'Badge', tag: 'dt-badge', page: 'badge' }], [{ name: 'DtBadge', api: { props: [], slots: ['startIcon', 'default'] } }],
      [{ name: 'badge', examples: [{ heading: 'Icon', template: '<dt-badge><template #startIcon="{ iconSize }"><dt-icon-phone :size="iconSize" /></template>New</dt-badge>' }] }]);
    const byIdB = new Map(its.items.map(i => [i.id, { id: i.id, html: badge(i.template) }]));
    for (const i of mountedContexts(its.plan, byIdB).items) byIdB.set(i.id, { id: i.id, html: badge(i.template) });
    const m = mountedModel(its.plan, byIdB);
    assert.deepEqual([m.errors, m.comps[0].slots.map(o => [o.key, o.al ?? 0])], [[], [['startIcon', 0], ['default', 1]]]);
    const js = ICONS + mountedBundle(m, 'DialtoneProduct', ['phone']).js;
    assert.deepEqual(checkMounted({ js, namespace: 'DialtoneProduct', model: m, byId: byIdB, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(js, { window });
    assert.equal(server.renderToStaticMarkup(React.createElement(window.DialtoneProduct.Badge, { startIcon: 'phone' })), '<span class="d-badge"><span class="d-badge__icon-left"><svg class="d-icon d-icon--phone d-icon--size-200" aria-hidden="true"></svg></span><span class="d-badge__label"></span></span>');
  });
  // A docs instance that sets its own id, or points a reference at one (ProgressBar's "Docked to a container's edge":
  // id and aria-labelledby), can't be compared: the renders' ids are renamed. Other passed attributes still count.
  it('leaves out a docs instance that sets an id or refers to one', () => {
    const its = mountedItems([{ component: 'DtBadge', name: 'Badge', tag: 'dt-badge', page: 'badge' }], [{ name: 'DtBadge', api: { props: [], slots: ['default'] } }],
      [{ name: 'badge', examples: [{ heading: 'Id', template: '<dt-badge id="b1">New</dt-badge>' }, { heading: 'Ref', template: '<dt-badge aria-labelledby="t">New</dt-badge>' }, { heading: 'Label', template: '<dt-badge aria-label="New">New</dt-badge>' }] }]);
    assert.deepEqual(its.plan[0].docsSkipped, ['Id: sets its own id, which the renders rename', 'Ref: points aria-labelledby at an id, which the renders rename']);
    assert.deepEqual(its.plan[0].docs.map(d => d.set), [{ 'aria-label': 'New', children: '1' }]);
  });
  // base-button__button is styled only inside another component (a toast's actions), where mount-fit doesn't look.
  const css = '.d-btn{color:red}.d-btn--primary{color:blue}.d-toast .base-button__button{color:green}';
  it('flags markup a mounted Button renders the same, with its icon as start-icon', () => {
    const classData = { mounted: { namespace: 'DialtoneProduct', fit: withInert(mountFitData(bm), css) }, componentBases: ['d-btn'] };
    const found = (body) => checkHtml(`<x-dc><main class="d-text-body--md">${body}</main></x-dc>`, 'a.dc.html', { classData }).filter(f => f.rule === 'mount-fit').map(f => f.message);
    const icon = (n, s = 300) => `<svg class="d-icon d-icon--${n} d-icon--size-${s}" aria-hidden="true"><path d="M0 0"/></svg>`;
    assert.deepEqual(found([
      `<button class="d-btn d-btn--outlined" type="button"><span class="d-btn__icon d-btn__icon--left">${icon('phone')}</span><span class="d-btn__label">Call</span></button>`,
      `<button class="d-btn d-btn--primary d-btn--icon-only" type="button" aria-label="Video"><span class="d-btn__icon d-btn__icon--top">${icon('video')}</span></button>`,
    ].join('')), [
      'the mounted Button renders this: <x-import component-from-global-scope="DialtoneProduct.Button" importance="outlined" start-icon="phone">Call</x-import>, in place of its markup',
      'the mounted Button renders this: <x-import component-from-global-scope="DialtoneProduct.Button" top-icon="video"></x-import>, keeping its aria-label, in place of its markup',
    ]);
    assert.deepEqual(found([
      `<button class="d-btn" type="button"><span class="d-btn__icon d-btn__icon--top">${icon('video')}</span><span class="d-btn__label">Up</span></button>`,
      `<button class="d-btn d-btn--icon-only" type="button"><span class="d-btn__icon d-btn__icon--left">${icon('phone')}</span><span class="d-btn__label">Call</span></button>`,
      `<button class="d-btn" type="button"><span class="d-btn__label">Call</span><span class="d-btn__icon d-btn__icon--left">${icon('phone')}</span></button>`,
      '<button class="d-btn" type="button">Call</button>',
      '<button class="d-btn" type="submit"><span class="d-btn__label">Send</span></button>',
    ].join('')), []);
  });
  // A rewrite only when the x-import renders the same; otherwise the warning says why there's none.
  it('suggests no x-import for a label with markup or a non-breaking space, an icon at another size, or no type', () => {
    const classData = { mounted: { namespace: 'DialtoneProduct', fit: withInert(mountFitData(bm), css) }, componentBases: ['d-btn'] };
    const found = (body) => checkHtml(`<x-dc><main class="d-text-body--md">${body}</main></x-dc>`, 'a.dc.html', { classData }).filter(f => f.rule === 'mount-fit').map(f => f.message);
    const icon = (n, s = 300) => `<svg class="d-icon d-icon--${n} d-icon--size-${s}" aria-hidden="true"><path d="M0 0"/></svg>`;
    const none = (why) => `the mounted Button matches this markup, but there's no x-import to suggest, because ${why}`;
    assert.deepEqual(found([
      '<button class="d-btn d-btn--outlined" type="button"><span class="d-btn__label"><strong>Save</strong> now</span></button>',
      '<button class="d-btn d-btn--outlined" type="button"><span class="d-btn__label">Call&nbsp;</span></button>',
      `<button class="d-btn d-btn--outlined" type="button"><span class="d-btn__icon d-btn__icon--left">${icon('phone', 200)}</span><span class="d-btn__label">Call</span></button>`,
      '<button class="d-btn d-btn--outlined"><span class="d-btn__label">Send</span></button>',
      '<button class="d-btn d-btn--outlined" type="button"><span class="d-btn__label" title="Saves this draft">Save</span></button>',
    ].join('')), [
      none('its label holds markup'),
      none('its label holds a non-breaking space'),
      none('its start-icon is size 200, and the mounted one draws it at 300'),
      none('the mounted one sets type="button", which this markup leaves out'),
      none('its label wrapper carries title, which the x-import doesn\'t keep'),
    ]);
    // A small Button's icons are size 200: the mounted one draws them the same.
    assert.deepEqual(found(`<button class="d-btn d-btn--outlined d-btn--sm" type="button"><span class="d-btn__icon d-btn__icon--left">${icon('phone', 200)}</span><span class="d-btn__label">Call</span></button>`), [
      'the mounted Button renders this: <x-import component-from-global-scope="DialtoneProduct.Button" importance="outlined" size="200" start-icon="phone">Call</x-import>, in place of its markup',
    ]);
  });
});

// A small DtEmptyState, rendered as Dialtone renders one: no default slot, its children in the body slot's <div>, an
// icon slot, and a content block it always draws, with header-text (required) and body-text (its <p> only when set) as
// text; size changes the root and the block's classes. Dialtone refuses it with neither body-text nor a body.
const emptyState = (tpl, x = () => '') => {
  const m = /^<dt-empty-state((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-empty-state>$/.exec(tpl);
  const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(v => [v[1].replace(/^:/, ''), v[2] ?? 'true']));
  let icon = null;
  let body = null;
  m[2].replace(/<template #icon="\{ iconSize \}"><dt-icon-([a-z-]+) :size="iconSize" \/><\/template>/, (v, n) => { icon = n; return ''; })
    .replace(/<template #body>([\s\S]*?)<\/template>/, (v, b) => { body = b; return ''; });
  // Dialtone's refusal, as the renderer records it: the component's own message, as the error and its warning.
  const refusal = 'error: DtEmptyState: You should provide either bodyText or content on body slot.';
  if (!a['body-text'] && !body) return { error: refusal, warnings: [refusal] };
  const sm = a.size === '200';
  const sz = sm ? 'sm' : 'lg';
  return { html: `<div class="d-stack d-empty-state d-empty-state--size-${sz}">${icon ? `<span class="d-empty-state__icon"><svg class="d-icon d-icon--${icon} d-icon--size-800" aria-hidden="true"></svg></span>` : ''}<div class="d-stack d-empty-state__content d-empty-state__content--${sz}"><div class="d-text d-text-headline--${sm ? 'md' : '2xl'}${x(sm, icon)} d-empty-state__header-text">${a['header-text'] ?? ''}</div>${a['body-text'] ? `<p class="d-text d-text-body--${sz} d-empty-state__body-text">${a['body-text']}</p>` : ''}</div>${body ? `<div>${body}</div>` : ''}</div>` };
};
const emptyApi = { name: 'DtEmptyState', api: {
  props: [
    { name: 'size', label: 'size', types: ['string', 'number'], values: ['200', '400'], default: '400' },
    { name: 'headerText', label: 'header-text', types: ['string'], required: true },
    { name: 'bodyText', label: 'body-text', types: ['string'], default: 'null' },
    { name: 'bodyClass', label: 'body-class', types: ['string', 'array', 'object'], default: '' },
  ],
  slots: ['illustration', 'icon', 'body'],
} };
const emptyDocs = [{ name: 'empty-state', examples: [
  { heading: 'Small', template: '<dt-empty-state :size="200" header-text="Nothing here" body-text="No calls yet."><template #body><dt-stack direction="row"><dt-button>Call</dt-button></dt-stack></template><template #icon="{ iconSize }"><dt-icon-box :size="iconSize" /></template></dt-empty-state>' },
  { heading: 'Illustration', template: '<dt-empty-state header-text="Nothing here"><template #illustration><dt-illustration-calls></dt-illustration-calls></template></dt-empty-state>' },
] }];
const EMPTY = { component: 'DtEmptyState', name: 'EmptyState', tag: 'dt-empty-state', page: 'empty-state', children: 'body', text: ['header-text', 'body-text'] };
const EMPTY_ICONS = ICONS.replace('[\'phone\', \'video\']', '[\'phone\', \'video\', \'box\']');
const buildEmpty = (render = emptyState, docs = emptyDocs, config = EMPTY) => {
  const items = mountedItems([config], [emptyApi], docs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...render(i.template) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...render(i.template) });
  return { items, ctx, ids, model: mountedModel(items.plan, ids) };
};

// needs: a text Dialtone's API no longer marks required (DtTab's panel-id) is still set in every render, so a component that
// warns without it still renders bare.
describe('a text a component needs', () => {
  it('is required in the model though the API leaves it optional', () => {
    const { items, model } = buildEmpty(emptyState, emptyDocs, { ...EMPTY, needs: ['body-text'] });
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.deepEqual(model.comps[0].texts.map(t => [t.label, t.required]), [['header-text', true], ['body-text', true]]);
  });
});

describe('children in a named slot, text props and markup a component always draws', () => {
  const { items, ctx, ids, model: em } = buildEmpty();
  const e = em.comps[0];
  const bundle = mountedBundle(em, 'DialtoneProduct', ['phone', 'video', 'box']);
  it('reads the body slot as its children, its text props, and what size changes inside the markup it always draws', () => {
    assert.deepEqual([items.errors, ctx.errors, em.errors], [[], [], []]);
    assert.deepEqual(e.slots.map(o => [o.key, o.k, o.z ?? null]), [['icon', 'i', '800'], ['#fixed', 'f', null], ['default', 'c', null]]);
    assert.deepEqual(e.slots[1].h, [{ t: 'div', c: ['d-stack', 'd-empty-state__content', 'd-empty-state__content--lg'], a: {}, h: [
      { t: 'div', c: ['d-text', 'd-text-headline--2xl', 'd-empty-state__header-text'], a: {}, h: [{ x: 'headerText' }] },
      { t: 'p', c: ['d-text', 'd-text-body--lg', 'd-empty-state__body-text'], a: {}, h: [{ x: 'bodyText' }], o: 'bodyText' },
    ] }]);
    assert.deepEqual(e.texts.map(t => [t.label, t.n, t.required]), [['header-text', 'headerText', true], ['body-text', 'bodyText', false]]);
    assert.deepEqual([e.children, e.slotsLeftOut], ['body', [{ slot: 'illustration', reason: 'holds markup (<dt-illustration-calls…)' }]]);
    assert.deepEqual(e.leftOut, [{ prop: 'body-class', reason: 'lists no values (string, array, object)' }]);
    const size = e.props.find(p => p.name === 'size');
    assert.deepEqual(size.deltas, { 200: { a: ['d-empty-state--size-sm'], r: ['d-empty-state--size-lg'] } });
    // Read where the body text is drawn too (the fullest fill), by each element's place in the block.
    assert.deepEqual(size.e, { 200: {
      0: { a: ['d-empty-state__content--sm'], r: ['d-empty-state__content--lg'] },
      '0.0': { a: ['d-text-headline--md'], r: ['d-text-headline--2xl'] },
      '0.1': { a: ['d-text-body--sm'], r: ['d-text-body--lg'] },
    } });
    // Dialtone refuses neither body text nor a body: those fills are left out, reported.
    assert.deepEqual(e.refused.map(r => r.bits), ['000', '100']);
    assert.deepEqual([e.contexts.map(c => c.mask), e.docs.map(d => d.set), e.docsSkipped], [['111'],
      [{ size: '200', 'header-text': 'Nothing here', 'body-text': 'No calls yet.', children: '1', icon: 'box' }], ['Illustration: fills the illustration slot, which isn\'t a prop']]);
    assert.deepEqual(checkUnions({ model: em, apis: [emptyApi] }), []);
    assert.equal(mountFitData(em).EmptyState, undefined);
    assert.equal(exampleOf(e), '<x-import component-from-global-scope="DialtoneProduct.EmptyState" size="200" header-text="Nothing here" body-text="No calls yet." icon="box">…</x-import>');
  });
  // A docs attribute is decoded before it reaches the example; pasted back into a double-quoted attribute, a quote in it
  // would end the attribute early.
  it('escapes a text value in the example it writes', () => {
    const doc = { ...e.docs[0], set: { ...e.docs[0].set, 'header-text': 'A "big" <one> & more' } };
    assert.match(exampleOf({ ...e, docs: [doc] }), / header-text="A &quot;big&quot; &lt;one&gt; &amp; more"/);
  });
  it('renders every fill, value, context and docs instance as Dialtone does', () => {
    const { errors, checked } = checkMounted({ js: EMPTY_ICONS + bundle.js, namespace: 'DialtoneProduct', model: em, byId: ids, React, server });
    assert.deepEqual(errors, []);
    // The bare one, 5 fills (2 refused), 2 values, 1 context with its 2 values, 1 docs instance.
    assert.equal(checked, 1 + 5 + 2 + 3 + 1);
  });
  it('draws its text props, the body text only when set, and children in the body slot', () => {
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(EMPTY_ICONS + bundle.js, { window });
    const { EmptyState } = window.DialtoneProduct;
    const h = (props, ...kids) => server.renderToStaticMarkup(React.createElement(EmptyState, props, ...kids));
    assert.equal(h({ headerText: 'No calls', size: '200', icon: 'phone' }, React.createElement('button', { className: 'd-btn' }, 'Call')),
      '<div class="d-stack d-empty-state d-empty-state--size-sm"><span class="d-empty-state__icon"><svg class="d-icon d-icon--phone d-icon--size-800" aria-hidden="true"></svg></span><div class="d-stack d-empty-state__content d-empty-state__content--sm"><div class="d-text d-empty-state__header-text d-text-headline--md">No calls</div></div><div><button class="d-btn">Call</button></div></div>');
    assert.equal(h({ headerText: 'No calls', bodyText: 'Try later' }),
      '<div class="d-stack d-empty-state d-empty-state--size-lg"><div class="d-stack d-empty-state__content d-empty-state__content--lg"><div class="d-text d-text-headline--2xl d-empty-state__header-text">No calls</div><p class="d-text d-text-body--lg d-empty-state__body-text">Try later</p></div></div>');
  });
  it('types its text props as strings and documents children as the body slot', () => {
    assert.deepEqual(checkTypes({ dts: bundle.dts, model: em, esbuild, iconNames: ['phone', 'video', 'box'] }), []);
    assert.match(bundle.dts, /headerText\?: string;/);
    assert.match(bundle.dts, /bodyText\?: string;/);
    assert.match(bundle.dts, /What goes in its `body` slot/);
    assert.deepEqual(checkTypes({ dts: bundle.dts.replace('headerText?: string;', 'headerText?: number;'), model: em, esbuild, iconNames: ['phone', 'video', 'box'] }), ['index.d.ts: EmptyStateProps.headerText is number, its text prop takes string']);
  });
  // A refusal is a render Dialtone completed and warned about; a render that failed without a word from Dialtone (a
  // timeout on a busy runner) says nothing about the component, and leaving it out would make the output depend on load.
  it('fails on a fill whose render failed without Dialtone saying why, instead of leaving it out', () => {
    const slow = buildEmpty((t) => {
      const r = emptyState(t);
      return r.error ? { error: 'timed out after 15000 ms', warnings: [] } : r;
    });
    assert.deepEqual(slow.model.errors, ['mounted: DtEmptyState render with slots 000 failed', 'mounted: DtEmptyState render with slots 100 failed']);
    // A warning that isn't the component's own refusal (Vue's, naming it only in its trace) is no refusal either.
    const warned = buildEmpty((t) => {
      const r = emptyState(t);
      const vue = '[Vue warn]: Invalid prop: type check failed for prop "size". at <DtEmptyState size=200 >';
      return r.error ? { error: vue, warnings: [vue] } : r;
    });
    assert.deepEqual(warned.model.errors, ['mounted: DtEmptyState render with slots 000 failed', 'mounted: DtEmptyState render with slots 100 failed']);
    // Nor is one whose render raised an unrelated warning beside the component's own: every warning must be its own.
    const mixed = buildEmpty((t) => {
      const r = emptyState(t);
      return r.error ? { ...r, warnings: [...r.warnings, '[Vue warn]: Extraneous non-props attributes (x) were passed'] } : r;
    });
    assert.deepEqual(mixed.model.errors, ['mounted: DtEmptyState render with slots 000 failed', 'mounted: DtEmptyState render with slots 100 failed']);
  });
  // The docs write a text prop as HTML: the stored text is what it stands for, escaped once in the reference render.
  it('reads a docs text prop as the text it stands for', () => {
    const docs = [{ name: 'empty-state', examples: [{ heading: 'Entity', template: '<dt-empty-state header-text="Sales &amp; Support" body-text="x"></dt-empty-state>' }] }];
    const its = mountedItems([EMPTY], [emptyApi], docs);
    const doc = its.plan[0].docs[0];
    assert.equal(doc.set['header-text'], 'Sales & Support');
    assert.match(its.items.find(i => i.id === doc.id).template, /header-text="Sales &amp; Support"/);
  });
  // The renders collapse whitespace runs (render/clean.mjs), as a page shows text: text written over two lines in a
  // docs instance (DtNotice's "Truncate text") is drawn the same.
  it('compares its text with whitespace runs collapsed, as the renders keep Dialtone\'s', () => {
    const docs = [{ name: 'empty-state', examples: [{ heading: 'Long', template: '<dt-empty-state header-text="Nothing\n    here" body-text="No calls yet."></dt-empty-state>' }] }];
    const long = buildEmpty((t) => { const r = emptyState(t); return r.html ? { html: clean(r.html) } : r; }, docs);
    const b = mountedBundle(long.model, 'DialtoneProduct', ['phone', 'video', 'box']);
    assert.deepEqual(checkMounted({ js: EMPTY_ICONS + b.js, namespace: 'DialtoneProduct', model: long.model, byId: long.ids, React, server }).errors, []);
  });
  it('catches a value that changes the markup it always draws differently beside a slot', () => {
    const odd = buildEmpty((t) => emptyState(t, (sm, icon) => (sm && icon ? ' d-x' : '')));
    assert.deepEqual(odd.model.errors, ['mounted: DtEmptyState size="200" changes its 0.0 element differently with icon, default, bodyText filled']);
  });
});

describe('the x-import rule', () => {
  const mounted = { namespace: 'DialtoneProduct', components: { Stack: { gap: ['0', '200'], wrap: 'boolean' } } };
  const rules = (h) => checkMountedImports(h, 'a.dc.html', mounted).map(f => `${f.rule} ${f.prop ?? ''}`.trim());
  it('passes listed values, holes and Icon, and flags a value, prop, boolean or component it does not know, and inline style', () => {
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" gap="200" wrap="{{ true }}" aria-label="Row"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" gap="{{ g }}"></x-import><x-import component-from-global-scope="DialtoneProduct.Icon" name="phone"></x-import>'), []);
    // The documented className prop, however it's written.
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" class-name="d-fl1 d-wmn-0"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" class="d-h100p"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" className="d-w100p"></x-import>'), []);
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" gap="12px" align="center" wrap="yes" style="width: 2px"></x-import><x-import component-from-global-scope="DialtoneProduct.Toggle"></x-import>'),
      ['mounted-props gap', 'mounted-props align', 'mounted-props wrap', 'mounted-style style', 'mounted-props']);
  });
  // A name an object inherits (constructor) is still an unknown prop, and the check goes on to the next import.
  it('flags a prop named like an inherited object key, and keeps checking', () => {
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" constructor="x"></x-import><x-import component-from-global-scope="DialtoneProduct.toString"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" gap="12px"></x-import>'),
      ['mounted-props constructor', 'mounted-props', 'mounted-props gap']);
  });
  // A part (Card.Header) takes only a class and its children; one the component doesn't have is flagged, and so is a
  // longer path, which the bundle has no component at.
  it('passes a part with a class, and flags a part it doesn\'t have, a longer path or a prop on one', () => {
    const card = { namespace: 'DialtoneProduct', components: { Card: {} }, parts: { Card: ['Header'] } };
    const found = (h) => checkMountedImports(h, 'a.dc.html', card).map(f => f.message);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Card"><x-import component-from-global-scope="DialtoneProduct.Card.Header" class-name="d-p0">Title</x-import></x-import>'), []);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Card.Title"></x-import><x-import component-from-global-scope="DialtoneProduct.Card.Header" size="sm"></x-import><x-import component-from-global-scope="DialtoneProduct.Card.Header.Title"></x-import>'), [
      'DialtoneProduct.Card.Title isn\'t in the bundle: Card has the parts Header',
      'DialtoneProduct.Card.Header has no prop size: a part takes only a class and its children',
      'DialtoneProduct.Card.Header.Title isn\'t in the bundle: Card has the parts Header',
    ]);
  });
  // DtText draws a size only beside a variant (requires: the props one needs).
  it('flags a prop given without the prop it needs', () => {
    const text = { namespace: 'DialtoneProduct', components: { Text: { size: ['300'], variant: ['body-md'] } }, requires: { Text: { size: ['variant'] } } };
    const found = (h) => checkMountedImports(h, 'a.dc.html', text).map(f => f.message);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Text" variant="body-md" size="300"></x-import>'), []);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Text" size="300"></x-import>'), ['size takes effect only beside variant: give DialtoneProduct.Text a variant too']);
    // A prop with values written bare (variant, with no ="…") has no value: it's an error, and gives size no variant.
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Text" variant size="300"></x-import>'), [
      'variant needs a value: one of DialtoneProduct.Text\'s values (body-md)',
      'size takes effect only beside variant: give DialtoneProduct.Text a variant too',
    ]);
  });
  it('takes an icon slot prop at an icon name only, and a text slot prop at any text', () => {
    const withSlots = { ...mounted, components: { Button: { 'start-icon': 'icon', subtitle: 'string' } }, icons: ['phone'] };
    const found = (h) => checkMountedImports(h, 'a.dc.html', withSlots).map(f => f.message);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Button" start-icon="phone" subtitle="Any words">Call</x-import>'), []);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Button" start-icon="Phone">Call</x-import>'), ['start-icon="Phone" isn\'t one of Dialtone\'s icon names (components/Icon/README.md lists them)']);
  });
  // Only a boolean prop means something written bare; any other prop with no ="…" has no value.
  it('flags a number, icon or text prop written bare', () => {
    const props = { ...mounted, components: { Button: { 'start-icon': 'icon', subtitle: 'string', 'max-lines': 'number', loading: 'boolean' } }, icons: ['phone'] };
    const found = (h) => checkMountedImports(h, 'a.dc.html', props).map(f => f.message);
    assert.deepEqual(found('<x-import component-from-global-scope="DialtoneProduct.Button" start-icon subtitle max-lines loading>Call</x-import>'), [
      'start-icon needs a value: one of Dialtone\'s icon names (components/Icon/README.md lists them)',
      'subtitle needs a value: its text',
      'max-lines needs a value: a whole number, 1 or more',
    ]);
  });
});

describe('the mount-fit rule', () => {
  const fit = mountFitData(model);
  const classData = { mounted: { namespace: 'DialtoneProduct', fit }, componentBases: ['d-card'] };
  const found = (body, file = 'a.dc.html') => checkHtml(`<x-dc><main class="d-text-body--md">${body}</main></x-dc>`, file, { classData }).filter(f => f.rule === 'mount-fit').map(f => f.message);
  it('reads back the class or tag each value adds, and a number prop with its style variable', () => {
    assert.deepEqual(fit, {
      Stack: { base: 'd-stack', tag: 'div', defaults: ['d-stack--justify-start'], classes: { 'd-stack--row': ['direction', 'row'], 'd-stack--justify-end': ['justify', 'end'], 'd-stack--wrap': ['wrap', '{{ true }}'] }, tags: { ul: ['as', 'ul'] }, numbers: {}, drops: { 'd-stack--justify-end': ['d-stack--justify-start'] }, absent: {} },
      Text: { base: 'd-text', tag: 'span', defaults: [], classes: {}, tags: {}, numbers: { 'd-text--line-clamp': ['max-lines', '--dt-text-line-clamp'] }, drops: {}, absent: {} },
    });
    // A value read beside another (Text's size with a variant) can drop that other's class: not read back. Two values
    // with one class: the first.
    const pair = mountFitData({ comps: [{ name: 'T', root: { tag: 'span', classes: ['t'], attrs: {} }, props: [
      { label: 'size', kind: 'enum', values: ['1'], deltas: { 1: { a: ['t--fs-1'], r: ['t--body'] } } },
      { label: 'justify', kind: 'enum', values: ['space-around', 'around'], deltas: { 'space-around': { a: ['t--around'] }, around: { a: ['t--around'] } } },
    ] }] });
    assert.deepEqual(pair.T.classes, { 't--around': ['justify', 'space-around'] });
  });
  it('flags markup whose classes, tag, attributes and style are all props, in a canvas file only', () => {
    assert.deepEqual(found('<ul class="d-stack d-stack--justify-start d-stack--row d-stack--wrap" id="a"><li>x</li></ul><span class="d-text d-text--line-clamp" style="--dt-text-line-clamp: 4;">x</span>'), [
      'the mounted Stack renders this: <x-import component-from-global-scope="DialtoneProduct.Stack" as="ul" direction="row" wrap="{{ true }}">, keeping its id, with its children inside',
      'the mounted Text renders this: <x-import component-from-global-scope="DialtoneProduct.Text" max-lines="4">, with its children inside',
    ]);
    assert.deepEqual(found('<div class="d-stack d-stack--row">x</div>', 'a.html'), []);
    assert.deepEqual(checkHtml('<x-dc><div class="d-stack d-stack--row">the artboard root</div></x-dc>', 'a.dc.html', { classData }).filter(f => f.rule === 'mount-fit'), []);
  });
  // A value that drops a default: markup without that default is that value (a clear Button has no d-btn--primary), and
  // markup carrying a default a taken value drops isn't what the mounted one renders.
  it('reads a missing default as the value that drops it, and leaves a default beside the value that drops it', () => {
    const b = mountFitData({ comps: [{ name: 'B', root: { tag: 'div', classes: ['b', 'b--primary'], attrs: {} }, props: [
      { label: 'importance', kind: 'enum', values: ['primary', 'clear', 'outlined'], deltas: { clear: { r: ['b--primary'] }, outlined: { a: ['b--outlined'], r: ['b--primary'] } } },
    ] }] });
    const fitB = (body) => checkHtml(`<x-dc><main class="d-text-body--md">${body}</main></x-dc>`, 'a.dc.html', { classData: { mounted: { namespace: 'NS', fit: b } } })
      .filter(f => f.rule === 'mount-fit').map(f => f.message.replace(/^the mounted B renders this: <x-import component-from-global-scope="NS.B"/, '').replace(/>, with its children inside$/, ''));
    assert.deepEqual(fitB('<div class="b">clear</div><div class="b b--outlined">outlined</div><div class="b b--primary">primary</div>'), [' importance="clear"', ' importance="outlined"', '']);
    assert.deepEqual(fitB('<div class="b b--primary b--outlined">both</div>'), []);
    assert.deepEqual(found('<div class="d-stack d-stack--justify-start d-stack--justify-end">a default beside the value that drops it</div>'), []);
  });
  // A value read beside another prop (Text's size, beside a variant) isn't read back.
  it('doesn\'t read back a value Dialtone renders only beside another prop', () => {
    const t = mountFitData({ comps: [{ name: 'T', root: { tag: 'span', classes: ['t'], attrs: {} }, props: [
      { label: 'variant', kind: 'enum', values: ['body'], deltas: { body: { a: ['t--body'] } } },
      { label: 'size', kind: 'enum', ctx: { variant: 'body' }, values: ['3'], deltas: { 3: { a: ['t--fs-3'] } } },
    ] }] });
    assert.deepEqual(t.T.classes, { 't--body': ['variant', 'body'] });
  });
  it('leaves markup a mounted one can\'t render the same', () => {
    assert.deepEqual(found([
      '<div class="d-stack d-stack--row d-w100p">a utility</div>',
      '<div class="d-stack" style="padding: 0">a style</div>',
      '<section class="d-stack">a tag as doesn\'t list</section>',
      '<div class="d-card"><div class="d-stack d-stack--row">in a component</div></div>',
      '<div class="d-stack d-stack--justify-end d-stack--row d-text">two bases</div>',
      '<div class="d-stack d-stack--justify-end d-stack--row d-stack--justify-end">one prop twice</div>',
      '<span class="d-text d-text--line-clamp">a clamp with no count</span>',
      '<span class="d-text d-text--line-clamp" style="--dt-text-line-clamp: 0">a count under 1</span>',
      '<div class="d-stack d-stack--row" tabindex="0">an attribute it doesn\'t pass</div>',
      '<div class="d-stack constructor">a class named like an inherited object key</div>',
    ].join('')), []);
  });
});

// A default the markup leaves out is fine when it renders nothing different: Stack's gap-0 and justify-start set what
// .d-stack already sets (unless the Stack is reversed, where start and flex-start differ), and Box's default border
// color shows only beside a border width.
describe('the mount-fit rule and the defaults the markup leaves out', () => {
  const fit = {
    Stack: {
      base: 'd-stack', tag: 'div', defaults: ['d-stack--gap-0', 'd-stack--justify-start'],
      classes: { 'd-stack--row': ['direction', 'row'], 'd-stack--row-reverse': ['direction', 'row-reverse'] },
      tags: {}, numbers: {}, drops: {}, absent: {}, inert: [],
    },
    Box: {
      base: 'd-box', tag: 'div', defaults: ['d-box--bc-default'],
      classes: {
        'd-box--bw-100': ['border-width', '100'],
        'd-box--bwbs-100': ['border-width-block-start', '100'],
        'd-box--bwi-100': ['border-width-inline', '100'],
        'd-box--p-200': ['padding', '200'],
      },
      tags: {}, numbers: {}, drops: {}, absent: {}, inert: [],
    },
  };
  const stack = {
    base: { gap: '0', 'flex-direction': 'column', 'align-items': 'initial', 'justify-content': 'initial' },
    classes: {
      'd-stack--row': { 'flex-direction': 'row', 'align-items': 'center' },
      'd-stack--row-reverse': { 'flex-direction': 'row-reverse', 'align-items': 'center' },
      'd-stack--gap-0': { gap: 'var(--dt-spacing-0)' },
      'd-stack--justify-start': { 'justify-content': 'start' },
    },
  };
  const fold = { 'd-stack': { gap: [{ class: 'd-stack--gap-0', token: '--dt-spacing-0', px: 0 }] } };
  const classData = { mounted: { namespace: 'NS', fit }, stack, fold };
  const found = (body) => checkHtml(`<x-dc><main class="d-text-body--md">${body}</main></x-dc>`, 'a.dc.html', { classData }).filter(f => f.rule === 'mount-fit').map(f => f.message);
  const none = (name, why) => `the mounted ${name} matches this markup, but there's no x-import to suggest, because ${why}`;
  it('keeps the rewrite for a plain row and a Box without a border width', () => {
    assert.deepEqual(found('<div class="d-stack d-stack--row">a row</div><div class="d-box d-box--p-200">padded</div>'), [
      'the mounted Stack renders this: <x-import component-from-global-scope="NS.Stack" direction="row">, with its children inside',
      'the mounted Box renders this: <x-import component-from-global-scope="NS.Box" padding="200">, with its children inside',
    ]);
  });
  it('suggests no x-import when a default the markup leaves out would show', () => {
    assert.deepEqual(found('<div class="d-stack d-stack--row-reverse">reversed</div><div class="d-box d-box--bw-100">bordered</div>'), [
      none('Stack', 'the mounted one adds d-stack--justify-start, which this markup leaves out'),
      none('Box', 'the mounted one adds d-box--bc-default, which this markup leaves out'),
    ]);
    // A side or axis width shows the default border color too.
    assert.deepEqual(found('<div class="d-box d-box--bwbs-100">top</div><div class="d-box d-box--bwi-100">sides</div>'), [
      none('Box', 'the mounted one adds d-box--bc-default, which this markup leaves out'),
      none('Box', 'the mounted one adds d-box--bc-default, which this markup leaves out'),
    ]);
  });
});

// A small checkbox-like component (DtCheckbox's shape): markup it always draws (the input's wrapper, the messages) with
// its children in a label between them and an icon slot inside the input's wrapper; checked and size change elements
// inside that markup.
// bare: the children straight in, with no wrapper of their own; mark: with nothing filled, the messages get a class;
// extra: with nothing filled, a hint element appears; required: Dialtone refuses it without children (a label);
// tagged: the icon's wrapper drawn empty without one, and with one the input beside it gets a class (DtInput's
// d-input-icon--left); toned: size sm also changes the label's own wrapper (DtRadio's label at disabled).
// failAs: what a refused render records instead of Dialtone's warning (a timeout, or a warning from Vue itself).
const check = (tpl, {
  bare = false, mark = false, extra = false, required = false, tagged = false, toned = false, titled = false,
  iconNeedsLabel = false, failAs = null,
} = {}) => {
  const m = /^<dt-check((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-check>$/.exec(tpl);
  const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(v => [v[1].replace(/^:/, ''), v[2] ?? 'true']));
  let icon = null;
  const kids = m[2].replace(/<template #icon="\{ iconSize \}"><dt-icon-([a-z-]+) :size="iconSize" \/><\/template>/, (v, n) => { icon = n; return ''; }).trim();
  const sz = a.size === 'sm' ? 'sm' : 'md';
  // A refusal as the renderer records it: Dialtone's warning, which is also the error.
  const refuse = (w) => (failAs === 'timeout' ? { error: 'timed out after 15000 ms', warnings: [] }
    : failAs === 'vue' ? { error: '[Vue warn]: Invalid prop: type check failed', warnings: ['[Vue warn]: Invalid prop: type check failed'] }
      : { error: w, warnings: [w] });
  if (required && !kids) return refuse('error: [Dialtone] A label is required.');
  if (iconNeedsLabel && icon && !kids) return refuse('error: [Dialtone] An icon needs a label.');
  return { html: `<label class="d-ck-group d-ck-group--${sz}"><div class="d-ck__input d-ck__input--${sz}"><input type="checkbox" class="d-ck${tagged && icon ? ' d-ck--icon' : ''}"${a.checked === 'true' ? ' checked=""' : ''}>${icon ? `<span class="d-ck__icon"><svg class="d-icon d-icon--${icon} d-icon--size-200" aria-hidden="true"></svg></span>` : tagged ? '<span class="d-ck__icon"></span>' : ''}</div>${kids ? (bare ? kids : `<div class="d-ck__label${toned && sz === 'sm' ? ' d-ck__label--sm' : ''}">${kids}</div>`) : ''}<div class="d-ck__messages${mark && !icon && !kids ? ' d-ck__messages--empty' : ''}${titled && kids ? ' d-ck__messages--titled' : ''}"></div>${extra && !icon && !kids ? '<span class="d-ck__hint"></span>' : ''}</label>` };
};
const buildCheck = (opts) => {
  const items = mountedItems([CHECK], [checkApi], checkDocs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...check(i.template, opts) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...check(i.template, opts) });
  return { items, ctx, ids, model: mountedModel(items.plan, ids) };
};
const checkApi = { name: 'DtCheck', api: {
  props: [
    { name: 'checked', label: 'checked', types: ['boolean'], default: 'false' },
    { name: 'size', label: 'size', types: ['string'], values: ['sm', 'md'], default: 'md' },
  ],
  slots: ['icon', 'default'],
} };
const checkDocs = [{ name: 'check', examples: [
  { heading: 'Checked', template: '<dt-check :checked="true" size="sm"><template #icon="{ iconSize }"><dt-icon-phone :size="iconSize" /></template>Label</dt-check>' },
] }];
const CHECK = { component: 'DtCheck', name: 'Check', tag: 'dt-check', page: 'check' };

describe('slots and children inside markup a component always draws', () => {
  const items = mountedItems([CHECK], [checkApi], checkDocs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...check(i.template) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...check(i.template) });
  const m = mountedModel(items.plan, ids);
  const c = m.comps[0];
  it('reads the slots where they sit in that markup, and what each value changes inside it', () => {
    assert.deepEqual([items.errors, ctx.errors, m.errors], [[], [], []]);
    const f = c.slots.find(o => o.k === 'f');
    assert.deepEqual(f.h, [
      { t: 'div', c: ['d-ck__input', 'd-ck__input--md'], a: {}, h: [{ t: 'input', c: ['d-ck'], a: { type: 'checkbox' }, h: [] }, { s: 'icon' }] },
      { s: 'default' },
      { t: 'div', c: ['d-ck__messages'], a: {}, h: [] },
    ]);
    assert.deepEqual(c.slots.filter(o => o.k !== 'f').map(o => [o.key, o.k, o.in ?? 0]), [['icon', 'i', 1], ['default', 'c', 1]]);
    assert.deepEqual(c.props.find(p => p.name === 'checked').e, { true: { '0.0': { s: { checked: '' } } } });
    assert.deepEqual(c.props.find(p => p.name === 'size').e, { sm: { 0: { a: ['d-ck__input--sm'], r: ['d-ck__input--md'] } } });
  });
  it('renders every fill, value and docs instance as Dialtone does', () => {
    const bundle = mountedBundle(m, 'DialtoneProduct', ['phone', 'video']);
    const { errors } = checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model: m, byId: ids, React, server });
    assert.deepEqual(errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(ICONS + bundle.js, { window });
    assert.equal(server.renderToStaticMarkup(React.createElement(window.DialtoneProduct.Check, { checked: true }, 'Label')),
      '<label class="d-ck-group d-ck-group--md"><div class="d-ck__input d-ck__input--md"><input class="d-ck" type="checkbox" checked=""/></div><div class="d-ck__label">Label</div><div class="d-ck__messages"></div></label>');
  });
  // Each prop's default as a standard @default tag too, for a properties panel that reads one (DtToast's show-close is
  // on unless set off), a string quoted as its union writes it.
  it('writes each prop\'s default as a @default tag', () => {
    const dts = mountedBundle(m, 'DialtoneProduct', ['phone', 'video']).dts;
    assert.match(dts, /\/\*\* DtCheck `checked`\. Default `false`\. @default false \*\/\n {2}checked\?: boolean;/);
    assert.match(dts, /\/\*\* DtCheck `size`\. Default `md`\. @default 'md' \*\/\n {2}size\?: 'sm' \| 'md';/);
  });
  // A field's checked (and value) are where it starts, so a canvas can tick it; when the prop changes on the canvas
  // (the properties panel), the field follows at once, not only after a reload.
  it('follows a field\'s checked prop when it changes on a canvas', () => {
    // React 18.3.1 and its client renderer, both in a DOM of their own (the browser builds of the react-18 and
    // react-dom-18 aliases): the bundle mounts into a page as on a canvas.
    const { JSDOM } = req('jsdom');
    const dom = new JSDOM('<!doctype html><div id="r"></div>', { runScripts: 'outside-only' });
    const umd = (pkg, file) => fs.readFileSync(path.join(path.dirname(req.resolve(`${pkg}/package.json`)), 'umd', file), 'utf8');
    dom.window.eval(umd('react-18', 'react.development.js'));
    dom.window.eval(umd('react-dom-18', 'react-dom.development.js'));
    dom.window.IS_REACT_ACT_ENVIRONMENT = true;
    const { React: R, ReactDOM } = dom.window;
    const w = { React: R, console: { warn: () => {} } };
    req('node:vm').runInNewContext(ICONS + mountedBundle(m, 'DialtoneProduct', ['phone', 'video']).js, { window: w });
    const root = ReactDOM.createRoot(dom.window.document.getElementById('r'));
    const draw = (checked) => R.act(() => root.render(R.createElement(w.DialtoneProduct.Check, { checked }, 'Label')));
    const box = () => dom.window.document.querySelector('input');
    draw(true);
    assert.equal(box().checked, true);
    draw(false);
    assert.equal(box().checked, false);
    R.act(() => root.unmount());
    dom.window.close();
  });
  // Children straight in, several nodes with no wrapper: one hole stands for all of them.
  it('takes children drawn straight into that markup as one hole', () => {
    const { model, ids: bids } = buildCheck({ bare: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(model.comps[0].slots.find(o => o.k === 'f').h.map(n => (n.s ?? n.c?.[0])), ['d-ck__input', 'default', 'd-ck__messages']);
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // A fill that changes classes in the markup around its slots (DtNotice's icon with a title): kept by place, and drawn.
  it('keeps what a fill changes in the markup around its slots', () => {
    const { model, ids: bids } = buildCheck({ mark: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(model.comps[0].masks['00'].e, { 2: { a: ['d-ck__messages--empty'] } });
    // Its own state, so each value is rendered and checked there too.
    assert.notEqual(model.comps[0].masks['00'].state, model.comps[0].masks['01'].state);
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // Children whose fill also changes a sibling of the same tag (DtItemLayout's title and its subtitle's --with-title):
  // the run is the one node whose removal leaves the rest the same in shape, and the sibling's change is the fill's.
  it('finds children whose fill also changes a sibling of the same tag', () => {
    const { model, ids: bids } = buildCheck({ titled: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(model.comps[0].masks['10'].e, { 2: { r: ['d-ck__messages--titled'] } });
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // A number Dialtone clamps and marks at its ends (DtProgressBar's value: --complete at 100) is offered as steps, each
  // a listed value rendered and checked as Dialtone draws it, bound as the number it is.
  it('offers a number as steps', () => {
    const api = { ...checkApi, api: { ...checkApi.api, props: [...checkApi.api.props, { name: 'value', label: 'value', types: ['number'], default: '0' }] } };
    const its = mountedItems([{ ...CHECK, steps: { value: ['0', '50', '100'] } }], [api], checkDocs);
    assert.deepEqual(its.errors, []);
    const p = its.plan[0].props.find(x => x.label === 'value');
    assert.deepEqual([p.kind, p.bound, p.values.map(v => v.value)], ['enum', true, ['0', '50', '100']]);
    assert.deepEqual(mountedItems([{ ...CHECK, steps: { size: ['sm'] } }], [checkApi], checkDocs).errors, ['mounted: DtCheck has no prop size without values to step']);
  });
  // One value left out with its reason (DtSplitButton's start-icon-position="top", which changes the start button
  // differently with each fill), the prop's other values kept; a value the API doesn't list is an error.
  it('leaves out one value of a prop', () => {
    const its = mountedItems([{ ...CHECK, leave: { 'size="sm"': 'why' } }], [checkApi], checkDocs);
    assert.deepEqual(its.errors, []);
    assert.deepEqual(its.plan[0].props.find(p => p.label === 'size').values.map(v => v.value), ['md']);
    assert.deepEqual(its.plan[0].leftOut.filter(l => l.prop === 'size'), [{ prop: 'size', value: 'sm', reason: 'why' }]);
    assert.deepEqual(mountedItems([{ ...CHECK, leave: { 'size="xl"': 'why' } }], [checkApi], checkDocs).errors, ['mounted: DtCheck has no prop size with the value xl to leave out']);
  });
  // Dialtone refuses the fullest fill without a slot, but not every fill (DtSplitButton: a start icon without a label,
  // not an empty start button): the slot keeps its wrapper, read from a pair of fills that both render.
  it('reads a slot from fills that render when Dialtone refuses only some fills without it', () => {
    const { model, ids: bids } = buildCheck({ iconNeedsLabel: true });
    assert.deepEqual(model.errors, []);
    const kids = model.comps[0].slots.find(o => o.key === 'default');
    assert.deepEqual(kids.w.map(w => w.c.join(' ')), ['d-ck__label']);
    assert.deepEqual(model.comps[0].refused.map(r => r.bits), ['10']);
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // One icon drawn in place of another of the same shape (DtSplitButton's end icon in place of its chevron): the icon
  // is the node replaced, known by its name.
  it('finds an icon drawn in place of another', () => {
    const svg = (n) => `<svg class="d-icon d-icon--${n} d-icon--size-200"><path d="M0"></path></svg>`;
    const rep = replaced(parseNodes(`<button><span class="w">${svg('chevron-down')}</span></button>`), parseNodes(`<button><span class="w">${svg('more-vertical')}</span></button>`));
    assert.deepEqual([rep?.from.attrs.class, rep?.to.attrs.class], ['d-icon d-icon--chevron-down d-icon--size-200', 'd-icon d-icon--more-vertical d-icon--size-200']);
  });
  // Two wrappers of one shape (a start and an end icon's), the second one added: compared in full first, so the shape
  // fallback can't take the first one for it.
  it('compares in full before it compares by shape', () => {
    const run = insertedRun(parseNodes('<span class="s"><svg class="d-icon--a"></svg></span><span class="e"><svg class="d-icon--b"></svg></span>'), parseNodes('<span class="s"><svg class="d-icon--a"></svg></span>'));
    assert.deepEqual(run.map(n => n.attrs.class), ['e']);
  });
  // A fill that also changes an element beside its slot (DtInput's icon and its input): the slot found all the same.
  it('finds a slot whose fill also changes the markup beside it', () => {
    const { model, ids: bids } = buildCheck({ tagged: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(model.comps[0].masks['01'].e, { '0.0': { r: ['d-ck--icon'] } });
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // A value that changes a slot's own wrapper, its content the same: kept for that wrapper (@<slot>.<its place>).
  it('keeps what a value changes on a slot\'s wrapper', () => {
    const { model, ids: bids } = buildCheck({ toned: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(model.comps[0].props.find(p => p.name === 'size').e, { sm: { 0: { a: ['d-ck__input--sm'], r: ['d-ck__input--md'] }, '@default.0': { a: ['d-ck__label--sm'] } } });
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // A fill that draws other elements around its slots isn't drawn the same: an error, not a mount.
  it('stops on a fill that draws other markup around its slots', () => {
    const { model } = buildCheck({ extra: true });
    assert.match(model.errors.join('\n'), /mounted: DtCheck with nothing filled draws the markup around its slots differently/);
  });
  // Dialtone refuses it without children (DtCheckbox without a label): they're always there, so their wrapper is part
  // of the markup around them, and the fills without them are refused.
  it('takes a slot Dialtone never draws without as its content alone', () => {
    const { model, ids: bids } = buildCheck({ required: true });
    assert.deepEqual(model.errors, []);
    const c = model.comps[0];
    assert.deepEqual(c.slots.find(o => o.key === 'default').w, []);
    assert.deepEqual(c.slots.find(o => o.k === 'f').h[1], { t: 'div', c: ['d-ck__label'], a: {}, h: [{ s: 'default' }] });
    assert.deepEqual(c.refused.map(r => r.bits).sort(), ['00', '10']);
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video']);
    assert.deepEqual(checkMounted({ js: ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: bids, React, server }).errors, []);
  });
  // A refusal is a render Dialtone completed and warned about, here as in the flat model: a timeout, or a failure only
  // Vue warned about, fails the build instead of being left out (the output can't depend on how busy the runner was).
  it('fails on a fill whose render failed without Dialtone saying why, instead of taking it as refused', () => {
    for (const failAs of ['timeout', 'vue']) {
      const without = buildCheck({ required: true, failAs }).model;
      assert.deepEqual(without.comps[0]?.refused ?? [], [], failAs);
      assert.match(without.errors.join('\n'), /mounted: DtCheck render (with slots \d+|without its default slot) failed/, failAs);
      const some = buildCheck({ iconNeedsLabel: true, failAs }).model;
      assert.deepEqual(some.comps[0]?.refused ?? [], [], failAs);
      assert.match(some.errors.join('\n'), /mounted: DtCheck render (with slots \d+|without its default slot) failed/, failAs);
    }
  });
});

// A small DtNotice: its children in a content block between an icon and a close button it always draws; kind changes
// the root's class and which icon it draws (another svg, with other paths, at another size), and busy draws a spinner
// in its place.
const NOTICE_ICONS = `window.NS = { iconNames: ['bell', 'info'], Icon: function (p) { var R = window.React; return R.createElement.apply(R, ['svg', { className: 'd-icon d-icon--' + p.name + ' d-icon--size-' + p.size, 'aria-hidden': 'true' }].concat(p.name === 'info' ? [R.createElement('path', { d: 'i' }), R.createElement('circle', { r: '1' })] : [R.createElement('path', { d: 'b' })])); } };`;
const notice = (tpl) => {
  const m = /^<dt-nt((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-nt>$/.exec(tpl);
  const info = /kind="info"/.test(m[1]);
  const icon = /kind="busy"/.test(m[1]) ? '<span class="d-nt__spin"></span>' : info ? '<svg class="d-icon d-icon--info d-icon--size-500" aria-hidden="true"><path d="i"></path><circle r="1"></circle></svg>' : '<svg class="d-icon d-icon--bell d-icon--size-400" aria-hidden="true"><path d="b"></path></svg>';
  return { html: `<aside class="d-nt${info ? ' d-nt--info' : ''}"><div class="d-nt__icon">${icon}</div><div class="d-nt__content">${m[2]}</div><button class="d-nt__close"></button></aside>` };
};
const noticeApi = { name: 'DtNt', api: { props: [{ name: 'kind', label: 'kind', types: ['string'], values: ['base', 'info', 'busy'], default: 'base' }], slots: ['default'] } };

describe('icons in markup a component always draws', () => {
  // Drawn by the bundle's Icon by name and size, so a value that swaps the icon (DtNotice's kind) is a change of name.
  it('reads an icon there as its name and size, and a value that swaps it as the new name', () => {
    const items = mountedItems([{ component: 'DtNt', name: 'Nt', tag: 'dt-nt', page: 'nt' }], [noticeApi], []);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...notice(i.template) }]));
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, { id: i.id, ...notice(i.template) });
    const model = mountedModel(items.plan, ids);
    assert.deepEqual(model.errors, []);
    const c = model.comps[0];
    assert.deepEqual(c.slots.find(o => o.k === 'f').h[0], { t: 'div', c: ['d-nt__icon'], a: {}, h: [{ i: 'bell', z: '400' }] });
    const kind = c.props.find(p => p.name === 'kind');
    assert.deepEqual([kind.deltas, kind.e], [{ info: { a: ['d-nt--info'] } }, { info: { '0.0': { i: 'info', z: '500' } } }]);
    assert.deepEqual(c.leftOut, [{ prop: 'kind', value: 'busy', reason: 'changes what is inside the root' }]);
    const bundle = mountedBundle(model, 'NS', ['bell', 'info']);
    assert.deepEqual(checkMounted({ js: NOTICE_ICONS + bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
  });
});

// A small DtCard: a header and a footer drawn only when filled, and a content block always drawn, holding a title
// (an optional text prop) before what fills it, in a body drawn only when filled. leaky: a footer also adds a class to the root; boxed: all three inside
// one more element (DtBanner's dialog); trailing: a rule after them; deep: the title inside one more element (DtInput's
// description).
const card = (tpl, { leaky = false, boxed = false, trailing = false, deep = false } = {}) => {
  const m = /^<dt-cd((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-cd>$/.exec(tpl);
  const slot = (n) => new RegExp(`<template #${n}>([\\s\\S]*?)</template>`).exec(m[2])?.[1];
  const [h, c, f] = ['header', 'content', 'footer'].map(slot);
  const title = /title="([^"]*)"/.exec(m[1])?.[1];
  const blocks = `${h ? `<div class="d-cd__header">${h}</div>` : ''}<div class="d-cd__content">${title ? (deep ? `<div class="d-cd__head"><p>${title}</p></div>` : `<p class="d-cd__title">${title}</p>`) : ''}${c ? `<div class="d-cd__body">${c}</div>` : ''}</div>${f ? `<div class="d-cd__footer">${f}</div>` : ''}${trailing ? '<hr class="d-cd__rule">' : ''}`;
  return { html: `<div class="d-cd${leaky && f ? ' d-cd--footed' : ''}">${boxed ? `<div class="d-cd__box">${blocks}</div>` : blocks}</div>` };
};
const cardApi = { name: 'DtCd', api: { props: [{ name: 'title', label: 'title', types: ['string'], default: 'null' }], slots: ['header', 'content', 'footer'] } };
const CARD = { component: 'DtCd', name: 'Cd', tag: 'dt-cd', page: 'cd', text: ['title'], parts: { header: 'Header', content: 'Content', footer: 'Footer' } };
const buildCard = (opts) => {
  const items = mountedItems([CARD], [cardApi], [{ name: 'cd', examples: [{ heading: 'Header', template: '<dt-cd><template #header>Hi</template></dt-cd>' }] }]);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...card(i.template, opts) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...card(i.template, opts) });
  return { items, ids, model: mountedModel(items.plan, ids) };
};

describe('parts', () => {
  // Each part draws its block where it's placed (Card.Header inside Card), with what fills it inside; a block the
  // component draws holding more than the part's own content (the title) is drawn from the component's props.
  it('draws each part\'s block where it is placed, with the component\'s props inside it', () => {
    const { model, ids } = buildCard();
    assert.deepEqual(model.errors, []);
    const c = model.comps[0];
    assert.deepEqual(c.slots.find(o => o.k === 'f').h, [{ s: 'header' }, { t: 'div', c: ['d-cd__content'], a: {}, h: [{ t: 'p', c: ['d-cd__title'], a: {}, h: [{ x: 'title' }], o: 'title' }, { s: 'content' }] }, { s: 'footer' }]);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const { Cd } = window.NS;
    const e = React.createElement;
    assert.equal(server.renderToStaticMarkup(e(Cd, { title: 'T', className: 'd-w100p' }, e(Cd.Header, null, 'H'), e(Cd.Content, { className: 'd-p8' }, 'C'), e(Cd.Footer, { className: 'd-p0' }, 'F'))),
      '<div class="d-cd d-w100p"><div class="d-cd__header">H</div><div class="d-cd__content d-p8"><p class="d-cd__title">T</p><div class="d-cd__body">C</div></div><div class="d-cd__footer d-p0">F</div></div>');
    assert.deepEqual(c.docsSkipped, ['Header: fills its header part']);
    assert.deepEqual(checkTypes({ dts: bundle.dts, model, esbuild }), []);
    assert.deepEqual(checkTypes({ dts: bundle.dts.replace('function Footer', 'function Foot'), model, esbuild }), ['index.d.ts: no part Cd.Footer']);
    const cdNamespace = /namespace Cd \{\n {2}\/\*\* DtCd's `header` slot[^\n]*\*\/\n {2}function Header /;
    assert.match(bundle.dts, new RegExp(`export declare ${cdNamespace.source}\\(props: CdPartProps\\): any;`));
    assert.equal(exampleOf(c, 'NS'), '<x-import component-from-global-scope="NS.Cd"><x-import component-from-global-scope="NS.Cd.Header">…</x-import><x-import component-from-global-scope="NS.Cd.Content">…</x-import><x-import component-from-global-scope="NS.Cd.Footer">…</x-import></x-import>');
    // A boolean as the canvas takes it, and text written over two lines on one (DtNotice's "Truncate text").
    const wide = { ...c, props: [{ name: 'wide', label: 'wide', kind: 'boolean', values: ['true', 'false'] }], docs: [{ heading: 'W', set: { wide: 'true', title: 'Two\n    lines' } }] };
    assert.equal(exampleOf(wide, 'NS'), '<x-import component-from-global-scope="NS.Cd" wide="{{ true }}" title="Two lines"><x-import component-from-global-scope="NS.Cd.Header">…</x-import><x-import component-from-global-scope="NS.Cd.Content">…</x-import><x-import component-from-global-scope="NS.Cd.Footer">…</x-import></x-import>');
  });
  // The blocks inside an element the component draws around them all (DtBanner's dialog): the parts go in there.
  it('draws the parts inside the element that holds their blocks', () => {
    const { model, ids } = buildCard({ boxed: true });
    assert.deepEqual([model.errors, model.comps[0].pc], [[], '0']);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
  });
  // An element drawn only with an optional text prop, which it holds inside another element.
  it('draws an element that holds only an optional text prop, at any depth, only with it', () => {
    const { model, ids } = buildCard({ deep: true });
    assert.deepEqual(model.errors, []);
    assert.deepEqual(checkMounted({ js: mountedBundle(model, 'NS').js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
  });
  // A block Dialtone draws with its slot empty (DtCard's content) is drawn without its part too, in its place.
  it('draws a block Dialtone always draws when its part isn\'t placed', () => {
    const { model } = buildCard();
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(mountedBundle(model, 'NS').js, { window });
    const { Cd } = window.NS;
    const e = React.createElement;
    assert.equal(server.renderToStaticMarkup(e(Cd, {})), '<div class="d-cd"><div class="d-cd__content"></div></div>');
    assert.equal(server.renderToStaticMarkup(e(Cd, { title: 'T' }, e(Cd.Header, null, 'H'), e(Cd.Footer, null, 'F'))),
      '<div class="d-cd"><div class="d-cd__header">H</div><div class="d-cd__content"><p class="d-cd__title">T</p></div><div class="d-cd__footer">F</div></div>');
  });
  // DtNotice: its message and its actions (the close button) always drawn; children with no Message part are its
  // message, as in Dialtone.
  it('draws children with no part as the default part, and the other blocks Dialtone always draws', () => {
    const ntc = (tpl) => {
      const m = /^<dt-ntc>([\s\S]*)<\/dt-ntc>$/.exec(tpl);
      const action = /<template #action>([\s\S]*?)<\/template>/.exec(m[1])?.[1] ?? '';
      return { html: `<aside class="d-n"><div class="d-n__msg">${m[1].replace(/<template #action>[\s\S]*?<\/template>/, '')}</div><div class="d-n__actions">${action}<button class="d-n__close"></button></div></aside>` };
    };
    const items = mountedItems([{ component: 'DtNtc', name: 'Ntc', tag: 'dt-ntc', page: 'ntc', parts: { default: 'Message', action: 'Action' } }], [{ name: 'DtNtc', api: { props: [], slots: ['default', 'action'] } }], [{ name: 'ntc', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...ntc(i.template) }]));
    const model = mountedModel(items.plan, ids);
    assert.deepEqual(model.errors, []);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const { Ntc } = window.NS;
    const e = React.createElement;
    assert.equal(server.renderToStaticMarkup(e(Ntc, {})), '<aside class="d-n"><div class="d-n__msg"></div><div class="d-n__actions"><button class="d-n__close"></button></div></aside>');
    assert.equal(server.renderToStaticMarkup(e(Ntc, {}, 'Hi')), '<aside class="d-n"><div class="d-n__msg">Hi</div><div class="d-n__actions"><button class="d-n__close"></button></div></aside>');
    assert.equal(server.renderToStaticMarkup(e(Ntc, {}, e(React.Fragment, null, e(Ntc.Action, null, 'Go')))), '<aside class="d-n"><div class="d-n__msg"></div><div class="d-n__actions">Go<button class="d-n__close"></button></div></aside>');
  });
  // The Design canvas hands each x-import over inside its host wrapper (<div class="sc-host-x" style="display:
  // contents">, its dc-runtime.js): a part in one is still that part, and the wrapper stays where the canvas put it.
  it('knows a part inside the canvas\'s host wrapper', () => {
    const { model } = buildCard();
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(mountedBundle(model, 'NS').js, { window });
    const { Cd } = window.NS;
    const e = React.createElement;
    const host = (el) => e('div', { className: 'sc-host-x', 'data-dc-tpl': 't1', style: { display: 'contents' } }, el);
    // The canvas draws each one through its own forwardRef stand-in, its statics copied ({ name, ...C, ...forwardRef }:
    // dc-runtime.js lo()), so a part's element type isn't the part itself.
    const canvas = (C) => ({ name: C.name, ...C, ...React.forwardRef((p, ref) => e(C, { ...p, ref })) });
    const want = '<div class="d-cd"><div class="sc-host-x" data-dc-tpl="t1" style="display:contents"><div class="d-cd__header">H</div></div><div class="sc-host-x" data-dc-tpl="t1" style="display:contents"><div class="d-cd__content"><p class="d-cd__title">T</p><div class="d-cd__body">C</div></div></div></div>';
    assert.equal(server.renderToStaticMarkup(e(Cd, { title: 'T' }, host(e(Cd.Header, null, 'H')), host(e(Cd.Content, null, 'C')))), want);
    assert.equal(server.renderToStaticMarkup(e(canvas(Cd), { title: 'T' }, host(e(canvas(Cd.Header), null, 'H')), host(e(canvas(Cd.Content), null, 'C')))), want);
  });
  // The component can't see its parts (each draws itself where it's placed): a part that changes markup outside its
  // own block isn't drawn.
  it('stops on a part that changes the markup outside its block', () => {
    assert.match(buildCard({ leaky: true }).model.errors.join('\n'), /mounted: DtCd draws other markup with its footer part placed or not/);
  });
  // Children straight in the root, as a part (Wr.Body): a part all the same, which the model without parts would miss.
  it('makes a part of children drawn straight in the root', () => {
    const items = mountedItems([{ component: 'DtWr', name: 'Wr', tag: 'dt-wr', page: 'wr', parts: { default: 'Body' } }], [{ name: 'DtWr', api: { props: [], slots: ['default'] } }], [{ name: 'wr', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, html: `<div class="d-wr">${/^<dt-wr>([\s\S]*)<\/dt-wr>$/.exec(i.template)[1]}</div>` }]));
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([model.errors, model.comps[0].slots.filter(o => o.p).map(o => o.p)], [[], ['Body']]);
  });
  // Its children go where the first block is: markup after the blocks would land before them.
  it('stops on markup after its parts', () => {
    assert.match(buildCard({ trailing: true }).model.errors.join('\n'), /mounted: DtCd draws markup between or after its parts/);
  });
});

// A small DtTextList: its children must be list items; and DtTextListItem, which renders only inside one.
const tl = (tpl) => {
  const item = (t) => { const m = /^<dt-tl-item((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tl-item>$/.exec(t); return m && `<li class="d-tl__item${/tone="muted"/.test(m[1]) ? ' d-tl__item--muted' : ''}">${m[2]}</li>`; };
  if (/^<dt-tl-item/.test(tpl)) return { error: 'error: [DtTlItem] must be used inside DtTl.' };
  const m = /^<dt-tl((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tl>$/.exec(tpl);
  const kids = m[2].startsWith('<dt-tl-item') ? item(m[2]) : m[2];
  if (!/^(<li[\s>][\s\S]*<\/li>)*$/.test(kids)) return { error: 'error: [DtTl] Use DtTlItem or a native li as the direct child.' };
  return { html: `<ul class="d-tl${/ordered/.test(m[1]) ? ' d-tl--ordered' : ''}">${kids}</ul>` };
};
const tlApi = [
  { name: 'DtTl', api: { props: [{ name: 'ordered', label: 'ordered', types: ['boolean'], default: 'false' }], slots: ['default'] } },
  { name: 'DtTlItem', api: { props: [{ name: 'tone', label: 'tone', types: ['string'], values: ['base', 'muted'], default: 'base' }], slots: ['default'] } },
];
const TL = [
  { component: 'DtTl', name: 'Tl', tag: 'dt-tl', page: 'tl', content: '<li>A</li><li>B</li>' },
  { component: 'DtTlItem', name: 'TlItem', tag: 'dt-tl-item', page: 'tl', inside: { tpl: '<dt-tl>%</dt-tl>', at: [0] } },
];

describe('a group and its items', () => {
  // DtTextList takes only list items as children (content: its stand-in), and DtTextListItem renders only inside it
  // (inside: rendered in its group, then taken out of it at a place).
  it('renders a group with its own stand-in children, and an item inside its group', () => {
    const items = mountedItems(TL, tlApi, [{ name: 'tl', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...tl(i.template) }]));
    unwrapInside(ids, items.plan);
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, { id: i.id, ...tl(i.template) });
    unwrapInside(ids, items.plan);
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.equal(ids.get('mounted/TlItem/base').html, '<li class="d-tl__item"><span>A</span><span>B</span></li>');
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const e = React.createElement;
    assert.equal(server.renderToStaticMarkup(e(window.NS.Tl, { ordered: true }, e(window.NS.TlItem, { tone: 'muted' }, 'One'))), '<ul class="d-tl d-tl--ordered"><li class="d-tl__item d-tl__item--muted">One</li></ul>');
  });
});

// A small DtSegmentedControl: DtSgItem is selected when its value is the group's model-value, and takes the group's
// size and disabled; it draws its value and label as attributes of its root.
const sgAttrs = (s) => Object.fromEntries([...s.matchAll(/(:?[\w-]+)(?:="([^"]*)")?/g)].map(m => [m[1].replace(/^:/, ''), m[2] ?? 'true']));
const sg = (tpl) => {
  const item = /<dt-sg-item((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*?)<\/dt-sg-item>/g;
  const items = (s, g) => s.replace(item, (m, a, kids) => {
    const x = sgAttrs(a);
    const on = g['model-value'] === x.value;
    const off = g.disabled === 'true' || x.disabled === 'true';
    return `<button class="d-sg__item d-btn--${g.size ?? 'a'}${on ? ' d-btn--active' : ''}" aria-checked="${on}" tabindex="${on && !off ? '0' : '-1'}" data-value="${x.value}"${x.label !== undefined ? ` aria-label="${x.label}"` : ''}${off ? ' disabled=""' : ''}>${kids}</button>`;
  });
  const m = /^<dt-sg((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-sg>$/.exec(tpl);
  if (!m) return { html: items(tpl, {}) };
  const g = sgAttrs(m[1]);
  if (g['model-value'] === undefined) return { error: 'error: Missing required prop: "modelValue"' };
  return { html: `<div class="d-sg d-sg--${g.size ?? 'a'}" role="radiogroup">${items(m[2], g)}</div>` };
};
const SG_API = [
  { name: 'DtSg', api: { props: [{ name: 'modelValue', label: 'model-value', types: ['string'], required: true }, { name: 'size', label: 'size', types: ['string'], values: ['a', 'b'], default: 'a' }, { name: 'disabled', label: 'disabled', types: ['boolean'], default: 'false' }], slots: ['default'] } },
  { name: 'DtSgItem', api: { props: [{ name: 'value', label: 'value', types: ['string'], required: true }, { name: 'label', label: 'label', types: ['string'] }, { name: 'disabled', label: 'disabled', types: ['boolean'], default: 'false' }], slots: ['default'] } },
];
const SG_ITEM = { component: 'DtSgItem', name: 'SgItem', tag: 'dt-sg-item', page: 'sg', text: ['value', 'label'], inside: { tpl: '<dt-sg model-value="z"><dt-sg-item value="z">Z</dt-sg-item>%</dt-sg>', at: [1] } };
const buildSg = (config) => {
  const items = mountedItems(config, SG_API, [{ name: 'sg', examples: [] }]);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...sg(i.template) }]));
  unwrapInside(ids, items.plan);
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...sg(i.template) });
  unwrapInside(ids, items.plan);
  const model = mountedModel(items.plan, ids);
  const bundle = mountedBundle(model, 'NS');
  const window = { React, console: { warn: () => {} } };
  req('node:vm').runInNewContext(bundle.js, { window });
  return { items, ids, model, bundle, NS: window.NS };
};

describe('a text prop drawn as an attribute of the root', () => {
  // DtSegmentedControlItem draws its value as data-value and its label as aria-label, on its own root.
  it('sets that attribute from the prop', () => {
    const { items, ids, model, bundle, NS } = buildSg([SG_ITEM]);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const h = server.renderToStaticMarkup(React.createElement(NS.SgItem, { value: 'day', label: 'Day view' }, 'Day'));
    assert.match(h, / data-value="day"/);
    assert.match(h, / aria-label="Day view"/);
    assert.doesNotMatch(server.renderToStaticMarkup(React.createElement(NS.SgItem, { value: 'day' }, 'Day')), /aria-label|«/);
  });
});

describe('a group that selects its item', () => {
  // DtSegmentedControl: the item whose value is the group's model-value is selected, and every item takes the group's
  // size and disabled (provide on the group, from on the item: what it takes from the group, and from which prop).
  const GROUP = { component: 'DtSg', name: 'Sg', tag: 'dt-sg', page: 'sg', set: { 'model-value': 'model-value=""' }, provide: ['model-value', 'size', 'disabled'] };
  // Its disabled is a mode: a selected item is tabbable only when it isn't disabled.
  const ITEM = { ...SG_ITEM, modes: ['disabled'], inside: { tpl: '<dt-sg %g><dt-sg-item value="z">Z</dt-sg-item>%</dt-sg>', at: [1] }, from: { group: 'Sg', unset: { 'model-value': 'z' }, take: { size: 'size', selected: ['model-value', 'value'], disabled: 'disabled' } } };
  const e = React.createElement;
  const canvas = (C) => ({ name: C.name, ...C, ...React.forwardRef((p, ref) => e(C, { ...p, ref })) });
  const host = (k) => e('div', { className: 'sc-host-x', style: { display: 'contents' } }, k);
  const three = (NS, wrap = (x) => x) => ['a', 'b', 'c'].map(v => wrap(e(NS.SgItem, { key: v, value: v }, v.toUpperCase())));
  const want = (attrs) => sg(`<dt-sg ${attrs}><dt-sg-item value="a">A</dt-sg-item><dt-sg-item value="b">B</dt-sg-item><dt-sg-item value="c">C</dt-sg-item></dt-sg>`).html;
  it('draws its items as Dialtone does in it: the selected one, its size, its disabled', () => {
    const { items, ids, model, bundle, NS } = buildSg([GROUP, ITEM]);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const same = (got, w) => assert.equal(normNodes(parseNodes(got)), normNodes(parseNodes(w)));
    same(server.renderToStaticMarkup(e(NS.Sg, { modelValue: 'b', size: 'b' }, three(NS))), want('model-value="b" size="b"'));
    same(server.renderToStaticMarkup(e(NS.Sg, { modelValue: 'c', disabled: true }, three(NS))), want('model-value="c" disabled="true"'));
    // As the canvas draws them: each item through its stand-in, inside its host wrapper.
    const wrapped = server.renderToStaticMarkup(e(canvas(NS.Sg), { modelValue: 'b' }, three({ SgItem: canvas(NS.SgItem) }, host)));
    assert.match(wrapped, /<button[^>]*aria-checked="true"[^>]*data-value="b"/);
    assert.equal((wrapped.match(/aria-checked="true"/g) ?? []).length, 1);
    // Outside a group, as Dialtone draws it with none: not selected.
    assert.match(server.renderToStaticMarkup(e(NS.SgItem, { value: 'a' }, 'A')), /aria-checked="false"/);
  });
  // A group that draws its items differently once composed (a class only beside two others) fails the build's check
  // of the composed renders, which the item's own renders can't show.
  it('checks the group composed with its items against Dialtone', () => {
    const built = buildSg([GROUP, ITEM]);
    const crowded = new Map(built.ids);
    for (const g of built.model.comps.find(c => c.name === 'SgItem').groupChecks) crowded.set(g.id, { id: g.id, html: crowded.get(g.id).html.replace(/d-sg__item/g, 'd-sg__item d-sg__item--crowded') });
    assert.match(checkMounted({ js: built.bundle.js, namespace: 'NS', model: built.model, byId: crowded, React, server }).errors.join('\n'), /mounted: SgItem in Sg \{"model-value":"«b»"\}: .*d-sg__item--crowded/);
  });
  it('keeps what the group gives out of the item\'s own props', () => {
    const { model, bundle } = buildSg([GROUP, ITEM]);
    const item = model.comps.find(c => c.name === 'SgItem');
    assert.deepEqual(item.props.filter(p => !p.g).map(p => p.label), ['disabled']);
    assert.deepEqual(item.props.filter(p => p.g).map(p => p.label).sort(), ['selected', 'size']);
    // index.d.ts: the item has no selected or size of its own; the group's model-value is a string that marks it.
    const itemProps = /export interface SgItemProps \{([\s\S]*?)\n\}/.exec(bundle.dts)[1];
    assert.doesNotMatch(itemProps, /\bselected\?|\bsize\?/);
    assert.ok(bundle.dts.includes('DtSg `model-value`: the SgItem whose `value` it is shows selected. */\n  modelValue?: string;'));
    // What a text prop drawn as a root attribute is, and what the item takes from its group, in plain words.
    assert.match(bundle.dts, /DtSgItem `value`: drawn as its `data-value`, which DtSgItem requires\. \*\//);
    assert.ok(bundle.dts.includes('Inside a Sg it shows selected when its `value` is the group\'s `model-value`, and takes the group\'s `size` and `disabled`.'));
    // The README's Mounted lines: what its text props set, and what the group and its items do.
    const group = model.comps.find(c => c.name === 'Sg');
    assert.equal(textsLine(item), ' `value` and `label` set its `data-value` and `aria-label` (DtSgItem requires `value`).');
    assert.equal(groupLine(item, model.comps), ' Put it inside a Sg: it shows selected when its `value` is the group\'s `model-value`, and takes the group\'s `size` and `disabled`.');
    assert.equal(groupLine(group, model.comps), ' Its `model-value` picks the SgItem inside it whose `value` it is: that one shows selected, and every SgItem inside takes its `size` and `disabled`.');
    // A shown item (DtTabPanel) reads "is shown", not "shows shown".
    const panel = { name: 'Tp', fr: { g: 'Sg', m: [['shown', 'modelValue', 'e', 'id']] }, texts: [{ n: 'id', label: 'id' }] };
    assert.equal(groupLine(panel, [group, panel]), ' Put it inside a Sg: it is shown when its `id` is the group\'s `model-value`.');
    assert.equal(groupLine(group, [group, panel]), ' Its `model-value` picks the Tp inside it whose `id` it is: that one is shown.');
    // Every prop of the API is mounted, a key prop, or left out with a reason.
    assert.deepEqual(checkUnions({ model, apis: SG_API }), []);
  });
});

// A small DtTabGroup: its tabs slot is a part inside the tablist it always draws; its panels are plain children after.
const tg = (tpl) => {
  const m = /^<dt-tg((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tg>$/.exec(tpl);
  const tabs = /<template #tabs>([\s\S]*?)<\/template>/.exec(m[2])?.[1] ?? '';
  const rest = m[2].replace(/<template #tabs>[\s\S]*?<\/template>/, '');
  return { html: `<div class="d-tg${/size="b"/.test(m[1]) ? ' d-tg--b' : ''}"><div class="d-tl" role="tablist">${tabs}</div>${rest}</div>` };
};
const tgApi = { name: 'DtTg', api: { props: [{ name: 'size', label: 'size', types: ['string'], values: ['a', 'b'], default: 'a' }], slots: ['tabs', 'default'] } };
describe('a part beside plain children', () => {
  // DtTabGroup: its tabs go in a part (the tablist), its panels straight after it as children.
  it('draws the part in its block and the children after it, as Dialtone does', () => {
    const items = mountedItems([{ component: 'DtTg', name: 'Tg', tag: 'dt-tg', page: 'tg', parts: { tabs: 'List' } }], [tgApi], [{ name: 'tg', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...tg(i.template) }]));
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, { id: i.id, ...tg(i.template) });
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const { Tg } = window.NS;
    const e = React.createElement;
    assert.equal(server.renderToStaticMarkup(e(Tg, { size: 'b' }, e(Tg.List, null, 'T1'), e('p', null, 'Panel'))), '<div class="d-tg d-tg--b"><div class="d-tl" role="tablist">T1</div><p>Panel</p></div>');
    // With no List placed, the tablist it always draws still comes first.
    assert.equal(server.renderToStaticMarkup(e(Tg, null, e('p', null, 'Panel'))), '<div class="d-tg"><div class="d-tl" role="tablist"></div><p>Panel</p></div>');
  });
});

const normalizedRender = (render, { id, template }) => ({
  id, html: normalizeIds(render(template).html, idPrefix(id)),
});

// A small DtTabPanel: its id and tab-id texts are drawn inside its own id and aria-labelledby, with prefixes.
const tp = (tpl) => {
  const m = /^<dt-tp((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tp>$/.exec(tpl);
  const a = sgAttrs(m[1]);
  return { html: `<div class="d-tp" id="dt-panel-${a.id}" role="tabpanel" aria-labelledby="dt-tab-${a['tab-id']}" aria-label="${a.label ?? ''}">${m[2]}</div>` };
};
const tpApi = { name: 'DtTp', api: { props: [{ name: 'id', label: 'id', types: ['string'], required: true }, { name: 'tabId', label: 'tab-id', types: ['string'], required: true }, { name: 'label', label: 'label', types: ['string'], default: '' }], slots: ['default'] } };
describe('a text prop inside an id attribute', () => {
  // Each render's ids are renamed (render/clean.mjs, then stableIds); an id that holds a text prop's stand-in keeps it,
  // so the text is read back with its prefix (dt-panel-<id>) and the runtime draws it so.
  it('keeps the stand-in through the renames and draws the prefix with the prop', () => {
    // A docs example that sets the ids: its renders rename them, so it can't be compared (left out, saying so).
    const examples = [{ heading: 'Ids', template: '<dt-tp id="one" tab-id="two">Body</dt-tp>' }, { heading: 'Label', template: '<dt-tp id="«id»" tab-id="«tab-id»" label="Calls">Body</dt-tp>' }];
    const items = mountedItems([{ component: 'DtTp', name: 'Tp', tag: 'dt-tp', page: 'tp', text: ['id', 'tab-id', 'label'] }], [tpApi], [{ name: 'tp', examples }]);
    const ids = new Map(items.items.map(i => [i.id, normalizedRender(tp, i)]));
    stableIds(ids);
    assert.match(ids.get('mounted/Tp/base').html, /id="dt-panel-«id»".*aria-labelledby="dt-tab-«tab-id»"/);
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.ok(model.comps[0].docsSkipped.includes('Ids: sets id, drawn in an id or a reference to one, which the renders rename'));
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const h = server.renderToStaticMarkup(React.createElement(window.NS.Tp, { id: 'calls', tabId: 't1' }, 'Body'));
    assert.match(h, / id="dt-panel-calls"/);
    assert.match(h, / aria-labelledby="dt-tab-t1"/);
    // A text Dialtone draws as an empty attribute when it's unset (DtTab's label: aria-label="") keeps it so.
    assert.match(h, / aria-label=""/);
    assert.match(server.renderToStaticMarkup(React.createElement(window.NS.Tp, { id: 'a', tabId: 'b', label: 'Calls' })), / aria-label="Calls"/);
    // Other ids are renamed as before, and a kept one takes no class name from another (no -2 for the second).
    assert.equal(normalizeIds('<div id="x7" aria-labelledby="x7"></div>', 'p'), '<div id="p-1" aria-labelledby="p-1"></div>');
    // Plain element first: if the stand-in id took a class name from `used`, it would already be -2 when it came second.
    assert.equal(normalizeIds('<div class="d-tp" id="x9"></div><div class="d-tp" id="dt-panel-«id»"></div>', 'p', null, true), '<div class="d-tp" id="p-d-tp"></div><div class="d-tp" id="dt-panel-«id»"></div>');
    assert.equal(normalizeIds('<div class="d-tp" id="dt-panel-«id»"></div><div class="d-tp" id="x9"></div>', 'p', null, true), '<div class="d-tp" id="dt-panel-«id»"></div><div class="d-tp" id="p-d-tp"></div>');
  });
});

// A small DtTabGroup with DtTabs: the tabs go in its tabs slot (a part); a tab is selected when its panel-id is the
// group's selected, and draws its id and panel-id inside its id and aria-controls.
const tb = (tpl) => {
  const tab = (g) => (m, a, kids) => {
    const x = sgAttrs(a);
    const on = g.selected === x['panel-id'];
    // A selected tab draws otherwise in an outlined group (DtTab: d-btn--outlined, no d-tab--is-selected).
    const ol = g.outlined === 'true';
    return `<button class="d-tbt${on && !ol ? ' d-tbt--on' : ''}${on && ol ? ' d-tbt--ol' : ''}${ol ? ' d-tbt--o' : ''}" id="dt-tab-${x.id}" aria-controls="dt-panel-${x['panel-id']}" aria-selected="${on}">${kids}</button>`;
  };
  const tabs = (s, g) => s.replace(/<dt-tbt((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*?)<\/dt-tbt>/g, tab(g));
  const m = /^<dt-tb((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tb>$/.exec(tpl);
  if (!m) return { html: tabs(tpl, {}) };
  // Its outlined is a Boolean: a string given for it fails, as Vue's prop check does.
  if (/\soutlined="/.test(m[1])) return { error: 'error: Invalid prop: type check failed for prop "outlined". Expected Boolean, got String' };
  const g = sgAttrs(m[1]);
  const inTabs = /<template #tabs>([\s\S]*?)<\/template>/.exec(m[2])?.[1] ?? '';
  const rest = m[2].replace(/<template #tabs>[\s\S]*?<\/template>/, '');
  return { html: `<div class="d-tb"><div class="d-tbl" role="tablist">${tabs(inTabs, g)}</div>${rest}</div>` };
};
const TB_API = [
  { name: 'DtTb', api: { props: [{ name: 'selected', label: 'selected', types: ['string'] }, { name: 'outlined', label: 'outlined', types: ['boolean'], default: 'false' }], slots: ['tabs', 'default'] } },
  { name: 'DtTbt', api: { props: [{ name: 'id', label: 'id', types: ['string'], required: true }, { name: 'panelId', label: 'panel-id', types: ['string'], required: true }], slots: ['default'] } },
];
const TB = [
  { component: 'DtTb', name: 'Tb', tag: 'dt-tb', page: 'tb', parts: { tabs: 'List' }, provide: ['selected', 'outlined'] },
  { component: 'DtTbt', name: 'Tbt', tag: 'dt-tbt', page: 'tb', text: ['id', 'panel-id'], modes: ['selected', 'outlined'], inside: { tpl: '<dt-tb %g><template #tabs><dt-tbt id="z" panel-id="z">Z</dt-tbt>%</template></dt-tb>', at: [0, 1] }, from: { group: 'Tb', slot: 'tabs', unset: { selected: 'z' }, take: { selected: ['selected', 'panel-id'], outlined: 'outlined' } } },
];
describe('items in a group\'s part', () => {
  // DtTabs sit in DtTabGroup's tablist (a part): the composed check puts them there, with values the renames keep.
  it('checks the group composed with its items inside the part', () => {
    const items = mountedItems(TB, TB_API, [{ name: 'tb', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, normalizedRender(tb, i)]));
    unwrapInside(ids, items.plan);
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, normalizedRender(tb, i));
    unwrapInside(ids, items.plan);
    stableIds(ids);
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([items.errors, model.errors], [[], []]);
    const tbt = model.comps.find(c => c.name === 'Tbt');
    // A Boolean the group sets is written as one (outlined, :outlined="false"), and is a toggle of the item's.
    assert.deepEqual(tbt.props.filter(p => p.g).map(p => [p.label, p.kind]).sort(), [['outlined', 'boolean'], ['selected', 'boolean']]);
    assert.match(ids.get(tbt.groupChecks[0].id).html,
      /<div class="d-tbl" role="tablist"><button[^>]*aria-controls="dt-panel-«a»"/);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
  });
});

describe('a slot and a text prop of one name', () => {
  // DtRadioGroup's legend: a text prop and a slot. The text prop draws it; the slot is left out, saying so.
  it('takes the text prop and leaves the slot out', () => {
    const api = { name: 'DtRg', api: { props: [{ name: 'legend', label: 'legend', types: ['string'] }], slots: ['legend', 'default'] } };
    const items = mountedItems([{ component: 'DtRg', name: 'Rg', tag: 'dt-rg', page: 'rg', text: ['legend'] }], [api], [{ name: 'rg', examples: [{ heading: 'L', template: '<dt-rg><template #legend>Pick one</template></dt-rg>' }] }]);
    assert.deepEqual([items.errors, items.plan[0].slotsLeftOut], [[], [{ slot: 'legend', reason: 'its legend text prop draws it' }]]);
  });
});

describe('a prop set in every render', () => {
  // DtToast draws nothing until it's open: every render opens it, unless it sets open itself.
  it('gives every render the set attribute, unless it sets that prop', () => {
    const api = { name: 'DtTs', api: { props: [{ name: 'open', label: 'open', types: ['boolean'], default: 'false' }, { name: 'kind', label: 'kind', types: ['string'], values: ['a', 'b'], default: 'a' }], slots: [] } };
    const items = mountedItems([{ component: 'DtTs', name: 'Ts', tag: 'dt-ts', page: 'ts', set: { open: ':open="true"' } }], [api], [{ name: 'ts', examples: [] }]);
    const t = (id) => items.items.find(i => i.id === id).template;
    assert.deepEqual([t('mounted/Ts/base'), t('mounted/Ts/kind/1'), t('mounted/Ts/open/1')], ['<dt-ts :open="true"></dt-ts>', '<dt-ts kind="b" :open="true"></dt-ts>', '<dt-ts :open="false"></dt-ts>']);
    assert.deepEqual(mountedItems([{ component: 'DtTs', name: 'Ts', tag: 'dt-ts', page: 'ts', set: { shown: 'shown' } }], [api], [{ name: 'ts', examples: [] }]).errors, ['mounted: DtTs has no prop shown to set']);
  });
});

// A small DtAvatar: its canvas holds an image (image-src, image-alt as its alt), else an icon (the icon slot, in its own
// div), else the initials of full-name (none at size 100, the first at 200, both at 300), as Dialtone computes them.
const dialtoneInitials = (fullName) => {
  if (typeof fullName !== 'string' || !fullName.trim()) return '';
  fullName = fullName.replace(/[^\p{L}\p{N}\s]/gu, '');
  const names = fullName.trim().split(/\s+/g);
  return names.length === 1 ? names.join('').substring(0, 2) : names.filter((_, i) => i === 0 || i === names.length - 1).map(n => n.slice(0, 1).toUpperCase()).join('');
};
// apart: the icon drawn in place of the whole canvas instead.
const avatar = (tpl, { apart = false } = {}) => {
  const m = /^<dt-av((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-av>$/.exec(tpl);
  const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(v => [v[1].replace(/^:/, ''), v[2] ?? 'true']));
  const icon = /<dt-icon-([a-z-]+)/.exec(m[2])?.[1];
  const size = a.size ?? '300';
  const ini = dialtoneInitials(a['full-name'] ?? '');
  const shown = size === '100' ? '' : size === '200' ? (ini[0] ?? '') : ini;
  const inner = a['image-src'] ? `<img class="d-av__image" src="${a['image-src']}"${a['image-alt'] !== undefined ? ` alt="${a['image-alt']}"` : ''}>`
    : icon ? `<div class="d-av__icon"><svg class="d-icon d-icon--${icon} d-icon--size-500" aria-hidden="true"></svg></div>` : `<span class="d-av__initials">${shown}</span>`;
  if (apart && icon && !a['image-src']) return { html: `<div class="d-av d-av--size-${size}">${inner}</div>` };
  return { html: `<div class="d-av d-av--size-${size}"><div class="d-av__canvas"><div class="d-av__inner">${inner}</div></div></div>` };
};
const avatarApi = { name: 'DtAv', api: { props: [
  { name: 'size', label: 'size', types: ['string'], values: ['100', '200', '300'], default: '300' },
  { name: 'imageSrc', label: 'image-src', types: ['string'], default: '' },
  { name: 'imageAlt', label: 'image-alt', types: ['string'] },
  { name: 'fullName', label: 'full-name', types: ['string'], default: '' },
], slots: ['icon'] } };
const avatarDocs = [{ name: 'av', examples: [
  { heading: 'Icon', template: '<dt-av><template #icon><dt-icon-user /></template></dt-av>' },
  { heading: 'Image', template: '<dt-av image-src="/assets/person.png" image-alt="A person"></dt-av>' },
] }];
// stands: image-src renders with a picture a browser can load (a site path fails, and DtAvatar draws its initials).
const AVATAR = { component: 'DtAv', name: 'Av', tag: 'dt-av', page: 'av', text: ['image-src', 'image-alt'], stands: { 'image-src': 'data:image/png;base64,AA' }, initials: { text: 'full-name', by: 'size', samples: ['Ada Lovelace', 'madonna', 'José María  García-López'] }, choice: ['image-src', 'icon'] };
const buildAvatar = (opts) => {
  const items = mountedItems([AVATAR], [avatarApi], avatarDocs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...avatar(i.template, opts) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...avatar(i.template, opts) });
  return { items, ids, model: mountedModel(items.plan, ids) };
};
const AV_ICONS = ICONS.replace('[\'phone\', \'video\']', '[\'phone\', \'video\', \'user\']');

describe('one of several contents, text in attributes, and initials', () => {
  // Image, else icon, else initials, in one place (DtAvatar's canvas): a choice, first one set wins.
  it('draws the first content set, else what Dialtone draws with none', () => {
    const { items, ids, model } = buildAvatar();
    assert.deepEqual([items.errors, model.errors], [[], []]);
    assert.deepEqual(model.comps[0].docsSkipped, ['Image: sets image-src, a picture the renders can\'t load']);
    assert.match(items.items.find(i => i.id === 'mounted/Av/fill/0100').template, /image-src="data:image\/png;base64,AA"/);
    const inner = model.comps[0].slots.find(o => o.k === 'f').h[0].h[0];
    assert.deepEqual(inner.h, [{
      k: ['text:imageSrc', 'icon'],
      c: [{ t: 'img', c: ['d-av__image'], a: {}, ax: { src: 'imageSrc', alt: 'imageAlt' }, h: [] }, { s: 'icon' }],
      d: { t: 'span', c: ['d-av__initials'], a: {}, h: [{ x: 'fullName', i: { p: 'size', f: { '': 'all', 100: 'none', 200: 'first', 300: 'all' } } }] },
    }]);
    const bundle = mountedBundle(model, 'DialtoneProduct', ['phone', 'video', 'user']);
    const { errors, checked } = checkMounted({ js: AV_ICONS + bundle.js, namespace: 'DialtoneProduct', model, byId: ids, React, server });
    assert.deepEqual(errors, []);
    // 12 of them the initials: 3 names, bare and at 3 sizes.
    assert.equal(checked, 40);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(AV_ICONS + bundle.js, { window });
    const h = (p) => server.renderToStaticMarkup(React.createElement(window.DialtoneProduct.Av, p));
    assert.equal(h({ fullName: 'Grace Hopper', size: '200' }), '<div class="d-av d-av--size-200"><div class="d-av__canvas"><div class="d-av__inner"><span class="d-av__initials">G</span></div></div></div>');
    assert.equal(h({ fullName: 'Grace Hopper', icon: 'user', imageSrc: 'a.png', imageAlt: 'Grace' }), '<div class="d-av d-av--size-300"><div class="d-av__canvas"><div class="d-av__inner"><img class="d-av__image" src="a.png" alt="Grace"/></div></div></div>');
    assert.equal(h({ fullName: 'Grace Hopper', icon: 'user' }), '<div class="d-av d-av--size-300"><div class="d-av__canvas"><div class="d-av__inner"><div class="d-av__icon"><svg class="d-icon d-icon--user d-icon--size-500" aria-hidden="true"></svg></div></div></div></div>');
  });
  // The runtime draws one option in one place: an option Dialtone draws elsewhere isn't a choice.
  it('stops on options drawn in different places', () => {
    assert.match(buildAvatar({ apart: true }).model.errors.join('\n'), /mounted: DtAv doesn't draw its icon content in one place/);
  });
  // The port of Dialtone's extractInitialsFromName: the build stops when Dialtone's changes.
  it('stops when Dialtone\'s initials function changes', () => {
    assert.deepEqual(checkInitialsSource(INITIALS_SOURCE), []);
    // Only the function counts: anything else Dialtone adds to the file leaves the port as it is.
    assert.deepEqual(checkInitialsSource(`import x from 'y';\n\n${INITIALS_SOURCE}\n\nexport const other = 1;\n`), []);
    // A file that's gone (moved or renamed) is the same guided error.
    assert.match(checkInitialsSource(null)[0], /^mounted: Dialtone's extractInitialsFromName changed/);
    assert.match(checkInitialsSource(INITIALS_SOURCE.replace('substring(0, 2)', 'substring(0, 3)'))[0], /^mounted: Dialtone's extractInitialsFromName changed/);
  });
});

// DtAvatar's color: family and variant, unset, picked from its full name by the
// system's own function (the same name, the same color), unless it shows a picture; set, as set. The renders set them
// (1 and 0), so the checks give the runtime those.
describe('props a text picks when they are unset', () => {
  const tn = (tpl) => {
    const m = /^<dt-tn((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-tn>$/.exec(tpl);
    const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(v => [v[1].replace(/^:/, ''), v[2] ?? 'true']));
    return { html: `<div class="d-tn" data-family="${a.family}" data-variant="${a.variant}">${a['full-name'] ? `<span class="d-tn__name">${a['full-name']}</span>` : ''}${a.note ? `<i class="d-tn__note">${a.note}</i>` : ''}</div>` };
  };
  const api = { name: 'DtTn', api: { props: [
    { name: 'family', label: 'family', types: ['number'], values: ['1', '2', '3'], default: '1' },
    { name: 'variant', label: 'variant', types: ['number'], values: ['0', '1', '2'], default: '0' },
    { name: 'fullName', label: 'full-name', types: ['string'], default: '' },
    { name: 'note', label: 'note', types: ['string'], default: '' },
  ], slots: [] } };
  const TN = { component: 'DtTn', name: 'Tn', tag: 'dt-tn', page: 'tn', text: ['full-name', 'note'], set: { family: ':family="1"', variant: ':variant="0"' }, pickFrom: { text: 'full-name', props: ['family', 'variant'], unless: ['note'] } };
  const build = (cfg = TN) => {
    const items = mountedItems([cfg], [api], [{ name: 'tn', examples: [] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...tn(i.template) }]));
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, { id: i.id, ...tn(i.template) });
    return { items, ids, model: mountedModel(items.plan, ids) };
  };
  it('picks each from the text, the same text the same value; set, or beside the unless text, it is as set', () => {
    const { items, ids, model } = build();
    assert.deepEqual([items.errors, model.errors], [[], []]);
    const bundle = mountedBundle(model, 'NS');
    assert.deepEqual(checkMounted({ js: bundle.js, namespace: 'NS', model, byId: ids, React, server }).errors, []);
    const window = { React, console: { warn: () => {} } };
    req('node:vm').runInNewContext(bundle.js, { window });
    const h = (p) => server.renderToStaticMarkup(React.createElement(window.NS.Tn, p));
    const attrs = (p) => /data-family="(\d)" data-variant="(\d)"/.exec(h(p)).slice(1).join('/');
    const names = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson', 'Margaret Hamilton', 'Edsger Dijkstra'];
    const picks = names.map(n => attrs({ fullName: n }));
    // The same name gets the same color in every build and every canvas load: the picks are pinned.
    assert.deepEqual(picks, ['1/1', '3/0', '3/0', '3/1', '2/2', '1/1']);
    assert.ok(new Set(picks).size >= 3, picks.join(' '));
    // Each prop picked apart (two names that share a family needn't share a variant): with as many families as
    // variants, some name's two picks sit at different places in their lists.
    assert.ok(picks.some(p => Number(p.split('/')[0]) - 1 !== Number(p.split('/')[1])), picks.join(' '));
    assert.equal(attrs({ fullName: 'Ada Lovelace', family: '3', variant: '2' }), '3/2');
    assert.equal(attrs({ fullName: 'Ada Lovelace', note: 'x' }), '1/0');
    assert.equal(attrs({}), '1/0');
    assert.ok(bundle.dts.includes('DtTn `family`. Default `1`. Unset, it\'s picked from `full-name` (the same text, the same value), unless `note` is set.'));
    assert.deepEqual(build({ ...TN, pickFrom: { text: 'nope', props: ['family'], unless: [] } }).items.errors, ['mounted: DtTn picks from nope, which isn\'t one of its text props']);
  });
});

describe('a prop typed number that lists its values', () => {
  // DtAvatar's family: Vue refuses "5" for a Number prop, so each value is bound (:family="5"), as is its set value.
  it('binds each value, so Vue gets a number', () => {
    const api = { name: 'DtAv', api: { props: [{ name: 'family', label: 'family', types: ['number'], values: ['1', '5'] }], slots: [] } };
    const items = mountedItems([{ component: 'DtAv', name: 'Av', tag: 'dt-av', page: 'av', set: { family: ':family="1"' } }], [api], [{ name: 'av', examples: [] }]);
    const t = (id) => items.items.find(i => i.id === id).template;
    assert.deepEqual([t('mounted/Av/base'), t('mounted/Av/family/0'), t('mounted/Av/family/1')], ['<dt-av :family="1"></dt-av>', '<dt-av :family="1"></dt-av>', '<dt-av :family="5"></dt-av>']);
  });
  // DtAvatar again: family bound in the contexts' renders too (with an icon it draws no family); and interactive, a
  // mode (a button) whose true changes the icon's wrapper (left out there), is then no mode, and no context draws it.
  it('binds it in the contexts too, and drops a mode whose true value is left out', () => {
    const fm = (tpl) => {
      const m = /^<dt-fm((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*>([\s\S]*)<\/dt-fm>$/.exec(tpl);
      const a = Object.fromEntries([...m[1].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)].map(v => [v[1].replace(/^:/, ''), v[2] ?? 'true']));
      const icon = /<dt-icon-([a-z-]+)/.exec(m[2])?.[1];
      const tag = a.interactive === 'true' ? 'button' : 'div';
      return { html: `<${tag} class="d-fm${icon ? '' : ` d-fm--f${a.family ?? '1'}`}${a.interactive === 'false' ? ' d-fm--static' : ''}">${icon ? `<span class="d-fm__icon"${a.interactive === 'true' ? ' aria-label=""' : ''}><svg class="d-icon d-icon--${icon} d-icon--size-300" aria-hidden="true"></svg></span>` : ''}</${tag}>` };
    };
    const api = { name: 'DtFm', api: { props: [{ name: 'family', label: 'family', types: ['number'], values: ['1', '5'] }, { name: 'interactive', label: 'interactive', types: ['boolean'], default: 'false' }], slots: ['icon'] } };
    const items = mountedItems([{ component: 'DtFm', name: 'Fm', tag: 'dt-fm', page: 'fm', set: { family: ':family="1"' } }], [api], [{ name: 'fm', examples: [{ heading: 'Icon', template: '<dt-fm><template #icon><dt-icon-user /></template></dt-fm>' }] }]);
    const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...fm(i.template) }]));
    const ctx = mountedContexts(items.plan, ids);
    for (const i of ctx.items) ids.set(i.id, { id: i.id, ...fm(i.template) });
    assert.deepEqual(ctx.items.filter(i => /\sfamily="/.test(i.template)).map(i => i.template), []);
    const model = mountedModel(items.plan, ids);
    assert.deepEqual([model.errors, model.comps[0].modes], [[], []]);
    // A switch that can't turn on isn't offered.
    assert.deepEqual([model.comps[0].props.map(p => p.name), model.comps[0].leftOut.filter(l => l.prop === 'interactive' && !l.value)], [['family'], [{ prop: 'interactive', reason: 'its true is left out, so it changes nothing' }]]);
    assert.deepEqual(checkMounted({ js: AV_ICONS + mountedBundle(model, 'DialtoneProduct', ['phone', 'video', 'user']).js, namespace: 'DialtoneProduct', model, byId: ids, React, server }).errors, []);
  });
});

describe('ids a component generates', () => {
  // The renders' ids are renamed per render (mounted-toggle-base-1, mounted-toggle-doc-0-1): one component's renders
  // get one prefix, so its data and the check see the same ids.
  it('gives every render of one component the same ids', () => {
    const byId = new Map([
      ['mounted/Toggle/base', { id: 'mounted/Toggle/base', html: '<label for="mounted-toggle-base-1">A</label><button id="mounted-toggle-base-1"></button>' }],
      ['mounted/Toggle/doc/0', { id: 'mounted/Toggle/doc/0', html: '<label for="mounted-toggle-doc-0-1">A</label><button id="mounted-toggle-doc-0-1"></button>' }],
      ['mounted/Box/base', { id: 'mounted/Box/base', html: '<div class="d-box">A</div>' }],
      ['mounted/Toggle/bad', { id: 'mounted/Toggle/bad', error: 'refused' }],
    ]);
    stableIds(byId);
    assert.equal(byId.get('mounted/Toggle/base').html, '<label for="toggle-1">A</label><button id="toggle-1"></button>');
    assert.equal(byId.get('mounted/Toggle/doc/0').html, '<label for="toggle-1">A</label><button id="toggle-1"></button>');
    assert.equal(byId.get('mounted/Box/base').html, '<div class="d-box">A</div>');
    assert.equal(byId.get('mounted/Toggle/bad').error, 'refused');
  });
  // An id on an element with a Dialtone class is named by it (its block's element class, d-notice__message, before a
  // shared one, d-text), the same whatever else a render draws (DtBanner's message with or without a title before it).
  it('names an id by its element\'s class, the same in every render', () => {
    const byId = new Map([
      ['mounted/Banner/base', { id: 'mounted/Banner/base', html: '<div aria-describedby="b-1"><p class="d-text d-notice__message" id="b-1"></p></div>' }],
      ['mounted/Banner/fill/1', { id: 'mounted/Banner/fill/1', html: '<div aria-labelledby="c-1" aria-describedby="c-2"><p class="x d-text d-notice__title" id="c-1"></p><p class="d-text d-notice__message" id="c-2"></p></div>' }],
      ['mounted/Banner/fill/2', { id: 'mounted/Banner/fill/2', html: '<p class="d-msg" id="m1"></p><p class="d-msg" id="m2"></p>' }],
    ]);
    stableIds(byId);
    assert.equal(byId.get('mounted/Banner/base').html, '<div aria-describedby="banner-d-notice__message"><p class="d-text d-notice__message" id="banner-d-notice__message"></p></div>');
    assert.equal(byId.get('mounted/Banner/fill/1').html, '<div aria-labelledby="banner-d-notice__title" aria-describedby="banner-d-notice__message"><p class="x d-text d-notice__title" id="banner-d-notice__title"></p><p class="d-text d-notice__message" id="banner-d-notice__message"></p></div>');
    assert.equal(byId.get('mounted/Banner/fill/2').html, '<p class="d-msg" id="banner-d-msg"></p><p class="d-msg" id="banner-d-msg-2"></p>');
  });
  // The check sees a reference and the id it names as one: a reference to another id differs.
  it('compares references through the ids they name', () => {
    const n = (h) => normNodes(parseNodes(h));
    assert.equal(n('<div aria-describedby="a"></div><p id="a"></p>'), n('<div aria-describedby="z"></div><p id="z"></p>'));
    assert.notEqual(n('<div aria-describedby="a"></div><p id="b"></p>'), n('<div aria-describedby="z"></div><p id="z"></p>'));
  });
  // An icon's own ids (a clip path in DtBanner's critical icon) are numbered after the component's, so an icon that has
  // them doesn't renumber the component's ids.
  it('numbers a component\'s ids before its icons\' own', () => {
    const byId = new Map([
      ['mounted/Banner/kind/1', { id: 'mounted/Banner/kind/1', html: '<div aria-labelledby="x-2"><svg class="d-icon d-icon--alert"><clipPath id="clip-9"></clipPath><g clip-path="url(#clip-9)"></g></svg><p id="x-2"></p></div>' }],
      // A reference to an id the render doesn't draw (DtBanner's message, unfilled) comes before them too.
      ['mounted/Banner/kind/2', { id: 'mounted/Banner/kind/2', html: '<div aria-describedby="gone-1"><svg class="d-icon d-icon--alert"><clipPath id="clip-9"></clipPath></svg></div>' }],
    ]);
    stableIds(byId);
    assert.equal(byId.get('mounted/Banner/kind/1').html, '<div aria-labelledby="banner-1"><svg class="d-icon d-icon--alert"><clipPath id="banner-2"></clipPath><g clip-path="url(#banner-2)"></g></svg><p id="banner-1"></p></div>');
    assert.equal(byId.get('mounted/Banner/kind/2').html, '<div aria-describedby="banner-1"><svg class="d-icon d-icon--alert"><clipPath id="banner-2"></clipPath></svg></div>');
  });
});

describe('the values a mounted prop offers', () => {
  // A listed null (DtLink's tone) is the prop unset: the properties panel shouldn't offer "null" as a value.
  it('leaves out a listed null, the prop unset', () => {
    const api = { name: 'DtLink', api: { props: [{ name: 'tone', label: 'tone', types: ['string'], values: ['null', 'critical'] }], slots: ['default'] } };
    const its = mountedItems([{ component: 'DtLink', name: 'Link', tag: 'dt-link', page: 'link' }], [api], [{ name: 'link', examples: [] }]);
    assert.deepEqual(its.plan[0].props[0].values.map(v => v.value), ['critical']);
    assert.deepEqual(its.plan[0].leftOut, [{ prop: 'tone', value: 'null', reason: 'the same as leaving it unset' }]);
  });
});
