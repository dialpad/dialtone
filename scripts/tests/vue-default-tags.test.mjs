import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSource } from 'vue-docgen-api';
import { applyDefaultTags } from '../lib/vue-default-tags.mjs';

const fixture = `<script>
const SIZE_DEFAULT = 200;

export default {
  name: 'DefaultsFixture',
  props: {
    /**
     * Set from a constant, tagged with its value.
     * @default 200
     */
    size: { type: Number, default: SIZE_DEFAULT },
    /** Set from a constant, untagged. */
    width: { type: Number, default: SIZE_DEFAULT },
    /**
     * Tagged, but with no default in code.
     * @default []
     */
    items: { type: Array },
  },
};
</script>`;

test('a @default tag replaces a constant default and never invents one', async () => {
  const doc = applyDefaultTags(await parseSource(fixture, 'DefaultsFixture.vue'));
  const prop = name => doc.props.find(p => p.name === name);
  assert.equal(prop('size').defaultValue.value, '200');
  assert.equal(prop('width').defaultValue.value, 'SIZE_DEFAULT');
  assert.equal(prop('items').defaultValue, undefined);
});
