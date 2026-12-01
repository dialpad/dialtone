import { flushPromises, mount } from '@vue/test-utils';
import { h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import DtBreadcrumb from './Breadcrumbs.vue';
import DtBreadcrumbItem from './BreadcrumbItem.vue';
import { BREADCRUMB_ITEM_SELECTED_MODIFIER, BREADCRUMBS_INVERTED_MODIFIER } from './BreadcrumbsConstants';
import {
  cleanSpy,
  initializeSpy,
  itBehavesLikeDoesNotRaiseAnyVueWarnings,
  itBehavesLikeFailsCustomPropValidation,
  itBehavesLikePassesCustomPropValidation,
} from '@/tests/shared_examples/validation';

const MOCK_ROOT_CLASS = 'custom-class';

const RouteView = { render: () => null };

const createTestRouter = () => createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: RouteView },
    { path: '/a', component: RouteView },
    { path: '/c', component: RouteView },
    { path: '/b/:id', name: 'b', component: RouteView },
  ],
});

// History is `/` then `/c`, so `back()` shows whether a click pushed or replaced.
const createStartedRouter = async () => {
  const router = createTestRouter();
  router.push('/');
  await router.isReady();
  await router.push('/c');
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

const MIXED_BREADCRUMBS = [
  { to: '/a', label: 'Root' },
  { to: { name: 'b', params: { id: '1' } }, label: 'Section' },
  { href: '#current', label: 'Current Page', selected: true },
];

const baseProps = {
  inverted: false,
  breadcrumbs: [{
    href: '#',
    label: 'Root',
  },
  {
    href: '#',
    label: 'Section',
  },
  {
    href: '#',
    label: 'Section',
  },
  {
    href: '#',
    label: 'Section',
  },
  {
    href: '#',
    label: 'Current Page',
    selected: true,
  }],
};

let mockProps = {};
let mockSlots = {};
let mockGlobal = {};

describe('DtBreadcrumb Tests', () => {
  let wrapper;
  let breadcrumbs;
  let breadcrumbItems;
  let links;

  const updateWrapper = () => {
    wrapper = mount(DtBreadcrumb, {
      props: { ...baseProps, ...mockProps },
      slots: { ...mockSlots },
      global: { ...mockGlobal },
    });

    breadcrumbs = wrapper.find('[data-qa="dt-breadcrumbs"]');
    breadcrumbItems = wrapper.findAll('[data-qa="dt-breadcrumb-item"]');
    links = wrapper.findAll('[data-qa="breadcrumb-item"]');
  };

  const mountWithRouter = async () => {
    const router = await createStartedRouter();
    mockGlobal = { plugins: [router] };
    updateWrapper();
    return router;
  };

  const clickLink = async (index) => {
    await waitForNextMillisecond();
    links[index].element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await flushPromises();
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('should render the breadcrumbs', () => {
      expect(breadcrumbs.exists()).toBeTruthy();
    });

    it('should render the item breadcrumb', () => {
      expect(breadcrumbItems.length).toBeGreaterThan(0);
    });

    it('should render one link inside each list item of the nav list', () => {
      const listItems = wrapper.findAll('nav[data-qa="dt-breadcrumbs"] > ol > li[data-qa="dt-breadcrumb-item"]');

      expect(listItems.length).toBe(baseProps.breadcrumbs.length);
      listItems.forEach((listItem) => {
        expect(listItem.findAll('[data-qa="breadcrumb-item"]').length).toBe(1);
      });
    });

    describe('When the breadcrumb has default state', () => {
      it('should have correct aria-current', () => {
        const elementWithValidAria = breadcrumbItems.filter(item => {
          return item.find('[aria-current="location"]').exists();
        });

        expect(elementWithValidAria.length).toBe(1);
      });

      it('should have correct rendered items', () => {
        expect(breadcrumbItems.length).toEqual(baseProps.breadcrumbs.length);
      });

      it('should have correct sequence', () => {
        expect(breadcrumbItems.length).toEqual(baseProps.breadcrumbs.length);

        baseProps.breadcrumbs.forEach(({ label }, i) => {
          expect(breadcrumbItems.at(i).text()).toEqual(label);
        });
      });
    });

    describe('When a inverted is provided to breadcrumbs', () => {
      it('should render label', () => {
        mockProps = { inverted: true };

        updateWrapper();

        expect(breadcrumbs.classes().includes(BREADCRUMBS_INVERTED_MODIFIER)).toBe(true);
      });
    });

    describe('When a selected is provided to breadcrumbs', () => {
      it('should render label', () => {
        const elementWithValidAria = breadcrumbItems.filter(item => {
          return item.classes().includes(BREADCRUMB_ITEM_SELECTED_MODIFIER);
        });

        expect(elementWithValidAria.length).toBe(1);
      });
    });

    describe('When an href-only trail renders without a router installed', () => {
      beforeEach(() => {
        initializeSpy();
        mockProps = { breadcrumbs: [{ href: '#root', label: 'Root' }, { href: '#current', label: 'Current' }] };
        updateWrapper();
      });

      afterEach(() => {
        cleanSpy();
      });

      it('should render native anchors', () => {
        expect(links.map(link => [link.element.tagName, link.attributes('href')])).toEqual([
          ['A', '#root'],
          ['A', '#current'],
        ]);
      });

      itBehavesLikeDoesNotRaiseAnyVueWarnings();
    });

    describe('When the breadcrumbs array mixes `to` and `href` entries', () => {
      it('should resolve each href in order', async () => {
        mockProps = { breadcrumbs: MIXED_BREADCRUMBS };

        await mountWithRouter();

        expect(links.map(link => link.attributes('href'))).toEqual(['/a', '/b/1', '#current']);
      });
    });

    describe('When slotted items mix `to` and `href`', () => {
      it('should resolve each href in order', async () => {
        mockProps = { breadcrumbs: [] };
        mockSlots = { default: () => MIXED_BREADCRUMBS.map(crumb => h(DtBreadcrumbItem, crumb)) };

        await mountWithRouter();

        expect(links.map(link => link.attributes('href'))).toEqual(['/a', '/b/1', '#current']);
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When a new aria-label is provided', () => {
      it('should update aria-label value', () => {
        mockProps = { ariaLabel: 'newAria' };

        updateWrapper();

        expect(breadcrumbs.attributes('aria-label')).toBe('newAria');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe.each([
      ['with `replace: true`', { replace: true }, '/'],
      ['without `replace`', {}, '/c'],
    ])('When a `to` entry is clicked %s', (_, entry, routeAfterBack) => {
      it(`should navigate, and back() should return to ${routeAfterBack}`, async () => {
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A', ...entry }] };
        const router = await mountWithRouter();

        await clickLink(0);
        expect(router.currentRoute.value.fullPath).toBe('/a');

        await goBack(router);
        expect(router.currentRoute.value.fullPath).toBe(routeAfterBack);
      });
    });

    describe('When an entry has onClick and an onClickCapture that prevents default', () => {
      it('should call both listeners and not navigate', async () => {
        const onClick = vi.fn();
        const onClickCapture = vi.fn(event => event.preventDefault());
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A', onClick, onClickCapture }] };
        const router = await mountWithRouter();

        expect(links[0].attributes('href')).toBe('/a');
        await clickLink(0);

        expect(onClickCapture).toHaveBeenCalledTimes(1);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.currentRoute.value.fullPath).toBe('/c');
      });
    });
  });

  describe('Validation Tests', () => {
    describe('When the breadcrumbs array has router-only entries', () => {
      beforeEach(async () => {
        initializeSpy();
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A' }, { to: { name: 'b', params: { id: '1' } }, label: 'B' }] };
        await mountWithRouter();
      });

      afterEach(() => {
        cleanSpy();
      });

      itBehavesLikeDoesNotRaiseAnyVueWarnings();
    });

    describe('Breadcrumbs Validator', () => {
      const prop = DtBreadcrumb.props.breadcrumbs;

      describe.each([
        ['href', [{ label: 'A', href: '#a' }]],
        ['path string `to`', [{ label: 'A', to: '/a' }]],
        ['route object `to`', [{ label: 'A', to: { name: 'b' } }]],
        ['empty href', [{ label: 'A', href: '' }]],
        ['null href', [{ label: 'A', href: null }]],
        ['mixed trail', MIXED_BREADCRUMBS],
      ])('When the items use %s', (_, value) => {
        itBehavesLikePassesCustomPropValidation(prop, value);
      });

      describe.each([
        ['no label', [{ href: '#a' }]],
        ['no destination', [{ label: 'A' }]],
        ['empty `to`', [{ label: 'A', to: '' }]],
        ['null `to`', [{ label: 'A', to: null }]],
      ])('When an item has %s', (_, value) => {
        itBehavesLikeFailsCustomPropValidation(prop, value);
      });

      describe('When an item has an href', () => {
        it('should not read its `to`', () => {
          const crumb = { label: 'A', href: '#a' };
          const readTo = vi.fn();
          Object.defineProperty(crumb, 'to', { get: readTo, enumerable: true });

          expect(prop.validator([crumb])).toBe(true);
          expect(readTo).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When a class is provided to a breadcrumb item', () => {
      it('should include the class', () => {
        mockProps = {
          breadcrumbs: [{
            href: '#',
            label: 'Root',
            class: MOCK_ROOT_CLASS,
          }],
        };

        updateWrapper();

        expect(breadcrumbItems[0].classes().includes(MOCK_ROOT_CLASS)).toBe(true);
      });
    });
  });
});
