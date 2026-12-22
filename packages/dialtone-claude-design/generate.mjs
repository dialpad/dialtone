#!/usr/bin/env node
// Generates the "Dialtone Product Design System" (Claude Design) from dialpad/dialtone.
//
//   node generate.mjs [--out ./out] [--work ./.work] [--index <design-system.json>]
//
// Reads the sources (docs pages and their examples, the Combinator's presets, token metadata, guidance) through git at
// HEAD of the workspace this package is in. Takes the components, icons, token CSS and dialtone-css from the published
// @dialpad/dialtone and @dialpad/dialtone-icons at HEAD's versions (render/published.mjs), fetched from npm into
// --work. At a release tag those are the packages that release shipped. --out is replaced on each run, so it must be
// empty or an earlier output; --work, inside this package, holds the published packages, the extracted sources and the
// render jobs.
// --index is the published system's design-system.json, whose createdOnFiles and convertedFrom carry over (optional).
//
// Takes the four token files it needs (base and dp, light and dark) and dialtone-css from the published package;
// renders the docs' component examples; then writes out/project/: tokens.json, components/bundle.css
// (tokens re-scoped to [data-theme], text style classes, dialtone-css), components/bundle.js (Icon), the component
// cards and READMEs, README.md, design-system.json and the cover, plus out/report.json, out/role-data.json (for
// role-check.mjs) and out/manifest.json (every project file's sha256). Same commit in, same files out: every date comes
// from the source commit.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTokens } from './lib/build-tokens.mjs';
import { buildCss } from './lib/build-css.mjs';
import { buildComponents, prepareTemplate, presetPage, README_SAMPLES, LEGACY_CLASSES, copyable, COPYABLE_CLASSES, COMPONENT_NOTES, README_LEAVE, README_UNRENDERED, unrenderedProblems, linksWithTo, mountLinesByPage, missingMountLines, tableBaseErrors } from './lib/components.mjs';
import crypto from 'node:crypto';
import { upstreamFor, cardOf } from './lib/upstream.mjs';
import { readSection, checkSections } from './lib/readme-sections.mjs';
import { statePairs, layoutPx } from './lib/states.mjs';
import { COMBO_PREFIX, classMap, visualAxes, gridShape } from './lib/combos.mjs';
import { buildIcons } from './lib/icons.mjs';
import { primitiveItems, primitiveMap, primitivesSection, stackDeclarations, foldStops } from './lib/primitives.mjs';
import { mountedItems, mountedContexts, mountedModel, mountedBundle, checkMounted, checkTypes, checkUnions, exampleOf, mountFitData, withInert, stableIds, checkInitialsSource, unwrapInside, textsLine, groupLine, andList, ticked } from './lib/mounted.mjs';
import { react18 } from './lib/react18.mjs';
import { hostRules, hostRoots } from './lib/host.mjs';
import { cssClassSet } from './render/clean.mjs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { parseCustomProperties, mergeMaps, makeResolver, NAME_RE, COLOR_RE, LENGTH_RE, isColorAlias, hasForbidden } from './lib/css-values.mjs';
import { skillRule, colorDocs, chartGuide, recipes, componentDocs, EXCLUDED_DOCS_PAGES, NOT_COMPONENT_PAGES, docsPageNames, excludedMention, PATHS as GUIDANCE_PATHS } from './lib/guidance.mjs';
import { RULES, readmeChecklist, checkHtml, checkStyles, stylesFromHtml, styleKey, tokenFamily } from './lib/roles.mjs';
import { parseArgs } from 'node:util';
import { converter, parse as parseColor } from 'culori';
import { fetchPublished, dialtone as published, icons as publishedIcons } from './render/published.mjs';
import { resolveSource } from './lib/build-tokens.mjs';
import { withGuide } from './lib/guide.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
// An unknown flag stops the run, so a mistyped --out can't fall back to replacing the default folder.
const { values: args } = parseArgs({ options: { out: { type: 'string' }, work: { type: 'string' }, index: { type: 'string' } } });
const OUT = path.resolve(args.out ?? path.join(HERE, 'out'));
const WORK = path.resolve(args.work ?? path.join(HERE, '.work'));
const INDEX_IN = args.index;
// Written into every output, so a folder holding anything else is never replaced.
const OUTPUT_MARKER = '.dialtone-claude-design-output';
{
  const stop = (msg) => { console.error(`generate: ${msg}`); process.exit(2); };
  // The published packages resolve their dependencies from this workspace's install, which the commit's lockfile pins.
  if (path.relative(HERE, WORK).startsWith('..')) stop('--work must be inside this package');
  if (fs.existsSync(OUT) && fs.readdirSync(OUT).length && !fs.existsSync(path.join(OUT, OUTPUT_MARKER))) {
    stop(`${OUT} has files that aren't an earlier output of this generator, and --out is replaced on each run`);
  }
}
// The render scripts this starts, and anything that formats a date, run in UTC.
process.env.TZ = 'UTC';
const source = resolveSource(REPO, 'HEAD');
const publishedDir = path.join(WORK, 'published');
const publishedInputs = fetchPublished(publishedDir, source.dialtoneVersion);
process.env.DIALTONE_PUBLISHED_DIR = publishedDir;

const SYSTEM_TITLE = 'Dialtone Product Design System';
const NAMESPACE = 'DialtoneProduct';
// Who design-system.json names as the last change: the team, not a person.
const PUBLISHER = 'Dialtone team';

// Claude Design themes: id, name, token files (later wins), color-scheme. Light and dark only (the system's owners
// chose to ship no high contrast themes).
const THEMES = [
  { id: 'light', name: 'Light', layers: ['base-light', 'dp-light'], scheme: 'light', selector: ':root, [data-theme="light"]' },
  { id: 'dark', name: 'Dark', layers: ['base-dark', 'dp-dark'], scheme: 'dark', selector: '[data-theme="dark"]' },
];

const report = { errors: [], skipped: [], counts: {} };
const skip = (name, reason) => report.skipped.push({ name, reason });

// ---------------------------------------------------------------- build
const built = await buildTokens({ repo: REPO, source, workRoot: WORK, tokensCss: published.tokensCss });
const dialtoneCss = await buildCss({ repo: REPO, sha: source.sha, root: path.resolve(built.pkgDir, '../..'), noLayersCss: published.noLayersCss() });
const sdMaps = Object.fromEntries(Object.entries(built.css).map(([k, v]) => [k, parseCustomProperties(v)]));
// Dialtone sizes its rem tokens for a 10px root (dialtone-css globals: `html, body { font-size: 10px }`).
// A Claude Design canvas keeps the browser's root size, so every rem becomes px at 10px, the same
// conversion Dialtone's own postcss/rem-to-px.js makes for embedded use.
const remToPx = (v) => v.replace(/(-?\d*\.?\d+)rem\b/g, (m, n) => `${Math.round(Number(n) * 10 * 1000) / 1000}px`);
const themeMaps = Object.fromEntries(THEMES.map(t => {
  const merged = mergeMaps(...t.layers.map(l => sdMaps[l]));
  for (const [k, v] of merged) merged.set(k, remToPx(v));
  return [t.id, merged];
}));
// Workaround until a release ships dialtone #1783 (DLT-3958): the published non-layered tokens emit
// --dt-avatar-anchor-hue as the accent color, var(--dt-shell-base-color-accent), where avatar.less needs a number of
// degrees in a calc(), so initials avatars would draw no background. Dialtone's dt/avatar/anchorHue transform makes the
// number: the accent's OKLCH hue, rounded to one decimal. This makes the same number, and steps aside once the published
// value is a number. The checks below fail if the hue isn't one.
const ANCHOR_HUE = '--dt-avatar-anchor-hue';
const anchorHuePatch = {};
for (const t of THEMES) {
  if (themeMaps[t.id].get(ANCHOR_HUE) !== 'var(--dt-shell-base-color-accent)') continue;
  const accent = makeResolver(themeMaps[t.id])('--dt-shell-base-color-accent');
  const color = parseColor(accent);
  if (!color) throw new Error(`--dt-shell-base-color-accent in ${t.id} is "${accent}", not a color: can't compute the avatar hue`);
  const { h = 0 } = converter('oklch')(color);
  themeMaps[t.id].set(ANCHOR_HUE, String(Math.round(h * 10) / 10));
  anchorHuePatch[t.id] = `computed from the accent ${accent}`;
}
const resolvers = Object.fromEntries(THEMES.map(t => [t.id, makeResolver(themeMaps[t.id])]));
const light = themeMaps.light;
const allNames = [...light.keys()];

// Source metadata: deprecations and descriptions, keyed by CSS name.
const deprecated = new Map();
const descriptions = new Map();
{
  const tokensDir = path.join(built.pkgDir, 'tokens');
  const files = ['root.json', 'base/default.json', 'base/dark.json', 'theme/dp/default.json', 'theme/dp/dark.json', 'theme/dp/high-contrast.json', 'theme/dp/high-contrast-dark.json'];
  const walk = (node, p, withDescriptions) => {
    if (!node || typeof node !== 'object') return;
    if ('value' in node || '$value' in node) {
      const name = `--dt-${p.join('-')}`;
      if (node.$deprecated) deprecated.set(name, String(node.$deprecated));
      const d = node.$description ?? node.description;
      if (withDescriptions && d && !descriptions.has(name)) descriptions.set(name, String(d).trim());
      return;
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...p, k], withDescriptions);
  };
  for (const f of files) walk(JSON.parse(fs.readFileSync(path.join(tokensDir, f), 'utf8')), [], true);
  // The component token files (tokens/components/<name>/*.json) carry deprecations too (the badge's success colors):
  // the role check needs them. Their descriptions aren't read; the picker's come from the files above.
  const componentFiles = fs.readdirSync(path.join(tokensDir, 'components'), { recursive: true }).filter(f => f.endsWith('.json')).sort();
  for (const f of componentFiles) walk(JSON.parse(fs.readFileSync(path.join(tokensDir, 'components', f), 'utf8')), [], false);
}
const usageOf = (name) => {
  const d = descriptions.get(name);
  return d ? d.slice(0, 1000) : undefined;
};
const bare = (name) => name.slice(2); // --dt-x -> dt-x (Claude Design compiles it back to --dt-x)

// ---------------------------------------------------------------- tokens.json: color
// Base and semantic colors, plus the component color families Dialtone's own CSS uses: buttons
// (--dt-action-color-*), fields (--dt-inputs-color-*) and checkboxes (--dt-checkbox-color-*).
const COMPONENT_COLOR = /^--dt-(action|inputs|checkbox)-color-/;
const colorNames = allNames.filter(n => n.startsWith('--dt-color-') || COMPONENT_COLOR.test(n)).filter(n => {
  if (deprecated.has(n)) { skip(n, `deprecated: ${deprecated.get(n)}`); return false; }
  if (tokenFamily(n) === 'base') { skip(n, 'base color: use-dialtone deprecates base colors (still in components/bundle.css)'); return false; }
  if (/gradient/.test(light.get(n))) { skip(n, 'gradient, not a single color (still in components/bundle.css)'); return false; }
  return true;
});
const colorSet = new Set(colorNames);
const colorTokens = [];
for (const n of colorNames) {
  const value = {};
  let ok = true;
  for (const t of THEMES) {
    const raw = themeMaps[t.id].get(n);
    const ref = /^var\((--dt-[a-z0-9-]+)\)$/.exec(raw ?? '');
    if (ref && colorSet.has(ref[1])) { value[t.id] = `{${bare(ref[1])}}`; continue; }
    let v = resolvers[t.id](n);
    if (v === 'transparent') v = '#00000000';
    if (!COLOR_RE.test(v)) { ok = false; skip(n, `${t.id}: unreadable color value "${v}"`); break; }
    value[t.id] = v;
  }
  if (!ok) continue;
  const tok = { name: bare(n), value };
  const u = usageOf(n);
  if (u) tok.usage = u;
  colorTokens.push(tok);
}
// The editor's colour picker shows one token name per color, and Dialtone gives many tokens the same value
// (in Light, foreground-critical = border-critical = link-critical = red-600). Which of the tied names it shows
// didn't follow any order we could reproduce, so the label can't be trusted; the code (var(--dt-…)) is what counts.
// The order still helps whoever browses the list (colorRank, below).
const CORE_COLORS = ['foreground-primary', 'foreground-secondary', 'foreground-tertiary', 'surface-primary', 'surface-secondary',
  'border-default', 'border-subtle', 'foreground-critical', 'foreground-positive', 'foreground-warning'].map(s => `dt-color-${s}`);
// The overview's common picks, each printed with Dialtone's own description from the token source. The build fails
// if one has no description, so a Dialtone change that drops one is caught. Edit the list here.
const COMMON_PICKS = ['foreground-primary', 'foreground-secondary', 'foreground-tertiary', 'foreground-disabled', 'foreground-placeholder',
  'surface-primary', 'surface-secondary', 'surface-moderate', 'surface-bold', 'surface-strong', 'surface-overlay'].map(s => `dt-color-${s}`);
const ROLES = ['foreground', 'surface', 'border', 'link', 'action', 'inputs', 'checkbox', 'brand'];
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const VARIANT_WORD = /^(inverted|opaque|hover|active|overlay|backdrop|contrast|subtle|strong|bold|moderate|background|disabled|focus)$/;
// The common picks first, in list order; then every other role token that carries Dialtone's description (a usage
// note); then the role tokens without one (the rest of the core colors first); then the other families, charts last.
// Within each, plain names before variants (inverted, hover, strong…).
const colorRank = (tok) => {
  const pick = COMMON_PICKS.indexOf(tok.name);
  if (pick >= 0) return [0, pick, 0, 0];
  const m = /^dt-(?:color-([a-z]+)|([a-z]+)-color)-(.*)$/.exec(tok.name);
  const role = m[1] ?? m[2];
  const r = ROLES.indexOf(role);
  const variants = m[3].split('-').filter(w => VARIANT_WORD.test(w)).length;
  if (r < 0) return [3, role === 'chart' ? 99 : 50, variants, 0];
  if (tok.usage) return [1, r, variants, 0];
  const core = CORE_COLORS.indexOf(tok.name);
  return core >= 0 ? [2, 0, core, 0] : [2, 1 + r, variants, 0];
};
colorTokens.sort((a, b) => {
  const [x, y] = [colorRank(a), colorRank(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3] || a.name.localeCompare(b.name, 'en', { numeric: true });
});
const commonPicks = COMMON_PICKS.map(n => `- \`--${n}\`: ${usageOf(`--${n}`) ?? ''}`).join('\n');
// The primitives' class map in compose.md and the overview's layout line (lib/primitives.mjs): which props of DtStack,
// DtBox and DtText to render at every value their API lists, and one example each. The classes all come from the
// renders; the build fails if a value renders no class, or one bundle.css doesn't define. Edit the lists here.
const PRIMITIVES = [
  {
    component: 'DtStack', title: 'Stack', tag: 'dt-stack', base: 'd-stack', content: '<span>A</span><span>B</span>',
    props: ['direction', 'gap', 'align', 'justify', 'wrap'], example: { direction: 'row', gap: '200', align: 'center' },
  },
  {
    component: 'DtBox', title: 'Box', tag: 'dt-box', base: 'd-box', content: 'Box',
    props: ['padding', 'padding-inline', 'padding-block', 'surface', 'border-color', 'border-width', 'border-radius', 'shadow'],
    example: { padding: '300', surface: 'secondary', 'border-radius': '400' },
  },
  {
    component: 'DtText', title: 'Text', tag: 'dt-text', base: 'd-text', content: 'Text',
    props: ['variant', 'tone', 'strength'], example: { as: 'p', variant: 'body-md', tone: 'secondary' },
  },
];

// ---------------------------------------------------------------- tokens.json: lengths and other families
function lengthFamily (prefix, { allowNegative = false } = {}) {
  const out = [];
  for (const n of allNames.filter(x => x.startsWith(prefix))) {
    if (deprecated.has(n)) { skip(n, `deprecated: ${deprecated.get(n)}`); continue; }
    if (!allowNegative && /negative/.test(n)) { skip(n, 'negative step (kept in components/bundle.css)'); continue; }
    const v = resolvers.light(n);
    if (!LENGTH_RE.test(v)) { skip(n, `unreadable length "${v}"`); continue; }
    const tok = { name: bare(n), value: v };
    const u = usageOf(n);
    if (u) tok.usage = u;
    out.push(tok);
  }
  const px = (v) => (v.endsWith('%') ? 1e6 + parseFloat(v) : parseFloat(v));
  return out.sort((a, b) => px(a.value) - px(b.value) || a.name.localeCompare(b.name, 'en', { numeric: true }));
}
const spacing = lengthFamily('--dt-spacing-');
const layout = lengthFamily('--dt-layout-');
const radius = lengthFamily('--dt-size-radius-');
const borderWidth = lengthFamily('--dt-size-border-');
const opacity = [];
for (const n of allNames.filter(x => /^--dt-opacity-/.test(x))) {
  const v = resolvers.light(n);
  if (!/^\d*\.?\d+$/.test(v)) { skip(n, `unreadable opacity "${v}"`); continue; }
  opacity.push({ name: bare(n), value: v, ...(usageOf(n) ? { usage: usageOf(n) } : {}) });
}

const shadow = [];
for (const n of allNames.filter(x => (
  /^--dt-shadow-[a-z-]+$/.test(x) && !/-(offset-x|offset-y|blur|spread|color|type)$/.test(x)
))) {
  const value = {};
  let ok = true;
  for (const t of THEMES) {
    const v = resolvers[t.id](n);
    if (hasForbidden(v) || v.length > 400) { ok = false; skip(n, `${t.id}: unreadable shadow "${v.slice(0, 80)}"`); break; }
    value[t.id] = v;
  }
  if (ok) shadow.push({ name: bare(n), value, ...(usageOf(n) ? { usage: usageOf(n) } : {}) });
}

// ---------------------------------------------------------------- tokens.json: type
const dedupeStack = (stack, max = 200) => {
  const seen = new Set();
  const items = stack.split(',').map(s => s.trim()).filter(s => {
    const key = s.replace(/["']/g, '').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const generic = items.filter(s => /^(sans-serif|serif|monospace|system-ui)$/.test(s));
  const named = items.filter(s => !generic.includes(s) && !/emoji|symbol/i.test(s));
  const out = [];
  for (const s of named) {
    if ([...out, s, ...generic].join(', ').length > max) break;
    out.push(s);
  }
  return [...out, ...generic].join(', ');
};
const families = {
  body: dedupeStack(resolvers.light('--dt-font-family-body')),
  mono: dedupeStack(resolvers.light('--dt-font-family-mono')),
};
// The --dt-text-* styles, plus the button and field styles Dialtone's button and input CSS use.
const TEXT_GROUPS = [['text-headline', 'Headline'], ['text-body', 'Body'], ['text-label', 'Label'], ['text-code', 'Code'],
  ['typography-button', 'Button'], ['typography-inputs', 'Input']];
const typeGroups = [];
for (const [key, title] of TEXT_GROUPS) {
  const styleNames = allNames.filter(n => new RegExp(`^--dt-${key}-[a-z0-9]+$`).test(n));
  const styles = [];
  for (const n of styleNames) {
    if (deprecated.has(n)) { skip(n, `deprecated: ${deprecated.get(n)}`); continue; }
    const fontSize = resolvers.light(`${n}-font-size`);
    const lineHeight = resolvers.light(`${n}-line-height`);
    const fontWeight = Number(resolvers.light(`${n}-font-weight`));
    const familyRaw = light.get(`${n}-font-family`) ?? '';
    const style = { name: bare(n), fontSize, lineHeight, fontWeight };
    if (/mono/.test(familyRaw)) style.family = 'mono';
    const ls = resolvers.light(`${n}-letter-spacing`);
    if (ls && LENGTH_RE.test(ls) && ls !== '0' && ls !== '0px') style.letterSpacing = ls;
    const u = usageOf(n);
    if (u) style.usage = u;
    if (!LENGTH_RE.test(fontSize) || !(LENGTH_RE.test(lineHeight)) || !Number.isFinite(fontWeight)) {
      skip(n, `unreadable type style (${fontSize} / ${lineHeight} / ${fontWeight})`);
      continue;
    }
    styles.push(style);
  }
  if (styles.length) typeGroups.push({ name: title, family: key === 'text-code' ? 'mono' : 'body', styles });
}

const tokensJson = {
  name: SYSTEM_TITLE,
  version: 1,
  meta: {
    source: 'github',
    repo: 'dialpad/dialtone',
    ref: source.shortSha,
    package: 'packages/dialtone-tokens',
    dialtone: source.dialtoneVersion,
    dialtoneTokens: source.tokensVersion,
    paths: { tokens: ['packages/dialtone-tokens/tokens'] },
    synced: source.commitDate,
    generator: 'Dialtone Product Design System generator',
  },
  color: { themes: THEMES.map(t => ({ id: t.id, name: t.name })), tokens: colorTokens },
  type: { fonts: [], families, groups: typeGroups },
  spacing: { note: 'Dialtone spacing scale (--dt-spacing-*). Negative steps are in components/bundle.css only.', tokens: spacing },
  radius: { tokens: radius },
  shadow: { tokens: shadow },
  layout: { note: 'Dialtone layout scale (--dt-layout-*) for widths, heights and larger gaps.', tokens: layout },
  borderWidth: { tokens: borderWidth },
  opacity: { tokens: opacity },
};

// ---------------------------------------------------------------- components/bundle.css
const header = `/* Dialtone Product Design System: Dialtone's own CSS for Claude Design.
   Generated from dialpad/dialtone ${source.sha} (${source.commitDate}), @dialpad/dialtone ${source.dialtoneVersion},
   @dialpad/dialtone-tokens ${source.tokensVersion}. Three parts:
   1. Tokens: the published per-theme token files (base + dp, light and dark), unlayered, re-scoped from Dialtone's
      data-dt-mode to Claude Design's [data-theme]. Every --dt-* token is declared in full in each
      theme block, so data-theme works on any element.
   2. Text style classes, one per style in tokens.json.
   3. dialtone-css (components and d-* utilities): the published no-layers dialtone.css, minified, with dark rules
      re-scoped to [data-theme], brand-theme rules and Season @font-face removed.
   rem values are converted to px at Dialtone's 10px root (as Dialtone's postcss/rem-to-px.js does). Do not edit: regenerate. */\n`;
const blocks = THEMES.map(t => {
  const decls = [...themeMaps[t.id]].map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `${t.selector} {\n  color-scheme: ${t.scheme};\n${decls}\n}\n`;
});
// One class per text style, named as the editor names them, so `class="dt-text-body-md"` works on a canvas
// (and the editor's Text style menu can see it) without the page-compiled tokens.css.
const textClasses = `/* Text styles: one class per style in tokens.json. */\n${typeGroups.flatMap(g => g.styles)
  .map(s => `.${s.name} { font: var(--${s.name}); }`).join('\n')}\n`;
const bundleCss = `${header}${blocks.join('\n')}\n${textClasses}\n/* dialtone-css ${source.dialtoneVersion} (${source.shortSha}) */\n${dialtoneCss.min}\n`;
// Caps count the stored form: a JSON string with < written as <.
const storedSize = (s) => JSON.stringify(s).replace(/</g, '\\u003c').length;

// ---------------------------------------------------------------- README.md
const count = (arr) => arr.length;
// "Rules 4, 11 and 18": the checklist numbers of some rules, as readmeChecklist() numbers them.
const ruleNumbers = (ids) => {
  const n = ids.map(id => RULES.findIndex(r => r.id === id) + 1).sort((a, b) => a - b);
  if (n.some(x => x < 1)) throw new Error(`unknown rule in ${ids.join(', ')}`);
  return `Rules ${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};
const typeStyleCount = typeGroups.reduce((s, g) => s + g.styles.length, 0);
const date = source.commitDate.slice(0, 10);

// The color rules come from Dialtone's own guidance at the same commit: the use-dialtone skill, the color docs,
// and the tokens each component's dialtone-css stylesheet assigns.
const skillColor = skillRule(REPO, source.sha, 'Color');
const docs = colorDocs(REPO, source.sha);
const styleSet = new Set(typeGroups.flatMap(g => g.styles.map(s => s.name)));
const showValue = (v) => v.replace(/var\((--dt-[a-z0-9-]+)\)/g, (m, t) => (styleSet.has(t.slice(2)) ? `\`${t.slice(2)}\` (class)` : `\`${t}\``));
const recipeLines = recipes(REPO, source.sha).map(r => `- **${r.label}** (dialtone-css \`${r.source}\`): ${r.entries.map(([k, v]) => `${k} ${showValue(v)}`).join(', ')}.`).join('\n');
const blob = `https://github.com/dialpad/dialtone/blob/${source.sha}`;
const charts = chartGuide(REPO, source.sha);
const colorSection = `## Pick each color by its role

From Dialtone's [use-dialtone skill](${blob}/${GUIDANCE_PATHS.skill}): ${skillColor}

So the base colors aren't in this system's pickers. They're still in \`components/bundle.css\`, because the semantic tokens are built on them. On a canvas, when no semantic token fits, don't use a base color: name the part that needs one, for a product designer to decide.

From Dialtone's [Color in product](https://dialtone.dialpad.com/foundations/colors/usage/) and [Chart colors](https://dialtone.dialpad.com/foundations/colors/chart-colors/) docs:

- **Text and icons:** \`--dt-color-foreground-*\`. ${docs.foreground}
- **Backgrounds:** \`--dt-color-surface-*\`. ${docs.surfaces}
- **Borders:** \`--dt-color-border-*\`. ${docs.borders}
- **Charts:** \`--dt-color-chart-*\`, in charts only. ${docs.charts}
- **Semantics over base values:** ${docs.semantics}

Common picks, each with Dialtone's own description of it:

${commonPicks}

Edges take \`--dt-color-border-subtle\` and \`--dt-color-border-default\`; status text \`--dt-color-foreground-critical\`, \`--dt-color-foreground-positive\` and \`--dt-color-foreground-warning\`. Links take \`--dt-color-link-*\`, on links only.

Many tokens share a value: in Light, \`--dt-color-foreground-critical\`, \`--dt-color-border-critical\` and \`--dt-color-link-critical\` are one red. The role decides, not the value. The editor's color picker names a color by its value, so it can show a sibling's name: go by the \`var()\` in the code, not the picker's label.

A chart's palette depends on what its data means: before you draw one, read \`charts.md\`. Custom CSS on a button, field or checkbox part takes that component's own tokens (\`component-tokens.md\`), not surface or foreground colors.`;

// Section files: the reference parts, each a further section of the system's docs (a project/*.md file outside
// components/), which the overview's index names with when to read it.
const chartsDoc = `# Charts

From Dialtone's [Chart colors](https://dialtone.dialpad.com/foundations/colors/chart-colors/) guide, pick the palette by what the data means:

${charts.types.map(([t, s]) => `- **${t}:** ${s}`).join('\n')}

Its rules: ${charts.donts.join(' ')} So one series over time (calls per day this week) is single color, \`--dt-color-chart-accent\`, not seven categorical colors, which would read as seven categories. Size the chart's container with layout tokens; the bars and points come from the data. Give the key values in text too.

Name the chart's container as a chart, in its class, id or \`aria-label\` (\`class="calls-chart"\`, \`aria-label="Calls per day chart"\`), and its legend as a legend. The word chart, graph or legend has to stand on its own: \`barchart\`, \`sparkline\` or \`donut\` alone doesn't count. The role check allows chart colors only inside an element named that way, and never as a text color.`;
const componentTokensDoc = `# Component tokens, for custom parts

Use a Dialtone component's own markup first. When a part needs custom CSS, these are the tokens Dialtone's own components use. Buttons take only \`--dt-action-color-*\` and fields only \`--dt-inputs-color-*\`. Checkboxes take \`--dt-checkbox-color-*\`, plus the two inputs tokens Dialtone's own checkbox uses: \`--dt-inputs-color-background-default\` unchecked and \`--dt-inputs-color-border-disabled\` disabled. None of them takes surface, foreground or brand colors; \`-hover\`, \`-active\` and \`-disabled\` siblings cover the other states, and focus rings take \`--dt-shadow-focus\`.

${recipeLines}`;

// ---------------------------------------------------------------- components (cards from the docs and the Combinator)
// Every component docs page: its examples, and the Combinator's presets for the same component, rendered to static
// HTML in a headless browser (render/browser-render.mjs: Playwright's pinned Chromium, the published
// @dialpad/dialtone, this system's bundle.css), then cards, component READMEs and a README index.
const docsComponents = componentDocs(REPO, source.sha);
// Every docs page at the ref, carded or not (icon, the excluded ones): for the stale-exclusion check and for who owns a
// base class in components.md's index.
const allDocsPages = new Set(docsPageNames(REPO, source.sha));
const workDir = path.resolve(built.pkgDir, '../..');
// The Combinator's src/ at the same commit, materialized into templates with its own code (render/presets.mjs).
const combinatorDir = path.join(workDir, 'combinator');
fs.rmSync(combinatorDir, { recursive: true, force: true });
fs.mkdirSync(combinatorDir, { recursive: true });
execFileSync('tar', ['-x', '-C', combinatorDir, '--strip-components=2'], {
  input: execFileSync('git', ['-C', REPO, 'archive', source.sha, 'packages/combinator/src', 'packages/combinator/package.json'], { maxBuffer: 256 * 1024 * 1024 }),
});
const presetsOut = path.join(workDir, 'presets.json');
execFileSync('node', [path.join(HERE, 'render/presets.mjs'), combinatorDir, presetsOut], { stdio: ['ignore', 'ignore', 'inherit'] });
const presetData = JSON.parse(fs.readFileSync(presetsOut, 'utf8'));
const docsPages = new Set(docsComponents.map(d => d.name));
const presetCount = {};
const presets = presetData.presets.map(p => {
  const page = presetPage(p.component);
  presetCount[page] = (presetCount[page] ?? 0) + 1;
  return { id: `preset/${page}/${presetCount[page] - 1}`, page, name: p.preset, component: p.component, template: p.template };
});
// A preset whose page is excluded (EXCLUDED_DOCS_PAGES) is left out with it, and reported as excluded.
const presetsWithoutPage = [...new Set(presets
  .filter(p => !docsPages.has(p.page) && !EXCLUDED_DOCS_PAGES[p.page]).map(p => p.component))];
const presetsExcluded = [...new Set(presets.filter(p => EXCLUDED_DOCS_PAGES[p.page]).map(p => p.component))];
// Closed and open state frames for the layered components (lib/states.mjs), from the opening presets and from
// recipes written there.
const statePairList = statePairs(presetData.presets).map((p, i) => ({ ...p, id: `state/${p.page}/${i}` }));
const stateItems = statePairList.flatMap(p => ['closed', 'open'].map(s => ({
  id: `${p.id}/${s}`, template: p[s],
  frame: { width: layoutPx(p.frame[0]), height: layoutPx(p.frame[1]), layer: p.layer, ...(s === 'open' && p.click ? { click: p.click } : {}) },
})));
// Step 3: each docs page's Vue components (its "Vue API" section), their API and the Combinator's default preset
// with one prop changed at a time (render/combos.mjs). Box, Stack and Text get an API table only: their props are
// utility shorthands.
const runCombos = (input, name) => {
  const inPath = path.join(workDir, `${name}-in.json`);
  const outPath = path.join(workDir, `${name}-out.json`);
  fs.writeFileSync(inPath, JSON.stringify(input));
  execFileSync('node', [path.join(HERE, 'render/combos.mjs'), combinatorDir, inPath, outPath], { stdio: ['ignore', 'ignore', 'inherit'] });
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
};
const sweepData = runCombos({ mode: 'sweep', components: docsComponents.flatMap(d => d.apis.map(name => ({ page: d.name, name }))), noSweep: ['DtBox', 'DtStack', 'DtText'] }, 'sweep');
const swept = sweepData.components.filter(c => c.sweep);
const sweepItems = swept.flatMap(c => [
  ...Object.entries(c.sweep.bases).map(([k, t]) => ({ id: `${COMBO_PREFIX}${c.name}/base${k ? `+${k}` : ''}`, template: t, layers: true, routerLink: true })),
  ...c.sweep.changes.map((ch, i) => (ch.same ? null : { id: `${COMBO_PREFIX}${c.name}/${i}`, template: ch.template, layers: true, routerLink: true })).filter(Boolean),
]);
const renderJob = path.join(workDir, 'render-job.json');
const renderOut = path.join(workDir, 'render-out.json');
const renderCss = path.join(workDir, 'render-bundle.css');
fs.writeFileSync(renderCss, bundleCss);
fs.writeFileSync(renderJob, JSON.stringify({
  css: renderCss,
  now: source.commitDate,
  items: [
    // A docs example that links with `to` (SplitButton's "Router link") gets the stand-in RouterLink too (linksWithTo).
    ...docsComponents.flatMap(d => d.examples.map((e, i) => ({ id: `${d.name}/${i}`, page: d.name, template: prepareTemplate(d.name, e.template), ...(e.ownScript ? { ownScript: e.ownScript } : {}), ...(linksWithTo(e.template) ? { routerLink: true } : {}) }))),
    ...Object.entries(README_SAMPLES).map(([page, template]) => ({ id: `sample/${page}`, template })),
    // RouterLink, as the docs site's router does: <a class="d-link" href>, never a bare <routerlink>.
    ...presets.filter(p => docsPages.has(p.page)).map(p => ({ id: p.id, template: p.template, routerLink: true })),
    ...stateItems,
    ...sweepItems,
  ],
  pages: Object.fromEntries(docsComponents.map(d => [d.name, { script: d.script, data: d.data }])),
}));
execFileSync('node', [path.join(HERE, 'render/browser-render.mjs'), renderJob, renderOut], { stdio: ['ignore', 'ignore', 'inherit'] });
const rendered = JSON.parse(fs.readFileSync(renderOut, 'utf8'));
// Copyable markup (lib/components.mjs copyable()): what a docs example adds only to show itself off comes out of
// every render, so the cards, READMEs and class maps all show what an agent should copy.
const copyStats = {};
const copyableResult = (r) => {
  if (r.html) r.html = copyable(r.html, copyStats);
  if (r.layers) r.layers = copyable(r.layers, copyStats);
};
rendered.results.forEach(copyableResult);
// The class map of each swept component, its visual axes, and a capped pairwise grid of them from the Combinator
// (render/combos.mjs grid), rendered in a second pass with each cell's size.
const byRender = new Map(rendered.results.map(r => [r.id, r]));
const classMaps = new Map(swept.map(c => [c.name, classMap(c, byRender)]));
const gridAxes = swept
  .map(c => ({ c, axes: visualAxes(c, classMaps.get(c.name).outcomes) }))
  .filter(x => x.axes.length >= 2);
const gridData = runCombos({ mode: 'grid', grids: gridAxes.map(({ c, axes }) => ({ component: c.name, preset: c.sweep.preset, ...gridShape(axes) })) }, 'grid');
const grids = gridData.grids.map((g, i) => ({ ...g, page: gridAxes[i].c.page, ...gridShape(gridAxes[i].axes) }));
const gridItems = grids.flatMap(g => g.cells.map((cl, k) => (cl.template ? { id: `${COMBO_PREFIX}${g.component}/grid/${k}`, template: cl.template, measure: true, routerLink: true } : null)).filter(Boolean));
const gridJob = path.join(workDir, 'grid-render-job.json');
const gridOut = path.join(workDir, 'grid-render-out.json');
fs.writeFileSync(gridJob, JSON.stringify({ css: renderCss, now: source.commitDate, items: gridItems, pages: {} }));
execFileSync('node', [path.join(HERE, 'render/browser-render.mjs'), gridJob, gridOut], { stdio: ['ignore', 'ignore', 'inherit'] });
const gridResults = JSON.parse(fs.readFileSync(gridOut, 'utf8')).results;
gridResults.forEach(copyableResult);
const gridRendered = new Map(gridResults.map(r => [r.id, r]));
for (const g of grids) {
  g.rendered = new Map(g.cells.map((cl, k) => [cl, gridRendered.get(`${COMBO_PREFIX}${g.component}/grid/${k}`)]).filter(([, r]) => r && !r.error && r.html));
  g.failed = g.cells.map((cl, k) => gridRendered.get(`${COMBO_PREFIX}${g.component}/grid/${k}`)).filter(r => r && (r.error || !r.html)).map(r => `${r.id}: ${r.error ?? 'empty'}`);
}
const cssClasses = new Set([...bundleCss.matchAll(/\.((?:d|dt)-[a-z0-9_-]+)/g)].map(m => m[1]));
const markupClasses = new Set([...rendered.results, ...gridRendered.values()].flatMap(r => [...`${r.html ?? ''}${r.layers ?? ''}`.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/))));
// The primitives' class map (lib/primitives.mjs): DtStack, DtBox and DtText rendered prop by prop, in a pass of their
// own so the cards' renders and the known classes stay as they were. Then what each Stack class sets, for the role
// check's stack-fit warning.
const primPlan = primitiveItems(PRIMITIVES, sweepData.components.filter(c => c.api));
for (const e of primPlan.errors) report.errors.push(e);
const renderJobFor = (items) => JSON.stringify({ css: renderCss, now: source.commitDate, items, pages: {} });
const primJob = path.join(workDir, 'prim-render-job.json');
const primOut = path.join(workDir, 'prim-render-out.json');
fs.writeFileSync(primJob, renderJobFor(primPlan.items));
execFileSync('node', [path.join(HERE, 'render/browser-render.mjs'), primJob, primOut], { stdio: ['ignore', 'ignore', 'inherit'] });
const primResults = JSON.parse(fs.readFileSync(primOut, 'utf8')).results;
primResults.forEach(copyableResult);
const primMap = primitiveMap(primPlan.plan, new Map(primResults.map(r => [r.id, r])), cssClasses);
for (const e of primMap.errors) report.errors.push(e);
const stackData = stackDeclarations(bundleCss, primMap);
if (!stackData || !Object.keys(stackData.classes).length) report.errors.push('primitives: no Stack classes read from bundle.css for the stack-fit check');
// The fold-back check's stops: Stack's gap and Box's padding classes with the px of the spacing token each sets.
const spacingPx = Object.fromEntries(spacing.map(t => [`--${t.name}`, parseFloat(t.value)]));
const fold = foldStops(bundleCss, primMap, spacingPx);
for (const e of fold.errors) report.errors.push(e);
const foldData = fold.data;
// Text style names: the class DtText renders for each variant, from the render above, tied to its style by the font
// token dialtone-css gives that class (.d-text-body--md{font:var(--dt-text-body-md)}). A text style DtText renders no
// class for fails the build, and so does a name that isn't one DtText emits (checked below). bundle.css keeps the
// dt-text-* classes it was built with, so canvases made before still render.
const textVariant = primMap.comps.find(c => c.component === 'DtText')?.props.find(p => p.label === 'variant');
const textEmitted = new Set(textVariant?.entries.flatMap(e => e.classes) ?? []);
const FONT_RULE = /\.(d-text-[a-z]+--[a-z0-9]+)(?:,[^{]*)?\{font:var\(--(dt-text-[a-z0-9-]+)\)\}/g;
const fontTokenOf = new Map([...dialtoneCss.min.matchAll(FONT_RULE)].map(m => [m[1], m[2]]));
const textTwins = new Map([...textEmitted].filter(c => fontTokenOf.has(c)).map(c => [fontTokenOf.get(c), c]));
for (const s of typeGroups.flatMap(g => g.styles)) {
  if (!/^dt-text-/.test(s.name)) continue;
  const twin = textTwins.get(s.name);
  if (!twin) { report.errors.push(`text style ${s.name}: DtText renders no class with its font, so it has no DtText name`); continue; }
  s.name = twin;
}
// A text style's name as the docs write it: DtText's class. Class names only: a token (--dt-text-body-md) keeps its name.
const textName = (s) => s.replace(/(?<![\w-])dt-text-[a-z]+-[a-z0-9]+(?![\w-])/g, (m) => textTwins.get(m) ?? m);

// Mounted components (lib/mounted.mjs): DtBox, DtStack, DtText, DtButton and DtEmptyState rendered bare, at every value
// of each prop that lists values (and both values of each boolean), and at each static instance in their own docs
// page's examples, in a pass of their own. The data for DialtoneProduct.Box, .Stack, .Text, .Button and .EmptyState in
// components/bundle.js; checked below. leave: a prop left out, with its reason. with: a prop Dialtone renders only
// beside another, and that other's value. samples: values for a prop that lists none (lib/mounted.mjs mountedItems):
// Stack's as is held to these tags, and Text's max-lines is checked at these numbers. Button's icon slots are icon name
// props, read from its docs. children: the named slot a component without a default slot takes its children in. text:
// string props it draws as text in markup it always draws.
// A 1×1 transparent PNG: a picture every render can load.
const PICTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const MOUNTED = [
  {
    component: 'DtBox', name: 'Box', tag: 'dt-box', page: 'box',
    leave: { scrollbar: 'wraps its content in a scroll container (with a size set), which the runtime does not draw; set overflow instead' },
  },
  {
    component: 'DtStack', name: 'Stack', tag: 'dt-stack', page: 'stack',
    samples: { as: ['div', 'section', 'ul', 'li', 'span', 'nav', 'header', 'footer', 'main', 'article'] },
  },
  { component: 'DtText', name: 'Text', tag: 'dt-text', page: 'text', with: { size: { variant: 'body-md' } }, samples: { 'max-lines': ['1', '2', '3'] } },
  { component: 'DtButton', name: 'Button', tag: 'dt-button', page: 'button' },
  // children: it has no default slot, so its children go in the body slot, where its docs put buttons. text: string
  // props it draws as text in the content block it always draws, which size also changes.
  {
    component: 'DtEmptyState', name: 'EmptyState', tag: 'dt-empty-state', page: 'empty-state',
    children: 'body', text: ['header-text', 'body-text'],
  },
  // No generator feature of their own. Badge's label is its children: Dialtone draws its text prop in the children's
  // wrapper, which isn't markup it always draws. Notice isn't here: it draws its children between markup it always
  // draws (an icon before, a close button after), which the runtime can't yet.
  { component: 'DtBadge', name: 'Badge', tag: 'dt-badge', page: 'badge' },
  { component: 'DtLink', name: 'Link', tag: 'dt-link', page: 'link' },
  { component: 'DtSkeleton', name: 'Skeleton', tag: 'dt-skeleton', page: 'skeleton' },
  { component: 'DtButtonGroup', name: 'ButtonGroup', tag: 'dt-button-group', page: 'button-group' },
  { component: 'DtLoader', name: 'Loader', tag: 'dt-loader', page: 'loader' },
  // Slots and children inside markup a component always draws (the tree model in lib/mounted.mjs), icons it draws, and parts (parts: { <slot>: <Part> },
  // each drawn where it's placed: Card.Header). set: an attribute every render gets (DtToast draws nothing closed).
  // Banner's message and action aren't parts: its dialog's aria-describedby names the message, so a Message part would
  // change markup outside itself. Modal isn't here: its header and children can't be found in what it draws (its
  // dialog shell).
  { component: 'DtInput', name: 'Input', tag: 'dt-input', page: 'input', text: ['label', 'description'] },
  { component: 'DtListItem', name: 'ListItem', tag: 'dt-list-item', page: 'list-item' },
  { component: 'DtListItemGroup', name: 'ListItemGroup', tag: 'dt-list-item-group', page: 'list-item-group', text: ['heading'] },
  { component: 'DtCheckbox', name: 'Checkbox', tag: 'dt-checkbox', page: 'checkbox', text: ['description'] },
  { component: 'DtToggle', name: 'Toggle', tag: 'dt-toggle', page: 'toggle' },
  { component: 'DtChip', name: 'Chip', tag: 'dt-chip', page: 'chip' },
  { component: 'DtNotice', name: 'Notice', tag: 'dt-notice', page: 'notice', text: ['header-text'], parts: { default: 'Message', action: 'Action' } },
  { component: 'DtBanner', name: 'Banner', tag: 'dt-banner', page: 'banner', text: ['header-text'] },
  { component: 'DtCard', name: 'Card', tag: 'dt-card', page: 'card', parts: { header: 'Header', content: 'Content', footer: 'Footer' } },
  { component: 'DtToast', name: 'Toast', tag: 'dt-toast', page: 'toast', text: ['header-text'], parts: { default: 'Message', action: 'Action' }, set: { open: ':open="true"' } },
  // Avatar: its canvas draws an image, else its icon, else the initials of full-name (choice); the initials
  // are Dialtone's function as written (lib/mounted.mjs INITIALS_SOURCE), how many by size, checked with these names.
  // Color: family 1, variant 0 unless the canvas sets them (set); no seed. image-src renders with a picture a browser
  // loads (stands): DtAvatar draws its initials when the picture fails.
  { component: 'DtAvatar', name: 'Avatar', tag: 'dt-avatar', page: 'avatar', text: ['image-src', 'image-alt'], stands: { 'image-src': PICTURE },
    initials: { text: 'full-name', by: 'size', samples: ['Ada Lovelace', 'madonna', 'José María  García-López', '  Grace Brewster Murray Hopper ', 'X Æ A-12'] },
    choice: ['image-src', 'icon'], set: { family: ':family="1"', variant: ':variant="0"' },
    // Unset, family and variant are picked from full-name (the same name, the same color), a picture's avatar as set
    // (the system's own function, not Dialtone's seed).
    pickFrom: { text: 'full-name', props: ['family', 'variant'], unless: ['image-src'] },
    leave: { seed: 'no seed here: its color is Family and Variant, picked from Full name when unset (the system\'s own function, not Dialtone\'s seed)' } },
  // Groups and their items. A group requires a
  // name (set); an item Dialtone renders only in its group renders inside it (inside), and a list takes list items as
  // its children (content). A radio is picked with its own model-value: Dialtone's group value can't reach it on a
  // canvas.
  { component: 'DtRadioGroup', name: 'RadioGroup', tag: 'dt-radio-group', page: 'radio-group', text: ['legend'], set: { name: 'name="group"' } },
  { component: 'DtRadio', name: 'Radio', tag: 'dt-radio', page: 'radio', text: ['description'] },
  { component: 'DtCheckboxGroup', name: 'CheckboxGroup', tag: 'dt-checkbox-group', page: 'checkbox-group', text: ['legend'], set: { name: 'name="group"' } },
  { component: 'DtBreadcrumbs', name: 'Breadcrumbs', tag: 'dt-breadcrumbs', page: 'breadcrumbs' },
  { component: 'DtBreadcrumbItem', name: 'BreadcrumbItem', tag: 'dt-breadcrumb-item', page: 'breadcrumbs' },
  { component: 'DtTextList', name: 'TextList', tag: 'dt-text-list', page: 'text-list', content: '<li>A</li><li>B</li>' },
  { component: 'DtTextListItem', name: 'TextListItem', tag: 'dt-text-list-item', page: 'text-list', inside: { tpl: '<dt-text-list>%</dt-text-list>', at: [0] } },
  // Components with no new mechanism. Illustration stays markup.
  // ProgressBar's steps: its value is a number Dialtone clamps to 0-100 and marks at 100 (--complete), so it's offered as these
  // values, each checked as Dialtone draws it.
  // Its indeterminate is a mode: with it on, Dialtone draws no value (no aria-valuenow, value style or complete class).
  { component: 'DtProgressBar', name: 'ProgressBar', tag: 'dt-progress-bar', page: 'progress-bar', steps: { value: ['0', '10', '25', '50', '75', '90', '100'] }, modes: ['indeterminate'] },
  { component: 'DtPresence', name: 'Presence', tag: 'dt-presence', page: 'presence' },
  { component: 'DtProse', name: 'Prose', tag: 'dt-prose', page: 'prose' },
  { component: 'DtItemLayout', name: 'ItemLayout', tag: 'dt-item-layout', page: 'item-layout',
    leave: { unstyled: 'computes its grid columns in script from the slots it holds, which the runtime does not' } },
  // DtSplitButton requires end-tooltip-text for its icon-only end button: the docs' "More options" in every render.
  // Its end icon draws in place of the chevron it draws without one (choice). Three values change its start button
  // differently with each fill (vertical only beside a start icon and a label), which the runtime can't follow.
  { component: 'DtSplitButton', name: 'SplitButton', tag: 'dt-split-button', page: 'split-button', set: { 'end-tooltip-text': 'end-tooltip-text="More options"' }, choice: ['endIcon'],
    leave: {
      'start-icon-position="top"': 'stacks the start button only beside a start icon and a label; the runtime can\'t follow that per fill',
      'start-icon-position="bottom"': 'stacks the start button only beside a start icon and a label; the runtime can\'t follow that per fill',
      'kind="unstyled"': 'changes the start button differently with each fill',
    } },
  // A group that selects its item. DtSegmentedControlItem
  // takes from its group what Dialtone hands on by inject: the group's size and disabled, and selected when its value
  // is the group's model-value (provide, from). It renders inside the group with another item selected first, so
  // Dialtone's first-item fallback stays out. Its disabled is a mode: a selected item is tabbable only when it isn't.
  { component: 'DtSegmentedControl', name: 'SegmentedControl', tag: 'dt-segmented-control', page: 'segmented-control', set: { 'model-value': 'model-value=""' }, provide: ['model-value', 'size', 'disabled'] },
  { component: 'DtSegmentedControlItem', name: 'SegmentedControlItem', tag: 'dt-segmented-control-item', page: 'segmented-control', text: ['value', 'aria-label'], modes: ['disabled'],
    inside: { tpl: '<dt-segmented-control %g><dt-segmented-control-item value="z">Z</dt-segmented-control-item>%</dt-segmented-control>', at: [1] },
    from: { group: 'SegmentedControl', unset: { 'model-value': 'z' }, take: { size: 'size', selected: ['model-value', 'value'], disabled: 'disabled' } } },
  // TabGroup.List holds the tabs. Panels follow as ordinary children. The group selects both by panel id.
  { component: 'DtTabGroup', name: 'TabGroup', tag: 'dt-tab-group', page: 'tabs', parts: { tabs: 'List' }, provide: ['selected', 'size', 'kind', 'outlined', 'disabled', 'orientation'] },
  { component: 'DtTab', name: 'Tab', tag: 'dt-tab', page: 'tabs', text: ['id', 'panel-id', 'aria-label'], needs: ['panel-id'], modes: ['disabled', 'outlined'], leave: { selected: 'writes its group\'s selection; a tab is selected by its group\'s selected' },
    inside: { tpl: '<dt-tab-group %g><template #tabs><dt-tab id="z" panel-id="z">Z</dt-tab>%</template></dt-tab-group>', at: [0, 1] },
    from: { group: 'TabGroup', slot: 'tabs', unset: { selected: 'z' }, take: { selected: ['selected', 'panel-id'], size: 'size', kind: 'kind', outlined: 'outlined', orientation: 'orientation', disabled: 'disabled' } } },
  { component: 'DtTabPanel', name: 'TabPanel', tag: 'dt-tab-panel', page: 'tabs', text: ['id', 'tab-id'],
    inside: { tpl: '<dt-tab-group %g><dt-tab-panel id="z" tab-id="z">Z</dt-tab-panel>%</dt-tab-group>', at: [2] },
    from: { group: 'TabGroup', unset: { selected: 'z' }, take: { shown: ['selected', 'id'] } } },
];
// The runtime and its data in bundle.js: a budget the build holds it to (stored size). The build caps bundle.js at
// 6 MB as a whole.
const MOUNTED_BYTES = 192 * 1024;
const apisWithData = sweepData.components.filter(c => c.api);
const mountPlan = mountedItems(MOUNTED, apisWithData, docsComponents);
// The runtime's initials are Dialtone's function as written: the build stops when Dialtone's file changes.
// A file that's gone at the ref (moved or renamed) is read as null: the same guided error.
const readAtRef = (p) => {
  try {
    return execFileSync('git', ['-C', REPO, 'show', `${source.sha}:${p}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
};
if (MOUNTED.some(c => c.initials)) {
  report.errors.push(...checkInitialsSource(readAtRef('packages/dialtone-vue/components/Avatar/Utils.js')));
}
for (const e of mountPlan.errors) report.errors.push(e);
const mountJob = path.join(workDir, 'mounted-render-job.json');
const mountOut = path.join(workDir, 'mounted-render-out.json');
fs.writeFileSync(mountJob, renderJobFor(mountPlan.items));
execFileSync('node', [path.join(HERE, 'render/browser-render.mjs'), mountJob, mountOut], { stdio: ['ignore', 'ignore', 'inherit'] });
// An item rendered in its group is taken out of it (unwrapInside); each component's renders get its ids under one
// prefix (lib/mounted.mjs stableIds), so they compare.
const mountById = stableIds(unwrapInside(new Map(JSON.parse(fs.readFileSync(mountOut, 'utf8')).results.map(r => [r.id, r])), mountPlan.plan));
// The second pass (lib/mounted.mjs mountedContexts): each prop value again with the slots filled per state, and with
// each mode on (DtButton's link), for the values that act differently there.
const mountCtx = mountedContexts(mountPlan.plan, mountById);
for (const e of mountCtx.errors) report.errors.push(e);
if (mountCtx.items.length) {
  const ctxJob = path.join(workDir, 'mounted-ctx-render-job.json');
  const ctxOut = path.join(workDir, 'mounted-ctx-render-out.json');
  fs.writeFileSync(ctxJob, renderJobFor(mountCtx.items));
  execFileSync('node', [path.join(HERE, 'render/browser-render.mjs'), ctxJob, ctxOut], { stdio: ['ignore', 'ignore', 'inherit'] });
  for (const r of JSON.parse(fs.readFileSync(ctxOut, 'utf8')).results) mountById.set(r.id, r);
  stableIds(unwrapInside(mountById, mountPlan.plan));
}
const mountModel = mountedModel(mountPlan.plan, mountById);
for (const e of mountModel.errors) report.errors.push(e);

// Icons: components/bundle.js with DialtoneProduct.Icon, from the published @dialpad/dialtone-icons, and the mounted
// components after it.
const iconsVersion = publishedIcons.version;
const icons = buildIcons({
  iconsDir: publishedIcons.svgDir(),
  keywordsPath: publishedIcons.keywords(),
  namespace: NAMESPACE,
  version: iconsVersion,
  components: ['Icon', ...mountModel.comps.map(c => c.name)],
});
// The mounted components' runtime and types: an icon slot prop is one of the Icon's names (IconName).
const mounted = mountedBundle(mountModel, NAMESPACE, icons.names);
// components/bundle.js and index.d.ts: Icon, then the mounted components. The runtime runs with React 18.3.1 (the
// artboard's, lib/react18.mjs) against Dialtone's renders, and index.d.ts is parsed with esbuild.
const bundleJs = `${icons.js}${mounted.js}`;
const indexDts = `${icons.dts}\n${mounted.dts}`;
const { React, server: ReactServer } = react18();
const mountCheck = checkMounted({
  js: bundleJs,
  namespace: NAMESPACE,
  model: mountModel,
  byId: mountById,
  React,
  server: ReactServer,
  keep: cssClassSet(bundleCss),
});
for (const e of mountCheck.errors) report.errors.push(e);
for (const e of checkTypes({ dts: indexDts, model: mountModel, esbuild: createRequire(import.meta.url)('esbuild'), iconNames: icons.names })) report.errors.push(e);
for (const e of checkUnions({ model: mountModel, apis: apisWithData })) report.errors.push(e);
// The line each mounted component's README opens with, and the overview's, from the bundle's list.
const mountedNames = mounted.names;
// One line per mounted component; a page that documents two (Breadcrumbs and BreadcrumbItem) gets both.
const mountLine = mountLinesByPage(mountModel.comps.map(c => {
  const gone = [...new Set(c.leftOut.filter(l => !l.value).map(l => `\`${l.prop}\``))];
  const goneValues = c.leftOut.filter(l => l.value && c.props.some(p => p.label === l.prop)).map(l => `\`${l.prop}="${l.value}"\``);
  // Slot props: each icon slot takes an icon name, each text slot its text; the slots that hold markup stay out.
  const iconSlots = c.slots.filter(o => o.k === 'i');
  const textSlots = c.slots.filter(o => o.k === 't');
  const are = (a, one, many) => (a.length > 1 ? many : one);
  // The example's icon slot, else the first.
  const ex = iconSlots.find(o => exampleOf(c, NAMESPACE).includes(` ${o.label}="`)) ?? iconSlots[0];
  const markupSlots = c.slotsLeftOut.filter(l => /^holds markup/.test(l.reason)).map(l => l.slot);
  // A slot a text prop draws (RadioGroup's legend) is that prop's, set as text: not one without a docs example.
  const byText = c.slotsLeftOut.filter(l => / text prop draws it$/.test(l.reason)).map(l => l.slot);
  const unfilled = c.slotsLeftOut.map(l => l.slot)
    .filter(s => !byText.includes(s) && !/^holds markup/.test(c.slotsLeftOut.find(l => l.slot === s).reason));
  // Children in a named slot with the mounted components its docs put there.
  const kidNames = MOUNTED.filter(m => c.childFills.some(f => new RegExp(`<${m.tag}[\\s/>]`).test(f))).map(m => m.name);
  const slotLine = [
    // Its text props (as text, or a root attribute's whole value), and what it and its group or items do.
    textsLine(c),
    groupLine(c, mountModel.comps),
    c.children ? ` Its children go in its \`${c.children}\` slot${kidNames.length ? `, where its docs put ${andList(kidNames)}: mount them there too` : ''}.` : '',
    iconSlots.length ? ` Its icon ${are(iconSlots, 'slot is a prop', 'slots are props')} too, ${ticked(iconSlots.map(o => o.label))}: ${are(iconSlots, 'an', 'each an')} icon name (\`${ex.label}="${ex.sample}"\`, any name in \`components/Icon/README.md\`; the properties panel takes it as text), drawn in the slot's own markup at the size ${c.component} gives it.` : '',
    textSlots.length ? ` Its text ${are(textSlots, 'slot is a prop', 'slots are props')} too, ${ticked(textSlots.map(o => o.label))}: ${are(textSlots, 'its', 'each its')} text.` : '',
    markupSlots.length ? ` The ${ticked(markupSlots)} ${are(markupSlots, 'slot holds other markup and isn\'t a prop', 'slots hold other markup and aren\'t props')}: for ${are(markupSlots, 'it', 'them')}, write the markup below.` : '',
    byText.length ? ` The ${ticked(byText)} ${are(byText, 'slot is its text prop', 'slots are its text props')}: set ${are(byText, 'that prop', 'those props')} as text.` : '',
    unfilled.length ? ` The ${ticked(unfilled)} ${are(unfilled, 'slot has no docs example, so it isn\'t a prop', 'slots have no docs example, so they aren\'t props')}.` : '',
  ].join('');
  return [MOUNTED.find(m => m.name === c.name).page, `**Mounted:** on a canvas this is also \`${NAMESPACE}.${c.name}\`, Dialtone's markup from props: \`${exampleOf(c, NAMESPACE)}\`. Its props are the Vue API's below${gone.length ? ` except ${andList(gone)}` : ''}, written kebab-case (booleans as \`{{ true }}\`), and the properties panel shows each one's values${goneValues.length ? `; ${andList(goneValues)} ${are(goneValues, 'isn\'t a value it takes', 'aren\'t values it takes')}` : ''}.${slotLine} Mount it when the system has it; the markup below renders the same.`];
}));

// Class data for the role check, from dialtone-css's own helpers: classes the Less source marks @deprecated, and
// legacy Dialtone 9 utilities with their replacements (migration-metadata.cjs).
const cssPkg = path.join(workDir, 'packages/dialtone-css/postcss');
const cssRequire = createRequire(path.join(cssPkg, 'x.cjs'));
const { lessDeprecations } = cssRequire('./less-deprecations.cjs');
const { utilityMetadata } = cssRequire('./migration-metadata.cjs');
const deprecatedClasses = {};
for (const [cls, meta] of lessDeprecations(path.join(workDir, 'packages/dialtone-css/lib/build/less')).marked) deprecatedClasses[cls] = meta.alternatives?.length ? `use ${meta.alternatives[0]}` : (meta.reason ?? 'deprecated');
for (const cls of [...cssClasses].sort()) {
  const meta = utilityMetadata(cls, (c) => cssClasses.has(c));
  // Left and right side classes are left to the role check's `logical` rule, which warns; the rest of this category
  // stays unflagged here, as before.
  if (meta && meta.category !== 'logical-naming') deprecatedClasses[cls] = meta.alternatives?.length ? `use ${meta.alternatives[0]}` : 'legacy Dialtone 9 class with no exact replacement';
}
Object.assign(deprecatedClasses, LEGACY_CLASSES);
// The missing-layer check: every open frame shows its layer and no closed frame does.
const byRenderId = new Map(rendered.results.map(r => [r.id, r]));
const stateFailures = [];
const states = [];
for (const p of statePairList) {
  const closed = byRenderId.get(`${p.id}/closed`);
  const open = byRenderId.get(`${p.id}/open`);
  const why = [
    closed?.error && `closed: ${closed.error}`,
    open?.error && `open: ${open.error}`,
    !open?.layer?.visible && `open frame doesn't show its layer (${p.layer})`,
    closed?.layer?.visible && `closed frame shows its layer (${p.layer})`,
  ].filter(Boolean);
  if (why.length) { stateFailures.push(`${p.page} (${p.name}): ${why.join('; ')}`); continue; }
  states.push({ page: p.page, name: p.name, frame: p.frame, closed: closed.html, open: open.html });
}
// The block classes dialtone-css's component stylesheets define (not its utilities), each with the stylesheets that
// define it: components.md's index may list only one of these as a component's base class, and one found only in its
// markup must be the page's own (lib/components.mjs pickBase).
const componentLessDir = path.join(workDir, 'packages/dialtone-css/lib/build/less/components');
const classSheets = new Map();
for (const f of fs.readdirSync(componentLessDir).filter(x => x.endsWith('.less'))) {
  const sheet = f.replace(/\.less$/, '');
  for (const m of fs.readFileSync(path.join(componentLessDir, f), 'utf8').matchAll(/\.(d-[a-z0-9-]+)(?![\w-])/g)) {
    if (/__|--/.test(m[1])) continue;
    if (!classSheets.has(m[1])) classSheets.set(m[1], new Set());
    classSheets.get(m[1]).add(sheet);
  }
}
const componentClasses = new Set(classSheets.keys());
const comps = buildComponents({
  docs: docsComponents,
  rendered,
  presets,
  states,
  dialtoneVersion: rendered.versions.dialtone,
  knownClasses: new Set([...cssClasses, ...markupClasses]),
  deprecatedClasses,
  componentClasses,
  classSheets,
  pageNames: [...allDocsPages],
  step3: { apis: sweepData.components.filter(c => c.api), classMaps, grids },
  mountLine,
});
// Component base classes: each docs class table's base, plus each card's own base (d-avatar, d-btn-group), so a
// clickable avatar's <button class="d-avatar"> is Dialtone markup. The primitives (Box, Stack, Text) aren't components.
// A component left out of the system (EXCLUDED_DOCS_PAGES) keeps its base here, so a hand-placed d-root-layout is
// still Dialtone's markup to the role check.
const excludedComponents = Object.keys(EXCLUDED_DOCS_PAGES).filter(k => !NOT_COMPONENT_PAGES.has(k));
const componentBases = [...new Set([...docsComponents.filter(d => !['box', 'stack', 'text'].includes(d.name))
  .map(d => d.classes.find(c => c.applies === 'N/A')?.class), ...comps.pageBases,
  ...excludedComponents.map(k => `d-${k}`).filter(c => componentClasses.has(c))])]
  .filter(c => c && /^d-[a-z-]+$/.test(c) && !['d-box', 'd-stack', 'd-text'].includes(c)).sort();
// The overview names the components in one line; components.md has the index with their classes and samples.
const componentNames = comps.names;
const layeredNames = [...new Set(states.map(s => s.page))].map(p => docsComponents.find(d => d.name === p)?.title ?? p);
// The overview's layout line: Stack, Box and Text as DtStack, DtBox and DtText render them here (lib/primitives.mjs).
const primExample = (c) => primMap.comps.find(x => x.component === c)?.example.root ?? '';
// The primitives the bundle mounts, and a short x-import for one; the layout lines say to mount them.
const mountedPrims = ['Stack', 'Box', 'Text'].filter(n => mountedNames.includes(n));
const mountedOthers = mountedNames.filter(n => !mountedPrims.includes(n));
// The mounted components whose children go in a named slot (EmptyState's body), for the overview.
const mountedSlotted = mountModel.comps.filter(c => c.children);
const mountExample = (n) => { const c = mountModel.comps.find(x => x.name === n); return c ? exampleOf(c, NAMESPACE) : ''; };
// The fold-back paragraph's examples, from the fold stops: a panel gap over the layout line's Stack, and a Box padding.
const gapStops = foldData['d-stack']?.gap ?? [];
const padStops = foldData['d-box']?.padding ?? [];
const stopAt = (stops, px) => stops.find(s => s.px === px) ?? stops[Math.floor(stops.length / 2)];
const foldGap = stopAt(gapStops, 12);
const foldPad = stopAt(padStops, 8);
const foldOver = primMap.comps.find(c => c.component === 'DtStack')?.example.classes
  .find(c => gapStops.some(s => s.class === c && s !== foldGap));
if (!foldGap || !foldPad || !foldOver) report.errors.push('fold-back: no Stack gap or Box padding stop for the README\'s example');
// The state Tweak's components: each must be a card here.
const stateParts = { empty: 'EmptyState', loading: 'Skeleton', error: 'Notice' };
for (const n of Object.values(stateParts)) if (!componentNames.includes(n)) report.errors.push(`the state Tweak names ${n}, which has no card`);
const componentSection = `## Build with Dialtone's components first

From Dialtone's use-dialtone skill, pick the first that fits: a component made for the job; the primitives (Box, Stack, Text); utility classes; and only then custom CSS with tokens, never raw values.

${mountedPrims.length
  ? `Lay out rows and columns with Stack, padded or surfaced regions with Box, and text with Text, before any inline flex or raw style. Mount ${andList(mountedPrims)} when the system has them (${andList(mountedPrims.map(n => `\`${NAMESPACE}.${n}\``))} in \`components/bundle.js\`): \`${mountExample('Stack')}\` is a Stack with DtStack's props, and the properties panel edits each one. Write their markup only where a mounted one can't go, such as a tag its \`as\` doesn't list: \`${primExample('DtStack')}\`, \`${primExample('DtBox')}\`, \`${primExample('DtText')}\`. Each prop and class is a DtStack, DtBox or DtText prop, so the design maps to Dialtone code prop for prop: \`compose.md\` maps them.`
  : `Lay out rows and columns with Stack's markup and padded or surfaced regions with Box's, and set text with Text's classes, before any inline flex or raw style: \`${primExample('DtStack')}\`, \`${primExample('DtBox')}\`, \`${primExample('DtText')}\`. Each class is a DtStack, DtBox or DtText prop, so the design maps to Dialtone code prop for prop: \`compose.md\` maps them.`}

On a markup Stack or Box, the editor's properties panel can't set classes: a gap or padding changed there is written as an inline style over the class (\`style="gap: ${foldGap?.px}px"\` on \`${foldOver}\`). When you revise an artboard, fold each one back: the class at the nearest spacing stop, in place of the one it overrode, and the style dropped (\`gap: ${foldGap?.px}px\` → \`${foldGap?.class}\`, \`padding: ${foldPad?.px}px\` → \`${foldPad?.class}\`). Do the same for a Stack's inline direction, alignment or wrap, and name what you folded in your reply. Fold only where the class renders the same: keep the style when a shorthand (\`flex-flow\`, \`place-items\`) or a \`--stack-*\` or \`--box-*\` property in the same style also sets it, when the Stack is reversed, or when a narrower padding class (\`d-box--pi-*\` beside a padding) sets part of the same padding. Rule fold-back names no class in those cases.

${mountedOthers.length ? `Mount ${andList(mountedOthers)} when the system has ${mountedOthers.length > 1 ? 'them' : 'it'} (\`${mountExample(mountedOthers[0])}\`; ${mountedOthers.length > 1 ? 'each one\'s' : 'its'} README lists its props): a slot that holds an icon or plain text is a prop too, an icon name or the text, drawn where Dialtone draws it, so the properties panel edits it. ${mountedSlotted.map(c => `${c.name}'s children go in its \`${c.children}\` slot${c.texts.length ? `, and its ${andList(c.texts.map(t => `\`${t.label}\``))} ${c.texts.length > 1 ? 'are props' : 'is a prop'}` : ''}. `).join('')}` : ''}On a canvas ${mountedOthers.length ? 'every other' : 'a'} component is its dialtone-css markup, in \`components/bundle.css\`. The ${componentNames.length} with a card: ${componentNames.join(', ')}. \`components.md\` gives each one's base class, main modifiers and a short sample, and its \`components/<Name>/README.md\` holds its classes, the markup of each docs example, and the Combinator presets that add something. All of it is rendered in a browser with Dialtone's Vue components, after they finish mounting, so selected tabs, checked controls and filled values are as Dialtone draws them. Copy that markup and change the content. Don't restyle a component with inline styles or your own CSS: use its modifier classes, or say what it can't do.
${mountedNames.length ? `
**Detach.** Asked to detach a mounted component (to edit it freely, as in Figma), replace its \`x-import\` with the markup it renders at those props: its README's markup with the classes each prop sets (the README's class map; for Stack, Box and Text, \`compose.md\`), each filled slot's wrapper with its content, and its children where they go. Keep components nested inside it mounted unless asked, and use no inline styles. Detached markup stays markup: don't mount it again over a mount-fit warning, and the properties panel no longer shows its props.
` : ''}
### Layered components: closed and open frames

Behavior isn't included: nothing here opens, closes or responds to keys. Instead, the layered components (${layeredNames.join(', ')}) come as state frames: the closed state and the open one, rendered by Dialtone and kept the same size, with the open layer where Dialtone's positioning puts it. Each card shows a pair, and the component's README holds every pair under "States (closed and open)".

- To show an open menu, popover, dialog or toast, use the open frame's markup with its container (\`position: relative; contain: paint\` at the frame's size).
- To show what happens, put the closed and open frames side by side, or on separate artboards.
- Never script the toggle: no \`onclick\` handler, script or \`:hover\` rule that opens or closes a layer. To let a viewer open one, give it an open-layer Tweak (below). A Select menu's open list is drawn by the operating system, so it has no open frame.

To put an open frame in a screen (a dialog over a page, a menu next to a trigger you moved), read \`frames.md\`.

### Tweaks: states and open layers

A viewer switches a design's states in its Tweaks tab, so declare them as Tweaks (\`data-props\`) where they apply:

- **State:** a screen that loads, can come up empty or can fail gets one \`state\` enum Tweak with the states it has, from \`populated\`, \`empty\` (${mountedNames.includes(stateParts.empty) ? `a mounted ${stateParts.empty}` : `${stateParts.empty}'s markup`}), \`loading\` (${stateParts.loading}'s) and \`error\` (${stateParts.error}'s), \`populated\` by default. \`renderVals()\` returns a flag per state (\`loading: state === 'loading'\`), and each state's markup sits in its own \`<sc-if value="{{ loading }}" hint-placeholder-val="{{ false }}">\`.
- **Open layer:** a screen with a dialog, menu or popover gets a boolean Tweak for it (\`dialogOpen\`), off by default, that shows the layer's open frame in an \`<sc-if>\`.

Add only these, and only where they apply: no size Tweak, and none for copy. Frames the request asks for are still drawn. In your reply, name each Tweak you added and what it switches.

### Hover, pressed and focus

Hover, pressed and focus states show when the design is played: the markup is Dialtone's CSS, so its \`:hover\`, \`:active\` and \`:focus-visible\` rules draw them as someone points, clicks or tabs. A static frame shows each control at rest. Dialtone has no hover or focus modifier class (an invented d-btn--hover draws a normal button), so don't fake a state with a class or inline colors; to call one out in a static frame, name the frame ("Save, focused"). A tooltip is shown with its open frame, never with \`d-tooltip--hover\`.`;
const componentsDoc = `# Components: classes and samples

Each Dialtone component with a card: its base class, its main modifiers and, where one helps, a short sample. The markup of every docs example is in its \`components/<Name>/README.md\`; copy from there.

${comps.index}

${comps.noCard.length ? `No card yet: ${comps.noCard.join(', ')}. None of their examples renders on its own (they need the docs page's own components, or load images).` : ''}`.trim();
const framesDoc = `# Layered components in a screen

The overview's rules for the layered components (${layeredNames.join(', ')}) hold here too. These two are for placing an open frame in a screen.

- A frame is a specimen at a fixed size. To show a dialog over a screen, make the container the artboard's size and build the screen inside it, under the dialog: the backdrop covers the container, not the page. Leave out the specimen's own trigger ("Delete voicemail") when the screen has its own.
- An open menu or popover keeps the place Dialtone measured next to its trigger (its \`transform\`, \`inset\` and \`min-inline-size\`). If you move the trigger or change its label, move the layer with it and keep those properties; they're the one exception to "no raw sizes".`;

// Hand-written section files (templates/), checked against the built CSS (lib/readme-sections.mjs). compose.md takes
// the primitives' class map, generated from the renders, at its {{primitives}} line.
const rowAlign = stackData?.classes['d-stack--row']?.['align-items'];
const primitivesDoc = primitivesSection(primMap, {
  intro: `## Stack, Box and Text

Dialtone lays screens out with three primitives: Stack for rows and columns, Box for a padded, surfaced or bordered region, Text for text. ${mountedPrims.length
  ? `Mount ${andList(mountedPrims)} when the system has them (\`${mountExample('Box')}\`; each one's README lists its props): the properties panel edits their props, and each renders its markup, a base class plus one class per prop. Write that markup only where a mounted one can't go, such as a tag its \`as\` doesn't list. Either way, build rows, columns and regions from them rather than inline flex or raw styles, and the design maps to Dialtone code prop for prop. Each line is a prop and the class DtStack, DtBox or DtText renders for it at this commit; keep inline style for what no prop or class sets, on a wrapping element around a mounted one.`
  : 'On a canvas each is its rendered markup, a base class plus one class per prop, so build rows, columns and regions from these classes rather than inline flex or raw styles, and the design maps to Dialtone code prop for prop. Each line is a prop and the class DtStack, DtBox or DtText renders for it at this commit; keep inline style for what no class sets.'}`,
  perComponent: {
    DtStack: `a column by default.${rowAlign ? ` A row (\`d-stack--row\`) also sets \`align-items: ${rowAlign}\`; add an align class to change that.` : ''}`,
    DtText: 'its variant classes are this system\'s text styles, so the editor\'s Text style menu reads them; add `d-text` and a tone class to color the text.',
  },
});
const composeTemplate = readSection(path.join(HERE, 'templates'), 'compose.md');
if (!composeTemplate.includes('{{primitives}}')) report.errors.push('templates/compose.md has no {{primitives}} line for the primitives\' class map');
const composeDoc = composeTemplate.replace('{{primitives}}', primitivesDoc);
// The template's mounted props (`surface="secondary" padding="200"`): one mounted component takes them all, at those values.
for (const m of composeTemplate.matchAll(/`((?:[a-z-]+="[^"`]*"\s*)+)`/g)) {
  const pairs = [...m[1].matchAll(/([a-z-]+)="([^"]*)"/g)].map(p => [p[1], p[2]]);
  const takes = (c) => pairs.every(([k, v]) => c.props.some(p => p.label === k && (p.kind === 'number' ? /^[1-9][0-9]*$/.test(v) : p.values.includes(v))));
  if (!mountModel.comps.some(takes)) report.errors.push(`templates/compose.md: no mounted component takes \`${m[1].trim()}\``);
}
const utilitiesDoc = readSection(path.join(HERE, 'templates'), 'utilities.md');
// The section files in path order (the order the system's page shows them), each with when to read it. The README's
// index lists them; a build fails if a file isn't listed, or is listed and missing.
const sectionDocs = [
  { file: 'charts.md', text: chartsDoc, when: 'when the design has a chart: which palette fits the data, and its rules.' },
  { file: 'component-tokens.md', text: componentTokensDoc, when: 'when a part needs custom CSS beside Dialtone\'s components: the tokens buttons, fields, checkboxes and cards use.' },
  { file: 'components.md', text: componentsDoc, when: 'before you use a component: its base class, main modifiers and a short sample.' },
  { file: 'compose.md', text: composeDoc, when: 'when you lay out a whole screen (an in-app screen, admin or settings, signup or checkout), and for filters, views and counts.' },
  { file: 'frames.md', text: framesDoc, when: 'when a screen shows an open menu, popover, dialog or toast.' },
  { file: 'utilities.md', text: utilitiesDoc, when: 'when you use `d-*` utility classes: how the names read, and the ones that read differently than you\'d guess.' },
];
// The text style names the docs use: DtText's own classes (textName, above).
for (const s of sectionDocs) s.text = textName(s.text);
const sectionIndex = sectionDocs.map(s => `- \`${s.file}\`: ${s.when}`).join('\n');
const readme = textName(`# ${SYSTEM_TITLE}

Dialtone's **product UI** design tokens: the colors, spacing, type, radius and shadows of the Dialpad app. Use it for in-app screens, settings, flows and dialogs. It is **not** the Dialpad brand system: for marketing pages, decks, social or campaign work, use the brand system instead.

Generated from [dialpad/dialtone](https://github.com/dialpad/dialtone) at \`${source.shortSha}\` (${date}), Dialtone ${source.dialtoneVersion}, tokens ${source.tokensVersion}. Owned by the Dialtone team; it is regenerated from code, so edits made on this page are overwritten.

## What's here, and what isn't yet

- **Tokens:** ${count(colorTokens)} colors in light and dark, ${count(spacing)} spacing steps, ${count(layout)} layout sizes, ${count(radius)} radii, ${count(shadow)} shadows, ${count(borderWidth)} border widths, ${count(opacity)} opacity steps and ${typeStyleCount} text styles.
- **Components:** ${comps.count} Dialtone components as cards, with dialtone-css's component and \`d-*\` utility classes, all in \`components/bundle.css\`.
- **Every Dialtone token at runtime** (${light.size} per theme, component tokens included) in \`components/bundle.css\`.
- **Icons and mounted components:** all ${icons.count} Dialtone icons by name, and ${andList(mountedNames)} from props, as React components in \`components/bundle.js\`.
- **States:** ${states.length} closed and open frame pairs for ${new Set(states.map(s => s.page)).size} layered components.
- **Not yet:** component behavior (menus, popovers and modals come as closed and open frames, not working controls), the material themes and brand (shell) themes, and the expressive Season font.

## Section files, and when to read them

This overview holds the rules every design follows. The reference parts are in files beside it; read the ones your design needs before you build it:

${sectionIndex}

## Themes

Light and Dark. Set \`data-theme\` on the artboard root, or on any container, to \`light\` or \`dark\`: the tokens and the components inside follow the nearest \`data-theme\`, so a dark panel in a light screen (or the reverse) works, checkbox and switch glyphs included. That's checked in a browser for both nestings. Dialtone's own mode attribute (\`data-dt-mode\`, from its \`v-dt-mode\` directive or a \`content-mode\` prop) does nothing here; the examples already carry \`data-theme\` in its place, and an inverted look is a theme boundary, not an \`--inverted\` class.

## On a Design canvas

Link \`components/bundle.css\` on every artboard. It holds Dialtone's full token set for both themes, a class for every text style, and Dialtone's component and utility CSS; \`tokens.json\` alone covers only the editor's pickers. Dialtone's CSS sets the root font size to 10px, so give the artboard root a text style class (\`dt-text-body-md\`). When an artboard shows icons or mounts a component, load \`components/bundle.js\` too, after the stylesheet. When you install the system on a canvas, copy \`components/index.d.ts\` with \`components/bundle.css\` and \`components/bundle.js\`: the properties panel reads each component's props from it.

Mount ${andList(mountedNames)} when the system has them (\`${mountedNames.map(n => `${NAMESPACE}.${n}`).join('`, `')}\`, props as in each one's README), and write markup otherwise. Icon is the other JavaScript export (\`${NAMESPACE}.Icon\`). Every other component is markup: there's no \`${NAMESPACE}.Toggle\` or \`${NAMESPACE}.Modal\`. If the editor shows a card or an API for one of them, still take its markup from its \`components/<Name>/README.md\`.

## Consuming

The bundle's global is \`${NAMESPACE}\`. Its components are **Icon**, Dialtone's icons by name as inline SVG in \`currentColor\`, and ${andList(mountedNames.map(n => `**${n}**`))}, mounted from props (each one's README).

\`<x-import component-from-global-scope="${NAMESPACE}.Icon" name="phone" size="300"></x-import>\`

The ${icons.count} names are in \`components/Icon/README.md\`; sizes \`100\` to \`800\`, \`200\` by default. Set its color on the parent with a foreground token. Use an inline SVG only for an icon Dialtone lacks, and never emoji. Every other component below is dialtone-css markup, not a React component.

${componentSection}

${colorSection}

## Space, type and the rest

1. **Space with \`--dt-spacing-*\`** (\`--dt-spacing-200\` is 16px) and size layouts with \`--dt-layout-*\`. Radius: \`--dt-size-radius-*\`. Elevation: \`--dt-shadow-small\`, \`--dt-shadow-medium\`, \`--dt-shadow-card\`. Border widths: \`--dt-size-border-*\` (\`--dt-size-border-100\` is 1px), with a border color, as Dialtone's card does: \`border: var(--dt-size-border-100) solid var(--dt-color-border-subtle)\`. A rule or gridline is a border on its element (\`border-block-end\`), not a box filled with a border color.
2. **Set text with a text style class** on the element: \`dt-text-headline-lg\`, \`dt-text-body-md\`, \`dt-text-label-sm\` and the rest; \`dt-typography-button-md\` on buttons and \`dt-typography-inputs-md\` in fields. Use the class, not \`font: var(…)\`: the editor's Text style menu reads the class. Product UI uses the system font stack: \`--dt-font-family-body\`.
3. **Sizes are px.** Dialtone writes some tokens in rem for a 10px root; here they are converted to px, so they render at Dialtone's sizes on any canvas.

Dialtone's utility classes (\`d-*\`) are all in \`components/bundle.css\`, and every one is \`!important\`. Use the logical ones (\`d-mis-*\`, \`d-pie-*\`), not left and right. Their names abbreviate the CSS property, and a few read differently than you'd guess (\`d-bar-*\` is radius, \`d-r-*\` an inset): read \`utilities.md\` before you write one from memory.

## Check before you finish

Read your markup and styles against these rules before you finish. A design that breaks one isn't done. On a canvas this is a read-through, not a test: most rules can be checked by reading the classes, tokens and attributes you wrote. ${ruleNumbers(['legacy-class', 'deprecated', 'unknown-token', 'unknown-class'])} need the system's full class and token data, so read those against \`components/bundle.css\` and the component READMEs as well as you can.

${readmeChecklist()}
`);

// ---------------------------------------------------------------- design-system.json
const prior = INDEX_IN ? JSON.parse(fs.readFileSync(INDEX_IN, 'utf8')) : {};
const index = {
  v: 3,
  layout: 'files',
  ...(prior.createdOnFiles ? { createdOnFiles: prior.createdOnFiles } : {}),
  ...(prior.convertedFrom ? { convertedFrom: prior.convertedFrom } : {}),
  title: SYSTEM_TITLE,
  namespace: NAMESPACE,
  libraries: [],
  sections: {},
  groups: [],
  assetGroups: {},
  blobs: {},
  docs: { readme: 'project/README.md', sections: [] },
  lastChange: {
    by: PUBLISHER,
    at: source.commitDate,
    via: `Dialtone generator · dialpad/dialtone@${source.shortSha}`,
    note: `Generated from Dialtone ${source.dialtoneVersion} (${source.shortSha}): tokens, dialtone-css, icons, and component cards rendered in a headless browser from the docs examples and the Combinator's presets, with API tables, class maps and pairwise grids from the Combinator's code.`,
  },
};

// ---------------------------------------------------------------- cover
const cover = fs.readFileSync(path.join(HERE, 'templates/cover.html'), 'utf8');

// ---------------------------------------------------------------- checks
const check = (cond, msg) => { if (!cond) report.errors.push(msg); };
// Initials avatars compute their background from --dt-avatar-anchor-hue in a calc(): it must be a number of degrees in
// both themes (the hue workaround near the top, until a release ships dialtone #1783).
const anchorHue = Object.fromEntries(THEMES.map(t => [t.id, resolvers[t.id]('--dt-avatar-anchor-hue')]));
for (const [t, v] of Object.entries(anchorHue)) check(/^-?\d+(\.\d+)?$/.test(v ?? ''), `--dt-avatar-anchor-hue in ${t} is "${v}", not a hue number: avatars would draw no background`);
for (const f of stateFailures) report.errors.push(`state frame ${f}`);
const familyNames = [colorTokens, spacing, layout, radius, shadow, borderWidth, opacity].flat().map(t => t.name);
check(new Set(familyNames).size === familyNames.length, 'duplicate token names across families');
for (const n of familyNames) check(NAME_RE.test(n), `bad token name ${n}`);
check(colorTokens.length <= 600, `too many colors: ${colorTokens.length}`);
for (const n of CORE_COLORS) check(colorTokens.some(t => t.name === n) && readme.includes(`--${n}\``), `core color ${n} missing from tokens.json or the README`);
for (const n of COMMON_PICKS) {
  check(colorTokens.some(t => t.name === n), `common pick ${n} isn't in tokens.json`);
  check(usageOf(`--${n}`), `common pick ${n} has no description in Dialtone's token source: pick another, or ask Dialtone for one`);
}
for (const [k, arr] of Object.entries({ spacing, layout, radius, shadow, borderWidth, opacity })) check(arr.length <= 60, `${k} has ${arr.length} tokens (cap 60)`);
check(THEMES.length <= 8, 'too many themes');
check(typeStyleCount <= 80 && typeGroups.length <= 12, 'too many type styles or groups');
for (const f of Object.values(families)) check(f.length <= 200 && !/[;{}<>\\()]/.test(f), `bad family stack ${f}`);
for (const t of colorTokens) {
  for (const [th, v] of Object.entries(t.value)) {
    if (isColorAlias(v)) check(colorSet.has(`--${v.slice(1, -1)}`), `${t.name} ${th}: alias to missing ${v}`);
    else check(COLOR_RE.test(v), `${t.name} ${th}: bad color ${v}`);
  }
}
// Text style names are classes DtText itself renders, the button and field styles aside; and the primitives' examples
// rendered.
for (const s of typeGroups.flatMap(g => g.styles)) if (!/^dt-typography-/.test(s.name)) check(textEmitted.has(s.name), `text style ${s.name} isn't a class DtText renders`);
for (const c of ['DtStack', 'DtBox', 'DtText']) check(/class="/.test(primExample(c)), `the overview's ${c} example didn't render`);
// The README and its section files may name only tokens, classes and themes that exist.
const docFiles = { 'README.md': readme, ...Object.fromEntries(sectionDocs.map(s => [s.file, s.text])) };
// The excluded pages (EXCLUDED_DOCS_PAGES): each is still a docs page at this ref, and nothing left in the system names
// an excluded component: not the README or a section file (by name or class), not another card (by name, or by its
// class in the card's markup). A card that needs one means it can't be excluded.
for (const k of Object.keys(EXCLUDED_DOCS_PAGES)) check(allDocsPages.has(k), `EXCLUDED_DOCS_PAGES names ${k}, which isn't a docs page at this ref: drop it, or use the page's new name`);
for (const k of excludedComponents) {
  const names = excludedMention(k);
  for (const [file, text] of [...Object.entries(docFiles), ...Object.entries(comps.files)]) {
    check(!names(text), `${file} names the ${k} page's component or its d-${k} classes, which EXCLUDED_DOCS_PAGES leaves out: drop the mention, or keep the component`);
  }
}
const styleNames = new Set(typeGroups.flatMap(g => g.styles.map(s => s.name)));
for (const [file, text] of Object.entries(docFiles)) {
  for (const m of text.matchAll(/--dt-[a-z0-9-]+/g)) {
    const name = m[0];
    const isFamilyPrefix = /-$/.test(name) || text.includes(`${name}*`);
    check(isFamilyPrefix || light.has(name), `${file} names missing token ${name}`);
  }
  for (const m of text.matchAll(/`(dt-(?:text|typography)-[a-z0-9-]+)`/g)) check(styleNames.has(m[1]), `${file} names missing text style ${m[1]}`);
  for (const m of text.matchAll(/`((?:light|dark)(?:-high-contrast)?)`/g)) check(THEMES.some(t => t.id === m[1]), `${file} names missing theme ${m[1]}`);
  check(storedSize(text) <= 200 * 1024, `${file} over 200 KB: ${storedSize(text)}`);
}
// Each section file is a further section: titled by its own # heading, named in the README's index, at most 24.
check(sectionDocs.length <= 24, `${sectionDocs.length} section files: the system's page shows at most 24`);
for (const s of sectionDocs) {
  check(/^# \S/.test(s.text) && !/^# /m.test(s.text.slice(2)), `${s.file} must open with its one # heading`);
  check(readme.includes(`\`${s.file}\`: `), `${s.file} isn't in the README's index`);
}
// The docs may name only files the system serves: a file named and not served sends Claude looking for it (the
// overview once asked for a tokens.css, which isn't a file in the project: Claude Design compiles one from tokens.json
// for its own frames, lib/tokens-css.mjs).
const servedFiles = new Set(['tokens.json', 'design-system.json', 'README.md', 'components/bundle.css', 'components/bundle.js',
  'components/index.d.ts', 'components/Cover/preview.html', 'components/Icon/preview.html', 'components/Icon/README.md',
  ...Object.keys(comps.files), ...sectionDocs.map(s => s.file)]);
for (const [file, text] of Object.entries(docFiles)) {
  for (const m of text.matchAll(/`([\w./-]+\.(?:css|js|json|md|ts|html))`/g)) check(servedFiles.has(m[1]), `${file} names ${m[1]}, which the system doesn't serve`);
}
// The cover card must follow the same role rules the README asks of every design.
for (const f of checkStyles(stylesFromHtml(cover, 'cover'), { defined: new Set(light.keys()) })) if (f.severity === 'error') report.errors.push(`cover breaks role rule ${f.rule}: ${f.prop}: ${f.value}`);
for (const m of cover.matchAll(/var\((--dt-[a-z0-9-]+)\)/g)) check(light.has(m[1]), `cover uses missing token ${m[1]}`);
// The Design canvas draws each mounted component inside a host wrapper (<div class="sc-host-x" style="display:
// contents">): the served bundle.css repeats each dialtone-css rule that walks from a group to its items through it
// (lib/host.mjs; host-check.mjs renders it). A way in it can't repeat stops the build.
const hostCss = hostRules(bundleCss, hostRoots(mountModel));
for (const s of hostCss.unhandled) report.errors.push(`host: ${s} walks into a mounted component's root in a way lib/host.mjs can't repeat through the canvas's wrapper`);
const servedCss = hostCss.css;
check(storedSize(servedCss) <= 2 * 1024 * 1024, `bundle.css over the 2 MB cap: ${storedSize(servedCss)} stored`);
// Components: caps hold, and every class the README names exists.
check(storedSize(bundleJs) <= 6 * 1024 * 1024, `bundle.js over 6 MB: ${storedSize(bundleJs)}`);
check(!/<\/script|<!--/i.test(bundleJs), 'bundle.js contains </script or <!--');
check(storedSize(mounted.js) <= MOUNTED_BYTES, `the mounted components' part of bundle.js is ${storedSize(mounted.js)} stored, over its ${MOUNTED_BYTES} budget`);
check(storedSize(indexDts) <= 1.5 * 1024 * 1024, `index.d.ts over 1.5 MB: ${storedSize(indexDts)}`);
check(storedSize(icons.readme) <= 64 * 1024 && storedSize(icons.preview) <= 256 * 1024, 'Icon README or card over its cap');
// The role data role-check.mjs needs, from this build: deprecated tokens (from every source token's metadata, not only
// the picker's), deprecated and legacy classes, component base classes, every known class, and the exact classes and
// inline style of each element Dialtone styles at runtime in the rendered markup (an open layer's measured position),
// so a copy of that markup passes the raw-size rule.
const capturedStyles = new Set();
for (const r of [...rendered.results, ...gridResults]) {
  for (const h of [r.html, r.layers]) {
    for (const m of (h ?? '').matchAll(/<[a-z][\w-]*\b([^>]*)>/g)) {
      const st = /\sstyle="([^"]*)"/.exec(m[1])?.[1];
      if (st && /\d(px|rem|em)\b/.test(st)) capturedStyles.add(styleKey((/\sclass="([^"]*)"/.exec(m[1])?.[1] ?? '').split(/\s+/).filter(Boolean), st));
    }
  }
}
const knownClasses = new Set([...cssClasses, ...markupClasses]);
// The classes Dialtone's own rendered markup puts on a <button> that belong to a component (d-btn, d-chip__close,
// d-tablist__item, d-avatar): a <button> needs one of them. Utilities on a Dialtone button (d-mt-100) don't count.
const isComponentClass = (c) => /^d-btn(--|$)/.test(c) || /__/.test(c) || componentBases.some(b => c === b || c.startsWith(`${b}--`) || c.startsWith(`${b}__`));
const buttonClasses = new Set();
for (const r of [...rendered.results, ...gridResults]) {
  for (const h of [r.html, r.layers]) for (const m of (h ?? '').matchAll(/<button\b[^>]*\sclass="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (/^d-/.test(c) && isComponentClass(c)) buttonClasses.add(c);
}
const withParts = mountModel.comps.filter(c => c.slots.some(o => o.p));
const roleData = {
  source: { sha: source.sha, shortSha: source.shortSha, dialtone: source.dialtoneVersion, date: source.commitDate },
  rulesVersion: crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE, 'lib/roles.mjs'))).digest('hex').slice(0, 12),
  deprecatedTokens: [...new Set([
    ...deprecated.keys(),
    ...report.skipped.filter(s => /^deprecated/.test(s.reason)).map(s => s.name),
  ])].sort(),
  deprecatedClasses: Object.fromEntries(Object.entries(deprecatedClasses).sort(([a], [b]) => a.localeCompare(b, 'en'))),
  componentBases: [...new Set(componentBases)].sort(),
  knownClasses: [...knownClasses].sort(),
  buttonClasses: [...buttonClasses].sort(),
  capturedStyles: [...capturedStyles].sort(),
  // What each Stack class sets (lib/primitives.mjs stackDeclarations), for rule stack-fit.
  stack: stackData,
  // Stack's gap and Box's padding stops (lib/primitives.mjs foldStops), for rule fold-back.
  fold: foldData,
  // The mounted components' props, kebab-case, each with its values (or 'boolean'), and their slot props ('icon', one
  // of icons, or 'string'), for rule mounted-props; and the prop value each class and tag stands for, for rule
  // mount-fit. requires: the props a prop takes effect beside (Text's size, beside a variant).
  mounted: {
    namespace: NAMESPACE,
    // A prop only an item's group sets (SegmentedControlItem's selected) isn't the item's; a group's key prop
    // (SegmentedControl's model-value) takes any text.
    components: Object.fromEntries(mountModel.comps.map(c => [c.name, Object.fromEntries([
      ...c.props.filter(p => !p.g).map(p => [p.label, p.kind === 'boolean' || p.kind === 'number' ? p.kind : p.values]),
      ...(c.keyProps ?? []).map(k => [k.label, 'string']),
      ...c.slots.filter(o => o.k === 'i' || o.k === 't').map(o => [o.label, o.k === 'i' ? 'icon' : 'string']),
      ...c.texts.map(t => [t.label, 'string']),
    ])])),
    requires: Object.fromEntries(mountModel.comps
      .map(c => [c.name, Object.fromEntries(c.props.filter(p => p.ctx).map(p => [p.label, Object.keys(p.ctx)]))])
      .filter(([, r]) => Object.keys(r).length)),
    // parts: each component's parts (Card.Header), for rule mounted-props.
    ...(withParts.length ? { parts: Object.fromEntries(withParts
      .map(c => [c.name, c.slots.filter(o => o.p).sort((a, b) => a.sec - b.sec).map(o => o.p)])) } : {}),
    icons: icons.names,
    // inert: the defaults bundle.css styles only inside another component (lib/mounted.mjs withInert).
    fit: withInert(mountFitData(mountModel), bundleCss),
  },
};
const roleOptions = {
  defined: new Set(light.keys()),
  deprecated: new Set(roleData.deprecatedTokens),
  classData: {
    componentBases: roleData.componentBases,
    deprecatedClasses,
    knownClasses,
    buttonClasses,
    stack: stackData,
    fold: foldData,
    mounted: roleData.mounted,
  },
  captured: capturedStyles,
};
// Findings on the cards that come from Dialtone's own markup and are out of this system's hands are listed in
// lib/upstream.mjs, each with its reason. Anything else the role check finds on a card fails the build.
const cardFindings = { checked: 0, upstream: [] };
for (const [rel, text] of Object.entries(comps.files)) {
  check(storedSize(text) <= (rel.endsWith('preview.html') ? 256 : 64) * 1024, `${rel} over its cap: ${storedSize(text)}`);
  if (rel.endsWith('preview.html')) {
    // Dialtone's own markup, as the cards show it, must pass the same role check a design gets (cards are HTML bodies,
    // checked like an exported design): a finding here is a rule that's wrong for Dialtone, a defect in the copyable
    // markup, or a known Dialtone issue listed in UPSTREAM.
    cardFindings.checked++;
    for (const f of checkHtml(text, rel, roleOptions)) {
      if (f.severity !== 'error') continue;
      const up = upstreamFor({ card: cardOf(rel), rule: f.rule, message: f.message });
      if (up) cardFindings.upstream.push(`${rel}: ${f.rule}: ${f.message} (${up.why})`);
      else report.errors.push(`${rel} breaks role rule ${f.rule}: ${f.message}`);
    }
  }
}
// The copyable markup in the component READMEs gets the same check, one example at a time; findings are reported.
const readmeFindings = {};
for (const [rel, text] of Object.entries(comps.files)) {
  if (!rel.endsWith('README.md')) continue;
  let k = 0;
  for (const m of text.matchAll(/```html\n([\s\S]*?)\n```/g)) {
    const doc = `<!doctype html><html><body><main class="dt-text-body-md">${m[1]}</main></body></html>`;
    for (const f of checkHtml(doc, `${rel}#${k}`, roleOptions)) if (f.severity === 'error') (readmeFindings[f.rule] ??= []).push(`${rel}#${k}: ${f.message}`);
    k++;
  }
}
for (const u of comps.appliesToUnknown) report.errors.push(`class table: ${u}, which the system doesn't have`);
// components.md's index lists each component's own base class (baseProblem in lib/components.mjs): never a utility
// from a docs wrapper (d-p-400), an element class, or another component's base (d-checkbox-group on Checkbox).
// pickBase passes over a class table's base that fails; the build fails on one KNOWN_TABLE_BASES doesn't name.
report.errors.push(...tableBaseErrors(comps.indexBases));
for (const f of checkSections(bundleCss, [composeDoc, utilitiesDoc])) report.errors.push(f);
for (const c of COPYABLE_CLASSES) {
  check(knownClasses.has(c), `copyable() adds ${c}, which the system doesn't define`);
  check(!deprecatedClasses[c], `copyable() adds ${c}, which is deprecated (${deprecatedClasses[c]}): examples carrying it would be dropped`);
}
// Each example a README leaves out by decision (README_LEAVE, lib/components.mjs) is still on its docs page, and its
// README's "Left out by decision" line names each one as coverage.json does ("Vertical", "Vertical (2)").
const closingLines = Object.values(comps.files).join('\n').split('\n').filter(l => l.startsWith('Left out by decision:'));
for (const [page, headings] of Object.entries(README_LEAVE)) {
  const examples = docsComponents.find(d => d.name === page)?.examples ?? [];
  for (const h of headings) check(examples.some(e => e.heading === h), `README_LEAVE: the ${page} page has no example "${h}" to leave out`);
  const seen = new Map();
  const names = examples.flatMap((e) => {
    const n = (seen.get(e.heading) ?? 0) + 1;
    seen.set(e.heading, n);
    return headings.includes(e.heading) ? [n > 1 ? `${e.heading} (${n})` : e.heading] : [];
  });
  const line = closingLines.find(l => l.includes(`/${page}.html)`)) ?? '';
  const missing = names.filter(n => !line.includes(`"${n}"`));
  check(!missing.length, `README_LEAVE: the ${page} README's "Left out by decision" line doesn't name ${missing.join(', ')}`);
}
// Each example a README names as not rendered (README_UNRENDERED) is on its page once and still fails to render.
const renderedById = new Map(rendered.results.map(r => [r.id, r]));
for (const e of unrenderedProblems(README_UNRENDERED, docsComponents, renderedById)) check(false, e);
// Each mounted component's page README opens with its "Mounted" line, two components on one page included.
for (const n of missingMountLines(MOUNTED, comps.files, NAMESPACE)) check(false, `no README opens with ${n}'s "Mounted" line`);
// A component's note (COMPONENT_NOTES, lib/components.mjs) may name only classes the system has.
for (const [page, note] of Object.entries(COMPONENT_NOTES)) {
  for (const m of note.matchAll(/`(d-[a-z0-9_-]+)`/g)) check(cssClasses.has(m[1]), `the ${page} note names ${m[1]}, which bundle.css doesn't define`);
}
for (const [file, text] of Object.entries(docFiles)) {
  for (const m of text.matchAll(/`((?:d|dt)-[a-z0-9_-]+)`(?!\*)/g)) {
    if (/^dt-(text|typography)-/.test(m[1])) continue; // text styles are checked above
    check(cssClasses.has(m[1]) || markupClasses.has(m[1]), `${file} names missing class ${m[1]}`);
  }
}
check(!/<\/style/i.test(servedCss), 'bundle.css contains </style');
check(JSON.stringify(tokensJson).length < 512 * 1024, 'tokens.json over 512 KB');

report.source = source;
// The published tarballs this build rendered from, each checked against the registry's integrity.
report.published = publishedInputs;
report.counts = {
  themes: THEMES.length,
  colors: colorTokens.length,
  spacing: spacing.length,
  layout: layout.length,
  radius: radius.length,
  shadow: shadow.length,
  borderWidth: borderWidth.length,
  opacity: opacity.length,
  textStyles: typeStyleCount,
  // Each primitive prop's class pattern (with how many values fit it), or each value's classes.
  primitives: Object.fromEntries(primMap.comps.map(c => [c.component, Object.fromEntries(c.props.map(p => [
    p.label,
    p.pattern
      ? `${p.pattern.prefix}<value>${p.pattern.suffix} (${p.entries.filter(e => p.pattern.fits(e)).length}/${p.entries.length})`
      : p.entries.map(e => `${e.value}:${e.classes.join('+') || '-'}`).join(' '),
  ]))])),
  stackFitClasses: Object.keys(stackData?.classes ?? {}).length,
  runtimeTokensPerTheme: Object.fromEntries(THEMES.map(t => [t.id, themeMaps[t.id].size])),
  skipped: report.skipped.length,
  bundleCssBytes: servedCss.length,
  bundleCssStored: storedSize(servedCss),
  hostRules: hostCss.added.length,
  roleData: { file: 'role-data.json', rulesVersion: roleData.rulesVersion, deprecatedTokens: roleData.deprecatedTokens.length, deprecatedClasses: Object.keys(roleData.deprecatedClasses).length, componentBases: roleData.componentBases.length, knownClasses: roleData.knownClasses.length, buttonClasses: roleData.buttonClasses.length, capturedStyles: roleData.capturedStyles.length },
  workarounds: { avatarAnchorHue: { patch: Object.keys(anchorHuePatch).length ? anchorHuePatch : 'not needed: the published value is a number', values: anchorHue, until: 'a release with dialtone #1783 (DLT-3958)' } },
  mounted: {
    components: mountedNames,
    bytes: storedSize(mounted.js),
    budget: MOUNTED_BYTES,
    rendersChecked: mountCheck.checked,
    props: Object.fromEntries(mountModel.comps.map(c => [c.name, {
      props: c.props.length,
      values: c.props.reduce((s, p) => s + p.values.length, 0),
      docsInstances: c.docs.length,
      docsSkipped: c.docsSkipped,
      leftOut: c.leftOut.map(l => `${l.prop}${l.value ? `="${l.value}"` : ''}: ${l.reason}`),
      ...(c.texts.length ? { texts: c.texts.map(t => `${t.label}${t.required ? ' (required)' : ''}`) } : {}),
      ...(c.children ? { children: `${c.children} slot` } : {}),
      ...(c.refused.length ? { refusedFills: c.refused.map(r => `${c.keys.filter((k, i) => r.bits[i] === '1').join(', ') || 'nothing'} filled: ${r.error}`) } : {}),
      ...(c.slots.some(o => o.k !== 'c') || c.slotsLeftOut.length ? {
        slots: c.slots.filter(o => o.k === 'i' || o.k === 't').map(o => `${o.label} (${o.k === 'i' ? 'icon' : 'text'}${o.other?.length ? `; the docs also fill it with ${o.other.join(', ')}, which the prop doesn't draw` : ''})`),
        slotsLeftOut: c.slotsLeftOut.map(l => `${l.slot}: ${l.reason}`),
        slotStates: new Set(Object.values(c.masks).map(m => m.state)).size,
        modes: c.modes,
        contexts: c.contexts.length,
        renderedWith: c.props.flatMap(p => Object.entries(p.withs ?? {}).map(([v, w]) => `${p.label}="${v}" beside ${Object.entries(w).map(([k, x]) => `${k}="${x}"`).join(' ')} (a Dialtone rule)`)),
        notReadInContext: c.notRead,
      } : {}),
    }])),
  },
  fixPass: {
    copyable: copyStats,
    incompleteExamples: comps.fixStats.incompleteExamples,
    notedExamples: comps.fixStats.notedExamples,
    incompleteOffCards: comps.fixStats.incompleteOffCards,
    // Card examples skipped because they render what one already on the card does (lib/components.mjs cardPicks).
    cardDuplicatesSkipped: comps.fixStats.cardDuplicatesSkipped,
    cardsRoleChecked: cardFindings.checked,
    cardFindingsUpstream: cardFindings.upstream,
    readmeExampleFindings: Object.fromEntries(
      Object.entries(readmeFindings).map(([k, v]) => [k, { count: v.length, first: v.slice(0, 12) }]),
    ),
    scopedThemeRules: dialtoneCss.stats.scopedRules ?? 0,
  },
  components: { cards: comps.count, noCard: comps.noCard, excludedPages: EXCLUDED_DOCS_PAGES, examplesRendered: rendered.results.filter(r => !r.error && !/^(sample|preset|state|combo)\//.test(r.id)).length, examplesTotal: rendered.results.filter(r => !/^(sample|preset|state|combo)\//.test(r.id)).length, examplesFailed: rendered.results.filter(r => r.error && !/^(sample|preset|state|combo)\//.test(r.id)).map(r => `${r.id}: ${r.error}`), presets: { combinator: presetData.combinator, materialized: presetData.presets.length, skipped: presetData.skipped.map(s => `${s.component}${s.preset ? `#${s.preset}` : ''}: ${s.reason}`), withoutDocsPage: presetsWithoutPage, excluded: presetsExcluded, rendered: rendered.results.filter(r => r.id.startsWith('preset/') && !r.error).length, failed: rendered.results.filter(r => r.id.startsWith('preset/') && r.error).map(r => `${r.id}: ${r.error}`), ...comps.presetStats }, samples: rendered.results.filter(r => r.id.startsWith('sample/')).map(r => r.error ? `${r.id}: ${r.error}` : r.id), docsClassesNotInCss: comps.unknownDocClasses, legacyExamplesLeftOut: comps.legacyDropped, unfilledExamplesLeftOut: comps.unfilledDropped, examplesEmitted: comps.emittedDocs.length, emittedExamples: comps.emittedDocs, states: { pairs: states.length, components: [...new Set(states.map(s => s.page))], ids: states.map(s => `${s.page}: ${s.name}`), failed: stateFailures }, step3: {
    apis: sweepData.components.filter(c => c.api).length,
    noApiData: sweepData.components.filter(c => !c.api).map(c => `${c.page}: ${c.name}`),
    swept: swept.length,
    notSwept: sweepData.components.filter(c => c.api && !c.sweep).map(c => `${c.name}: ${c.noSweep}`),
    changes: swept.reduce((s, c) => s + c.sweep.changes.length, 0),
    renders: sweepItems.length,
    renderFailed: rendered.results.filter(r => r.id.startsWith(COMBO_PREFIX) && r.error).map(r => `${r.id}: ${r.error}`),
    linesByComponent: Object.fromEntries([...classMaps].map(([k, m]) => [k, m.counts.lines])),
    grids: grids.map(g => `${g.component}: ${g.rows.label} ${g.rows.values.length} × ${g.cols.label} ${g.cols.values.length}${g.others.length ? ` + ${g.others.map(o => `${o.label} ${o.values.length}`).join(', ')}` : ''}; pairs ${g.pairs.covered}/${g.pairs.total}`),
    gridCells: grids.reduce((s, g) => s + g.cells.length, 0),
    gridEmpty: grids.reduce((s, g) => s + g.cells.filter(cl => cl.invalid).length, 0),
    gridFailed: grids.flatMap(g => g.failed),
    ...comps.step3Stats,
  }, render: rendered.versions },
  dialtoneCss: {
    bytes: dialtoneCss.min.length,
    droppedSelectors: dialtoneCss.stats.droppedSelectors.length,
    fontFacesRemoved: dialtoneCss.stats.fontFacesRemoved,
    remConverted: dialtoneCss.stats.remConverted,
  },
};

// No served file holds a <routerlink>: a template that links with `to` renders through the stand-in RouterLink as the
// docs site's <a href> (render/browser-page.js), and an element Dialtone resolves without a router would show raw.
for (const [rel, text] of [['README.md', readme], ...sectionDocs.map(s => [s.file, s.text]), ['components/Cover/preview.html', cover], ...Object.entries(comps.files), ['components/Icon/README.md', icons.readme], ['components/Icon/preview.html', icons.preview], ['components/index.d.ts', indexDts]]) {
  const n = (String(text).match(/<routerlink\b/gi) ?? []).length;
  if (n) report.errors.push(`${rel} has ${n} <routerlink> element${n > 1 ? 's' : ''}: render its template with the stand-in RouterLink`);
}

// ---------------------------------------------------------------- write
const proj = path.join(OUT, 'project');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, OUTPUT_MARKER), '');
const write = (rel, text) => {
  const p = path.join(proj, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};
write('tokens.json', `${JSON.stringify(tokensJson, null, 2)}\n`);
write('components/bundle.css', servedCss);
write('README.md', readme);
for (const s of sectionDocs) write(s.file, `${s.text}\n`);
write('components/Cover/preview.html', cover);
for (const [rel, text] of Object.entries(comps.files)) write(rel, text);
write('components/bundle.js', bundleJs);
write('components/index.d.ts', indexDts);
write('components/Icon/preview.html', icons.preview);
write('components/Icon/README.md', icons.readme);
write('design-system.json', `${JSON.stringify(index, null, 2)}\n`);
// Each error the maintenance guide covers points at its row (README.md, "When Dialtone changes"; lib/guide.mjs).
report.errors = withGuide(report.errors);
fs.writeFileSync(path.join(OUT, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
fs.writeFileSync(path.join(OUT, 'role-data.json'), `${JSON.stringify(roleData, null, 1)}\n`);
// The manifest: every project file's served path, size and sha256, so a publish can send what changed, remove what's
// gone and verify what's served.
const manifestFiles = [];
const walkOut = (dir) => {
  for (const f of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) { walkOut(p); continue; }
    const bytes = fs.readFileSync(p);
    manifestFiles.push({ path: `project/${path.relative(proj, p).split(path.sep).join('/')}`, size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
  }
};
walkOut(proj);
fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify({ source: roleData.source, files: manifestFiles }, null, 1)}\n`);

console.log(JSON.stringify({ source: `${source.shortSha} (${source.commitDate}) dialtone ${source.dialtoneVersion}`, counts: report.counts, errors: report.errors }, null, 2));
// Set the exit code and return rather than process.exit(): exiting right after a large write to a piped stdout (CI) can
// cut the report off before the errors array above is flushed.
if (report.errors.length) process.exitCode = 1;
