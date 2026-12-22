import test from 'node:test';
import assert from 'node:assert/strict';
import { readCaptureBatch } from '../lib/capture-batches.mjs';
import { revealCaptureIfHidden } from '../lib/capture-readiness.ts';

const banner = () => readCaptureBatch('core-components').find((c) => c.id === 'components-banner--default');

function fixture(capture, initiallyVisible, clickError) {
  const state = { visible: initiallyVisible, clicks: 0, queries: 0 };
  const page = {
    locator(selector) {
      assert.equal(selector, capture.visible);
      return { first: () => ({ isVisible: async () => state.visible }) };
    },
    getByRole(role, options) {
      state.queries++;
      assert.equal(role, 'button');
      assert.deepEqual(options, { name: 'Click to show!', exact: true });
      return { click: async () => {
        state.clicks++;
        if (clickError) throw clickError;
        state.visible = true;
      } };
    },
  };
  return { page, state };
}

test('a hidden Banner is revealed through its existing button after show args have been applied', async () => {
  const capture = banner();
  assert.deepEqual(capture.args, { show: true });
  const before = structuredClone(capture);
  const f = fixture(capture, false);
  await revealCaptureIfHidden(f.page, capture);
  assert.equal(f.state.visible, true);
  assert.equal(f.state.clicks, 1);
  assert.deepEqual(capture, before);
});

test('an already visible Banner is left in place without requesting its hidden show button', async () => {
  const capture = banner();
  const f = fixture(capture, true);
  await revealCaptureIfHidden(f.page, capture);
  assert.equal(f.state.queries, 0);
  assert.equal(f.state.clicks, 0);
  assert.equal(f.state.visible, true);
});

test('a missing or unclickable show button still fails readiness instead of hiding the error', async () => {
  const capture = banner();
  const failure = new Error('show button is unavailable');
  const f = fixture(capture, false, failure);
  await assert.rejects(revealCaptureIfHidden(f.page, capture), (error) => error === failure);
  assert.equal(f.state.visible, false);
});

test('a visibility probe error is propagated before any reveal action', async () => {
  const capture = banner();
  const failure = new Error('page closed');
  const page = {
    locator: () => ({ first: () => ({ isVisible: async () => { throw failure; } }) }),
    getByRole: () => assert.fail('must not click after a failed probe'),
  };
  await assert.rejects(revealCaptureIfHidden(page, capture), (error) => error === failure);
});

test('only the seven pending Banner entries opt in; all existing pilot/subset and other candidate entries avoid page calls', async () => {
  const candidates = readCaptureBatch('core-components');
  const optedIn = candidates.filter((capture) => capture.revealButton);
  assert.equal(optedIn.length, 7);
  assert.ok(optedIn.every((capture) => capture.id.startsWith('components-banner--') && capture.args.show === true));
  assert.ok(optedIn.every((capture) => capture.revealButton === 'Click to show!'));
  const untouched = ['pilot', 'avatar-group', 'badge'].flatMap((batch) => readCaptureBatch(batch));
  untouched.push(...candidates.filter((capture) => !capture.id.startsWith('components-banner--')));
  const page = new Proxy({}, { get: () => assert.fail('unconfigured capture must not access the page') });
  for (const capture of untouched) {
    assert.equal(capture.revealButton, undefined);
    await revealCaptureIfHidden(page, capture);
  }
});
