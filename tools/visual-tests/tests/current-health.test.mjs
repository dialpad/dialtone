import test from 'node:test';
import assert from 'node:assert/strict';
import { assertCurrentHealth, invalidEmojiConsole } from '../lib/current-health.mjs';

const healthy = () => ({
  id: 'ordinary-story',
  pixelStability: { matched: true, attempts: 2 },
  root: { attached: true, visibleElements: 1 },
  assets: { broken: [], fonts: [] },
  requests: { httpErrors: [], requestFailures: [] },
  externalFailures: [],
  errors: [],
});
const invalidEmoji = () => ({
  ...healthy(),
  id: 'components-emoji--custom-emoji',
  story: {
    url: 'http://localhost:5175/iframe.html',
    sourceValues: { code: ':shipit:' },
  },
  assets: { broken: ['http://localhost:5175/invalid'], fonts: [] },
  requests: {
    httpErrors: [
      {
        url: 'http://localhost:5175/invalid',
        status: 404,
        resourceType: 'image',
      },
    ],
    requestFailures: [],
  },
  expectedInvalidEmoji: true,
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

test('known custom emoji fallback is an exact, observed failure-path contract', () => {
  assert.doesNotThrow(() => assertCurrentHealth(invalidEmoji()));
  for (const alter of [
    (s) => {
      s.story.sourceValues.code = ':smile:';
    },
    (s) => {
      s.expectedInvalidEmoji = false;
    },
    (s) => {
      s.assets.broken = [];
    },
    (s) => s.assets.broken.push('http://localhost:5175/another-image'),
    (s) => {
      s.requests.httpErrors[0].status = 500;
    },
    (s) => {
      s.requests.httpErrors[0].resourceType = 'script';
    },
    (s) => {
      s.requests.httpErrors[0].url = 'http://other.example/invalid';
    },
    (s) => s.requests.httpErrors.push(s.requests.httpErrors[0]),
    (s) => s.requests.requestFailures.push({ error: 'aborted' }),
    (s) => s.assets.fonts.push('download failed'),
  ]) {
    const state = invalidEmoji();
    alter(state);
    assert.throws(() => assertCurrentHealth(state));
  }
  assert.ok(
    invalidEmojiConsole.test(
      'Failed to load resource: the server responded with a status of 404 (Not Found)',
    ),
  );
  for (const message of [
    'TypeError: bad',
    'Failed to load resource: the server responded with a status of 500 (Internal Server Error)',
    'prefix Failed to load resource: the server responded with a status of 404 (Not Found)',
  ])
    assert.ok(!invalidEmojiConsole.test(message));
});
