const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { makeIdsUnique } = require('./unique-ids.cjs');

const REF = (attr, id) => `:${attr}="\`url(#\${uniqueID}${id})\`"`;
const EL = (tag, id) => `${tag} :id="\`\${uniqueID}${id}\`"`;

test('prefixes every reference type', () => {
  for (const attr of ['clip-path', 'fill', 'stroke', 'filter', 'mask']) {
    assert.strictEqual(makeIdsUnique(`<g ${attr}="url(#x)"/>`), `<g ${REF(attr, 'x')}/>`);
  }
});

test('prefixes every element type', () => {
  for (const tag of ['clipPath', 'linearGradient', 'radialGradient', 'filter', 'mask']) {
    assert.strictEqual(makeIdsUnique(`<${tag} id="x">`), `<${EL(tag, 'x')}>`);
  }
});

test('filter and mask: definition and reference share the same prefix', () => {
  const out = makeIdsUnique('<filter id="d" x="1"></filter><mask id="a" style="mask-type:alpha"></mask><g filter="url(#d)" mask="url(#a)"/>');
  assert.ok(out.includes(EL('filter', 'd')));
  assert.ok(out.includes(EL('mask', 'a')));
  assert.ok(out.includes(REF('filter', 'd')));
  assert.ok(out.includes(REF('mask', 'a')));
  assert.ok(!/ id="d"| id="a"|url\(#[da]\)/.test(out));
});

test('mask: id after other attributes gets the same prefix as its reference', () => {
  const out = makeIdsUnique('<mask x="10" id="m"></mask><g mask="url(#m)"/>');
  assert.strictEqual(out, `<${EL('mask', 'm').replace(' :id', ' x="10" :id')}></mask><g ${REF('mask', 'm')}/>`);
  assert.ok(!/ id="m"|url\(#m\)/.test(out));
});

test('leaves an id on other elements and lookalike tags alone', () => {
  assert.strictEqual(makeIdsUnique('<path id="p"/>'), '<path id="p"/>');
  assert.strictEqual(makeIdsUnique('<filterX id="a"/><mask-foo id="b"/>'), '<filterX id="a"/><mask-foo id="b"/>');
  assert.strictEqual(makeIdsUnique('<mask x="1"><path id="p"/></mask>'), '<mask x="1"><path id="p"/></mask>');
});

test('leaves non-id values alone', () => {
  assert.strictEqual(makeIdsUnique('<path fill="#fff" stroke="none"/>'), '<path fill="#fff" stroke="none"/>');
});

const generated = [
  'src/icons/o365-calendar.vue',
  'src/icons/microsoft-dynamics-365.vue',
  'src/illustrations/mind.vue',
  'src/illustrations/black-hole.vue',
];

for (const file of generated) {
  const full = path.join(__dirname, file);
  test(`generated ${file} binds every id and url(#) to uniqueID`, { skip: !fs.existsSync(full) && 'not built' }, () => {
    const content = fs.readFileSync(full, 'utf8');
    const urls = content.match(/url\(#[^)]*\)/g) || [];
    assert.ok(urls.length > 0);
    for (const u of urls) assert.ok(u.startsWith('url(#${uniqueID}'), `unbound ${u}`);
    assert.ok(!/(^|[\s<])id="/.test(content.replace(/<svg[^>]*>/, '')), 'plain id attribute found');
    assert.ok(!/href="#/.test(content), 'plain #href found');
  });
}
