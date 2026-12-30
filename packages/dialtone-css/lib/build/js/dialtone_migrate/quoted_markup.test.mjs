// Markup written inside an attribute value is that attribute's text, and data-*
// attributes belong to the app: no standalone script may rewrite either.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const load = async name => (await import(`../dialtone_migrate_${name}/index.mjs`)).transformContent;
const output = result => typeof result === 'string' ? result : result.transformed;

for (const [name, quoted, live, migrated] of [
  ['typography', '<span class="d-body--md">a</span>', '<p class="d-body--md">a</p>', '<dt-text as="p" variant="body-md">a</dt-text>'],
  ['chip_interactive', '<dt-chip @click="x" />', '<dt-chip @click="y" />', '<dt-chip :interactive="true" @click="y" />'],
  ['link_rendering', '<dt-link class="d-td-underline">a</dt-link>', '<a class="d-link" href="/x">b</a>', '<dt-link href="/x">b</dt-link>'],
  ['scrollbar_always', '<DtBox scrollbar="never" />', '<DtBox scrollbar="never" />', '<DtBox scrollbar="always" />'],
  ['tshirt_to_numeric', '<DtButton size="sm" />', '<DtButton size="sm" />', '<DtButton :size="200" />'],
]) {
  describe(name, () => {
    it('leaves quoted markup and migrates the live tag beside it', async () => {
      const transform = await load(name);
      const example = `<div\n  title='${quoted}'\n></div>\n`;
      assert.equal(output(transform(`${example}${live}`)), `${example}${migrated}`);
    });
  });
}

for (const [name, input] of [
  ['scrollbar_always', '<DtBox title=\'Use scrollbar="never" here\' />'],
  ['tshirt_to_numeric', '<DtButton title=\'Use size="sm" here\' />'],
  ['link_rendering', '<div title=\'Use <dt-link class="d-td-none"> here\'></div>'],
  ['link_rendering', '<dt-link title=\'Add class="d-td-none" to hide it\'>a</dt-link>'],
  ['scrollbar_always', '<DtBox data-scrollbar="never" />'],
  ['tshirt_to_numeric', '<dt-button data-size="sm" />'],
]) {
  it(`${name} leaves ${input}`, async () => assert.equal(output((await load(name))(input)), input));
}

it('still lifts an href and a title that hold `=` text', async () => {
  const transform = await load('link_rendering');
  assert.equal(
    output(transform('<a class="d-link" href=\'/x?q="a"\' title=\'n="1"\'>b</a>')),
    '<dt-link title=\'n="1"\' href=\'/x?q="a"\'>b</dt-link>',
  );
});

it('keeps the quote style of a lifted href that holds markup', async () => {
  const transform = await load('link_rendering');
  assert.equal(
    output(transform('<a class="d-link" :href=\'searchUrl("<strong>")\'>Find</a>')),
    '<dt-link :href=\'searchUrl("<strong>")\'>Find</dt-link>',
  );
});

it('typography still flags a dynamic class that compares with `<`', async () => {
  const { transformed } = (await load('typography'))('<p :class="i<max ? \'d-body--md\' : \'\'">a</p>');
  assert.match(transformed, /review dynamic class/);
});
