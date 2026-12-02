import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSource } from 'vue-docgen-api';
import { applyDeprecatedValues } from '../lib/vue-deprecated-values.mjs';
import { findBuildProblems } from '../lib/vue-doc-checks.mjs';

const repoRoot = '/repo';

async function apply (props, { files = { '/repo/Fixture.vue': props }, sourceFiles = ['/repo/Fixture.vue'] } = {}) {
  const doc = await parseSource(`<script>\nexport default {\n  name: 'DtFixture',\n  props: {\n${props}\n  },\n};\n</script>`, 'Fixture.vue');
  return applyDeprecatedValues([{ ...doc, sourceFiles }], { repoRoot, readFile: file => files[file] });
}

const prop = (tags, values = '\'default\', inverted, around, space-around') => `    /**
     * Kind.
     * @values ${values}
${tags.map(tag => `     * ${tag}`).join('\n')}
     */
    kind: { type: String },`;

test('1d parses gaps, replacements, multi-line notes, repeats and quoted values', async () => {
  const { docs, findings } = await apply(prop([
    '@deprecatedValue inverted; Use the',
    '  v-dt-mode directive instead.',
    '@deprecatedValue around use space-around',
    '@deprecatedValue \'default\' use space-around',
  ]));

  assert.deepEqual(findings, []);
  assert.deepEqual(docs[0].props[0].deprecatedValues, [
    { value: 'inverted', replacement: null, note: 'Use the v-dt-mode directive instead.' },
    { value: 'around', replacement: 'space-around' },
    { value: 'default', replacement: 'space-around' },
  ]);
  assert.equal(docs[0].props[0].tags.deprecatedValue.length, 3);
});

test('1d fails each malformed tag with its component, prop, rule and file', async () => {
  const cases = [
    ['@deprecatedValue inverse; x', 'value-not-in-values'],
    ['@deprecatedValue around use spaced', 'replacement-not-in-values'],
    ['@deprecatedValue inverted', 'gap-without-note'],
    ['@deprecatedValue', 'unparseable'],
    ['@deprecatedValue inverted Use the directive', 'unparseable'],
  ];
  for (const [tag, rule] of cases) {
    const { docs, findings } = await apply(prop([tag]));
    assert.deepEqual(findings.map(finding => [finding.rule, finding.component, finding.member, finding.file]),
      [[rule, 'DtFixture', 'prop "kind"', 'Fixture.vue']], tag);
    assert.equal(docs[0].props[0].deprecatedValues, undefined, tag);
  }
  const { findings: chained } = await apply(prop(['@deprecatedValue inverted use around', '@deprecatedValue around use space-around']));
  const { findings: repeated } = await apply(prop(['@deprecatedValue around use space-around', '@deprecatedValue around; x']));
  assert.deepEqual(chained.map(finding => finding.rule), ['replacement-deprecated']);
  assert.deepEqual(repeated.map(finding => finding.rule), ['duplicate-value']);

  const exposed = await parseSource(`<script setup>
function scrollToBottom () {}
defineExpose({
  /**
   * Scrolls.
   * @deprecatedValue a; x
   */
  scrollToBottom,
});
</script>`, 'Exposed.vue');
  const { findings: onExpose } = applyDeprecatedValues([{ ...exposed, sourceFiles: ['/repo/Exposed.vue'] }], { repoRoot, readFile: () => '' });
  assert.deepEqual(onExpose.map(finding => [finding.rule, finding.member]), [['not-on-a-prop', 'expose "scrollToBottom"']]);

  const slot = '<template>\n  <!-- @slot @deprecatedValue inverted; x -->\n  <slot />\n  <!-- Content.\n    @deprecatedValue inverted; x -->\n  <slot name="end" />\n</template>';
  assert.deepEqual(findBuildProblems([{ sourceFiles: ['/repo/Fixture.vue'] }], { repoRoot, readFile: () => slot }), [
    { rule: 'not-on-a-prop', file: 'Fixture.vue', line: 2, detail: '@deprecatedValue works on props only' },
    { rule: 'not-on-a-prop', file: 'Fixture.vue', line: 5, detail: '@deprecatedValue works on props only' },
  ]);
});

test('1d reads @values from defineProps<T>(), and fails a tagged prop declared in more than one file', async () => {
  const typed = await parseSource(`<script setup lang="ts">
defineProps<{
  /**
   * Kind.
   * @values a, b
   * @deprecatedValue a use b
   */
  kind?: string
}>();
</script>`, 'Typed.vue');
  const { docs } = applyDeprecatedValues([{ ...typed, sourceFiles: ['/repo/Typed.vue'] }], { repoRoot, readFile: () => 'kind?: string' });
  assert.deepEqual(docs[0].props[0].deprecatedValues, [{ value: 'a', replacement: 'b' }]);

  const mixin = 'export default {\n  props: {\n    kind: { type: String },\n  },\n};';
  const tagged = prop(['@deprecatedValue inverted; x']);
  const sourceFiles = ['/repo/mixin.js', '/repo/Fixture.vue'];
  const inline = 'export default { mixins: [mixin], props: { kind: { type: String } } };';
  const { docs: redeclared, findings } = await apply(tagged, { files: { '/repo/mixin.js': mixin, '/repo/Fixture.vue': inline }, sourceFiles });
  assert.deepEqual(findings.map(finding => finding.rule), ['ambiguous-declaration']);
  assert.match(findings[0].detail, /declared in mixin\.js, Fixture\.vue/);
  assert.equal(redeclared[0].props[0].deprecatedValues, undefined);

  const unrelated = 'export default {\n  computed: {\n    attrs () { return {\n      kind: this.tone,\n    }; },\n  },\n};';
  const { findings: none } = await apply(tagged, { files: { '/repo/mixin.js': unrelated, '/repo/Fixture.vue': mixin }, sourceFiles });
  assert.deepEqual(none, []);
  const tricky = [
    ['quoted props key', 'export default { \'props\': { kind: { type: String } } };'],
    ['URL default before it', 'export default { props: { href: { default: \'https://x\' }, kind: { type: String } } };'],
    ['template braces before it', '<template><p>{</p></template>\n<script>\nexport default { props: { kind: { type: String } } };\n</script>'],
    ['a brace in a string before it', 'export default { props: { label: { default: \'{\' }, kind: String } };'],
  ];
  for (const [name, component] of tricky) {
    const { findings: found } = await apply(tagged, { files: { '/repo/mixin.js': mixin, '/repo/Fixture.vue': component }, sourceFiles });
    assert.deepEqual(found.map(finding => finding.rule), ['ambiguous-declaration'], name);
  }
  const nested = 'export default {\n  methods: {\n    build () { return { props: { kind: 1 } }; },\n  },\n};';
  const { findings: alsoNone } = await apply(tagged, { files: { '/repo/mixin.js': nested, '/repo/Fixture.vue': mixin }, sourceFiles });
  assert.deepEqual(alsoNone, []);
});

test('a prop without the tag is unchanged', async () => {
  const { docs } = await apply(prop([]));

  assert.equal(docs[0].props[0].deprecatedValues, undefined);
});
