#!/usr/bin/env node
// Accessibility pass on the component cards, in Light and Dark, in the render's pinned headless Chromium, on the harness
// pages check-cards.mjs writes (run it first). On every page:
//   names     every control Chromium exposes (button, link, tab, checkbox, radio, switch, menu item, option, combobox,
//             text field, slider…) and doesn't hide has a computed accessible name (CDP Accessibility.getFullAXTree);
//   ids       no id is used twice, and every for, aria-labelledby, aria-describedby and aria-controls resolves;
//   focus     every visible control the keyboard reaches (Tab) changes how it, its parent or its first child looks
//             (outline, box-shadow, border or background) from its unfocused state;
//   contrast  each visible text run against the background behind it (the nearest opaque background-color, with
//             translucent layers composited), 4.5:1, or 3:1 at 24px (18.66px bold). Text over a background image or
//             gradient, disabled controls and screen-reader-only text are skipped.
// And the theme fixture: a dark container in a light page and a light container in a dark page, each with a checked
// checkbox, a checked switch and token-colored text; each must look like its own theme's reference, not its root's.
// The Modal card's dark dialog must carry the dark tokens.
//
// Findings in Dialtone's own components that this system doesn't change are listed as upstream with their reason
// (lib/upstream.mjs: Dialtone's color pairs, a closed combobox's references and a few docs examples). Anything else
// fails: exit 1.
// Receipt: out/check/a11y.json.
//   node a11y-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { upstreamFor } from './lib/upstream.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cardsDir = path.join(HERE, 'out/check/cards');
const pages = JSON.parse(fs.readFileSync(path.join(cardsDir, 'index.json'), 'utf8'));
const sha = JSON.parse(fs.readFileSync(path.join(HERE, 'out/role-data.json'), 'utf8')).source.sha;
const { chromium } = await import('playwright');

// Upstream (lib/upstream.mjs, shared with the generator and role-check.mjs): a finding that matches is Dialtone's (its
// own tokens or component markup), reported with the reason and not counted as a failure of this system. Everything in
// the card's own chrome (labels, captions) is ours.
const RULE_OF = { names: 'name', ids: 'ids', focus: 'focus', contrast: 'contrast' };

// ---------------------------------------------------------------- in the page
function audit () {
  const card = document.querySelector('.card') ?? document.body;
  const out = { ids: [], contrast: [] };
  const seen = new Map();
  for (const el of card.querySelectorAll('[id]')) {
    if (seen.has(el.id)) out.ids.push({ message: `id "${el.id}" is used twice`, path: path(el) });
    else seen.set(el.id, el);
  }
  for (const a of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) {
    for (const el of card.querySelectorAll(`[${a}]`)) {
      for (const id of el.getAttribute(a).split(/\s+/).filter(Boolean)) if (!document.getElementById(id)) out.ids.push({ message: `${a} points at "${id}", which isn't there`, path: path(el) });
    }
  }
  function path (el) {
    const parts = [];
    for (let e = el; e && e !== card && parts.length < 4; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}${e.classList[0] ? `.${e.classList[0]}` : ''}`);
    return parts.join(' > ');
  }
  // Any CSS color → sRGB 0-255 with alpha, through a canvas, so oklch() and color-mix() read like rgb().
  const ctx = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const rgba = (c) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const lum = (c) => [c.r, c.g, c.b]
    .map(v => v / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const page = rgba(getComputedStyle(document.documentElement).backgroundColor);
  const background = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null;
      const c = rgba(cs.backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    let bg = page.a >= 1 ? page : over(page, { r: 255, g: 255, b: 255, a: 1 });
    for (const l of layers.reverse()) bg = over(l, bg);
    return bg;
  };
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  const done = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || done.has(el)) continue;
    done.add(el);
    if (el.closest('svg, [aria-hidden="true"], :disabled, [aria-disabled="true"], [class*="--disabled"], [disabled]')) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width <= 1 || r.height <= 1 || cs.visibility === 'hidden' || Number(cs.opacity) === 0 || (cs.position === 'absolute' && cs.clip !== 'auto')) continue;
    if (el.offsetParent === null && cs.position !== 'fixed') continue;
    const bg = background(el);
    if (!bg) continue;
    out.runs = (out.runs ?? 0) + 1;
    let fg = rgba(cs.color);
    let alpha = 1;
    for (let e = el; e && e !== card; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity);
    fg = over({ ...fg, a: fg.a * alpha }, bg);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    const min = large ? 3 : 4.5;
    const got = ratio(fg, bg);
    if (got < min - 0.005) {
      const inComponent = !!el.closest('section.example > div, .frame, .cell') && !el.matches('.label, figcaption');
      out.contrast.push({ message: `${got.toFixed(2)}:1 under ${min}:1: "${n.textContent.trim().slice(0, 40)}"`, path: path(el), inComponent, classes: el.className && typeof el.className === 'string' ? el.className : '' });
    }
  }
  return out;
}

// Focus styles of an element and its neighbors, to compare unfocused with focused. The grandparent counts because a
// choice card draws focus on the card, two levels above its visually hidden input.
function look (el) {
  const pick = (e) => { if (!e) return ''; const cs = getComputedStyle(e); return [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.boxShadow, cs.borderColor, cs.backgroundColor].join('|'); };
  return [pick(el), pick(el.parentElement), pick(el.parentElement?.parentElement), pick(el.firstElementChild)].join('#');
}

const CONTROL_ROLES = new Set(['button', 'link', 'tab', 'checkbox', 'radio', 'switch', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'combobox', 'textbox', 'searchbox', 'slider', 'spinbutton', 'treeitem']);

const browser = await chromium.launch({ headless: true });
const findings = [];
const upstream = [];
const counts = { pages: 0, controls: 0, focusChecked: 0, textRuns: 0 };
const record = (f) => {
  const up = upstreamFor({ card: f.card, rule: RULE_OF[f.check], message: f.message, inComponent: f.inComponent });
  if (up) upstream.push({ ...f, why: up.why }); else findings.push(f);
};
try {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
  for (const p of pages) {
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.join(cardsDir, p.file)).href);
    await page.waitForTimeout(150);
    counts.pages++;
    // Names, from Chromium's accessibility tree.
    const cdp = await context.newCDPSession(page);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    for (const n of nodes) {
      const role = n.role?.value;
      if (n.ignored || !CONTROL_ROLES.has(role)) continue;
      counts.controls++;
      if (!(n.name?.value ?? '').trim()) {
        const where = n.backendDOMNodeId ? await cdp.send('DOM.describeNode', { backendNodeId: n.backendDOMNodeId }).then(d => `${d.node.localName}${(d.node.attributes ?? []).reduce((s, v, i, a) => (a[i - 1] === 'class' ? `${s}.${v.split(' ')[0]}` : s), '')}`).catch(() => '') : '';
        record({ check: 'names', card: p.name, theme: p.theme, message: `a ${role} with no accessible name`, path: where });
      }
    }
    await cdp.detach();
    // Ids and contrast.
    const res = await page.evaluate(`(${audit.toString()})()`);
    for (const f of res.ids) record({ check: 'ids', card: p.name, theme: p.theme, ...f });
    for (const f of res.contrast) record({ check: 'contrast', card: p.name, theme: p.theme, ...f });
    counts.textRuns += res.runs ?? 0;
    // Focus: Tab through the card; each control the keyboard reaches must change how it looks.
    const before = await page.evaluate(`(() => { const look = ${look.toString()}; const els = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(e => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); window.__els = els; return els.map(look); })()`);
    const reached = new Set();
    for (let i = 0; i < before.length + 2; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(`(() => { const look = ${look.toString()}; const i = window.__els.indexOf(document.activeElement); return i < 0 ? null : { i, now: look(document.activeElement), path: document.activeElement.tagName.toLowerCase() + '.' + (document.activeElement.classList[0] ?? '') }; })()`);
      if (!r || reached.has(r.i)) continue;
      reached.add(r.i);
      counts.focusChecked++;
      if (r.now === before[r.i]) record({ check: 'focus', card: p.name, theme: p.theme, message: 'no visible change on keyboard focus', path: r.path });
    }
    await page.close();
  }
  // The theme fixture.
  const fixture = (root, island) => `<!doctype html><html lang="en" data-theme="${root}"><head><meta charset="utf-8">
<link rel="stylesheet" href="${pathToFileURL(path.join(cardsDir, 'tokens.css')).href}"><link rel="stylesheet" href="${pathToFileURL(path.join(HERE, 'out/project/components/bundle.css')).href}"></head>
<body class="dt-text-body-md">${['root', 'island'].map(k => `<section id="${k}"${k === 'island' ? ` data-theme="${island}"` : ''}>
<input type="checkbox" class="d-checkbox" checked aria-label="Checked"><button role="switch" type="button" aria-checked="true" aria-label="On" class="d-toggle d-toggle--checked"><span class="d-toggle__inner"></span></button><p style="color: var(--dt-color-foreground-primary)">Text</p></section>`).join('')}</body></html>`;
  const theme = {};
  const probe = async (root, island) => {
    const file = path.join(HERE, 'out/check', `theme-${root}-with-${island}.html`);
    fs.writeFileSync(file, fixture(root, island));
    const page = await context.newPage();
    await page.goto(pathToFileURL(file).href);
    const v = await page.evaluate(() => Object.fromEntries(['root', 'island'].map(k => {
      const s = document.getElementById(k);
      const cb = getComputedStyle(s.querySelector('.d-checkbox'));
      return [k, { checkbox: `${cb.backgroundImage}|${cb.backgroundColor}`, toggle: getComputedStyle(s.querySelector('.d-toggle__inner')).backgroundColor + getComputedStyle(s.querySelector('.d-toggle__inner')).backgroundImage, text: getComputedStyle(s.querySelector('p')).color }];
    })));
    await page.close();
    return v;
  };
  const lightIn = await probe('dark', 'light');
  const darkIn = await probe('light', 'dark');
  // References: the root sections, where each theme applies plainly.
  const ref = { light: darkIn.root, dark: lightIn.root };
  for (const [name, got, want, wrong] of [['dark in light', darkIn.island, ref.dark, ref.light], ['light in dark', lightIn.island, ref.light, ref.dark]]) {
    for (const k of ['checkbox', 'toggle', 'text']) {
      const ok = got[k] === want[k] && got[k] !== wrong[k];
      theme[`${name}: ${k}`] = ok ? 'follows its own theme' : `wrong: ${got[k].slice(0, 80)}`;
      if (!ok) findings.push({ check: 'theme', card: 'fixture', message: `${name}: the ${k} doesn't follow its own data-theme` });
    }
  }
  // The Modal card's dark dialog (Dialtone's content-mode="dark") carries the dark tokens in the light card.
  const page = await context.newPage();
  await page.goto(pathToFileURL(path.join(cardsDir, 'Modal-light.html')).href);
  const modal = await page.evaluate(() => {
    const d = document.querySelector('dialog[data-theme="dark"]');
    if (!d) return null;
    const probe = document.createElement('div');
    probe.setAttribute('data-theme', 'dark');
    document.body.append(probe);
    const want = getComputedStyle(probe).getPropertyValue('--dt-color-surface-primary');
    return { got: getComputedStyle(d).getPropertyValue('--dt-color-surface-primary'), want, root: getComputedStyle(document.body).getPropertyValue('--dt-color-surface-primary') };
  });
  await page.close();
  theme['Modal card: dark dialog'] = modal && modal.got === modal.want && modal.got !== modal.root ? 'carries the dark tokens' : `wrong: ${JSON.stringify(modal)}`;
  if (!(modal && modal.got === modal.want && modal.got !== modal.root)) findings.push({ check: 'theme', card: 'Modal', message: 'the dark dialog in the light card doesn\'t carry the dark tokens' });
  await context.close();
  const summary = {
    source: sha,
    counts,
    failures: findings.length,
    byCheck: Object.fromEntries(['names', 'ids', 'focus', 'contrast', 'theme'].map(c => [c, { failures: findings.filter(f => f.check === c).length, upstream: upstream.filter(f => f.check === c).length }])),
    theme,
  };
  fs.writeFileSync(path.join(HERE, 'out/check/a11y.json'), `${JSON.stringify({ ...summary, findings, upstream }, null, 1)}\n`);
  console.log(JSON.stringify({ ...summary, findings: findings.slice(0, 40) }, null, 1));
  if (findings.length) process.exitCode = 1;
} finally {
  await browser.close();
}
