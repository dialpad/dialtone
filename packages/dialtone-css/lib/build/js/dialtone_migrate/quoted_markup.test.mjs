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
  ['scrollbar_always', '<DtBox data-scrollbar="never" />'],
  ['tshirt_to_numeric', '<dt-button data-size="sm" />'],
]) {
  it(`${name} leaves ${input}`, async () => assert.equal(output((await load(name))(input)), input));
}
