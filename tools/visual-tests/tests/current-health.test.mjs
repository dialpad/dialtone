import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertCurrentHealth,
  currentEmojiFixtureSHA256,
} from '../lib/current-health.mjs';

const healthy = () => ({
  id: 'ordinary-story',
  pixelStability: { matched: true, attempts: 2 },
  root: { attached: true, visibleElements: 1 },
  assets: { broken: [], fonts: [] },
  requests: { httpErrors: [], requestFailures: [] },
  externalFailures: [],
  errors: [],
});
const customEmoji = () => ({
  ...healthy(),
  id: 'components-emoji--custom-emoji',
  captureFixtures: ['registered-custom-emoji'],
  story: { sourceValues: { code: ':shipit:' } },
  effectiveState: { args: { code: ':blinkingguy:' } },
  customEmoji: {
    code: ':blinkingguy:',
    image: 'https://example.test/custom',
    sha256: currentEmojiFixtureSHA256,
  },
});

test('ordinary captures still reject missing roots, assets, fonts, requests and preparation errors', () => {
  assert.doesNotThrow(() => assertCurrentHealth(healthy()));
  for (const alter of [
    (s) => {
      s.pixelStability.matched = false;
    },
    (s) => {
      s.pixelStability.attempts = 1;
    },
    (s) => {
      s.root.attached = false;
    },
    (s) => {
      s.root.visibleElements = 0;
    },
    (s) => s.assets.broken.push('/invalid'),
    (s) => s.assets.fonts.push('Season Sans'),
    (s) => s.requests.httpErrors.push({ status: 404 }),
    (s) => s.requests.requestFailures.push({ error: 'aborted' }),
    (s) => s.externalFailures.push('unfixtured'),
    (s) => s.errors.push('did not settle'),
  ]) {
    const state = healthy();
    alter(state);
    assert.throws(() => assertCurrentHealth(state));
  }
});

test('custom emoji must be healthy, registered and bound to the local fixture; the old 404 waiver is gone', () => {
  assert.doesNotThrow(() => assertCurrentHealth(customEmoji()));
  for (const alter of [
    (s) => {
      s.story.sourceValues.code = ':smile:';
    },
    (s) => {
      s.effectiveState.args.code = ':shipit:';
    },
    (s) => {
      s.customEmoji.sha256 = '0'.repeat(64);
    },
    (s) => {
      s.customEmoji.image = 'http://example.test/custom';
    },
    (s) => {
      s.captureFixtures = [];
    },
    (s) => {
      s.assets.broken = ['/invalid'];
    },
    (s) => {
      s.requests.httpErrors = [{ status: 404 }];
    },
  ]) {
    const state = customEmoji();
    alter(state);
    assert.throws(() => assertCurrentHealth(state));
  }
});

test('held views cannot silently return to unmodified or incomplete capture states', () => {
  for (const id of [
    'components-box--variants',
    'components-text--variants',
    'components-resizable--right-to-left',
    'components-tooltip--variants',
  ])
    assert.throws(() => assertCurrentHealth({ ...healthy(), id }));
  const rtl = {
    ...healthy(),
    id: 'components-resizable--right-to-left',
    captureFixtures: ['rtl-story-column'],
    story: { sourceValues: { direction: 'row' } },
    effectiveState: { args: { direction: 'column' } },
  };
  assert.doesNotThrow(() => assertCurrentHealth(rtl));
  rtl.effectiveState.args.direction = 'row';
  assert.throws(() => assertCurrentHealth(rtl));
});
