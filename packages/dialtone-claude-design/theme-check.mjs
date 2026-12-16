#!/usr/bin/env node
// Theme scoping on the cards' harness, in the render's pinned headless Chromium (check-cards.mjs writes the pages; run
// it first). A dark container in a light page and a light container in a dark page, each with a checked checkbox, a
// checked switch and token-colored text: each must look like its own theme's reference, not its root's. And the Modal
// card's dark dialog must carry the dark tokens. Any miss fails: exit 1.
// Receipt: out/check/theme.json.
//   node theme-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cardsDir = path.join(HERE, 'out/check/cards');
const sha = JSON.parse(fs.readFileSync(path.join(HERE, 'out/role-data.json'), 'utf8')).source.sha;
const { chromium } = await import('playwright');

const browser = await chromium.launch({ headless: true });
const findings = [];
try {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
  // Written to out/check, with its stylesheets by relative path: the file holds no checkout path.
  const fixture = (root, island) => `<!doctype html><html lang="en" data-theme="${root}"><head><meta charset="utf-8">
<link rel="stylesheet" href="cards/tokens.css"><link rel="stylesheet" href="../project/components/bundle.css"></head>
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
      const inner = getComputedStyle(s.querySelector('.d-toggle__inner'));
      return [k, { checkbox: `${cb.backgroundImage}|${cb.backgroundColor}`, toggle: inner.backgroundColor + inner.backgroundImage, text: getComputedStyle(s.querySelector('p')).color }];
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
      if (!ok) findings.push({ card: 'fixture', message: `${name}: the ${k} doesn't follow its own data-theme` });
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
  const darkDialog = modal && modal.got === modal.want && modal.got !== modal.root;
  theme['Modal card: dark dialog'] = darkDialog ? 'carries the dark tokens' : `wrong: ${JSON.stringify(modal)}`;
  if (!darkDialog) findings.push({ card: 'Modal', message: 'the dark dialog in the light card doesn\'t carry the dark tokens' });
  await context.close();
  const summary = { source: sha, failures: findings.length, theme };
  fs.writeFileSync(path.join(HERE, 'out/check/theme.json'), `${JSON.stringify({ ...summary, findings }, null, 1)}\n`);
  console.log(JSON.stringify({ ...summary, findings }, null, 1));
  if (findings.length) process.exitCode = 1;
} finally {
  await browser.close();
}
