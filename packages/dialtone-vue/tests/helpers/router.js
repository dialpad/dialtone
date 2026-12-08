/*
 * Test helpers for components that navigate with a real Vue Router memory router.
 */
import { flushPromises } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';

const RouteView = { render: () => null };

export function createTestRouter (options = {}) {
  return createRouter({
    ...options,
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: RouteView },
      { path: '/a', component: RouteView },
      { path: '/c', component: RouteView },
      { path: '/b/:id', name: 'b', component: RouteView },
      { path: '/settings', component: RouteView, children: [{ path: 'team', component: RouteView }] },
    ],
  });
}

// History is `/` then `path`, so `back()` shows whether a click pushed or replaced.
export async function createStartedRouter (path = '/c') {
  const router = createTestRouter();
  router.push('/');
  await router.isReady();
  await router.push(path);
  return router;
}

export async function goBack (router) {
  router.back();
  // Memory history notifies the router on a timer.
  await new Promise(resolve => setTimeout(resolve));
  await flushPromises();
}

// Vue ignores an event that isn't newer than the listener handling it, so a click in the
// same millisecond as the mount can skip the link's bubble listeners. Start on a later one.
async function waitForNextMillisecond () {
  const start = Date.now();
  while (Date.now() === start) {
    await new Promise(resolve => setTimeout(resolve));
  }
}

export async function dispatchMouseEvent (element, type, init = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  await waitForNextMillisecond();
  element.dispatchEvent(event);
  await flushPromises();
  return event;
}

export function dispatchClick (element, init = {}) {
  return dispatchMouseEvent(element, 'click', init);
}
