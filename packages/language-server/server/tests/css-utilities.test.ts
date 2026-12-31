import assert from 'node:assert/strict';
import { test } from 'node:test';
import { utilityClassDocumentation } from '../src/resolvers/css-utilities';

test('blur completions combine resolved descriptions with raw declarations', () => {
  for (const [label, property] of [['d-bd-blur-50', 'backdrop-filter'], ['d-blur-50', 'filter']]) {
    const item = utilityClassDocumentation.find(item => item.label === label);
    const description = item?.labelDetails?.description;
    assert.ok(description, `missing completion description for ${label}`);
    assert.ok(description.includes(`--d-${property}-blur: blur(0.4rem)`));
    assert.ok(description.includes(`${property}: var(--d-${property}-blur`));
    assert.doesNotMatch(description, /undefined/);
  }
});
