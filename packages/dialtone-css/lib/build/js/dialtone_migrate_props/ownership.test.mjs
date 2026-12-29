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

it('a second run changes nothing and repeats its warnings', () => {
  const first = transformContent('<my-card><template #headingSlot /></my-card><dt-link :kind />');
  const second = transformContent(first.transformed);
  assert.equal(second.transformed, first.transformed);
  assert.deepEqual(second.warnings, first.warnings);
});
