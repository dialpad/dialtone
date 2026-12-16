/**
 * Mounted components (lib/mounted.mjs): the data read from Dialtone's renders, the runtime that turns it and a canvas's
 * props into the same markup, the index.d.ts check, and the role check's x-import rule (lib/roles.mjs).
 * Run: node --test packages/dialtone-claude-design/test/mounted.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mountedItems, mountedContexts, mountedModel, mountedBundle, checkMounted, checkTypes, checkUnions, parseRoot, mountFitData, exampleOf, withInert } from '../lib/mounted.mjs';
import { checkMountedImports, checkHtml } from '../lib/roles.mjs';
import { react18 } from '../lib/react18.mjs';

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
const buildEmpty = (render = emptyState) => {
  const items = mountedItems([EMPTY], [emptyApi], emptyDocs);
  const ids = new Map(items.items.map(i => [i.id, { id: i.id, ...render(i.template) }]));
  const ctx = mountedContexts(items.plan, ids);
  for (const i of ctx.items) ids.set(i.id, { id: i.id, ...render(i.template) });
  return { items, ctx, ids, model: mountedModel(items.plan, ids) };
};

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
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" class-name="d-fl1 d-wmn0"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" class="d-h100p"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" className="d-w100p"></x-import>'), []);
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" gap="12px" align="center" wrap="yes" style="width: 2px"></x-import><x-import component-from-global-scope="DialtoneProduct.Toggle"></x-import>'),
      ['mounted-props gap', 'mounted-props align', 'mounted-props wrap', 'mounted-style style', 'mounted-props']);
  });
  // A name an object inherits (constructor) is still an unknown prop, and the check goes on to the next import.
  it('flags a prop named like an inherited object key, and keeps checking', () => {
    assert.deepEqual(rules('<x-import component-from-global-scope="DialtoneProduct.Stack" constructor="x"></x-import><x-import component-from-global-scope="DialtoneProduct.toString"></x-import><x-import component-from-global-scope="DialtoneProduct.Stack" gap="12px"></x-import>'),
      ['mounted-props constructor', 'mounted-props', 'mounted-props gap']);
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
  });
  // Box's default border color shows beside any of its border widths: all sides, one axis or one side.
  it('suggests no x-import for a Box with a side or axis border width', () => {
    assert.deepEqual(found('<div class="d-box d-box--bwbs-100">top</div><div class="d-box d-box--bwi-100">sides</div>'), [
      none('Box', 'the mounted one adds d-box--bc-default, which this markup leaves out'),
      none('Box', 'the mounted one adds d-box--bc-default, which this markup leaves out'),
    ]);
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
