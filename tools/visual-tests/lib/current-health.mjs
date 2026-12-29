import assert from 'node:assert/strict';

// The source's :shipit: shortcode is unregistered. Preserve its visible invalid-emoji
// fallback, but require that exact source value, broken URL and 404; never waive
// arbitrary missing assets or console errors for the rest of the suite.
export const invalidEmojiConsole =
  /^Failed to load resource: the server responded with a status of 404 \(Not Found\)$/;
export function assertCurrentHealth(state) {
  assert.equal(state.pixelStability?.matched, true, 'Unstable screenshot pixels');
  assert.ok(
    Number.isInteger(state.pixelStability.attempts) && state.pixelStability.attempts >= 2,
    'Missing repeated-paint evidence',
  );
  assert.equal(state.root?.attached, true, 'Missing story root');
  assert.ok(state.root.visibleElements > 0 || state.root.visibleText, 'Empty story root');
  assertCurrentAssets(state);
}

function assertCurrentAssets(state) {
  assert.deepEqual(state.assets?.fonts, [], 'Failed fonts');
  assert.deepEqual(state.externalFailures, [], 'Unfixtured external requests');
  assert.deepEqual(state.requests?.requestFailures, [], 'Failed requests');
  assert.deepEqual(state.errors, [], 'Capture preparation errors');
  if (state.id === 'components-emoji--custom-emoji') {
    assert.equal(state.story?.sourceValues?.code, ':shipit:', 'Review changed custom emoji source');
    const origin = new URL(state.story.url).origin;
    const url = origin + '/invalid';
    assert.deepEqual(state.assets.broken, [url], 'Review changed invalid emoji fallback');
    assert.deepEqual(
      state.requests.httpErrors,
      [{ url, status: 404, resourceType: 'image' }],
      'Unexpected image failures',
    );
    assert.equal(state.expectedInvalidEmoji, true, 'Missing visible invalid emoji assertion');
  } else {
    assert.deepEqual(state.assets?.broken, [], 'Broken images');
    assert.deepEqual(state.requests?.httpErrors, [], 'HTTP failures');
  }
}
