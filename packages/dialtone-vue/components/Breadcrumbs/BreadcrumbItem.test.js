import { flushPromises, mount } from '@vue/test-utils';
import { withModifiers } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import DtBreadcrumbItem from './BreadcrumbItem.vue';
import { BREADCRUMB_ITEM_SELECTED_MODIFIER } from './BreadcrumbsConstants';

const RouteView = { render: () => null };

const createTestRouter = () => createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: RouteView },
    { path: '/a', component: RouteView },
    { path: '/c', component: RouteView },
    { path: '/b/:id', name: 'b', component: RouteView },
    { path: '/settings', component: RouteView, children: [{ path: 'team', component: RouteView }] },
  ],
});

// History is `/` then `path`, so `back()` shows whether a click pushed or replaced.
const createStartedRouter = async (path = '/c') => {
  const router = createTestRouter();
  router.push('/');
  await router.isReady();
  await router.push(path);
  return router;
};

// Vue ignores an event that isn't newer than the listener handling it, so a click in the
// same millisecond as the mount can skip the link's bubble listeners. Start on a later one.
const waitForNextMillisecond = async () => {
  const start = Date.now();
  while (Date.now() === start) {
    await new Promise(resolve => setTimeout(resolve));
  }
};

const goBack = async (router) => {
  router.back();
  // Memory history notifies the router on a timer.
  await new Promise(resolve => setTimeout(resolve));
  await flushPromises();
};

const baseProps = {
  label: 'Section',
};
const baseSlots = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};
let mockGlobal = {};

describe('DtBreadcrumbItem Tests', () => {
  let wrapper;
  let item;
  let link;

  const updateWrapper = () => {
    wrapper = mount(DtBreadcrumbItem, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...mockAttrs },
      slots: { ...baseSlots, ...mockSlots },
      global: { ...mockGlobal },
    });

    item = wrapper.find('[data-qa="dt-breadcrumb-item"]');
    link = wrapper.find('[data-qa="breadcrumb-item"]');
  };

  const mountWithRouter = async (path) => {
    const router = await createStartedRouter(path);
    mockGlobal = { plugins: [router] };
    updateWrapper();
    return router;
  };

  // Clicks the link; `init` sets modifier keys or the button.
  const clickLink = async (init = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    await waitForNextMillisecond();
    link.element.dispatchEvent(event);
    await flushPromises();
    return event;
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    it('should render the breadcrumbItem', () => {
      expect(wrapper.exists()).toBeTruthy();
    });

    describe('When a default slot is provided to breadcrumb item', () => {
      it('should render default slot label', () => {
        mockSlots = { default: 'Slotted section' };

        updateWrapper();

        expect(wrapper.text()).toBe('Slotted section');
      });
    });

    describe('When a label is provided to breadcrumb item', () => {
      it('should render label', () => {
        expect(wrapper.text()).toBe('Section');
      });
    });

    it('should apply d-breadcrumbs__link class to the link element', () => {
      expect(link.classes()).toContain('d-breadcrumbs__link');
    });

    describe('When an href is provided', () => {
      it('should render an anchor with that href', () => {
        mockAttrs = { href: '#section' };

        updateWrapper();

        expect(link.element.tagName).toBe('A');
        expect(link.attributes('href')).toBe('#section');
      });
    });

    describe.each(['', null])('When href is %j', (href) => {
      it('should render the placeholder href', () => {
        mockAttrs = { href };

        updateWrapper();

        expect(link.attributes('href')).toBe('javascript:void(0)');
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When selected with an href', () => {
      it('should mark the item selected and the link as the current location', () => {
        mockProps = { selected: true };
        mockAttrs = { href: '#section' };

        updateWrapper();

        expect(item.classes()).toContain(BREADCRUMB_ITEM_SELECTED_MODIFIER);
        expect(link.attributes('aria-current')).toBe('location');
      });
    });

    describe('When the `to` destination is the current route', () => {
      it('should keep aria-current="location" when selected', async () => {
        mockProps = { selected: true };
        mockAttrs = { to: '/c' };

        await mountWithRouter('/c');

        expect(link.attributes('href')).toBe('/c');
        expect(link.attributes('aria-current')).toBe('location');
      });

      it('should not set aria-current when not selected, but keep the router active classes', async () => {
        mockAttrs = { to: '/c' };

        await mountWithRouter('/c');

        expect(link.attributes('href')).toBe('/c');
        expect(link.attributes('aria-current')).toBeUndefined();
        expect(link.classes()).toEqual(expect.arrayContaining(['router-link-active', 'router-link-exact-active']));
      });
    });

    describe('When the `to` destination is a parent of the current nested route', () => {
      it('should get router-link-active but not router-link-exact-active or aria-current', async () => {
        mockAttrs = { to: '/settings' };

        await mountWithRouter('/settings/team');

        expect(link.attributes('href')).toBe('/settings');
        expect(link.classes()).toContain('router-link-active');
        expect(link.classes()).not.toContain('router-link-exact-active');
        expect(link.attributes('aria-current')).toBeUndefined();
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When `to` is a path string', () => {
      it('should resolve the href and navigate on click', async () => {
        mockAttrs = { to: '/a' };
        const router = await mountWithRouter();

        expect(link.attributes('href')).toBe('/a');
        await clickLink();

        expect(router.currentRoute.value.fullPath).toBe('/a');
      });
    });

    describe('When `to` is a route location object', () => {
      it('should resolve the href and navigate on click', async () => {
        mockAttrs = { to: { name: 'b', params: { id: '1' } } };
        const router = await mountWithRouter();

        expect(link.attributes('href')).toBe('/b/1');
        await clickLink();

        expect(router.currentRoute.value.fullPath).toBe('/b/1');
      });
    });

    describe('When both `to` and `href` are provided', () => {
      it('should use the `to` destination', async () => {
        mockAttrs = { to: '/a', href: '#section' };
        const router = await mountWithRouter();

        expect(link.attributes('href')).toBe('/a');
        await clickLink();

        expect(router.currentRoute.value.fullPath).toBe('/a');
      });
    });

    describe.each([
      ['with bare `replace`', { replace: '' }, '/'],
      ['without `replace`', {}, '/c'],
    ])('When a `to` item is clicked %s', (_, attrs, routeAfterBack) => {
      it(`should navigate, and back() should return to ${routeAfterBack}`, async () => {
        mockAttrs = { to: '/a', ...attrs };
        const router = await mountWithRouter('/c');

        await clickLink();
        expect(router.currentRoute.value.fullPath).toBe('/a');

        await goBack(router);
        expect(router.currentRoute.value.fullPath).toBe(routeAfterBack);
      });
    });

    describe('When a `to` item is clicked with a modifier, another button or a target', () => {
      let router;
      let defaultPrevented;
      // jsdom would follow the resolved href; record what the browser would see, then stop it.
      const recordAndStop = (event) => {
        defaultPrevented = event.defaultPrevented;
        event.preventDefault();
      };

      beforeEach(async () => {
        defaultPrevented = undefined;
        mockAttrs = { to: '/a' };
        router = await mountWithRouter('/c');
        item.element.addEventListener('click', recordAndStop);
      });

      it('should navigate on a plain primary click (control)', async () => {
        expect(link.attributes('href')).toBe('/a');

        await clickLink();

        expect(defaultPrevented).toBe(true);
        expect(router.currentRoute.value.fullPath).toBe('/a');
      });

      it.each([
        ['metaKey', { metaKey: true }],
        ['ctrlKey', { ctrlKey: true }],
        ['shiftKey', { shiftKey: true }],
        ['altKey', { altKey: true }],
        ['middle button', { button: 1 }],
      ])('should leave the click to the browser with %s', async (_, init) => {
        expect(link.attributes('href')).toBe('/a');

        await clickLink(init);

        expect(defaultPrevented).toBe(false);
        expect(router.currentRoute.value.fullPath).toBe('/c');
      });

      it('should leave the click to the browser when target="_blank"', async () => {
        mockAttrs = { to: '/a', target: '_blank' };
        updateWrapper();
        item.element.addEventListener('click', recordAndStop);

        expect(link.attributes('href')).toBe('/a');
        await clickLink();

        expect(defaultPrevented).toBe(false);
        expect(router.currentRoute.value.fullPath).toBe('/c');
      });
    });

    describe('When an ancestor cancels the click during capture', () => {
      it('should not navigate', async () => {
        mockAttrs = { to: '/a' };
        const router = await mountWithRouter('/c');
        item.element.addEventListener('click', event => event.preventDefault(), { capture: true });

        expect(link.attributes('href')).toBe('/a');
        await clickLink();

        expect(router.currentRoute.value.fullPath).toBe('/c');
      });
    });

    describe('When the item has @click.capture.prevent', () => {
      it('should not navigate a `to` item', async () => {
        const onClickCapture = vi.fn();
        const onClick = vi.fn();
        mockAttrs = { to: '/a', onClickCapture: withModifiers(onClickCapture, ['prevent']), onClick };
        const router = await mountWithRouter('/c');

        expect(link.attributes('href')).toBe('/a');
        await clickLink();

        expect(onClickCapture).toHaveBeenCalledTimes(1);
        // The bubble listeners ran, so the router saw the cancelled click.
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.currentRoute.value.fullPath).toBe('/c');
      });
    });

    describe('When the item has @click.prevent', () => {
      it('should still navigate a `to` item', async () => {
        const onClick = vi.fn();
        mockAttrs = { to: '/a', onClick: withModifiers(onClick, ['prevent']) };
        const router = await mountWithRouter('/c');

        await clickLink();

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.currentRoute.value.fullPath).toBe('/a');
      });

      it('should prevent the default action of an `href` item', async () => {
        const onClick = vi.fn();
        mockAttrs = { href: '#section', onClick: withModifiers(onClick, ['prevent']) };
        updateWrapper();

        const event = await clickLink();

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(true);
      });
    });

    describe('When an onClick listener is provided', () => {
      it('should call it for an `href` item', async () => {
        const onClick = vi.fn();
        mockAttrs = { href: '#section', onClick };
        updateWrapper();

        await clickLink();

        expect(onClick).toHaveBeenCalledTimes(1);
      });

      it('should call it for a `to` item', async () => {
        const onClick = vi.fn();
        mockAttrs = { to: '/a', onClick };
        await mountWithRouter('/c');

        await clickLink();

        expect(onClick).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When link attributes are provided', () => {
      it('should forward them to the link', () => {
        mockAttrs = { href: '#section', target: '_blank', rel: 'noopener', 'data-test': 'crumb' };

        updateWrapper();

        expect(link.attributes()).toEqual(expect.objectContaining({
          target: '_blank',
          rel: 'noopener',
          'data-test': 'crumb',
        }));
      });
    });

    describe('When class and style are provided', () => {
      it('should apply them to the list item, not the link', () => {
        mockAttrs = { class: 'my-crumb', style: 'color: red;' };

        updateWrapper();

        expect(item.classes()).toContain('my-crumb');
        expect(item.attributes('style')).toBe('color: red;');
        expect(link.classes()).not.toContain('my-crumb');
        expect(link.attributes('style')).toBeUndefined();
      });
    });
  });
});
