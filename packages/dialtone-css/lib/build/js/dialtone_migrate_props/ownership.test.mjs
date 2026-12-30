// component-props renames Dialtone's props, values, slots and events, and nothing
// else: each case below is a near miss beside one of those renames.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { transformContent } from './index.mjs';

const migrate = input => transformContent(input).transformed;
const unchanged = (input, warns = []) => {
  const { transformed, count, warnings } = transformContent(input);
  assert.equal(transformed, input);
  assert.equal(count, 0);
  assert.equal(warnings.length, warns.length, warnings.join('\n'));
  warns.forEach((part, index) => assert.ok(warnings[index].includes(part), warnings[index]));
};

describe('names inside attribute values belong to the app', () => {
  for (const input of [
    '<dt-link v-if="node.kind === \'link\'" :href="node.href" />',
    '<DtLink v-else-if="file.kind === \'link\'" />',
    '<dt-modal :header-text="title ?? fallback" />',
    '<dt-banner :class="{ \'title\': title }" />',
    '<dt-link :href="`/x?kind=success`" />',
    '<dt-input v-for="title in titles" :key="title" />',
    '<dt-tooltip v-show="visible" />',
    '<dt-tooltip :data-show="show" @show="onShow" />',
    '<dt-banner data-title="x" data-type="success" />',
    '<dt-toast :message="`Pass hide-close and :show to close`" />',
    '<div data-example=\'<dt-banner title="Example" />\'></div>',
  ]) {
    it(`leaves ${input}`, () => unchanged(input));
  }

  it('renames the attribute and keeps the same words in its value', () => {
    assert.equal(
      migrate('<dt-modal :title="title ?? $t(\'show title\')" :show="show" />'),
      '<dt-modal :header-text="title ?? $t(\'show title\')" :open="show" />',
    );
    assert.equal(migrate('<dt-link :kind="node.kind" />'), '<dt-link :tone="node.kind" />');
  });
});

describe('Dialtone values still migrate', () => {
  for (const [input, output] of [
    ['<dt-button :kind=\'"danger"\' />', '<dt-button :kind=\'"critical"\' />'],
    ['<dt-button v-bind:kind=" \'danger\' " />', '<dt-button v-bind:kind=" \'critical\' " />'],
    ['<dt-modal v-on:update:show="open = $event" />', '<dt-modal v-on:update:open="open = $event" />'],
    ['<dt-checkbox-group v-model:selected-values.trim="picked" />', '<dt-checkbox-group v-model.trim="picked" />'],
    ['<DtButton :disabled="count > 0" kind="danger">x</DtButton>', '<DtButton :disabled="count > 0" kind="critical">x</DtButton>'],
    ['<DtButton onClick={() => submit()} kind="danger" />', '<DtButton onClick={() => submit()} kind="critical" />'],
    ['template: `<dt-banner title="${label}" />`', 'template: `<dt-banner header-text="${label}" />`'],
    ['<dt-link kind="success-strong" />', '<dt-link tone="positive-strong" />'],
  ]) {
    it(`migrates ${input}`, () => assert.equal(migrate(input), output));
  }
});

describe('shorthand bindings keep naming the app\'s variable', () => {
  for (const [input, output] of [
    ['<DtLink :kind />', '<DtLink :tone="kind" />'],
    ['<DtModal :title :show />', '<DtModal :header-text="title" :open="show" />'],
    ['<DtBanner :title-id />', '<DtBanner :header-id="titleId" />'],
    ['<DtInput :rootClass />', '<DtInput :class="rootClass" />'],
  ]) {
    it(`expands ${input}`, () => assert.equal(migrate(input), output));
  }
});

describe('a new name the author already set is kept', () => {
  for (const [input, name] of [
    ['<dt-banner title="Old" header-text="New" />', 'header-text'],
    ['<dt-banner :title="old" :headerText="next" />', 'header-text'],
    ['<dt-link kind="muted" tone="mention" />', 'tone'],
    ['<dt-modal :show="a" v-model:open="b" />', 'open'],
    ['<dt-avatar clickable :interactive="false" />', 'interactive'],
    ['<dt-banner hide-close :show-close="true" />', 'show-close'],
    ['<dt-checkbox-group v-model:selected-values="a" v-model="b" />', 'model-value'],
  ]) {
    it(`warns about ${input}`, () => unchanged(input, [name]));
  }

  it('keeps a second handler that would collide, and says so', () => {
    const { transformed, warnings } = transformContent('<dt-input @input="a" @update:model-value="b" />');
    assert.equal(transformed, '<dt-input @input="a" @update:model-value="b" />');
    assert.ok(warnings[0].includes('@update:model-value'));
  });
});

describe('slots are renamed only on the Dialtone component that owns them', () => {
  it('leaves an app component\'s slot, even inside a Dialtone component', () => {
    unchanged('<dt-modal><my-card><template #headingSlot>x</template></my-card></dt-modal>', ['my-card']);
    unchanged('<my-card><template v-slot:titleOverride>x</template></my-card>', ['my-card']);
    unchanged('<my-card><span slot="labelSlot">x</span></my-card>', ['my-card']);
    unchanged('<template #labelSlot>x</template>', ['no component']);
  });

  it('renames the Dialtone owner\'s slot around nested templates', () => {
    assert.equal(
      migrate('<my-card><dt-input><template v-if="a"><template #labelSlot="{ kind }">{{ kind }}</template></template></dt-input></my-card>'),
      '<my-card><dt-input><template v-if="a"><template #label="{ kind }">{{ kind }}</template></template></dt-input></my-card>',
    );
    assert.equal(migrate('<DtInput #labelSlot>x</DtInput>'), '<DtInput #label>x</DtInput>');
  });

  it('keeps both when the owner already fills the new slot', () => {
    unchanged('<dt-input><template #labelSlot>a</template><template #label>b</template></dt-input>', ['label']);
  });

  it('leaves slot-shaped text in script and links alone', () => {
    unchanged('<a href="#titleOverride">x</a>');
    unchanged('const anchor = \'#labelSlot\';');
  });
});

describe('root-class merges only into two quoted strings', () => {
  for (const [input, name] of [
    ['<dt-input class root-class="extra" />\n<p>kept</p>\n', 'class'],
    ['<dt-input class=base root-class="extra" />', 'class'],
    ['<dt-input class="base" root-class />', 'class'],
    ['<DtInput class="base" rootClass={extra} />', 'class'],
    ['<DtInput class={styles.field} rootClass="extra" />', 'class'],
    ['<dt-input class="base" root-class=\'say "hi"\' />', 'class'],
  ]) {
    it(`leaves ${input}`, () => unchanged(input, [name]));
  }
});

describe('a collision leaves the old attribute and its value', () => {
  it('keeps kind and its old value when tone is set', () => {
    unchanged('<dt-link kind="danger" tone="mention" />', ['tone']);
  });
});

describe('tags in comments and interpolations don\'t own live slots', () => {
  for (const [input, output] of [
    ['<dt-input><!-- <div> --><template #labelSlot>x</template></dt-input>', '<dt-input><!-- <div> --><template #label>x</template></dt-input>'],
    ['<dt-input><!-- </dt-input> --><template #labelSlot>x</template></dt-input>', '<dt-input><!-- </dt-input> --><template #label>x</template></dt-input>'],
    ['<dt-input>{{ "</dt-input>" }}<template #labelSlot>x</template></dt-input>', '<dt-input>{{ "</dt-input>" }}<template #label>x</template></dt-input>'],
    ['<dt-input><!-- <template #labelSlot /> --></dt-input>', '<dt-input><!-- <template #label /> --></dt-input>'],
  ]) {
    it(`migrates ${input}`, () => assert.equal(migrate(input), output));
  }

  it('leaves an app component\'s slot after a commented Dialtone tag', () => {
    unchanged('<my-card><!-- <dt-input> --><template #labelSlot>x</template></my-card>', ['my-card']);
  });
});

describe('a removed hide-* prop it can\'t invert is left, and says so', () => {
  for (const input of ['<dt-banner hide-close="true" />', '<DtBanner hideClose={true} />']) {
    it(`warns about ${input}`, () => unchanged(input, ['Cannot auto-invert']));
  }
});

it('leaves a shorthand written inside an interpolation string, and says so', () => {
  unchanged('<code>{{ "<dt-link :kind />" }}</code>', ['would add quotes']);
});

it('leaves a Dialtone tag inside a JSX attribute value, and says so', () => {
  unchanged('export const Card = () => (\n  <Panel action={<DtLink kind="muted" />} />\n);', ['<DtLink>']);
});

it('renames a slot that only a commented-out example already fills', () => {
  const input = '<dt-input>\n  <!-- <template #label>Old experiment</template> -->\n  <template #labelSlot>Email</template>\n</dt-input>';
  assert.equal(migrate(input), input.replace('#labelSlot', '#label'));
});

describe('script code is never given new quotes', () => {
  for (const [input, file] of [
    ['const example = "<dt-link :kind />";', 'a.js'],
    ['<script>\nconst example = "<dt-link :kind />";\n</script>', 'a.vue'],
    ['export default () => <DtBanner hideClose />;', 'a.jsx'],
  ]) {
    it(`leaves ${input}`, () => {
      const { transformed, warnings } = transformContent(input, file);
      assert.equal(transformed, input);
      assert.equal(warnings.length, 1, warnings.join('\n'));
    });
  }

  it('still renames what needs no new quotes', () => {
    assert.equal(transformContent('<DtLink kind="muted" />', 'a.jsx').transformed, '<DtLink tone="muted" />');
  });
});

describe('a quote in a JSX comment or regex doesn\'t stop the tag migrating', () => {
  for (const expression of ['() => { /* it\'s fine */ go(); }', '() => go() // it\'s fine\n', '() => go(name.replace(/\'/g, ""))']) {
    it(`migrates after ${expression}`, () => {
      assert.equal(
        migrate(`<DtButton onClick={${expression}} kind="danger" />`),
        `<DtButton onClick={${expression}} kind="critical" />`,
      );
    });
  }
});

describe('// and /* in a JSX value don\'t stop the tag migrating', () => {
  for (const attribute of [
    'pattern={/\\/*$/}', 'pattern={/https?:\\/\\//}', 'pattern={/[/*]/}',
    'icon={<span>see http://x</span>}', 'label={<span>image/*</span>}',
  ]) {
    it(`migrates beside ${attribute}`, () => {
      assert.equal(
        transformContent(`<DtLink ${attribute} kind="muted" />`, 'a.jsx').transformed,
        `<DtLink ${attribute} tone="muted" />`,
      );
    });
  }
});

it('a tag whose braces can\'t be read is left, and says so', () => {
  unchanged('<DtLink onClick={() => { /* { */ }} kind="muted" />', ['<DtLink>']);
});

it('an unclosed <!-- in a script string doesn\'t swallow the template', () => {
  const vue = '<script>\nconst open = \'<!--\';\n</script>\n<template><DtLink :kind /></template>';
  assert.equal(transformContent(vue, 'a.vue').transformed, vue.replace(':kind', ':tone="kind"'));
});

it('a second run changes nothing and repeats its warnings', () => {
  const first = transformContent('<my-card><template #headingSlot /></my-card><dt-link :kind />');
  const second = transformContent(first.transformed);
  assert.equal(second.transformed, first.transformed);
  assert.deepEqual(second.warnings, first.warnings);
});
