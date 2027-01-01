import assert from 'node:assert/strict';
import {
  currentFixtureNames,
  assertCurrentViews,
  currentEmojiFixtureSHA256,
} from './current-fixture-policy.mjs';

export { currentEmojiFixtureSHA256 };

export function assertCurrentHealth(state) {
  assert.equal(state.pixelStability?.matched, true, 'Unstable screenshot pixels');
  assert.ok(
    Number.isInteger(state.pixelStability.attempts) && state.pixelStability.attempts >= 2,
    'Missing repeated-paint evidence',
  );
  assert.equal(state.root?.attached, true, 'Missing story root');
  assert.ok(
    state.root.visibleElements > 0 || state.root.visibleText,
    'Empty story root',
  );
  assert.deepEqual(state.assets?.fonts, [], 'Failed fonts');
  assert.deepEqual(state.externalFailures, [], 'Unfixtured external requests');
  assert.deepEqual(state.requests?.requestFailures, [], 'Failed requests');
  assert.deepEqual(state.errors, [], 'Capture preparation errors');
  assert.deepEqual(state.assets?.broken, [], 'Broken images');
  assert.deepEqual(state.requests?.httpErrors, [], 'HTTP failures');
  assert.deepEqual(
    state.captureFixtures ?? [],
    currentFixtureNames(state.id),
    'Missing capture fixture evidence',
  );
  if (state.id === 'components-tooltip--variants') assertCurrentViews(state);
  if (state.id === 'components-resizable--right-to-left') {
    assert.equal(
      state.story?.sourceValues?.direction,
      'row',
      'Changed RTL source direction',
    );
    assert.equal(
      state.effectiveState?.args?.direction,
      'column',
      'Missing RTL presentation repair',
    );
  }
  if (state.id === 'components-emoji--custom-emoji') {
    assert.equal(
      state.story?.sourceValues?.code,
      ':shipit:',
      'Review changed custom emoji source',
    );
    assert.equal(
      state.effectiveState?.args?.code,
      ':blinkingguy:',
      'Missing registered custom emoji',
    );
    assert.equal(state.customEmoji?.code, ':blinkingguy:');
    assert.equal(
      state.customEmoji?.sha256,
      currentEmojiFixtureSHA256,
      'Custom fixture bytes changed',
    );
    assert.equal(new URL(state.customEmoji.image).protocol, 'https:');
  }
}
