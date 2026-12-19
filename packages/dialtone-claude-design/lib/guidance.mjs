// Reads Dialtone's own usage guidance at a commit, through git (no checkout), for the README:
//   - the use-dialtone skill's Color rule (packages/dialtone-mcp-server/skills/use-dialtone/SKILL.md)
//   - the role paragraphs of the "Color in product" and "Chart colors" docs
//   - component color recipes from dialtone-css: the --dt-* tokens each component's own CSS assigns
import { execFileSync } from 'node:child_process';

export const PATHS = {
  skill: 'packages/dialtone-mcp-server/skills/use-dialtone/SKILL.md',
  colorDocs: 'apps/dialtone-documentation/docs/foundations/colors/usage/index.md',
  chartDocs: 'apps/dialtone-documentation/docs/foundations/colors/chart-colors/index.md',
  less: 'packages/dialtone-css/lib/build/less/components',
};
const gitShow = (repo, sha, p) => execFileSync('git', ['-C', repo, 'show', `${sha}:${p}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// ---------------------------------------------------------------- use-dialtone
export function skillRule (repo, sha, label) {
  const md = gitShow(repo, sha, PATHS.skill);
  const m = new RegExp(`^- \\*\\*${label}:\\*\\* (.+)$`, 'm').exec(md);
  if (!m) throw new Error(`use-dialtone has no "${label}" rule at ${sha}`);
  return m[1].trim();
}

// ---------------------------------------------------------------- docs
const firstSentence = (s) => {
  const masked = s.replace(/\b(i\.e|e\.g|etc)\./g, m => m.replace(/\./g, '\u0000'));
  // eslint-disable-next-line no-control-regex -- NUL is the sentinel used to mask abbreviation periods
  return (/^(.+?[.!?])(\s|$)/.exec(masked)?.[1] ?? masked).replace(/\u0000/g, '.').trim();
};
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\s+/g, ' ').trim();
// The first prose line under a heading (skips tags, images and blank lines).
function proseAfter (md, heading) {
  const lines = md.split('\n');
  const i = lines.findIndex(l => l.trim() === heading);
  if (i < 0) throw new Error(`docs heading not found: ${heading}`);
  for (const l of lines.slice(i + 1)) {
    const t = l.trim();
    if (/^#/.test(t)) break;
    if (!t || /^</.test(t)) continue;
    return firstSentence(plain(t));
  }
  throw new Error(`no prose under ${heading}`);
}
export function colorDocs (repo, sha) {
  const usage = gitShow(repo, sha, PATHS.colorDocs);
  const charts = gitShow(repo, sha, PATHS.chartDocs);
  const chartLine = charts.split('\n').find(l => /Chart Color Tokens/.test(l));
  return {
    foreground: proseAfter(usage, '### Foreground colors'),
    surfaces: proseAfter(usage, '### Surfaces'),
    borders: proseAfter(usage, '### Borders'),
    semantics: proseAfter(usage, '### Semantics over base values'),
    charts: firstSentence(plain(chartLine ?? '')),
  };
}

// The Chart colors guide's four palette types (each one's first prose line) and its two rules (the "don't" of each
// do-and-don't), so a canvas picks a palette by what the data means, not only by the token prefix.
export function chartGuide (repo, sha) {
  const md = gitShow(repo, sha, PATHS.chartDocs);
  const types = ['Single color', 'Semantic', 'Categorical', 'Sequential'].map(t => [t, proseAfter(md, `### ${t}`)]);
  const donts = [...md.matchAll(/<template #dont>\s*(?:<[^>]+>\s*)*([^<]+?)\s*<\/template>/g)]
    .map(m => firstSentence(plain(m[1])));
  if (donts.length < 2) throw new Error('chart guide: expected two do-and-don\'ts');
  return { types, donts };
}

// ---------------------------------------------------------------- dialtone-css recipes
export function parseLess (src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const root = { selector: '', decls: [], includes: [], children: [] };
  const stack = [root];
  let buf = '';
  const flush = () => {
    const s = buf.trim();
    buf = '';
    if (!s) return;
    const node = stack.at(-1);
    const m = /^(--?[\w-]+|[a-z-]+)\s*:\s*([\s\S]+)$/.exec(s);
    if (m) node.decls.push([m[1], m[2].replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim()]);
    else if (/^\.[\w-]+\(\)$/.test(s)) node.includes.push(s);
  };
  for (const ch of src) {
    if (ch === '{') { const node = { selector: buf.trim().replace(/\s+/g, ' '), decls: [], includes: [], children: [] }; buf = ''; stack.at(-1).children.push(node); stack.push(node); }
    else if (ch === '}') { flush(); stack.pop(); }
    else if (ch === ';') flush();
    else buf += ch;
  }
  return root;
}
const allNodes = (n) => [n, ...n.children.flatMap(allNodes)];
const matches = (node, sel) => node.selector.split(',').map(s => s.trim()).includes(sel);
// Declarations a selector gets from its own blocks (and the mixins they include), in source order.
function declsFor (root, sel, child) {
  let nodes = allNodes(root).filter(n => matches(n, sel));
  if (child) nodes = nodes.flatMap(n => n.children.filter(c => matches(c, child)));
  const out = [];
  for (const n of nodes) {
    for (const inc of n.includes) {
      for (const mix of allNodes(root).filter(x => x.selector === inc)) out.push(...mix.decls);
    }
    out.push(...n.decls);
  }
  const last = new Map(out); // later declarations win
  return [...last];
}

// ---------------------------------------------------------------- component docs
// Every component docs page, with its class table when it has one (a "## Classes" section, docs/_data/<name>.json)
// and its `vue demo` examples under the nearest heading. Pages that aren't a component a canvas can use stay out.
const DOCS_COMPONENTS = 'apps/dialtone-documentation/docs/components';
const DOCS_DATA = 'apps/dialtone-documentation/docs/_data';
// Docs pages that get no card, README, components.md entry or overview name, each with why. The only list of what's
// out: a new Dialtone component is in by default. The build fails if an entry names a page the ref doesn't have, or
// if the docs or another card name an excluded component (generate.mjs). dialtone-css still ships whole, so their
// classes stay in bundle.css. The last eight left the system on review of how each shows on a canvas (Resizable after
// a no-script check showed it can't be dragged when played).
export const EXCLUDED_DOCS_PAGES = {
  index: 'the components index',
  icon: 'the Icon component (components/Icon) covers it',
  scrollbar: 'a directive (v-dt-scrollbar), not a component',
  'mode-island': 'a directive (v-dt-mode), not a component',
  'input-group': 'deprecated',
  'lazy-show': 'defers rendering until shown: no visual of its own',
  'rich-text-editor': 'a live editing surface; a canvas shows a message box with Input\'s textarea',
  'root-layout': 'the page shell\'s runtime structure; the artboard is the page, laid out with Stack and Box',
  scroller: 'a virtualized list: its rows are other components (ListItem, Stack, Avatar)',
  emoji: 'draws emoji as images from Dialpad\'s CDN, which a canvas can\'t load',
  'emoji-picker': 'a searchable picker: behavior, and its examples don\'t render alone',
  'emoji-text-wrapper': 'swaps shortcodes for emoji images: a text utility',
  resizable: 'adjustable panels whose resizing is DtResizable\'s script, which a played canvas doesn\'t run',
};
// The pages left out for what they are (the index, a page Icon's own card covers, two directives, a deprecated page),
// not components left out of the system: the build's reference check and the role data's component bases skip them.
export const NOT_COMPONENT_PAGES = new Set(['index', 'icon', 'scrollbar', 'mode-island', 'input-group']);
// Whether a text names the component of an excluded page (root-layout): RootLayout or DtRootLayout, or its
// d-root-layout classes.
export const excludedMention = (page) => {
  const name = page.replace(/(^|-)([a-z])/g, (m, dash, c) => c.toUpperCase());
  const nameRe = new RegExp(`(?<![\\w-])(?:Dt)?${name}(?![\\w-])`);
  const classRe = new RegExp(`(?<![\\w-])d-${page}(?=__|--|[^\\w-]|$)`);
  return (text) => nameRe.test(text) || classRe.test(text);
};
// Every docs page at the ref, for the build's stale-entry check on EXCLUDED_DOCS_PAGES.
export const docsPageNames = (repo, sha) => execFileSync('git', ['-C', repo, 'ls-tree', '--name-only', sha, `${DOCS_COMPONENTS}/`], { encoding: 'utf8' })
  .trim().split('\n').filter(f => f.endsWith('.md')).map(f => f.split('/').pop().replace(/\.md$/, ''));
// A docs page's `vue demo` examples, each under the nearest heading.
export function demoExamples (md) {
  const examples = [];
  let heading = '';
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const h = /^#{2,4}\s+(.+)$/.exec(lines[i]);
    if (h) { heading = h[1].trim(); continue; }
    if (/^```vue demo/.test(lines[i])) {
      const body = [];
      let codeTab = false;
      // Drop the docs site's demo directives (<!-- @wrapper -->, <!-- @bg … -->, <!-- @class … -->). The docs site
      // renders only the part above the first <!-- @code -->; the part below is the code tab, often the same markup
      // again or a component with its own script (markdown-it-fenced-demo.js splitContent).
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) {
        if (lines[i].trim() === '<!-- @code -->') codeTab = true;
        if (!codeTab && !/^\s*<!--\s*@[\w-]+.*-->\s*$/.test(lines[i])) body.push(lines[i]);
      }
      // A demo can carry its own <script setup> (and <style>): split them off; the script becomes its data.
      let src = body.join('\n');
      const own = /<script setup[^>]*>([\s\S]*?)<\/script>/.exec(src)?.[1] ?? '';
      src = src.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
      examples.push({ heading, template: src.trim(), ownScript: own });
    }
  }
  return examples;
}

export function componentDocs (repo, sha) {
  const list = execFileSync('git', ['-C', repo, 'ls-tree', '--name-only', sha, `${DOCS_COMPONENTS}/`], { encoding: 'utf8' })
    .trim().split('\n').filter(f => f.endsWith('.md') && !EXCLUDED_DOCS_PAGES[f.split('/').pop().replace(/\.md$/, '')]).sort();
  return list.map(file => {
    const name = file.split('/').pop().replace(/\.md$/, '');
    const md = gitShow(repo, sha, file);
    const front = /^---\n([\s\S]*?)\n---/.exec(md)?.[1] ?? '';
    const field = (k) => (new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(front)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
    let classes = [];
    try {
      const data = execFileSync('git', ['-C', repo, 'show', `${sha}:${DOCS_DATA}/${name}.json`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      classes = JSON.parse(data).classes ?? [];
    } catch { /* some pages (box, select-menu) have no class data file */ }
    const examples = demoExamples(md);
    // The page's <script setup> defines the data its examples bind to (refs, option lists, @data/*.json imports). It's
    // outside the fenced demos: a demo's own <script setup> (split off above) isn't the page's.
    const outsideFences = md.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    const script = /<script setup>([\s\S]*?)<\/script>/.exec(outsideFences)?.[1] ?? '';
    const data = {};
    for (const m of script.matchAll(/from\s+['"]@data\/([\w-]+)\.json['"]/g)) {
      try { data[m[1]] = JSON.parse(gitShow(repo, sha, `${DOCS_DATA}/${m[1]}.json`)); } catch { /* missing data file: its examples fail */ }
    }
    // The Vue components the page's "Vue API" section documents (<component-vue-api component-name="tabgroup" />).
    const apis = [...md.matchAll(/<component-vue-api\s+component-name="([A-Za-z_-]+)"/g)].map(m => m[1]);
    return { name, file, title: field('title') || name, description: field('description'), classes, examples, script, data, apis };
  });
}

export const RECIPES = [
  { label: 'Button, default (clear)', file: 'button.less', sel: '.d-btn' },
  { label: 'Button, outlined', file: 'button.less', sel: '.d-btn--outlined' },
  { label: 'Button, primary', file: 'button.less', sel: '.d-btn--primary' },
  { label: 'Button, muted', file: 'button.less', sel: '.d-btn--muted' },
  { label: 'Button, critical', file: 'button.less', sel: '.d-btn--critical' },
  { label: 'Button, critical primary', file: 'button.less', sel: '.d-btn--critical', child: '&.d-btn--primary' },
  { label: 'Field', file: 'input.less', sel: '._input()', mixin: true },
  { label: 'Checkbox', file: 'radio-checkbox.less', sel: '.d-checkbox' },
  { label: 'Notice', file: 'notice.less', sel: '.d-notice' },
  { label: 'Notice, critical', file: 'notice.less', sel: '.d-notice--critical' },
  { label: 'Card', file: 'card.less', sel: '.d-card' },
];
const STATE = /-(hover|active|disabled|focus|placeholder|selected)\b/;
const nice = (name) => {
  if (!name.startsWith('--')) return name.replace(/-/g, ' ');
  const n = name.replace(/^--(button|input|check-radio|notice|card)-/, '').replace(/^color-/, '');
  return n === 'shadow' ? 'inset border' : n.replace(/-/g, ' ');
};
// [{ label, source, entries: [[what, value]] }]: only declarations whose value is built from --dt-* tokens alone.
export function recipes (repo, sha) {
  const cache = new Map();
  const tree = (file) => {
    if (!cache.has(file)) cache.set(file, parseLess(gitShow(repo, sha, `${PATHS.less}/${file}`)));
    return cache.get(file);
  };
  return RECIPES.map(r => {
    const decls = r.mixin
      ? allNodes(tree(r.file)).filter(n => n.selector === r.sel).flatMap(n => n.decls)
      : declsFor(tree(r.file), r.sel, r.child);
    const entries = decls
      .filter(([k, v]) => (
        /var\(--dt-/.test(v) && !/var\(--(?!dt-)/.test(v) && !STATE.test(k)
        && !/(padding|gap|line-height|typography-|max-)/.test(k) && !/\b(transition|cursor)/.test(k)
      ))
      .filter(([k]) => k.startsWith('--') || /^(background|background-color|color|border|border-color|border-radius|box-shadow|font)$/.test(k))
      .map(([k, v]) => [nice(k), v]);
    if (!entries.length) throw new Error(`no token declarations for ${r.label} (${r.file} ${r.sel})`);
    return { label: r.label, source: `${r.file} ${r.child ? `${r.sel}${r.child.slice(1)}` : r.sel.replace('()', '')}`, entries };
  });
}
