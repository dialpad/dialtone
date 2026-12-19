#!/usr/bin/env node
// Mounted components as the Design canvas draws them, in the render's pinned headless Chromium. The canvas puts each
// x-import inside a host wrapper, <div class="sc-host-x" style="display: contents"> (its dc-runtime.js), between a group
// and its items and around each part. Each composition below (a group with its items, a component with its parts,
// mounted items in a markup list, a nested list) is drawn by bundle.js twice, as written and with every mounted
// component in a host wrapper, and every element and its ::before, ::after and ::marker must compute the same styles in
// both: list markers, separators and gaps (Dialtone's selectors that walk from a group to its items, which bundle.css
// repeats through the wrapper: lib/host.mjs), and parts drawn once (the runtime knows a part inside the wrapper).
// Anything else fails: exit 1. Receipt: out/check/host.json.
//   node host-check.mjs [out dir]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { react18 } from './lib/react18.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(HERE, 'out'));
const comp = path.join(out, 'project/components');
// React 18.3.1, as a canvas renders the bundle (lib/react18.mjs).
const { React, server } = react18();
const window = { React, console: { warn: () => {}, error: () => {}, log: () => {} } };
vm.runInNewContext(fs.readFileSync(path.join(comp, 'bundle.js'), 'utf8'), { window });
const NS = window.DialtoneProduct;
const sha = JSON.parse(fs.readFileSync(path.join(out, 'role-data.json'), 'utf8')).source.sha;
const e = React.createElement;

// h(<path>, props, ...children): a mounted component (Card.Header: a part). Hosted, as the canvas draws it: through its
// own forwardRef stand-in with the component's statics copied (dc-runtime.js lo(): { name, ...C, ...forwardRef }), inside
// a host wrapper.
const canvasType = (C) => ({ name: C.name, ...C, ...React.forwardRef((p, ref) => e(C, { ...p, ref })) });
const maker = (hosted, missing) => (name, props, ...kids) => {
  const C = name.split('.').reduce((o, k) => o?.[k], NS);
  if (!C) { missing.add(name); return null; }
  if (!hosted) return e(C, props, ...kids);
  return e('div', { className: 'sc-host-x', 'data-dc-tpl': 't', style: { display: 'contents' } }, e(canvasType(C), props, ...kids));
};
const CASES = {
  'TextList, ordered': (h) => h('TextList', { type: 'ordered' }, h('TextListItem', null, 'One'), h('TextListItem', null, 'Two'), h('TextListItem', null, 'Three')),
  'TextList, square markers, a gap and an icon marker': (h) => h('TextList', { marker: 'square', gap: '200' }, h('TextListItem', null, 'One'), h('TextListItem', { marker: 'check' }, 'Two')),
  'TextList, nested': (h) => h('TextList', { gap: '100' }, h('TextListItem', null, 'One', h('TextList', null, h('TextListItem', null, 'Inner'), h('TextListItem', null, 'Inner'))), h('TextListItem', null, 'Two')),
  Breadcrumbs: (h) => h('Breadcrumbs', null, h('BreadcrumbItem', null, 'Settings'), h('BreadcrumbItem', null, 'Calls'), h('BreadcrumbItem', null, 'Routing')),
  RadioGroup: (h) => h('RadioGroup', { legend: 'Route' }, h('Radio', { modelValue: true }, 'A'), h('Radio', null, 'B')),
  CheckboxGroup: (h) => h('CheckboxGroup', { legend: 'Tell me' }, h('Checkbox', { modelValue: true }, 'A'), h('Checkbox', null, 'B')),
  ListItemGroup: (h) => h('ListItemGroup', { heading: 'Recent' }, h('ListItem', null, 'A'), h('ListItem', null, 'B')),
  ButtonGroup: (h) => h('ButtonGroup', null, h('Button', null, 'A'), h('Button', null, 'B')),
  'Card, parts': (h) => h('Card', null, h('Card.Header', null, 'Title'), h('Card.Content', null, 'Body'), h('Card.Footer', null, h('Button', null, 'Go'))),
  'Notice, parts': (h) => h('Notice', { headerText: 'Title', showClose: true }, h('Notice.Message', null, 'Body'), h('Notice.Action', null, h('Button', null, 'A'), h('Button', null, 'B'))),
  'Toast, parts': (h) => h('Toast', { headerText: 'Saved' }, h('Toast.Message', null, 'Body'), h('Toast.Action', null, h('Button', null, 'Undo'))),
  'Stack of Boxes': (h) => h('Stack', { direction: 'row', gap: '200' }, h('Box', { padding: '200' }, 'A'), h('Box', { padding: '200' }, 'B')),
  'ListItems in a markup dropdown list': (h) => e('ul', { className: 'd-dropdown-list' }, h('ListItem', null, 'A'), h('ListItem', null, 'B')),
  // Its dividers: hidden beside the selected item, through the wrapper too (lib/host.mjs splits the :where() list).
  'SegmentedControl, the second selected': (h) => h('SegmentedControl', { modelValue: 'b' }, h('SegmentedControlItem', { value: 'a' }, 'Day'), h('SegmentedControlItem', { value: 'b' }, 'Week'), h('SegmentedControlItem', { value: 'c' }, 'Month')),
  'SegmentedControl, vertical, size 300, disabled': (h) => h('SegmentedControl', { modelValue: 'a', orientation: 'vertical', size: '300', disabled: true }, h('SegmentedControlItem', { value: 'a' }, 'Day'), h('SegmentedControlItem', { value: 'b' }, 'Week')),
  'TabGroup, the second selected': (h) => h('TabGroup', { selected: 'b' }, h('TabGroup.List', null, h('Tab', { id: 'ta', panelId: 'a' }, 'Calls'), h('Tab', { id: 'tb', panelId: 'b' }, 'Texts'), h('Tab', { id: 'tc', panelId: 'c' }, 'Voicemail')), h('TabPanel', { id: 'a', tabId: 'ta' }, 'A'), h('TabPanel', { id: 'b', tabId: 'tb' }, 'B')),
  'TabGroup, outlined, vertical, size 200': (h) => h('TabGroup', { selected: 'a', outlined: true, orientation: 'vertical', size: '200' }, h('TabGroup.List', null, h('Tab', { id: 'ta', panelId: 'a' }, 'Calls'), h('Tab', { id: 'tb', panelId: 'b' }, 'Texts')), h('TabPanel', { id: 'a', tabId: 'ta' }, 'A')),
};

const findings = [];
const missing = new Set();
const sections = Object.values(CASES).map((make, i) => ['bare', 'hosted'].map(mode => {
  const el = make(maker(mode === 'hosted', missing));
  return `<section data-case="${i}" data-mode="${mode}" style="width: 480px; padding: 8px">${el ? server.renderToStaticMarkup(el) : ''}</section>`;
}).join('\n')).join('\n');
for (const m of missing) findings.push(`${m} isn't in the bundle`);
const page = path.join(out, 'check', 'host.html');
fs.mkdirSync(path.dirname(page), { recursive: true });
fs.writeFileSync(page, `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><link rel="stylesheet" href="${path.join(comp, 'bundle.css')}"><style>body{margin:0}</style></head><body class="dt-text-body-md">\n${sections}\n</body></html>\n`);

const { chromium } = await import('playwright');
const browser = await chromium.launch({ headless: true });
let compared = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  const tab = await context.newPage();
  await tab.goto(`file://${page}`);
  const names = Object.keys(CASES);
  for (let i = 0; i < names.length; i++) {
    const r = await tab.evaluate((i) => {
      const read = (mode) => [...document.querySelectorAll(`section[data-case="${i}"][data-mode="${mode}"] *`)]
        .filter(n => !n.classList.contains('sc-host-x') && !n.closest('svg, defs') || n.tagName === 'svg')
        .map(n => {
          const styles = {};
          for (const pseudo of ['', '::before', '::after', '::marker']) {
            const s = getComputedStyle(n, pseudo || null);
            const o = {};
            for (let k = 0; k < s.length; k++) o[s[k]] = s.getPropertyValue(s[k]);
            styles[pseudo || 'element'] = o;
          }
          return { tag: n.tagName.toLowerCase(), cls: n.getAttribute('class') ?? '', styles };
        });
      return { bare: read('bare'), hosted: read('hosted') };
    }, i);
    if (r.bare.length !== r.hosted.length) { findings.push(`${names[i]}: ${r.bare.length} elements as written, ${r.hosted.length} on a canvas`); continue; }
    const diffs = [];
    r.bare.forEach((b, j) => {
      const c = r.hosted[j];
      if (b.tag !== c.tag || b.cls !== c.cls) { diffs.push(`element ${j}: <${b.tag} class="${b.cls}"> as written, <${c.tag} class="${c.cls}"> on a canvas`); return; }
      compared++;
      for (const [pseudo, props] of Object.entries(b.styles)) {
        for (const [k, v] of Object.entries(props)) {
          if (c.styles[pseudo][k] !== v) diffs.push(`<${b.tag} class="${b.cls}">${pseudo === 'element' ? '' : pseudo} ${k}: ${v} as written, ${c.styles[pseudo][k]} on a canvas`);
        }
      }
    });
    if (diffs.length) findings.push(`${names[i]}: ${diffs.length} differences; ${diffs.slice(0, 4).join('; ')}`);
  }
} finally {
  await browser.close();
}
const summary = {
  source: sha, cases: Object.keys(CASES).length, elementsCompared: compared, findings: findings.length,
};
fs.writeFileSync(path.join(out, 'check', 'host.json'), `${JSON.stringify({ ...summary, list: findings }, null, 1)}\n`);
console.log(JSON.stringify(summary));
for (const f of findings) console.log(`- ${f.slice(0, 600)}`);
if (findings.length) process.exitCode = 1;
