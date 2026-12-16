#!/usr/bin/env node
// Builds local harness pages for every component card, framed the way the system page frames a preview: the
// system's tokens.css (compiled from tokens.json as the platform does) and bundle.css preloaded, React 18.3.1 and
// components/bundle.js loaded, <html data-theme> set. One page per card and theme under out/check/cards/, plus
// out/check/cards/index.json listing them. theme-check.mjs opens the Modal card's page.
//   node check-cards.mjs [--run]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileTokensCss } from './lib/tokens-css.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// React 18.3.1, as Claude Design frames a card (aliased, so the workspace's React 19 is untouched).
const require = createRequire(import.meta.url);
const umd = (pkg, file) => path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'umd', file);
const comp = path.join(HERE, 'out/project/components');
const outDir = path.join(HERE, 'out/check/cards');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'tokens.css'), compileTokensCss(JSON.parse(fs.readFileSync(path.join(HERE, 'out/project/tokens.json'), 'utf8'))));
const THEMES = ['light', 'dark'];
const rel = (p) => path.relative(outDir, p).split(path.sep).join('/');
const head = [
  '<link rel="stylesheet" href="tokens.css">',
  `<link rel="stylesheet" href="${rel(path.join(comp, 'bundle.css'))}">`,
  `<script src="${rel(umd('react-18', 'react.production.min.js'))}"></script>`,
  `<script src="${rel(umd('react-dom-18', 'react-dom.production.min.js'))}"></script>`,
  `<script src="${rel(path.join(comp, 'bundle.js'))}"></script>`,
].join('\n');
const pages = [];
for (const name of fs.readdirSync(comp).filter(n => fs.existsSync(path.join(comp, n, 'preview.html'))).sort()) {
  const card = fs.readFileSync(path.join(comp, name, 'preview.html'), 'utf8').replace(/^<!--[^\n]*-->\n/, '');
  for (const theme of THEMES) {
    const file = `${name}-${theme}.html`;
    const html = card
      .replace(/<html([^>]*)>/i, `<html$1 data-theme="${theme}">`)
      .replace(/<head>/i, `<head>\n${head}`);
    fs.writeFileSync(path.join(outDir, file), html);
    pages.push({ name, theme, file });
  }
}
fs.writeFileSync(path.join(outDir, 'index.json'), `${JSON.stringify(pages, null, 1)}\n`);
console.log(JSON.stringify({ cards: new Set(pages.map(p => p.name)).size, pages: pages.length }));

// --run: open every page in the render's pinned headless Chromium. Each must load with no console errors or page
// errors and show its card: visible, with content. Exits 1 on any failure.
if (process.argv.includes('--run')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
  const failures = [];
  try {
    for (const p of pages) {
      const page = await context.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]); });
      page.on('pageerror', e => errors.push(String(e.message).split('\n')[0]));
      await page.goto(pathToFileURL(path.join(outDir, p.file)).href);
      await page.waitForTimeout(150);
      const shown = await page.evaluate(() => {
        const root = document.querySelector('.card') ?? document.body.firstElementChild;
        if (!root) return { ok: false, why: 'no card element' };
        const r = root.getBoundingClientRect();
        const els = root.querySelectorAll('*').length;
        return { ok: r.width > 0 && r.height > 40 && els > 2, why: `size ${Math.round(r.width)}x${Math.round(r.height)}, ${els} elements` };
      });
      if (errors.length || !shown.ok) failures.push(`${p.file}: ${errors[0] ?? shown.why}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ checked: pages.length, failures }, null, 1));
  if (failures.length) process.exit(1);
}
