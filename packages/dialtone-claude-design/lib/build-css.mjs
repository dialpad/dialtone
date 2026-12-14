// Builds Dialtone's component and utility CSS (dialtone-css) from a git ref, the way its gulpfile's no-layers build does:
// less (dialtone.less) → postcss [dialtone-generators, autoprefixer, layer remover] → cssnano (calc: false).
// Runs after buildTokens(), which leaves packages/dialtone-tokens/dist/*.json in the same .work/<sha>/ folder;
// dialtone-generators.cjs reads them through @dialpad/dialtone-tokens.
//
// Tool versions match the repo's pnpm-lock (less 4.6.4, autoprefixer 10.4.27, cssnano 6.1.2, browserslist 4.28.2,
// caniuse-lite 1.0.30001784). postcss is 8.4.39 here (the tokens build's pin); the repo's CSS build resolves 8.5.8.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import postcss from 'postcss';
import less from 'less';
import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';

const CSS_PATHS = ['packages/dialtone-css/lib/build/less', 'packages/dialtone-css/postcss', 'packages/dialtone-css/package.json'];

function extractCss (repo, sha, root) {
  const marker = path.join(root, '.extracted-css');
  if (fs.existsSync(marker)) return;
  const tar = path.join(root, '..', `${sha}-css.tar`);
  execFileSync('git', ['-C', repo, 'archive', '--format=tar', '-o', tar, sha, ...CSS_PATHS]);
  execFileSync('tar', ['-xf', tar, '-C', root]);
  fs.rmSync(tar);
  // dialtone-generators.cjs requires @dialpad/dialtone-tokens/dist/*.json: point that name at the extracted package.
  const link = path.join(root, 'node_modules/@dialpad/dialtone-tokens');
  fs.mkdirSync(path.dirname(link), { recursive: true });
  if (!fs.existsSync(link)) fs.symlinkSync(path.join(root, 'packages/dialtone-tokens'), link, 'dir');
  fs.writeFileSync(marker, sha);
}

export async function buildCss ({ repo, sha, root: rootIn }) {
  const root = path.resolve(rootIn); // git -C would read a relative path against the repo
  if (!fs.existsSync(path.join(root, 'packages/dialtone-tokens/dist/tokens-dp-light.json'))) throw new Error('build the tokens first');
  extractCss(repo, sha, root);
  const cssDir = path.join(root, 'packages/dialtone-css');
  const entry = path.join(cssDir, 'lib/build/less/dialtone.less');
  const req = createRequire(path.join(cssDir, 'postcss/x.cjs'));
  const generators = req('./dialtone-generators.cjs');
  const layerRemover = req('./postcss-layer-remover.cjs');
  // tooltip.less inlines tippy.js/dist/svg-arrow.css (tippy.js 6.3.7, as locked), resolved from this folder's node_modules.
  const ownModules = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../node_modules');
  const compiled = await less.render(fs.readFileSync(entry, 'utf8'), { filename: entry, paths: [path.dirname(entry), path.join(root, 'node_modules'), ownModules] });
  const processed = await postcss([generators, autoprefixer(), layerRemover]).process(compiled.css, { from: entry });
  const stats = { droppedSelectors: [], fontFacesRemoved: 0, remConverted: 0 };
  const scoped = await postcss([rescope(stats)]).process(processed.css, { from: entry });
  const minified = await postcss([cssnano({ preset: ['default', { calc: false }] })]).process(scoped.css, { from: entry });
  return { css: scoped.css, min: minified.css, stats };
}

// Claude Design switches themes with [data-theme] (light, dark), not Dialtone's data-dt-mode, so a mode selector
// becomes the matching theme selector. The legacy data-dt-theme alias and the brand
// themes (data-dt-brand) aren't in this system, so those selectors go. The Season font files aren't shipped (a canvas
// has no network), so their @font-face rules go too. rem becomes px at Dialtone's 10px root, as the tokens do.
// A rule for a mode's descendants ([data-dt-mode=dark] .d-checkbox:checked) would still match through a nested
// container of the other theme, so it goes in an @scope that stops at the other theme's boundary: the nearest
// data-theme wins, as it does for the tokens. :scope keeps the selector's specificity.
const MODE = /\[data-dt-mode=["']?(dark|light)["']?\]/;
const DESCENDANT = /^\[data-theme="(dark|light)"\]\s+(?![>+~])(.+)$/;
export const rescope = (stats) => ({
  postcssPlugin: 'claude-design-rescope',
  AtRule: { 'font-face': (at) => { if (/url\([^)]*fonts\//.test(at.toString())) { at.remove(); stats.fontFacesRemoved++; } } },
  Rule (rule, { AtRule }) {
    if (!/data-dt-/.test(rule.selector)) return;
    const out = [];
    for (const s of rule.selectors) {
      if (/\[data-dt-(theme|brand)\b/.test(s)) { stats.droppedSelectors.push(s); continue; }
      const m = MODE.exec(s);
      if (m) { out.push(s.replace(MODE, `[data-theme="${m[1]}"]`)); continue; }
      out.push(s.replace(/\[data-dt-mode\]/g, '[data-theme]'));
    }
    if (!out.length) { rule.remove(); return; }
    rule.selectors = out;
    const parts = out.map(s => DESCENDANT.exec(s));
    const theme = parts[0]?.[1];
    // At the top level or inside a conditional rule (the checkbox's glyphs sit in @supports (appearance: none)).
    const placeable = rule.parent?.type === 'root' || (rule.parent?.type === 'atrule' && /^(supports|media)$/.test(rule.parent.name));
    if (placeable && theme && parts.every(p => p && p[1] === theme)) {
      const other = theme === 'dark' ? 'light' : 'dark';
      const scope = new AtRule({ name: 'scope', params: `([data-theme="${theme}"]) to ([data-theme="${other}"])` });
      rule.selectors = parts.map(p => `:scope ${p[2]}`);
      rule.replaceWith(scope);
      scope.append(rule);
      stats.scopedRules = (stats.scopedRules ?? 0) + 1;
    }
  },
  Declaration (decl) {
    if (/url\(/.test(decl.value) || !/\drem\b/.test(decl.value)) return;
    decl.value = decl.value.replace(/(-?\d*\.?\d+)rem\b/g, (m, n) => { stats.remConverted++; return `${Math.round(Number(n) * 10 * 1000) / 1000}px`; });
  },
});
rescope.postcss = true;
