// Component cards for the design system, from Dialtone's docs and the Combinator: each component docs page becomes
//   components/<Name>/preview.html  a live card: up to 3 examples, rendered to static HTML
//   components/<Name>/README.md     its classes, the markup of every docs example that rendered, then the markup of
//                                    the Combinator presets that add something (deduped against the docs, capped)
// plus a compact index for the system README. Examples are rendered in a headless browser by
// render/browser-render.mjs (published @dialpad/dialtone), after prepareTemplate(); CLASS_CORRECTIONS fixes class
// tables that don't match the Vue component's markup.

import { apiSection, gridCard, comboList, CARD_GRID_BYTES } from './combos.mjs';
import { layoutPx } from './states.mjs';
import { pretty } from '../render/clean.mjs';

const PRIMITIVES = new Set(['box', 'stack', 'text']);
const MAX_CARD_EXAMPLES = 3;
const MAX_EXAMPLE_BYTES = 48 * 1024;
const MAX_PRESETS = 8;
const README_SNIPPET = 420;
// A component README's cap is 64 KB as stored (JSON-escaped); leave room for the closing line.
const README_BUDGET = 62 * 1024;
const stored = (s) => JSON.stringify(s).replace(/</g, '\\u003c').length;

// The docs page a Combinator preset bank belongs to: DtComboboxWithPopover → combobox-with-popover.
const PRESET_PAGES = { DtTabGroup: 'tabs', DtChoiceCardGroup: 'choice-card' };
export const presetPage = (component) => PRESET_PAGES[component] ?? component.replace(/^Dt/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

// Two renders that differ only in their ids are the same example.
const signature = (html) => html.replace(/\s(?:id|for|aria-labelledby|aria-describedby|aria-controls|aria-owns|aria-activedescendant)="[^"]*"/g, '');

// A card's examples: the first `max` with distinct headings, in order, skipping one that renders what an example already
// on the card does (the same markup once ids, id references and empty <template>s are set aside), so the next example
// fills its slot. skipped: each one that changed the card, as "<heading> (= <the heading it repeats>)"; an example
// without a heading is named by title, as the card labels it.
export function cardPicks (ordered, max, title = '') {
  const headings = new Set();
  const shown = new Map();
  const picks = [];
  const skipped = [];
  for (const e of ordered) {
    if (picks.length >= max) break;
    if (headings.has(e.heading)) continue;
    headings.add(e.heading);
    const sig = signature(e.html).replace(/<template><\/template>/g, '');
    if (shown.has(sig)) { skipped.push(`${e.heading || title} (= ${shown.get(sig)})`); continue; }
    shown.set(sig, e.heading || title);
    picks.push(e);
  }
  return { picks, skipped };
}

// Where a docs page's class table or examples don't match what Dialtone 10's Vue component renders.
// Tabs: the table keeps dialtone-css's CSS-only legacy tab (d-tab, kept for the emoji picker) as legacy rows, which the
// system leaves out. Avatar: DtAvatar sizes the presence dot with a class the table doesn't list.
// patch: changes to a row's "Applies to" or description. Button and Tabs: the docs point an inverted component at
// v-dt-mode or DtModeIsland; on a canvas the boundary is a data-theme attribute.
const INVERTED = 'Deprecated in Dialtone 10: for inverted styling, put the component in a theme boundary instead, `data-theme="dark"` or `"light"` on a container (Dialtone\'s v-dt-mode).';
export const CLASS_CORRECTIONS = {
  button: { patch: { 'd-btn--inverted': { description: INVERTED } } },
  tooltip: { patch: { 'd-tooltip--hover': { description: 'CSS-only: shows the tooltip while its trigger is hovered or focused. Not recommended, and not for a canvas: a frame never opens on hover. To show an open tooltip, copy its open frame (States, below).' } } },
  tabs: {
    patch: { 'd-tablist--inverted': { description: INVERTED } },
    drop: ['d-tab', 'd-tab--selected'],
  },
  avatar: {
    add: [
      { class: 'd-avatar__presence--{size}', applies: '.d-avatar__presence', description: 'DtAvatar adds the avatar\'s size to the presence dot, sizes 100 to 500: `d-avatar__presence--500` on a `d-avatar--size-500` avatar.' },
    ],
  },
};

// Legacy classes for the role check that dialtone-css's own deprecation lists don't mark.
export const LEGACY_CLASSES = {
  'd-tab': 'the CSS-only legacy tab; use DtTab\'s markup, `d-btn d-btn--muted d-tablist__item` (see components/Tabs/README.md)',
  'd-tab--selected': 'use `d-tab--is-selected` on the selected `d-tablist__item`, without `d-btn--muted`',
};
// d-btn--inverted and d-tablist--inverted are deprecated in Dialtone 10's docs, not in dialtone-css, and Dialtone's own
// DtImageViewer still renders d-btn--inverted: they're marked in the class tables, the API table and the class map
// (CLASS_CORRECTIONS, lib/combos.mjs DEPRECATED_VALUES), not failed by the role check.

// A short sample for a component's README line, rendered with Dialtone's Vue components like the examples. Used
// in place of the first example, whatever its length. Tabs comes with its panels, so every aria-controls resolves.
export const README_SAMPLES = {
  tabs: '<dt-tab-group aria-label="Sections" selected="p1"><template #tabs><dt-tab id="t1" panel-id="p1">Plan</dt-tab><dt-tab id="t2" panel-id="p2">Invoices</dt-tab></template><dt-tab-panel id="p1" tab-id="t1">Plan details</dt-tab-panel><dt-tab-panel id="p2" tab-id="t2">Invoices</dt-tab-panel></dt-tab-group>',
};

// Examples (docs or presets) whose card should show them first. Tabs leads with the Combinator's default preset: the
// tabs with their panels.
const CARD_FIRST = { avatar: ['Presence'], tabs: ['Preset: default'] };
// Docs examples a README leaves out whatever else fits, named in a closing line of their own, apart from what the size
// cap leaves out: Tabs' four largest, which stay out by decision (coverage.json excuses them) rather than by what fits.
export const README_LEAVE = { tabs: ['Long menu', 'Icon-only More', 'Vertical'] };
// Docs examples that don't render here, each named with its reason in a closing line of its own: Dialtone warns on its
// own docs example, or the example needs a component its docs page defines for itself. The build fails if one renders
// now or isn't on its page once.
export const README_UNRENDERED = {
  radio: { 'With description text': 'its radios each set a name of their own inside a group with none, which Dialtone warns about whatever the group is named' },
  'progress-bar': { 'Small and nearly complete values': 'it passes -10 and 110 to show they are clamped, which Dialtone warns about' },
  stack: { 'Profile card': 'it needs ExampleProfileCard, a component the docs page defines for itself' },
  text: { 'Profile card': 'it needs ExampleProfileCard, a component the docs page defines for itself' },
};
export function unrenderedLine (map, page, docsUrl) {
  const list = Object.entries(map[page] ?? {});
  return list.length ? `Not rendered here: docs example${list.length === 1 ? '' : 's'} ${list.map(([h, why]) => `"${h}" (${why})`).join('; ')} (${docsUrl}).` : '';
}
// docs: [{ name, examples: [{ heading }] }]; byId: render id (<page>/<index>) → { error }.
export function unrenderedProblems (map, docs, byId) {
  const out = [];
  for (const [page, entries] of Object.entries(map)) {
    const examples = docs.find(d => d.name === page)?.examples ?? [];
    for (const h of Object.keys(entries)) {
      const at = examples.flatMap((e, i) => (e.heading === h ? [i] : []));
      if (at.length !== 1) out.push(`README_UNRENDERED: the ${page} page has no example "${h}" (or has more than one)`);
      else if (!byId.get(`${page}/${at[0]}`)?.error) out.push(`README_UNRENDERED: the ${page} example "${h}" renders now: drop its entry`);
    }
  }
  return out;
}
// The "Mounted" lines a page's README opens with: one per mounted component its page documents (Breadcrumbs and
// BreadcrumbItem share one), in MOUNTED's order. entries: [page, line].
export function mountLinesByPage (entries) {
  const out = {};
  for (const [page, line] of entries) out[page] = out[page] ? `${out[page]}\n\n${line}` : line;
  return out;
}
// Mounted components whose own page's README doesn't open with their "Mounted" line (files: path → text; mounted:
// [{ name, page }]). The opening is what comes before the README's first "##" section.
export function missingMountLines (mounted, files, ns) {
  const key = (s) => s.replace(/[^a-z0-9]/gi, '').toLowerCase();
  return mounted.filter(({ name, page }) => {
    const readme = Object.entries(files).find(([p]) => p.endsWith('/README.md') && key(p.split('/').at(-2)) === key(page));
    const opening = readme ? readme[1].split('\n## ')[0] : '';
    return !opening.includes(`**Mounted:** on a canvas this is also \`${ns}.${name}\``);
  }).map(m => m.name);
}
// A docs example that links with a router destination (start-to, :to): rendered with the stand-in RouterLink, as the
// docs site has vue-router (render/browser-page.js); without one DtButton warns and draws a link with no destination.
export const linksWithTo = (template) => /\s:?(?:[a-z]+-)*to="/.test(template);

// The base class a page's README line names, where the first example's root isn't the component (Box's examples
// wrap their boxes in a d-stack; Checkbox's and Radio's in their group; Motion Text's first demo in a DtText).
const ROOT_CLASS = { box: 'd-box', checkbox: 'd-checkbox', radio: 'd-radio', 'motion-text': 'd-motion-text' };
// Modifiers components.md doesn't list: hover is a pseudo-class on a canvas, and inverted is a theme boundary
// (data-theme), as the overview says.
const UNLISTED_MODIFIER = /--(hover|inverted)$/;

// Notes a component's README carries after its classes.
export const COMPONENT_NOTES = {
  card: 'A card title that starts a section is a heading: the titled examples below use `<h3>` with `d-m-0` where Dialtone\'s render a `<p>`. Pick the level that fits the page.',
  checkbox: 'The mixed state is a DOM property (`indeterminate`) that HTML can\'t carry, so these examples show it with Dialtone\'s `d-checkbox--indeterminate` modifier.',
  tooltip: 'On a canvas a tooltip never opens on hover or focus: show it open with its open frame (States), beside the closed one.',
  // Avatar: a line for Claude, beside the runtime's pick from Full name.
  avatar: 'Vary Family and Variant across the avatars you place, avatars that show only an icon included: set them on each, so neighbours differ. A mounted Avatar with neither set takes both from its Full name (the same name, the same color); one showing a picture keeps family 1 and variant 0.',
  illustration: 'Illustration isn\'t a mounted component here: copy an illustration\'s markup from the examples below.',
  // The reveal is CSS, gated by the state class (checked with no scripts); the finished state has no animation.
  'motion-text': 'The examples below show the finished state (`d-motion-text--complete`), which doesn\'t animate. To show the reveal on a canvas, use `d-motion-text--animating` in its place: the words slide and fade in once, when the artboard appears. Looping and replaying need DtMotionText\'s script, which a canvas doesn\'t run.',
};

// What a docs example carries only to show itself off on the docs page, out of every copy (agents are told to copy
// the markup and change the content): base background colors that mark a layout's regions (Modal's custom header)
// become the secondary surface; a dashed outline drawn around a button group goes; a card title becomes a heading.
const BASE_BG = 'd-bgc-(?:neutral|black|white|berry|blue|coral|gold|green|indigo|magenta|olive|purple|red|tan|teal)-\\d+';
export function copyable (html, stats = {}) {
  const count = (k) => { stats[k] = (stats[k] ?? 0) + 1; };
  let out = html.replace(new RegExp(`\\b${BASE_BG}\\b`, 'g'), () => { count('baseBackgrounds'); return 'd-bgc-secondary'; });
  out = out.replace(/class="([^"]*\bd-btn-group\b[^"]*)"/g, (m, c) => {
    const kept = c.split(/\s+/).filter(x => x !== 'd-ba' && x !== 'd-bas-dashed');
    if (kept.length !== c.split(/\s+/).length) count('demoOutlines');
    return `class="${kept.join(' ')}"`;
  });
  out = out.replace(/(<div class="d-card__header">)<p( class="d-text d-text-headline[^"]*)">([^<]*)<\/p>/g, (m, pre, cls, text) => { count('cardHeadings'); return `${pre}<h3${cls} d-m-0">${text}</h3>`; });
  // An email address in an example's sample data becomes a reserved example.com one: the system travels further than
  // the docs, and a docs example can carry a real person's work address.
  out = out.replace(SAMPLE_EMAIL, (m) => {
    if (/@example\.(?:com|org|net)$/i.test(m)) return m;
    count('emailAddresses');
    return 'name@example.com';
  });
  return out;
}
// An address, not an image file with a density suffix (a 2x icon).
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const SAMPLE_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!(?:png|jpe?g|gif|svg|webp)\b)[A-Za-z]{2,}\b/g;
// The classes copyable() puts in: the generator fails if dialtone-css marks any of them deprecated, since an example
// carrying one would be dropped as legacy.
export const COPYABLE_CLASSES = ['d-bgc-primary', 'd-bgc-secondary', 'd-m-0'];

// References (for, aria-*) to ids an example doesn't contain: a tab strip whose panels were left out points nowhere.
const REF = /\s(for|aria-labelledby|aria-describedby|aria-controls|aria-owns|aria-activedescendant)="([^"]*)"/g;
export function danglingRefs (html) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const out = [];
  for (const m of html.matchAll(REF)) for (const id of m[2].split(/\s+/).filter(Boolean)) if (!ids.has(id)) out.push(`${m[1]} → ${id}`);
  return [...new Set(out)];
}
// eslint-disable-next-line max-len -- one regex literal, cannot be wrapped
const BASE_TOKEN = /var\(--dt-color-(?:neutral|black|white|berry|blue|coral|gold|green|indigo|magenta|olive|purple|red|tan|teal)-\d+\)/;
const baseInStyle = (html) => [...html.matchAll(/\sstyle="([^"]*)"/g)].some(m => BASE_TOKEN.test(m[1]));
// The notes an example gets above its markup: what to fix before copying it.
export function exampleNotes (html) {
  const notes = [];
  if (baseInStyle(html)) notes.push('This example sets custom colors from base colors (`--dt-color-blue-400` and the like), which this system\'s rules don\'t allow: keep the component\'s own colors, or name the part that needs a custom one for a product designer.');
  return notes;
}

// A docs example's template, adjusted before rendering: avatars that load a docs-site image (/assets/…) can't show
// on a canvas. (The browser render runs mounted(), so DtTab's `selected` needs no adjustment, unlike the old server
// render.)
export function prepareTemplate (page, template) {
  let t = template;
  // Only in an example that also has avatars without an image (one that is all images, like Image or Group, is about
  // the image and stays out): an avatar with a name shows its initials instead, and one without a name is dropped.
  const imaged = (tag) => /\simage-src="\//.test(tag);
  const avatars = t.match(/<dt-avatar\b[^>]*>/g) ?? [];
  if (avatars.some(imaged) && !avatars.every(imaged)) {
    t = t.replace(/<dt-avatar\b[^>]*>/g, tag => (imaged(tag) && /\sfull-name="/.test(tag) ? tag.replace(/\s+image-(src|alt)="[^"]*"/g, '') : tag));
    t = t.replace(/^[ \t]*<dt-avatar\b[^>]*\simage-src="\/[^"]*"[^>]*\/>[ \t]*\n?/gm, '').replace(/^[ \t]*<dt-stack\b[^>]*>\s*<\/dt-stack>[ \t]*\n?/gm, '');
  }
  // A radio or checkbox group with no name whose controls all set one name (Radio's "With validation states") gets
  // that name: DtRadioGroup and DtCheckboxGroup require one and warn without it. Each control draws its own name, so
  // the markup is the same.
  const group = /(<dt-(radio|checkbox)-group)(?=[\s>])([^>]*>)([\s\S]*?<\/dt-\2-group>)/g;
  t = t.replace(group, (m, open, kind, rest, body) => {
    if (/\s:?name=/.test(rest)) return m;
    // Every control's own name: one with none would take the group's, and draw differently.
    const names = [...body.matchAll(new RegExp(`<dt-${kind}(?=[\\s/>])[^>]*>`, 'g'))].map(x => /\sname="([^"]*)"/.exec(x[0])?.[1]);
    return names.length && names.every(n => n !== undefined && n === names[0]) ? `${open} name="${names[0]}"${rest}${body}` : m;
  });
  // TextList's "Ordered" writes start="4", a string where DtTextList takes a Number (Vue warns): bound, as the docs
  // mean it. The list draws the same start attribute.
  if (page === 'text-list') t = t.replace(/(<dt-text-list(?=[\s>])[^>]*?\s)start="(\d+)"/g, '$1:start="$2"');
  return t;
}

const pascal = (title) => title.split(/[\s-]+/).map(w => w[0].toUpperCase() + w.slice(1)).join('');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => s.replace(/"/g, '&quot;');
const short = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);

export const STATES_LEAD = 'Rendered with Dialtone\'s Vue components, closed and then opened, in a frame of a fixed size. The open layer sits where Dialtone\'s positioning puts it: its inline position is relative to the frame. Show a state as a frame: closed and open side by side, or one per artboard. Copy the frame with its container. Never add a script, an onclick or a :hover rule to open or close it. The open markup is a picture of the open state, not a working control.';

// A state frame: the container that holds a closed or open state, at the recipe's size in layout tokens. contain:
// paint keeps the layer, and a full-size scrim (d-modal is position: fixed), inside it.
const frameStyle = ([w, h]) => `inline-size: var(--dt-layout-${w}); block-size: var(--dt-layout-${h})`;
const frameHtml = (frame, html) => `<div class="frame" style="${frameStyle(frame)}">${html}</div>`;

// Whether a class is a component's own base class, the one components.md's index lists for it: a block class (no
// __ element or -- modifier), defined by a dialtone-css component stylesheet (not a utility like d-p-400) or named for
// the component, carried by the component's rendered markup, and not another component's (named for it,
// d-checkbox-group, or its class table's base, d-btn). Returns why not, or null. owners: class → docs page that owns
// it (ownersOf).
export function baseProblem (cls, page, { componentClasses, owners, markupClasses }) {
  if (/__|--/.test(cls)) return 'an element or modifier class, not a base';
  // The class named for the component counts even without a rule of its own (d-illustration marks Dialtone's inline
  // SVGs; no stylesheet styles it).
  if (!componentClasses.has(cls) && cls !== `d-${page}`) return 'not a dialtone-css component class (a utility, or not defined)';
  if (!markupClasses.has(cls)) return 'not in the component\'s rendered markup';
  const owner = ownerOf(cls, owners);
  if (owner && owner !== page) return `the ${owner} component's ${owners.has(cls) ? 'base' : 'class'}`;
  return null;
}
// The page a class belongs to: the page it's the base of, else the longest page name it extends (d-input-icon is
// Input's, d-skeleton-text Skeleton's).
function ownerOf (cls, owners) {
  if (owners.has(cls)) return owners.get(cls);
  let best = null;
  for (const [c, n] of owners) if (c === `d-${n}` && cls.startsWith(`${c}-`) && (!best || n.length > best.length)) best = n;
  return best;
}
// The base components.md lists for a page: its class table's base, else the class named for it, else the first class
// in its markup that passes baseProblem and is the page's own: defined in the page's stylesheet (<page>.less) or
// extending d-<page>. None when nothing does: a component with no class of its own (Hovercard), or one whose markup
// carries only other stylesheets' classes (Combobox multi-select's form field, d-description). classSheets: class →
// the component stylesheets that define it.
// Class tables whose base isn't the component's own (baseProblem), and which pickBase passes over: Dialtone's
// Checkbox and Radio pages list their group's base. A page here that stops failing fails the build too.
export const KNOWN_TABLE_BASES = { checkbox: 'd-checkbox-group', radio: 'd-radio-group' };
// The build's errors for components.md's bases (indexBases): a class table's base that isn't the component's own,
// unless known, and a known entry that no longer fails.
export function tableBaseErrors (indexBases, known = KNOWN_TABLE_BASES) {
  const failing = indexBases.filter(b => b.tableProblem);
  return [
    ...failing.filter(b => known[b.page] !== b.tableBase)
      .map(b => `${b.name}'s class table lists ${b.tableBase} as its base: ${b.tableProblem}`),
    ...Object.entries(known).filter(([page, cls]) => !failing.some(b => b.page === page && b.tableBase === cls))
      .map(([page, cls]) => `KNOWN_TABLE_BASES names ${page}: ${cls}, which no longer fails: drop the entry`),
  ];
}
export function pickBase (page, tableBase, markupOrder, ctx) {
  const word = (s) => s.split('-')[0].replace(/^btn$/, 'button');
  const own = (c) => ctx.classSheets?.get(c)?.has(page) || c.startsWith(`d-${page}-`) || word(c.slice(2)) === word(page);
  return [tableBase, `d-${page}`, ...markupOrder.filter(own)].find(c => c && !baseProblem(c, page, ctx)) ?? null;
}
// Who owns which base: every docs page owns the class named for it (d-checkbox-group; d-icon, though Icon has no card
// here), then each carded page the base of its own class table (d-btn, d-tablist) where no page is named for it.
// A page's class-table base: the class that applies to nothing (the root), else the table's first class.
const tableBaseOf = (d) => d.classes.find(c => c.applies === 'N/A')?.class ?? d.classes[0]?.class;
export function ownersOf (docs, pageNames = []) {
  const owners = new Map([...pageNames, ...docs.map(d => d.name)].map(n => [`d-${n}`, n]));
  for (const d of docs) {
    const t = tableBaseOf(d);
    if (t && !/__|--/.test(t) && !owners.has(t)) owners.set(t, d.name);
  }
  return owners;
}

export function buildComponents ({
  docs: docsIn,
  rendered,
  presets = [],
  states = [],
  dialtoneVersion,
  knownClasses,
  deprecatedClasses = {},
  componentClasses = new Set(),
  classSheets = new Map(),
  pageNames = [],
  step3 = { apis: [], classMaps: new Map(), grids: [] },
  // Per docs page, the line a mounted component's README opens with (generate.mjs, lib/mounted.mjs).
  mountLine = {},
}) {
  const byId = new Map(rendered.results.map(r => [r.id, r]));
  const files = {};
  const index = [];
  const names = [];
  const noCard = [];
  const presetStats = { rendered: 0, used: 0, duplicates: 0, capped: 0 };
  // Step 3 (lib/combos.mjs): API tables, class maps, the card grids and the README combinations, with their sizes.
  const step3Stats = {
    apiTables: 0,
    classMaps: 0,
    classMapLines: 0,
    rejectedByDialtone: 0,
    cardGrids: [],
    cardGridCells: 0,
    cardEmptyCells: 0,
    readmeOnlyGrids: [],
    combos: 0,
    apiBytes: 0,
    classMapBytes: 0,
    gridBytes: 0,
    comboBytes: 0,
    readmesFull: [],
  };
  // A docs example or preset whose markup uses a deprecated or legacy class (d-hmn84) would teach it: left out.
  const legacyDropped = [];
  // The classes of the markup's elements: a class attribute inside a tag, not data-class or a code sample shown as text.
  const classesIn = (html) => [...html.matchAll(/<[a-z][^>]*?\sclass="([^"]+)"/gi)].flatMap(m => m[1].split(/\s+/));
  const legacyIn = (html) => classesIn(html).find(c => deprecatedClasses[c] || /^d-(stack|flow)\d+$/.test(c));
  // An example whose markup still holds a template placeholder in a class (MotionText's code sample passes
  // animation-mode="{mode}" and renders d-motion-text--{mode}; its demo needs the docs page's own script data) isn't
  // copyable: left out, and reported.
  const unfilledDropped = [];
  const unfilledIn = (html) => classesIn(html).find(c => /[{}]/.test(c));
  // A docs class table can name a class dialtone-css doesn't define: leave those out, and report them.
  const unknownDocClasses = [];
  // Patterns (d-badge--decorate-{$color}) and data attributes stay: they document a family, not one class.
  const literal = (c) => /^d-[a-z0-9_-]+$/.test(c);
  const corrected = (d) => {
    const fix = CLASS_CORRECTIONS[d.name];
    return fix
      ? [
        ...d.classes.filter(c => !fix.drop?.includes(c.class)).map(c => ({ ...c, ...(fix.patch?.[c.class] ?? {}) })),
        ...(fix.add ?? []),
      ]
      : d.classes;
  };
  // An "Applies to" that names a class the system doesn't have (Chip's old .d-chip-close-btn) is reported.
  const appliesToUnknown = [];
  const docs = docsIn.map(d => ({ ...d, classes: corrected(d).filter(c => (!literal(c.class) || knownClasses.has(c.class) ? true : (unknownDocClasses.push(`${d.name}: ${c.class}`), false))) }));
  for (const d of docs) {
    for (const c of d.classes) {
      for (const m of String(c.applies ?? '').matchAll(/\.((?:d|dt)-[a-z0-9_-]*[a-z0-9])(?![{a-z0-9_-])/g)) if (!knownClasses.has(m[1])) appliesToUnknown.push(`${d.name}: ${c.class} applies to .${m[1]}`);
    }
  }
  // Examples that point at ids they don't include, and those left off a card for it.
  // Examples with a note above their markup (lib exampleNotes: base colors).
  const fixStats = {
    incompleteExamples: [],
    incompleteOffCards: 0,
    cardDuplicatesSkipped: [],
    notedExamples: { baseColors: 0 },
  };
  const countNotes = (html) => {
    if (baseInStyle(html)) fixStats.notedExamples.baseColors++;
  };
  // Pages that get a card and README: only their class tables are published, so only theirs are checked.
  const carded = new Set();
  // Each card's base class (d-avatar, d-btn-group), for the role check's component classes.
  const pageBases = new Set();
  // A component's class has parts or variants (d-chip__close, d-btn--primary); a utility (d-p-400, d-w-500, d-d-block)
  // has neither, so it's never a component's base.
  const blocks = new Set([...knownClasses].flatMap(c => /^(d-[a-z0-9-]+?)(?:__|--)/.exec(c)?.[1] ?? []));
  // Each index entry's base class and whether it's the component's own (baseProblem), for the build check.
  const owners = ownersOf(docs, pageNames);
  const indexBases = [];
  // Every docs example that reaches a README, as "<page>: <heading>" (a repeated heading numbered): what the coverage
  // gate checks (checks.mjs).
  const emittedDocs = [];
  const headingCount = new Map();
  // An example that loads an image from the docs site (/assets/…) or the web can't show on a canvas: no network.
  const usable = (e) => {
    // Any image that isn't inline (a docs-site path, the web, a CDN, or a placeholder like src="invalid") can't load.
    if (!e.html || e.error || e.html.length > MAX_EXAMPLE_BYTES
      || /\s(src|srcset)="(?!data:)/.test(e.html)) return false;
    const legacy = legacyIn(e.html);
    if (legacy) { legacyDropped.push(`${e.id}: ${legacy}`); return false; }
    const unfilled = unfilledIn(e.html);
    if (unfilled) { unfilledDropped.push(`${e.id}: ${unfilled}`); return false; }
    return true;
  };
  for (const d of docs) {
    const examples = d.examples
      .map((e, i) => ({ ...e, ...byId.get(`${d.name}/${i}`) }))
      .filter(usable);
    // The Combinator's presets for this component, after the docs examples: only those that render something the
    // docs examples don't, up to MAX_PRESETS.
    const seenSig = new Set(examples.map(e => signature(e.html)));
    const extra = [];
    for (const p of presets.filter(x => x.page === d.name)) {
      const e = { heading: `Preset: ${p.name}`, preset: p.name, ...byId.get(p.id) };
      if (!usable(e)) continue;
      presetStats.rendered++;
      const sig = signature(e.html);
      if (seenSig.has(sig)) { presetStats.duplicates++; continue; }
      seenSig.add(sig);
      if (extra.length >= MAX_PRESETS) { presetStats.capped++; continue; }
      extra.push(e);
    }
    presetStats.used += extra.length;
    const pageStates = states.filter(s => s.page === d.name);
    if (!examples.length && !extra.length && !pageStates.length) { noCard.push(d.title); continue; }
    const name = pascal(d.title);
    const group = PRIMITIVES.has(d.name) ? 'Primitives' : 'Components';
    const docsUrl = `https://dialtone.dialpad.com/components/${d.name}.html`;
    const all = [...examples, ...extra, ...pageStates.map(s => ({ html: s.open }))];
    // Pages without a class table: the Dialtone classes their rendered markup uses.
    const markupClassList = [...new Set(
      all.flatMap(e => [...e.html.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/))),
    )].filter(c => /^d-[a-z0-9_-]+$/.test(c) && knownClasses.has(c));
    // The first example's root element: its first component class, else d-<page> when that's a component class.
    const rootClasses = /^<[a-z]+[^>]*\sclass="([^"]+)"/.exec(all[0].html)?.[1].split(/\s+/) ?? [];
    const isComponent = (c) => blocks.has(c) && knownClasses.has(c);
    const rootClass = rootClasses.find(isComponent) ?? (isComponent(`d-${d.name}`) ? `d-${d.name}` : undefined);
    const tableBase = tableBaseOf(d);
    // Which examples show the component on its card (shows(), below).
    const cardBase = ROOT_CLASS[d.name] ?? tableBase ?? rootClass;
    // The base components.md lists, its modifiers, and the role data's component base: the component's own
    // (baseProblem): its class table's base, else the class named for it, else the first class in its markup that
    // passes; none when nothing does (a component with no class of its own, like Hovercard).
    const markupOrder = [...new Set(all.flatMap(e => classesIn(e.html)))];
    const baseCtx = { componentClasses, classSheets, owners, markupClasses: new Set(markupOrder) };
    const base = pickBase(d.name, tableBase, markupOrder, baseCtx);
    // tableProblem: why the class table's base isn't the component's own, when pickBase passed over it.
    const tableProblem = tableBase ? baseProblem(tableBase, d.name, baseCtx) : null;
    indexBases.push({ name, page: d.name, base, tableBase, tableProblem });
    const modifiers = (d.classes.length ? d.classes.map(c => c.class) : markupClassList).filter(c => c.startsWith(`${base}--`) && /^d-[a-z0-9_-]+$/.test(c) && !UNLISTED_MODIFIER.test(c) && !/deprecat/i.test(d.classes.find(x => x.class === c)?.description ?? '')).filter((c, i, a) => a.indexOf(c) === i);

    // The card: the first examples with distinct headings and markup (cardPicks), docs examples before presets.
    const first = CARD_FIRST[d.name] ?? [];
    // Examples that show the component itself (its base class) before demo harnesses that only show its trigger.
    const shows = (e) => !cardBase || new RegExp(`class="([^"]*\\s)?${cardBase}(\\s|")`).test(e.html);
    const pool = [...examples, ...extra];
    const rest = pool.filter(e => !first.includes(e.heading));
    // A card shows only complete examples when the page has one: no reference to an id the example leaves out.
    const complete = (e) => !danglingRefs(e.html).length;
    const anyComplete = pool.some(complete);
    const orderedAll = [
      ...pool.filter(e => first.includes(e.heading)),
      ...rest.filter(shows),
      ...rest.filter(e => !shows(e)),
    ];
    const ordered = orderedAll.filter(e => !anyComplete || complete(e));
    fixStats.incompleteOffCards += orderedAll.length - ordered.length;
    // A layered component's card leads with its first state pair, closed and open side by side, then fewer examples.
    const cardState = pageStates[0];
    const cardMax = cardState ? MAX_CARD_EXAMPLES - 1 : MAX_CARD_EXAMPLES;
    const { picks: cardExamples, skipped: cardSkipped } = cardPicks(ordered, cardMax, d.title);
    for (const s of cardSkipped) fixStats.cardDuplicatesSkipped.push(`${pascal(d.title)}: ${s}`);
    const stateHeight = cardState ? 2 * layoutPx(cardState.frame[1]) + 110 : 0;
    // The card's pairwise grid of the component's visual axes, after the examples.
    const pageApis = step3.apis.filter(c => c.page === d.name);
    const pageMaps = pageApis
      .filter(c => step3.classMaps.has(c.name))
      .map(c => ({ name: c.name, ...step3.classMaps.get(c.name) }));
    const pageGrids = step3.grids.filter(g => g.page === d.name && g.rendered.size);
    // A grid whose cells are too big for the card (notices, toasts) feeds only the README.
    const cardGrids = pageGrids.filter(
      g => [...g.rendered.values()].reduce((s, r) => s + r.html.length, 0) <= CARD_GRID_BYTES,
    );
    const gridParts = cardGrids.map(g => gridCard(g, g.rendered));
    const gridHtml = gridParts.map(p => p.html).join('');
    const gridHeight = gridParts.reduce((s, p) => s + p.height, 0);
    const gridCols = [...new Set(cardGrids.map(g => g.cols.values.length))].sort();
    for (const g of cardGrids) {
      step3Stats.cardGrids.push(d.title);
      step3Stats.cardGridCells += g.rendered.size;
      step3Stats.cardEmptyCells += g.cells.length - g.rendered.size;
    }
    // eslint-disable-next-line no-unused-vars -- for-of needs a binding; only the iteration count matters
    for (const g of pageGrids.filter(x => !cardGrids.includes(x))) {
      step3Stats.readmeOnlyGrids.push(d.title);
    }
    step3Stats.gridBytes += stored(gridHtml);
    const stateSection = cardState ? `<section class="example"><span class="label dt-text-label-xs">States: ${esc(cardState.name)}</span>
<div class="states">
<figure class="state"><figcaption class="label dt-text-label-xs">Closed</figcaption>${frameHtml(cardState.frame, cardState.closed)}</figure>
<figure class="state"><figcaption class="label dt-text-label-xs">Open</figcaption>${frameHtml(cardState.frame, cardState.open)}</figure>
</div></section>\n` : '';
    const gridCss = gridCols.length ? `
  .grid { display: grid; gap: var(--dt-spacing-200) var(--dt-spacing-400); align-items: center; justify-items: start; }
${gridCols.map(n => `  .grid-${n} { grid-template-columns: repeat(${n + 1}, max-content); }`).join('\n')}
  .cell { display: flex; flex-direction: column; gap: var(--dt-spacing-50); margin: 0; inline-size: min-content; }
  .cell > div { display: flex; align-items: flex-start; inline-size: max-content; min-inline-size: var(--dt-layout-150); }` : '';
    // The wrapper is a flex row so a block-level component (an avatar is display: flex) keeps its own size instead of
    // stretching to the cell's minimum width, which would put its presence dot away from it.
    files[`components/${name}/preview.html`] = `<!-- @dsCard group="${group}" height=${120 + 110 * cardExamples.length + stateHeight + gridHeight} subtitle="${attr(short(d.description || d.title, 90))}" -->
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; }
  .card { display: flex; flex-direction: column; gap: var(--dt-spacing-400); padding: var(--dt-spacing-400); background: var(--dt-color-surface-primary); color: var(--dt-color-foreground-primary); }
  .example { display: flex; flex-direction: column; gap: var(--dt-spacing-100); }
  .label { color: var(--dt-color-foreground-tertiary); }
  .states { display: flex; flex-wrap: wrap; gap: var(--dt-spacing-400); }
  .state { display: flex; flex-direction: column; gap: var(--dt-spacing-100); margin: 0; }
  .frame { position: relative; contain: paint; background: var(--dt-color-surface-secondary); border-radius: var(--dt-size-radius-300); }${gridCss}
</style>
</head>
<body>
<div class="card dt-text-body-md">
${stateSection}${cardExamples.map(e => `<section class="example"><span class="label dt-text-label-xs">${esc(e.heading || d.title)}</span>
<div>${e.html}</div></section>`).join('\n')}${gridHtml ? `\n${gridHtml.trimEnd()}` : ''}
</div>
</body>
</html>
`;

    // The component README: classes and markup.
    const classRows = d.classes.map(c => `| \`${c.class}\` | ${c.applies === 'N/A' ? '' : `\`${c.applies}\``} | ${String(c.description ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`).join('\n');
    const note = (html) => exampleNotes(html).map(n => `${n}\n\n`).join('');
    const block = (e) => `### ${e.heading || d.title}\n\n${note(e.html)}\`\`\`html\n${pretty(e.html)}\n\`\`\``;
    let readme = `# ${name}\n\n${d.description ? `${d.description}\n\n` : ''}Dialtone docs: ${docsUrl}\n\n${mountLine[d.name] ? `${mountLine[d.name]}\n\n` : ''}`;
    if (classRows) readme += `## Classes (dialtone-css)\n\n| Class | Applies to | Description |\n|---|---|---|\n${classRows}\n\n`;
    else if (markupClassList.length) readme += `## Classes in the markup\n\nThe docs page has no class table; these are the dialtone-css classes its rendered examples use: ${markupClassList.map(c => `\`${c}\``).join(', ')}.\n\n`;
    if (COMPONENT_NOTES[d.name]) readme += `${COMPONENT_NOTES[d.name]}\n\n`;
    const intro = `Rendered in a browser with Dialtone's Vue components (@dialpad/dialtone ${dialtoneVersion}), after they finish mounting. Copy the markup and change the content; don't restyle it.`;
    // Examples are added while the README stays under its cap (measured as the system stores it); the ones left out
    // are named in a closing line, and a section none of whose examples fits isn't written.
    let left = 0;
    const omitted = [];
    const decided = [];
    const fits = (text) => stored(readme + text) <= README_BUDGET;
    const addSection = (heading, lead, list, source) => {
      if (!list.length) return;
      let text = `${heading}\n\n${lead}\n\n`;
      let kept = 0;
      for (const e of list) {
        const b = `${block(e)}\n\n`;
        if (source === 'docs' && (README_LEAVE[d.name] ?? []).includes(e.heading)) {
          // Each occurrence, named as coverage.json names it: "Vertical", "Vertical (2)".
          const n = decided.filter(x => x.heading === e.heading).length + 1;
          decided.push({ heading: e.heading, name: `"${n > 1 ? `${e.heading} (${n})` : e.heading}"` });
          continue;
        }
        if (fits(text + b)) {
          text += b;
          kept++;
          if (source === 'docs') {
            // A heading that repeats on a page gets its occurrence: "slider: Marks", "slider: Marks (2)".
            const key = `${d.name}: ${e.heading || d.title}`;
            const n = (headingCount.get(key) ?? 0) + 1;
            headingCount.set(key, n);
            emittedDocs.push(n > 1 ? `${key} (${n})` : key);
          }
          if (danglingRefs(e.html).length) fixStats.incompleteExamples.push(`${name}: ${e.heading || d.title}`);
          countNotes(e.html);
        } else { left++; if (source) omitted.push(`${source}: ${e.heading || d.title}`); }
      }
      if (kept) readme += text;
    };
    // The API tables and class maps come before the examples: they fit first, and examples fill what's left.
    if (pageApis.length) {
      const text = `${apiSection(pageApis)}\n\n`;
      readme += text;
      step3Stats.apiTables += pageApis.length;
      step3Stats.apiBytes += stored(text);
    }
    for (const m of pageMaps) {
      const text = `${pageMaps.length > 1 ? m.text.replace(/^## Class map/, `## Class map: ${m.name}`) : m.text}\n\n`;
      readme += text;
      step3Stats.classMaps++;
      step3Stats.classMapLines += m.counts.lines;
      step3Stats.rejectedByDialtone += m.counts.rejected;
      step3Stats.classMapBytes += stored(text);
    }
    if (pageStates.length) {
      readme += `## States (closed and open)\n\n${STATES_LEAD}\n\n`;
      for (const s of pageStates) {
        const container = (html) => `<div style="position: relative; contain: paint; ${frameStyle(s.frame)}">\n${pretty(html)}\n</div>`;
        readme += `### ${s.name}: closed\n\n${s.closed ? `${note(s.closed)}\`\`\`html\n${container(s.closed)}\n\`\`\`` : 'Nothing is on screen until it opens.'}\n\n`;
        readme += `### ${s.name}: open\n\n${note(s.open)}\`\`\`html\n${container(s.open)}\n\`\`\`\n\n`;
        for (const [k, html] of [['closed', s.closed], ['open', s.open]]) {
          if (!html) continue;
          if (danglingRefs(html).length) fixStats.incompleteExamples.push(`${name}: ${s.name}: ${k}`);
          countNotes(html);
        }
      }
    }
    addSection('## Markup', `From the docs page's own examples. ${intro}`, examples, 'docs');
    addSection('## More examples (Combinator presets)', `From the presets of the Combinator, Dialtone's component playground, where they add something the docs examples don't. ${examples.length ? 'Rendered the same way.' : intro}`, extra, 'Combinator');
    // Up to MAX_COMBOS cells of the card's grid, each unlike the README's other markup.
    const combos = pageGrids.flatMap(g => comboList(g, g.rendered, seenSig, signature));
    const before = stored(readme);
    const leftBefore = left;
    addSection('## Combinations', `Cells of the card's pairwise grid: the Combinator's default preset with its visual axes set together (the props whose values change classes). Rendered the same way; each one differs in markup from the rest of this README.`, combos);
    step3Stats.combos += combos.length - (left - leftBefore);
    step3Stats.comboBytes += stored(readme) - before;
    if (left) step3Stats.readmesFull.push(`${name} (${left})`);
    // The closing line names what the size cap left out, so an agent knows what to look for elsewhere.
    const docsLeft = omitted.filter(o => o.startsWith('docs: ')).map(o => `"${o.slice(6)}"`);
    const presetsLeft = omitted.filter(o => o.startsWith('Combinator: ')).map(o => `"${o.slice(12).replace(/^Preset: /, '')}"`);
    const cellsLeft = left - docsLeft.length - presetsLeft.length;
    const leftParts = [
      docsLeft.length && `docs example${docsLeft.length === 1 ? '' : 's'} ${docsLeft.join(', ')} (${docsUrl})`,
      presetsLeft.length && `Combinator preset${presetsLeft.length === 1 ? '' : 's'} ${presetsLeft.join(', ')}`,
      // Only when every grid is on the card can the left-out cells be pointed to there; a README-only grid's aren't
      // anywhere else, and with both kinds the line can't say which grid a cell came from.
      cellsLeft > 0 && `${cellsLeft} combination${cellsLeft === 1 ? '' : 's'}${cardGrids.length === pageGrids.length ? ' (the card\'s grid has them)' : ''}`,
    ].filter(Boolean);
    const closing = [
      unrenderedLine(README_UNRENDERED, d.name, docsUrl),
      decided.length && `Left out by decision: docs example${decided.length === 1 ? '' : 's'} ${decided.map(x => x.name).join(', ')} (${docsUrl}).`,
      left && `Left out to keep this file under its size cap: ${leftParts.join('; ')}.`,
    ].filter(Boolean);
    readme = `${readme.trimEnd()}\n${closing.length ? `\n${closing.join('\n\n')}\n` : ''}`;
    files[`components/${name}/README.md`] = readme;
    carded.add(d.name);
    if (base && /^d-[a-z-]+$/.test(base)) pageBases.add(base);

    const sample = byId.get(`sample/${d.name}`)?.html;
    const snippet = sample ?? (all[0].html.length <= README_SNIPPET ? all[0].html : null);
    names.push(name);
    index.push(`- **${name}**${base ? ` (\`${base}\`${modifiers.length ? `; ${modifiers.slice(0, 5).map(m => `\`${m}\``).join(', ')}${modifiers.length > 5 ? '…' : ''}` : ''})` : ''}: ${short(d.description || '', 110)}${snippet ? `\n  \`${snippet.replace(/`/g, '\\`')}\`` : ''}`);
  }
  return { files, index: index.join('\n'), names, noCard, count: index.length, unknownDocClasses, presetStats, legacyDropped, unfilledDropped, step3Stats, appliesToUnknown: appliesToUnknown.filter(u => carded.has(u.split(':')[0])), fixStats, pageBases: [...pageBases].sort(), indexBases, emittedDocs };
}
