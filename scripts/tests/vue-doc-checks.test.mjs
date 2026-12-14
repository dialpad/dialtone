import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSource } from 'vue-docgen-api';
import { tagDeprecatedSlots } from '../lib/vue-slot-bindings.mjs';
import {
  findBuildProblems,
  findNearMissTags,
  findValueOnlyDeprecations,
  publishDocumentation,
} from '../lib/vue-doc-checks.mjs';

const repoRoot = '/repo';

async function parseFixture (source) {
  const doc = await parseSource(source, 'Fixture.vue');
  return { ...doc, sourceFiles: ['/repo/Fixture.vue'] };
}

function propDoc (name, notes, values) {
  return {
    displayName: 'DtFixture',
    sourceFiles: ['/repo/mixin.js', '/repo/Fixture.vue'],
    props: [{ name, values, tags: { deprecated: notes.map(description => ({ title: 'deprecated', description })) } }],
  };
}

test('1a flags a hyphenated tag at line start and after @slot, in every consumed file', () => {
  const files = {
    '/repo/Fixture.vue': [
      '<template>',
      '  <!-- @slot @deprecated-values x -->',
      '  <slot />',
      '</template>',
      '<script>',
      '/**',
      ' * Clamp. @see -webkit-line-clamp',
      ' */',
      '</script>',
    ].join('\n'),
    '/repo/mixin.js': '/**\n * Kind.\n * @deprecated-values inverted\n */',
  };
  const docs = [{ sourceFiles: ['/repo/Fixture.vue', '/repo/mixin.js'] }];

  assert.deepEqual(findBuildProblems(docs, { repoRoot, readFile: file => files[file] }), [
    { rule: 'hyphenated-tag', file: 'Fixture.vue', line: 2, tag: '@deprecated-values' },
    { rule: 'hyphenated-tag', file: 'mixin.js', line: 3, tag: '@deprecated-values' },
  ]);
});

test('1a reads only the HTML comments docgen reads: slot docs, not commented-out markup elsewhere', () => {
  const source = [
    '<template>',
    '  <!--',
    '    <dt-emoji',
    '      @highlight-change="onChange"',
    '    />',
    '  -->',
    '  <hr />',
    '  <!-- @deprecated-values x -->',
    '  <slot />',
    '</template>',
  ].join('\n');

  assert.deepEqual(findBuildProblems([{ sourceFiles: ['/repo/Fixture.vue'] }], { repoRoot, readFile: () => source }),
    [{ rule: 'hyphenated-tag', file: 'Fixture.vue', line: 8, tag: '@deprecated-values' }]);
});

test('1a keeps each comment in a run to its own closing delimiter', () => {
  const source = [
    '<template>',
    '  <!--',
    '    <dt-emoji',
    '      @highlight-change="onChange"',
    '    />',
    '  -->',
    '  <!-- note -->',
    '  <hr />',
    '  <!-- @slot Content -->',
    '  <slot />',
    '</template>',
  ].join('\n');

  assert.deepEqual(findBuildProblems([{ sourceFiles: ['/repo/Fixture.vue'] }], { repoRoot, readFile: () => source }), []);
});

test('1a reads a slot doc whose @slot line comes later, or that sits before another comment', () => {
  const source = [
    '<template>',
    '  <!-- Header content.',
    '    @slot @deprecated-values legacy -->',
    '  <!-- @deprecated-values x -->',
    '  <!-- eslint-disable-next-line -->',
    '  <slot />',
    '</template>',
  ].join('\n');

  assert.deepEqual(findBuildProblems([{ sourceFiles: ['/repo/Fixture.vue'] }], { repoRoot, readFile: () => source }), [
    { rule: 'hyphenated-tag', file: 'Fixture.vue', line: 3, tag: '@deprecated-values' },
    { rule: 'hyphenated-tag', file: 'Fixture.vue', line: 4, tag: '@deprecated-values' },
  ]);
});

test('a slot is tagged deprecated by @deprecated, not by a longer tag name', () => {
  const doc = tagDeprecatedSlots({
    slots: [
      { name: 'left', description: '@deprecated Use start' },
      { name: 'icon', description: '@deprecated-values x' },
    ],
  });

  assert.deepEqual(doc.slots[0].tags.deprecated, [{ title: 'deprecated', description: 'Use start' }]);
  assert.equal(doc.slots[1].tags, undefined);
});

test('1c flags near-misses of meaningful tags, in tags and in slot comments', async () => {
  const source = `<template>
  <!-- @slots Content -->
  <slot />
</template>
<script>
export default {
  name: 'DtFixture',
  props: {
    /**
     * Size.
     * @value sm, md
     * @deprecate Use size
     * @internal
     */
    size: { type: String },
  },
};
</script>`;
  const doc = await parseFixture(source);

  const messages = findNearMissTags(doc, { repoRoot, readFile: () => source });

  assert.equal(messages.length, 3, messages.join('\n'));
  assert.match(messages[0], /near-miss-tag DtFixture prop "size" \(Fixture\.vue\): "@value" .* "@values"/);
  assert.match(messages[1], /"@deprecate" .* "@deprecated <note>"/);
  assert.match(messages[2], /slot comment \(Fixture\.vue:2\): "@slots" .* "@slot"/);
});

test('1c checks only the comment directly before a slot', async () => {
  const source = `<template>
  <!-- @slot Header content -->
  <div>
    <!-- @slots Body content -->
    <slot />
  </div>
</template>
<script>
export default { name: 'DtFixture' };
</script>`;

  const messages = findNearMissTags(await parseFixture(source), { repoRoot, readFile: () => source });

  assert.equal(messages.length, 1, messages.join('\n'));
  assert.match(messages[0], /slot comment \(Fixture\.vue:4\): "@slots"/);
});

test('1c accepts the meaningful tags themselves: attribute @property, @model and @default', async () => {
  const source = `<script>
/**
 * @property {String} href attribute
 */
export default {
  name: 'DtFixture',
  props: {
    /**
     * Value.
     * @model value
     * @default ''
     */
    modelValue: { type: String, default: EMPTY },
  },
};
</script>`;

  assert.deepEqual(findNearMissTags(await parseFixture(source), { repoRoot, readFile: () => source }), []);
});

test('check 2 flags every @deprecated note that deprecates values, not the prop', () => {
  const messages = findValueOnlyDeprecations(propDoc('kind', [
    'Use tone instead.',
    'inverted is deprecated. Use v-dt-mode instead.',
  ], ['default', 'inverted']), { repoRoot });
  const bridged = findValueOnlyDeprecations(propDoc('placement', ['`top` (aka block-start) is deprecated.'], ['top']), { repoRoot });
  const legacy = findValueOnlyDeprecations(propDoc('size', ['sm, md, lg are deprecated.'], ['100', '200']), { repoRoot });

  assert.equal(messages.length, 1);
  assert.match(messages[0], /value-only-deprecation DtFixture prop "kind" \(Fixture\.vue\): .* the value "inverted"/);
  assert.match(legacy[0], /the values "sm", "md", "lg"/);
  assert.match(bridged[0], /the value "top"/);
});

test('check 2 leaves whole-prop notes alone', () => {
  const notes = [
    ['kind', 'Use tone instead.'],
    ['kind', 'Use `tone` instead of `kind=muted`.'],
    ['kind', 'This prop is deprecated.'],
    ['headerHeight', '`headerHeight` is deprecated. Use the header slot.'],
    ['inverted', '`inverted` is deprecated. Use v-dt-mode.'],
    ['circle', 'true is deprecated. Use shape.'],
  ];

  for (const [name, note] of notes) {
    assert.deepEqual(findValueOnlyDeprecations(propDoc(name, [note]), { repoRoot }), [], note);
  }
});

test('build findings stop the write and remove the stale docs data', () => {
  const calls = [];
  const io = {
    write: () => calls.push('write'),
    remove: () => calls.push('remove'),
    report: line => calls.push(line),
  };

  const finding = { rule: 'hyphenated-tag', file: 'a.vue', line: 3, tag: '@deprecated-values' };
  assert.equal(publishDocumentation([], [finding], io), 1);
  assert.equal(calls[0], 'remove');
  assert.match(calls[1], /^\[vue-docs\] hyphenated-tag a\.vue:3 @deprecated-values: /);
  assert.match(calls[1], / Rerun: pnpm nx run dialtone-vue:build$/);
  assert.equal(calls.length, 2);

  calls.length = 0;
  assert.equal(publishDocumentation([], [], io), 0);
  assert.deepEqual(calls, ['write']);
});
