#!/usr/bin/env node
// Independent spot-check of the generated system against dialpad/dialtone's source token JSON.
//
//   node check.mjs [--run]
//
// 1. Resolves a sample of tokens straight from the source JSON (Tokens Studio references and simple
//    math, no Style Dictionary) for each theme (light and dark).
// 2. Writes out/check/harness-bundle.html (loads components/bundle.css) and harness-tokensjson.html
//    (loads a tokens.css compiled from tokens.json the way format.md describes). Each page renders a
//    probe per token per theme, once with the token and once with the expected literal, and records
//    the browser's computed values in window.__check.
// 3. --run opens both pages in the render's pinned headless Chromium and exits 1 unless every probe passes: a sampled
//    token the page doesn't define fails like a wrong value does (EXPECTED_ABSENT_BY_PAGE lists the tokens a page may
//    lack, with the reason: none for bundle.css), and the number of probes must match the sample.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileTokensCss } from './lib/tokens-css.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const tokens = JSON.parse(fs.readFileSync(path.join(OUT, 'project/tokens.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(OUT, 'report.json'), 'utf8'));
const pkgDir = path.join(HERE, '.work', report.source.sha, 'packages/dialtone-tokens');
const tokDir = path.join(pkgDir, 'tokens');

// --- source resolution ------------------------------------------------------------------
const metadata = JSON.parse(fs.readFileSync(path.join(tokDir, '$metadata.json'), 'utf8'));
const themesFull = JSON.parse(fs.readFileSync(path.join(tokDir, '$themes.json'), 'utf8'));
const sdTheme = (group, name) => themesFull.find(t => t.group === group && t.name === name);
const LAYERS = {
  light: [['base', 'light'], ['dp', 'light']],
  dark: [['base', 'dark'], ['dp', 'dark']],
};
function setsFor (themeId) {
  const selected = new Set();
  for (const [g, n] of LAYERS[themeId]) for (const [set, state] of Object.entries(sdTheme(g, n).selectedTokenSets)) if (state !== 'disabled') selected.add(set);
  return metadata.tokenSetOrder.filter(s => selected.has(s));
}
function flatten (node, p, out, file) {
  if (!node || typeof node !== 'object') return;
  if ('value' in node) { out.set(p.join('.'), { value: node.value, modify: node.$extensions?.['studio.tokens']?.modify, file }); return; }
  for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) flatten(v, [...p, k], out, file);
}
function sourceTree (themeId) {
  const map = new Map();
  for (const set of setsFor(themeId)) flatten(JSON.parse(fs.readFileSync(path.join(tokDir, `${set}.json`), 'utf8')), [], map, set);
  return map;
}
function resolveSource (map, p, depth = 0) {
  const t = map.get(p);
  if (!t) throw new Error(`missing ${p}`);
  if (t.modify) throw new Error(`modifier on ${p}`);
  if (depth > 30) throw new Error('too deep');
  let v = String(t.value);
  v = v.replace(/\{([^}]+)\}/g, (m, ref) => resolveSource(map, ref, depth + 1));
  // Simple math: "8px * 2", "10px * 1.6", "0.5 * 16px"
  if (/^[\d.\s*+\-/a-z%()]+$/i.test(v) && /[*/+]/.test(v) && !/[a-z]{3,}\(/i.test(v)) {
    const unit = (v.match(/px|rem|%/) || [''])[0];
    const expr = v.replace(/px|rem|%/g, '');
    if (/^[\d.\s*+\-/()]+$/.test(expr)) v = `${Math.round(Function(`return (${expr})`)() * 1000) / 1000}${unit}`;
  }
  return v;
}

const SAMPLE = [
  ['color.purple.400', 'color'], ['color.black.900', 'color'], ['color.magenta.500', 'color'], ['color.brand.purple', 'color'],
  ['color.foreground.primary', 'color'], ['color.foreground.secondary', 'color'], ['color.foreground.critical', 'color'],
  ['color.surface.primary', 'color'], ['color.surface.secondary', 'color'], ['color.surface.contrast', 'color'],
  ['color.link.primary', 'color'], ['color.border.default', 'color'],
  ['spacing.200', 'width'], ['size.radius.400', 'width'], ['font.size.200', 'width'], ['layout.24px', 'width'],
];

// Sampled tokens this resolver can't compute, each with its reason. Any other unresolved sample fails the run, so the
// sample can't shrink unnoticed.
const UNCHECKABLE = {
  'color.border.default': 'its source value uses a Tokens Studio color modifier, which this resolver doesn\'t compute',
};
const expected = {};
const notCheckable = [];
const unexpectedUncheckable = [];
for (const themeId of Object.keys(LAYERS)) {
  const map = sourceTree(themeId);
  expected[themeId] = {};
  for (const [p, kind] of SAMPLE) {
    try {
      let v = resolveSource(map, p);
      if (kind === 'width' && v.endsWith('rem')) v = `${parseFloat(v) * 10}px`; // Dialtone's 10px root
      expected[themeId][p] = { name: `--dt-${p.replace(/\./g, '-')}`, kind, value: v };
    } catch (e) {
      notCheckable.push(`${themeId} ${p}: ${UNCHECKABLE[p] ?? e.message}`);
      // A listed token is excused only for the failure it's listed for (a modifier on its own value), not a modifier
      // on a token it references, a missing token or any other error.
      if (!UNCHECKABLE[p] || e.message !== `modifier on ${p}`) unexpectedUncheckable.push(`${themeId} ${p}: ${e.message}`);
    }
  }
}

// --- harness pages ------------------------------------------------------------------------
// Tokens a page may lack without failing, by page, each with its reason. bundle.css must define every sampled token.
// tokens.json holds the pickers only: base colors are left out on purpose (use-dialtone deprecates them), and so are the
// families the pickers don't have (font sizes).
const EXPECTED_ABSENT_BY_PAGE = {
  'bundle.css': [],
  'tokens.json compiled': ['--dt-color-purple-400', '--dt-color-black-900', '--dt-color-magenta-500', '--dt-font-size-200'],
};
const harness = (stylesheetHref, label, EXPECTED_ABSENT = EXPECTED_ABSENT_BY_PAGE[label]) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${label}</title>
<link rel="stylesheet" href="${stylesheetHref}">
<style>body{margin:0;font:13px system-ui} .panel{padding:12px;margin:8px;background:var(--dt-color-surface-primary);color:var(--dt-color-foreground-primary);border:1px solid var(--dt-color-border-default);border-radius:var(--dt-size-radius-400)} .p{display:block;height:4px}</style>
</head><body>
<div id="root"></div>
<script>
const EXPECTED = ${JSON.stringify(expected)};
const root = document.getElementById('root');
const results = [];
for (const [theme, toks] of Object.entries(EXPECTED)) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.setAttribute('data-theme', theme);
  panel.innerHTML = '<b>' + theme + '</b> <span class="dt-text-body-md">The quick brown fox</span>';
  root.appendChild(panel);
  for (const [p, e] of Object.entries(toks)) {
    const a = document.createElement('i'); const b = document.createElement('i');
    a.className = b.className = 'p';
    if (e.kind === 'color') { a.style.color = 'var(' + e.name + ')'; b.style.color = e.value; }
    else { a.style.width = 'var(' + e.name + ')'; b.style.width = e.value; }
    panel.append(a, b);
    const prop = e.kind === 'color' ? 'color' : 'width';
    const present = getComputedStyle(panel).getPropertyValue(e.name).trim() !== '';
    const got = getComputedStyle(a)[prop], want = getComputedStyle(b)[prop];
    results.push({ theme, token: e.name, got, want, present, ok: present && got === want });
  }
}
const EXPECTED_ABSENT = ${JSON.stringify(EXPECTED_ABSENT)};
const absent = [...new Set(results.filter(r => !r.present).map(r => r.token))];
window.__check = { label: ${JSON.stringify(label)}, total: results.length, passed: results.filter(r => r.ok).length, absent, failed: results.filter(r => !r.ok && !(r.present === false && EXPECTED_ABSENT.includes(r.token))), sample: results.slice(0, 2) };
</script></body></html>
`;

const checkDir = path.join(OUT, 'check');
fs.mkdirSync(checkDir, { recursive: true });
fs.writeFileSync(path.join(checkDir, 'tokens-compiled.css'), compileTokensCss(tokens));
fs.writeFileSync(path.join(checkDir, 'harness-bundle.html'), harness('../project/components/bundle.css', 'bundle.css'));
fs.writeFileSync(path.join(checkDir, 'harness-tokensjson.html'), harness('tokens-compiled.css', 'tokens.json compiled'));
fs.writeFileSync(path.join(checkDir, 'expected.json'), JSON.stringify({ expected, notCheckable }, null, 2));
// The cover as the preview frame shows it: tokens.css (compiled), bundle.css, then the file, per theme.
const cover = fs.readFileSync(path.join(OUT, 'project/components/Cover/preview.html'), 'utf8');
for (const id of tokens.color.themes.map(t => t.id)) {
  fs.writeFileSync(path.join(checkDir, `cover-${id}.html`), cover
    .replace('<html lang="en">', `<html lang="en" data-theme="${id}">`)
    .replace('<head>', '<head><link rel="stylesheet" href="tokens-compiled.css"><link rel="stylesheet" href="../project/components/bundle.css">'));
}
const sampled = Object.values(expected).reduce((s, x) => s + Object.keys(x).length, 0);
console.log(JSON.stringify({ sampled, notCheckable }, null, 2));

if (process.argv.includes('--run')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  const failures = unexpectedUncheckable.map(n => `sample token not checkable: ${n}`);
  const results = {};
  try {
    for (const file of ['harness-bundle.html', 'harness-tokensjson.html']) {
      const page = await browser.newPage();
      await page.goto(pathToFileURL(path.join(checkDir, file)).href);
      const r = await page.evaluate(() => window.__check);
      await page.close();
      results[file] = { total: r.total, passed: r.passed, absent: r.absent, failed: r.failed.length };
      if (r.total !== sampled) failures.push(`${file}: ${r.total} probes, the sample has ${sampled}`);
      for (const f of r.failed) failures.push(`${file}: ${f.theme} ${f.token}: ${f.present ? `got ${f.got}, want ${f.want}` : 'not defined'}`);
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ results, failures }, null, 1));
  if (failures.length) process.exit(1);
}
