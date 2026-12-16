import { mount, flushPromises } from '@vue/test-utils';
import { h, ref } from 'vue';
import { createRouter, createMemoryHistory } from 'vue-router';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';

const VIEWS = ['all', 'company', 'shared'];

const baseProps = { ariaLabel: 'Contacts', navigation: true, selected: 'company' };

let mockProps = {};
let mockSlots = {};
let mockTabProps = {};

// Each tab links to its own route; /company/:id is under "company".
const tabs = () => VIEWS.map(id => h(DtTab, { key: id, id, to: `/${id}`, ...mockTabProps[id] }, () => id));

// jsdom has no layout: give each tab a box at its index × 100, so the indicator has a distance to travel.
const stubTabRects = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
  const n = VIEWS.indexOf(this.id.replace('dt-tab-', '')) + 1;
  return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 };
});

describe('DtTabGroup navigation mode Tests', () => {
  let wrapper;
  let router;
  let warnSpy;
  let animate;

  const updateWrapper = async () => {
    router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
    });
    await router.push('/company/42');
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs, ...mockSlots },
      global: { plugins: [router] },
    });
    await flushPromises();
  };

  const nav = () => wrapper.find('[data-qa="dt-tab-group"]');
  const list = () => nav().element.firstElementChild;
  const tabEl = id => wrapper.find(`#dt-tab-${id}`);
  const currentIds = () => wrapper.findAll('[data-qa="dt-tab"]')
    .filter(tab => tab.attributes('aria-current') === 'page')
    .map(tab => tab.attributes('id'));
  const tabStops = () => wrapper.findAll('[data-qa="dt-tab"]')
    .filter(tab => tab.attributes('tabindex') === '0')
    .map(tab => tab.attributes('id'));
  const keydown = async (el, key) => {
    const event = new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    await flushPromises();
    return event;
  };

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // jsdom has no animate: the indicator tests stub it.
    delete HTMLElement.prototype.animate;
    mockProps = {};
    mockSlots = {};
    mockTabProps = {};
  });

  describe('Presentation Tests', () => {
    it('renders a nav landmark named by aria-label, around a list with no tablist role', async () => {
      await updateWrapper();

      expect([nav().element.tagName, nav().attributes('aria-label')]).toEqual(['NAV', 'Contacts']);
      expect(['role', 'aria-label', 'aria-orientation'].map(name => list().getAttribute(name))).toEqual([null, null, null]);
    });

    it('renders each tab as a link with no tab role, selection or panel reference', async () => {
      await updateWrapper();

      const tab = tabEl('all');
      expect([tab.element.tagName, tab.attributes('href')]).toEqual(['A', '/all']);
      expect(['role', 'aria-selected', 'aria-controls'].map(name => tab.attributes(name))).toEqual([undefined, undefined, undefined]);
      expect(wrapper.find('[aria-controls]').exists()).toBe(false);
    });

    // The router would mark only an exact match: "company" on /company/42 would get nothing, and a tab linking to the
    // current route would be marked though it isn't selected.
    it('marks only the selected tab as the current page, in place of the router\'s exact match', async () => {
      mockTabProps = { shared: { to: '/company/42' } };
      await updateWrapper();

      expect(currentIds()).toEqual(['dt-tab-company']);
    });

    it('lets a tab\'s own aria-current win', async () => {
      mockTabProps = { company: { 'aria-current': 'location' } };
      await updateWrapper();

      expect(tabEl('company').attributes('aria-current')).toBe('location');
    });

    it('needs no panelId, with no warning', async () => {
      await updateWrapper();

      expect(warnSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['a tab with neither to nor href', () => { mockTabProps = { all: { to: undefined } }; }, 'navigation tabs should be links'],
      ['panels in the default slot', () => { mockSlots = { default: () => h('div', 'panel') }; }, 'renders no panels'],
    ])('warns once in development for %s, and nothing else', async (_, setup, message) => {
      setup();
      await updateWrapper();

      expect(warnSpy.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining(message)]);
    });
  });

  describe('Interactivity Tests', () => {
    it('makes the tab the selected prop names the current one', async () => {
      await updateWrapper();

      await wrapper.setProps({ selected: 'shared' });

      expect(currentIds()).toEqual(['dt-tab-shared']);
    });

    it('marks a tab current from its own selected prop', async () => {
      mockProps = { selected: undefined };
      mockTabProps = { shared: { selected: true } };
      await updateWrapper();

      expect(currentIds()).toEqual(['dt-tab-shared']);
    });

    // The route is the source of truth: the consumer sets selected from it.
    // Focused first, as a click focuses a link in the browser (jsdom's click doesn't).
    it('follows the link on a click without changing the selection or emitting', async () => {
      await updateWrapper();
      tabEl('shared').element.focus();

      await tabEl('shared').trigger('click');
      await flushPromises();

      expect([router.currentRoute.value.path, currentIds(), wrapper.emitted('change'), wrapper.emitted('before-change')])
        .toEqual(['/shared', ['dt-tab-company'], undefined, undefined]);
    });

    // A tab is disabled by its prop or, as the group reads it everywhere, its aria-disabled attribute.
    it.each([
      ['disabled', { disabled: true }],
      ['aria-disabled', { 'aria-disabled': 'true' }],
    ])('keeps a tab disabled with %s from navigating', async (_, disabled) => {
      mockTabProps = { shared: disabled };
      await updateWrapper();

      await tabEl('shared').trigger('click');
      await flushPromises();

      // With no href, the anchor states its link role itself.
      expect([tabEl('shared').attributes('href'), tabEl('shared').attributes('role'), router.currentRoute.value.path])
        .toEqual([undefined, 'link', '/company/42']);
    });
  });

  describe('Accessibility Tests', () => {
    it('has one tab stop, on the current tab', async () => {
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-company']);
    });

    // A route no tab stands for (a detail page, a 404): the strip is still reachable.
    it.each([undefined, 'scroll'])('has one tab stop, on the first tab, when no tab is current (overflow %s)', async overflow => {
      mockProps = { selected: 'elsewhere', overflow };
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-all']);
    });

    it('skips a disabled first tab for the tab stop when no tab is current', async () => {
      mockProps = { selected: 'elsewhere' };
      mockTabProps = { all: { disabled: true } };
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-company']);
    });

    // A wrapper in the tabs slot can rename or disable a tab without the group re-rendering: the Tab stop follows.
    it.each([
      ['renamed so none is current', { id: 'company-2' }, ['dt-tab-all']],
      ['disabled while first', { disabled: true }, ['dt-tab-company']],
    ])('keeps one tab stop when a tab is %s without the group re-rendering', async (_, change, stops) => {
      const changed = ref(false);
      const target = change.id ? 'company' : 'all';
      mockProps = { selected: change.id ? 'company' : 'elsewhere' };
      mockSlots = {
        tabs: { render: () => h('div', VIEWS.map(id => h(DtTab, { key: id, id, to: `/${id}`, ...(changed.value && id === target ? change : {}) }, () => id))) },
      };
      await updateWrapper();

      changed.value = true;
      await flushPromises();

      expect(tabStops()).toEqual(stops);
    });

    // Turned off at runtime, the group is tabs again, with the Tab stops tabs have: none when no panel is selected.
    it.each([
      ['company-panel', ['dt-tab-company']],
      ['elsewhere', []],
    ])('has the tab stops of tabs after navigation is turned off (selected %s)', async (selected, stops) => {
      mockProps = { selected: 'elsewhere' };
      mockTabProps = Object.fromEntries(VIEWS.map(id => [id, { panelId: `${id}-panel` }]));
      await updateWrapper();

      await wrapper.setProps({ navigation: false, selected });
      await flushPromises();

      expect(tabStops()).toEqual(stops);
    });

    it.each(['manual', 'auto'])('moves focus with the arrow keys, selecting nothing, in %s activation mode', async activationMode => {
      mockProps = { activationMode };
      await updateWrapper();
      tabEl('company').element.focus();

      await keydown(document.activeElement, 'ArrowRight');

      expect([document.activeElement.id, currentIds(), wrapper.emitted('change')])
        .toEqual(['dt-tab-shared', ['dt-tab-company'], undefined]);
    });

    // The route changes while another link has focus: the next arrow starts from the focused link.
    it('moves on from the focused link after an outside route change', async () => {
      await updateWrapper();
      tabEl('company').element.focus();
      await keydown(document.activeElement, 'ArrowLeft');

      await wrapper.setProps({ selected: 'shared' });
      await keydown(document.activeElement, 'ArrowRight');

      expect(document.activeElement.id).toBe('dt-tab-company');
    });

    it('moves focus to the first and last tabs with Home and End', async () => {
      await updateWrapper();
      tabEl('company').element.focus();

      await keydown(document.activeElement, 'Home');
      const afterHome = document.activeElement.id;
      await keydown(document.activeElement, 'End');

      expect([afterHome, document.activeElement.id]).toEqual(['dt-tab-all', 'dt-tab-shared']);
    });

    // The browser turns an Enter the group leaves alone into the link's click.
    it('leaves Enter to the link, and follows the link on Space', async () => {
      await updateWrapper();
      tabEl('shared').element.focus();

      const enter = await keydown(document.activeElement, 'Enter');
      const routeAfterEnter = router.currentRoute.value.path;
      await keydown(document.activeElement, ' ');

      expect([enter.defaultPrevented, routeAfterEnter, router.currentRoute.value.path]).toEqual([false, '/company/42', '/shared']);
    });
  });

  describe('Indicator Tests', () => {
    beforeEach(() => {
      stubTabRects();
      animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
    });

    const slides = () => animate.mock.calls.map(([frames]) => frames[0].translate).filter(Boolean);

    // A client-side route change: the group stays mounted, and the indicator slides from company (200) to shared (300).
    it('slides to the new current tab when selected changes', async () => {
      await updateWrapper();

      await wrapper.setProps({ selected: 'shared' });
      await flushPromises();

      expect(slides()).toEqual(['-100px 0']);
    });

    it('doesn\'t slide when the user prefers reduced motion', async () => {
      vi.stubGlobal('matchMedia', query => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
      await updateWrapper();

      await wrapper.setProps({ selected: 'shared' });
      await flushPromises();

      expect(animate).not.toHaveBeenCalled();
    });
  });
});
