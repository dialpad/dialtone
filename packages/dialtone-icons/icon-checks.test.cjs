const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkSources, checkBuiltIcons, formatProblem, githubAnnotation } = require('./icon-checks.cjs');

const KEYWORDS_FILE = 'src/keywords-icons.json';
const svg = body => `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const builtSvg = body => `<svg class="d-icon" viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const SQUARE = 'd="M0 0h12v12H0z"';

// Every icon gets an empty keyword entry unless the test passes its own keywords.
function keywordsFor (files) {
  const categories = {};
  for (const { file } of files) {
    const [category, name] = file.replace('src/svg/icons/', '').replace('.svg', '').split('/');
    categories[category] = { ...categories[category], [name]: [] };
  }
  return { categories };
}

function sourceProblems (files, keywords = keywordsFor(files)) {
  return checkSources(files, JSON.stringify(keywords)).problems.map(formatProblem);
}

function builtProblems (outputs) {
  const sources = outputs.map(({ source }) => ({ file: source }));
  return checkBuiltIcons(sources, outputs).map(formatProblem);
}

const icon = (file, body) => ({ file: `src/svg/icons/${file}.svg`, text: svg(body) });

// Check 1: standard icons are fill-only and use the supported subset.

test('a stroke on a nested path in a standard icon fails', () => {
  const files = [icon('general/foo', `<g><path ${SQUARE} stroke-width="1" fill="black"/></g>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/general/foo.svg: stroke: standard icons are fill-only; found stroke-width on <path>. ' +
      'Outline strokes in Figma (Edit > Outline Stroke) and re-export.',
  ]);
});

test('the same stroke in a brand-full-color icon passes', () => {
  const files = [icon('brand-full-color/foo', `<g><path ${SQUARE} stroke-width="1" fill="black"/></g>`)];

  assert.deepEqual(sourceProblems(files), []);
});

test('a standard icon with a comment and fill-rule passes', () => {
  const files = [icon('general/foo', `<!-- <path stroke="red"/> --><path fill-rule="evenodd" ${SQUARE} fill="black"/>`)];

  assert.deepEqual(sourceProblems(files), []);
});

test('a stroke attribute that starts on a new line fails', () => {
  const files = [icon('general/foo', `<path ${SQUARE}\nstroke="black"/>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/general/foo.svg: stroke: standard icons are fill-only; found stroke on <path>. ' +
      'Outline strokes in Figma (Edit > Outline Stroke) and re-export.',
  ]);
});

test('a <use> element fails as unsupported', () => {
  const files = [icon('general/reused', `<defs><path id="a" ${SQUARE}/></defs><use href="#a"/>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/general/reused.svg: unsupported element <use> in a standard icon. ' +
      'Allowed: svg, g, path, circle, ellipse, rect, polygon, polyline, line, defs, clipPath.',
    'src/svg/icons/general/reused.svg: unsupported attribute href on <use> in a standard icon. ' +
      'Standard icons are plain filled shapes; remove it and re-export.',
  ]);
});

test('a color attribute next to a currentColor fill fails', () => {
  const files = [icon('general/foo', `<path ${SQUARE} fill="currentColor" color="red"/>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/general/foo.svg: unsupported attribute color on <path> in a standard icon. ' +
      'Standard icons are plain filled shapes; remove it and re-export.',
  ]);
});

test('a standard icon without a root <svg> fails', () => {
  const files = [{ file: 'src/svg/icons/general/foo.svg', text: `<path ${SQUARE} fill="black"/>` }];

  assert.deepEqual(sourceProblems(files), ['src/svg/icons/general/foo.svg: the file must be a single root <svg> element.']);
});

test('fill="none" on a child element fails', () => {
  const files = [icon('general/foo', `<path ${SQUARE} fill="none"/>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/general/foo.svg: fill="none" on <path>: the build removes every fill="none", ' +
      'so this shape would render filled. Only the root <svg> may use it.',
  ]);
});

// Check 2: the built SVG paints only with currentColor.

const built = (name, body) => ({ source: `src/svg/icons/general/${name}.svg`, text: builtSvg(body) });

test('shapes that inherit currentColor from a group pass', () => {
  assert.deepEqual(builtProblems([built('foo', `<g fill="currentColor"><path ${SQUARE}/><rect width="2" height="2"/></g>`)]), []);
});

test('a shape that resolves to a colour other than currentColor fails', () => {
  const outputs = [built('foo', `<path ${SQUARE} fill="currentColor"/><path ${SQUARE} fill="#1C1C1C"/>`)];

  assert.deepEqual(builtProblems(outputs), [
    'src/svg/icons/general/foo.svg (dist/svg/icons/foo.svg): <path> fill resolves to "#1C1C1C", not currentColor. ' +
      'The build converts only black, #000, #000000, #0D0C0F, #222 and #222222, written with a leading space; ' +
      'normalize the fill to fill="black".',
  ]);
});

test('shapes inside a clipPath are ignored', () => {
  const outputs = [built('foo', `<g clip-path="url(#a)"><path ${SQUARE} fill="currentColor"/></g>` +
    '<defs><clipPath id="a"><rect width="12" height="12" fill="#fff"/></clipPath></defs>')];

  assert.deepEqual(builtProblems(outputs), []);
});

test('a built icon with no filled shape fails, even with a <line>', () => {
  const outputs = [built('empty', ''), built('line', '<line x1="0" y1="0" x2="12" y2="12" fill="currentColor"/>')];

  assert.deepEqual(builtProblems(outputs), [
    'src/svg/icons/general/empty.svg (dist/svg/icons/empty.svg): built SVG has no filled shape outside <defs> and <clipPath>.',
    'src/svg/icons/general/line.svg (dist/svg/icons/line.svg): built SVG has no filled shape outside <defs> and <clipPath>.',
  ]);
});

test('a stroke that reaches the built SVG fails', () => {
  const outputs = [built('foo', `<path ${SQUARE} fill="currentColor" stroke="red"/>`)];

  assert.deepEqual(builtProblems(outputs), [
    'src/svg/icons/general/foo.svg (dist/svg/icons/foo.svg): built SVG has stroke="red" on <path>. ' +
      'Standard icons may only paint with fill="currentColor".',
  ]);
});

test('a standard source with no built output fails', () => {
  const problems = checkBuiltIcons([{ file: 'src/svg/icons/general/foo.svg' }], []).map(formatProblem);

  assert.deepEqual(problems, ['src/svg/icons/general/foo.svg: the build produced 0 outputs for this icon, not 1.']);
});

// Check 3: file name, keyword entry, category and export name.

test('an SVG with no keyword entry fails and names the SVG', () => {
  const files = [icon('general/foo', `<path ${SQUARE} fill="black"/>`)];

  assert.deepEqual(sourceProblems(files, { categories: { general: {} } }), [
    'src/svg/icons/general/foo.svg: no keyword entry at categories["general"]["foo"] in src/keywords-icons.json. ' +
      'Add one; an empty list is fine.',
  ]);
});

test('a keyword entry under the wrong category fails', () => {
  const files = [icon('general/foo', `<path ${SQUARE} fill="black"/>`), icon('alerts/bell', `<path ${SQUARE} fill="black"/>`)];
  const keywords = { categories: { general: {}, alerts: { bell: [], foo: [] } } };

  assert.deepEqual(sourceProblems(files, keywords), [
    'src/svg/icons/general/foo.svg: no keyword entry at categories["general"]["foo"] in src/keywords-icons.json. ' +
      'Add one; an empty list is fine.',
    `${KEYWORDS_FILE}: alerts/foo: keyword entry has no SVG at src/svg/icons/alerts/foo.svg. ` +
      'Move it to the icon\'s category or rename it to match.',
  ]);
});

test('an icon in a nested folder fails', () => {
  const files = [icon('general/extra/foo', `<path ${SQUARE} fill="black"/>`)];

  assert.deepEqual(sourceProblems(files, { categories: {} }), [
    'src/svg/icons/general/extra/foo.svg: icons must sit at src/svg/icons/<category>/<name>.svg, ' +
      'one category folder deep.',
  ]);
});

test('two names that generate the same export name fail', () => {
  const files = [icon('general/undo-2', `<path ${SQUARE} fill="black"/>`), icon('arrows/undo2', `<path ${SQUARE} fill="black"/>`)];

  assert.deepEqual(sourceProblems(files), [
    'src/svg/icons/arrows/undo2.svg: export name DtIconUndo2 is also generated by src/svg/icons/general/undo-2.svg.',
  ]);
});

test('keyword data that is not an array of strings fails with its JSON path', () => {
  const files = [icon('alerts/bell', `<path ${SQUARE} fill="black"/>`)];

  assert.deepEqual(sourceProblems(files, { categories: { alerts: { bell: ['ring', 2] } } }), [
    `${KEYWORDS_FILE}: categories.alerts.bell must be an array of strings.`,
  ]);
});

// Check 4: keywords.

const bell = keywords => sourceProblems([icon('alerts/bell', `<path ${SQUARE} fill="black"/>`)], { categories: { alerts: { bell: keywords } } });
const FORM_RULE = 'must be one lowercase term: letters and numbers, with single spaces between words ' +
  '(no hyphens, capitals or punctuation).';

test('hyphenated and capitalised keywords fail', () => {
  assert.deepEqual(bell(['qr-code', 'Mail']), [
    `${KEYWORDS_FILE}: alerts/bell: keyword "qr-code" ${FORM_RULE}`,
    `${KEYWORDS_FILE}: alerts/bell: keyword "Mail" ${FORM_RULE}`,
  ]);
});

test('a phrase with single spaces passes', () => {
  assert.deepEqual(bell(['magnifying glass']), []);
});

test('a keyword repeated within one icon fails', () => {
  assert.deepEqual(bell(['notification', 'alert', 'notification']), [
    `${KEYWORDS_FILE}: alerts/bell: keyword "notification" appears 2 times`,
  ]);
});

test('a keyword that is a run of words from the icon name fails', () => {
  const files = [icon('general/circle-half-filled', `<path ${SQUARE} fill="black"/>`)];
  const keywords = { categories: { general: { 'circle-half-filled': ['semicircle', 'half filled'] } } };

  assert.deepEqual(sourceProblems(files, keywords), [
    `${KEYWORDS_FILE}: general/circle-half-filled: keyword "half filled" repeats the icon name; ` +
      'search already matches the name.',
  ]);
});

// Reporting: problem text comes from the repository, so it can't add log lines or workflow commands.

test('a line break or command separator in a problem stays on one escaped line', () => {
  const problem = { file: 'src/svg/icons/general/a,b:c.svg', message: 'keyword "x\n::error::y" is bad' };

  assert.equal(formatProblem(problem), 'src/svg/icons/general/a,b:c.svg: keyword "x\\n::error::y" is bad');
  assert.equal(githubAnnotation(problem),
    '::error file=packages/dialtone-icons/src/svg/icons/general/a%2Cb%3Ac.svg::keyword "x%0A::error::y" is bad');
});
