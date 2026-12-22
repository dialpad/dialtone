import { mount, flushPromises } from '@vue/test-utils';
import { createSSRApp, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createRouter, createMemoryHistory } from 'vue-router';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';
import DtTabOverflow from './TabOverflow.vue';
import { DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '../Dropdown';
import { DtPopover } from '../Popover';

// jsdom has no layout: this stands in for ResizeObserver, and `resize` feeds the sizes a browser would report.
class ResizeObserverStub {
  static instances = [];

  constructor (callback) {
    this.callback = callback;
    this.targets = new Set();
    ResizeObserverStub.instances.push(this);
  }

  observe (el) { this.targets.add(el); }
  unobserve (el) { this.targets.delete(el); }
  disconnect () { this.targets.clear(); }
}

const LABELS = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations',
  'Members', 'Audit log'];

const baseProps = { ariaLabel: 'Views', overflow: 'menu', selected: 'p1' };
let mockProps = {};
let mockAttrs = {};
let mockSlots = {};
let mockTabProps = {};

const tabs = () => LABELS.map((label, i) => h(DtTab, { key: i + 1, id: `${i + 1}`, panelId: `p${i + 1}`, ...mockTabProps[i + 1] }, () => label));

describe('DtTabGroup overflow="menu" Tests', () => {
  let wrapper;
  let router;
  // Aborted after each test, so a test's document listeners don't record a later test's events.
  let listeners = new AbortController();

  const updateWrapper = async (attachTo = document.body) => {
    router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] });
    wrapper = mount(DtTabGroup, {
      attachTo,
      props: { ...baseProps, ...mockProps },
      attrs: { ...mockAttrs },
      slots: { tabs, ...mockSlots },
      global: { plugins: [DtFocustrapDirective, router] },
    });
    await flushPromises();
  };

  // The group inside a shadow root, as a web component would hold it, with a button after it there.
  const mountInShadowRoot = async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const mountPoint = document.createElement('div');
    shadow.appendChild(mountPoint);
    const after = document.createElement('button');
    shadow.appendChild(after);
    wrapper = mount(DtTabGroup, {
      attachTo: mountPoint,
      props: { ...baseProps, ...mockProps },
      slots: { tabs },
      global: { plugins: [DtFocustrapDirective] },
    });
    await flushPromises();
    return { host, shadow, after };
  };

  // Every tab is 80px (or its own size), More 70px (or its own size), the gap 0.
  const resize = async (available, sizes = {}, more = 70) => {
    const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-tab-group-menu'));
    const entries = [...observer.targets].map(target => {
      const qa = target.dataset?.qa;
      if (qa === 'dt-tab-group-menu') return { target, contentBoxSize: [{ inlineSize: available, blockSize: 40 }] };
      const inlineSize = qa === 'dt-tab-group-more' ? more : (sizes[target.id.replace('dt-tab-', '')] ?? 80);
      return { target, borderBoxSize: [{ inlineSize, blockSize: 36 }] };
    });
    observer.callback(entries);
    await nextTick();
    await nextTick();
  };

  const tabEl = id => document.getElementById(`dt-tab-${id}`);
  const tabStops = () => wrapper.findAll('[data-qa="dt-tab"]')
    .filter(tab => tab.attributes('tabindex') === '0')
    .map(tab => tab.attributes('id'));
  const visibleIds = () => wrapper.findAll('[data-qa="dt-tab"]')
    .filter(tab => !tab.classes('d-tablist__item--overflow-hidden'))
    .map(tab => tab.attributes('id').replace('dt-tab-', ''));
  const trigger = () => wrapper.find('[data-qa="dt-tab-overflow"]');
  const triggerName = () => wrapper.find('[data-qa="dt-tab-overflow-name"]').text();
  const rows = () => [...document.querySelectorAll('[data-qa="dt-tab-overflow-item"]')];
  const row = id => rows().find(r => r.dataset.tabId === id);
  const openMenu = async () => {
    await trigger().trigger('click');
    await flushPromises();
  };
  const keydown = async (el, key, extra = {}) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true, ...extra }));
    await flushPromises();
  };

  beforeEach(() => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  afterEach(() => {
    // Mounted with attachTo, and the menu renders into the document.
    wrapper.unmount();
    listeners.abort();
    listeners = new AbortController();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    // jsdom has no animate: the indicator test stubs it.
    delete HTMLElement.prototype.animate;
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
    mockTabProps = {};
  });

  describe('Presentation Tests', () => {
    it('keeps the tabs that fit beside More, in written order', async () => {
      await updateWrapper();

      await resize(390);

      expect(visibleIds()).toEqual(['1', '2', '3', '4']);
    });

    it('pins the selected tab last in the row when it doesn\'t fit in order', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(390);

      expect(visibleIds()).toEqual(['1', '2', '3', '9']);
    });

    it('lays out a group whose tab renders another DtTab as its root', async () => {
      // Built on DtTab with extends, it registers too, on the same element as the DtTab it renders.
      const WrappedTab = { extends: DtTab, render: () => h(DtTab, { id: 'inner', panelId: 'p-inner' }, () => 'Inner') };
      mockSlots = { tabs: () => [h(WrappedTab, { key: 'wrapped', id: 'outer', panelId: 'p-outer' }), ...tabs()] };
      await updateWrapper();

      await resize(390);

      expect(wrapper.find('[data-qa="dt-tab-group-menu"]').classes()).not.toContain('d-tablist__head--pending');
    });

    it('leaves a tab the consumer hides out of the layout, and keeps one tab stop', async () => {
      await updateWrapper();

      await resize(390, { 3: 0 });

      expect([
        visibleIds(),
        triggerName(),
        tabStops().length,
      ]).toEqual([['1', '2', '3', '4', '5'], 'More, 5 hidden tabs', 1]);
    });

    it('shows no More beside a lone tab too long for the row', async () => {
      mockSlots = { tabs: () => [h(DtTab, { key: 1, id: '1', panelId: 'p1' }, () => 'A very long only tab')] };
      await updateWrapper();

      await resize(180, { 1: 300 });

      expect([
        wrapper.find('[data-qa="dt-tab-group-more"]').classes('d-tablist__head-more--hidden'),
        tabEl('1').classList.contains('d-tablist__item--overflow-truncated'),
      ]).toEqual([true, true]);
    });

    it('measures More afresh when the group\'s size changes', async () => {
      await updateWrapper();
      await resize(400, {}, 120);

      await wrapper.setProps({ size: 100 });
      await resize(400, {}, 50);

      expect(visibleIds()).toEqual(['1', '2', '3', '4']);
    });

    // Invariant: after a size or orientation change, no layout uses the old More reserve. While only More shows, its
    // size says nothing about the reserve, so the group measures More again as on mount.
    it('measures More afresh when the group\'s size changes while only More shows', async () => {
      await updateWrapper();
      // 80px tabs and a 125px More in 160px: the selected tab doesn't fit beside More, so More shows alone.
      await resize(160, {}, 125);
      const collapsedBefore = wrapper.find('[data-qa="dt-tab-group-menu"]').classes('d-tablist__head--collapsed');

      await wrapper.setProps({ size: 100 });
      await resize(160, {}, 50);

      // A 50px More leaves room for the selected tab beside it.
      expect([collapsedBefore, wrapper.find('[data-qa="dt-tab-group-menu"]').classes('d-tablist__head--collapsed'),
        visibleIds()]).toEqual([true, false, ['1']]);
    });

    // Same invariant: More is measured for the new reserve as More, not still showing the selected tab's label from
    // when it showed alone, which would size the reserve to that label.
    it('shows More, not the selected tab\'s label, when it\'s measured again after a size change', async () => {
      await updateWrapper();
      await resize(160, {}, 125);
      const textBefore = trigger().find('[aria-hidden="true"]').text();

      await wrapper.setProps({ size: 100 });

      expect([textBefore, trigger().find('[aria-hidden="true"]').text()]).toEqual(['Overview', 'More']);
    });

    it('names More with the hidden count, in one run', async () => {
      await updateWrapper();

      await resize(390);

      expect(triggerName()).toBe('More, 6 hidden tabs');
    });

    it('gives each visible tab its place in the whole set', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(390);

      expect(['1', '9'].map(id => [tabEl(id).getAttribute('aria-posinset'), tabEl(id).getAttribute('aria-setsize')]))
        .toEqual([['1', '10'], ['9', '10']]);
    });

    it('shows More alone, named for the selected tab, when even it doesn\'t fit', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(100);

      expect([visibleIds(), wrapper.find('[role="tablist"]').classes('d-tablist--overflow-collapsed'), triggerName()])
        .toEqual([[], true, 'Members, Views, 10 tabs']);
    });

    it('shows the selected tab\'s text on More alone', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(100);

      expect(trigger().find('[aria-hidden="true"]').text()).toBe('Members');
    });

    it('names More alone without an empty field when the group has no label', async () => {
      mockProps = { selected: 'p9', ariaLabel: '' };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Members, 10 tabs');
    });

    it('gives #overflow the hidden count, the open state and the hidden tabs', async () => {
      const overflow = vi.fn(() => h(DtTabOverflow, { 'aria-label': 'More tabs' }));
      mockSlots = { overflow };
      await updateWrapper();

      await resize(390);

      const { count, open, hiddenTabs } = overflow.mock.lastCall[0];
      expect([count, open, hiddenTabs[0]]).toEqual([6, false, { id: '5', panelId: 'p5', label: '', disabled: false }]);
    });

    it('gives each DtTabOverflow slot the icon size, the hidden count and the open state', async () => {
      const names = ['default', 'startIcon', 'endIcon', 'blockStartIcon', 'blockEndIcon', 'leading', 'trailing'];
      const slots = Object.fromEntries(names.map(name => [name, vi.fn(() => 'x')]));
      mockSlots = { overflow: () => h(DtTabOverflow, null, slots) };
      await updateWrapper();

      await resize(390);

      expect(names.map(name => slots[name].mock.lastCall?.[0]))
        .toEqual(names.map(() => ({ iconSize: '300', count: 6, open: false })));
    });

    it('renames More alone when the selected tab\'s text changes', async () => {
      const members = ref('Members');
      mockProps = { selected: 'p9' };
      mockSlots = {
        tabs: () => LABELS.map((label, i) => h(DtTab, { key: i + 1, id: `${i + 1}`, panelId: `p${i + 1}` },
          () => (i === 8 ? members.value : label))),
      };
      await updateWrapper();
      await resize(100);

      members.value = 'Members (4)';
      await flushPromises();

      expect(triggerName()).toBe('Members (4), Views, 10 tabs');
    });

    describe('A named More', () => {
      let warnSpy;

      const mountNamedMore = async (moreProps) => {
        mockSlots = { overflow: () => h(DtTabOverflow, moreProps) };
        await updateWrapper();
        await resize(390);
        return trigger();
      };

      beforeEach(() => {
        warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      });

      afterEach(() => {
        warnSpy.mockRestore();
      });

      it('takes aria-label as its whole name, in place of the hidden count', async () => {
        const more = await mountNamedMore({ 'aria-label': 'More tabs, 6 hidden' });

        expect([more.attributes('aria-label'), wrapper.find('[data-qa="dt-tab-overflow-name"]').exists()])
          .toEqual(['More tabs, 6 hidden', false]);
      });

      // One test: the deprecation warns once per page, so a second test passing the old name wouldn't see it.
      it('still takes the deprecated label with a development warning, and aria-label wins over it', async () => {
        const oldNameOnly = (await mountNamedMore({ label: 'More tabs, 6 hidden' })).attributes('aria-label');
        wrapper.unmount();
        const bothNames = (await mountNamedMore({ 'aria-label': 'More tabs', label: 'Old more' })).attributes('aria-label');

        expect([oldNameOnly, bothNames]).toEqual(['More tabs, 6 hidden', 'More tabs']);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[DtTabOverflow] label is deprecated'));
      });
    });

    it('shows a labeled More\'s text when its default slot depends on the count', async () => {
      mockSlots = {
        overflow: () => h(DtTabOverflow, { 'aria-label': 'More tabs' }, {
          default: ({ count }) => (count ? h('span', `${count} more`) : null),
        }),
      };
      await updateWrapper();

      await resize(390);

      expect(trigger().text()).toContain('6 more');
    });

    it('gives More\'s slots the icon size of the legacy default size, as for 300', async () => {
      const endIcon = vi.fn(() => 'x');
      mockProps = { size: 'default' };
      mockSlots = { overflow: () => h(DtTabOverflow, null, { endIcon }) };
      await updateWrapper();

      await resize(390);

      expect(endIcon.mock.lastCall[0].iconSize).toBe('300');
    });

    it('shows the selected tab\'s start icon on More alone, with the same name', async () => {
      mockProps = { selected: 'p9' };
      mockSlots = {
        tabs: () => LABELS.map((label, i) => h(DtTab, { key: i + 1, id: `${i + 1}`, panelId: `p${i + 1}` }, {
          default: () => label,
          startIcon: () => h('svg', { 'data-qa': `tab-icon-${i + 1}` }),
        })),
      };
      await updateWrapper();

      await resize(100);

      expect([trigger().find('[data-qa="tab-icon-9"]').exists(), triggerName()]).toEqual([true, 'Members, Views, 10 tabs']);
    });

    it('names More alone for the selected tab\'s label, without its badge', async () => {
      mockProps = { selected: 'p9' };
      mockSlots = {
        tabs: () => LABELS.map((label, i) => h(DtTab, { key: i + 1, id: `${i + 1}`, panelId: `p${i + 1}` }, {
          default: () => label,
          trailing: () => h('span', '12'),
        })),
      };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Members, Views, 10 tabs');
    });

    // As its row is: an aria-label passed through to the tab wins over its label and text.
    it('names More alone for an aria-label passed through to the selected tab', async () => {
      mockProps = { selected: 'p9' };
      mockTabProps = { 9: { 'aria-label': 'Team members' } };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Team members, Views, 10 tabs');
    });
  });

  // Without overflow: the cap alone turns More on. 2000px is room for every tab.
  describe('maxVisible', () => {
    const capped = (maxVisible, props = {}) => { mockProps = { overflow: undefined, maxVisible, ...props }; };

    it('turns More on by itself, and shows at most that many tabs', async () => {
      capped(3);
      await updateWrapper();

      await resize(2000);

      expect([visibleIds(), triggerName()]).toEqual([['1', '2', '3'], 'More, 7 hidden tabs']);
    });

    // A cleared overflow control, or a consumer's null, is no overflow.
    it('turns More on by itself with overflow null', async () => {
      capped(3, { overflow: null });
      await updateWrapper();

      await resize(2000);

      expect(visibleIds()).toEqual(['1', '2', '3']);
    });

    it.each(['wrap', 'scroll'])('ignores the cap with overflow="%s", with a warning', async overflow => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(3, { overflow });
      await updateWrapper();

      expect([
        wrapper.find('[data-qa="dt-tab-group-menu"]').exists(),
        warn.mock.calls.filter(([message]) => message.includes('maxVisible')).length,
      ]).toEqual([false, 1]);
    });

    it('counts a selected tab beyond the cap inside it, in the last place, at its place in the whole set', async () => {
      capped(3, { selected: 'p9' });
      await updateWrapper();

      await resize(2000);

      expect([visibleIds(), tabEl('9').getAttribute('aria-posinset'), tabEl('9').getAttribute('aria-setsize')])
        .toEqual([['1', '2', '9'], '9', '10']);
    });

    it('renders the tablist as before for a cap below 1, with a warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(0);
      await updateWrapper();

      expect([
        wrapper.element.firstElementChild.getAttribute('role'),
        warn.mock.calls.some(([message]) => message.includes('"maxVisible"')),
      ]).toEqual(['tablist', true]);
    });

    it('lays out again for a new cap, and renders the tablist as before once the cap is unset', async () => {
      capped(4);
      await updateWrapper();
      await resize(2000);

      await wrapper.setProps({ maxVisible: 2 });
      await flushPromises();
      const lowered = visibleIds();
      await wrapper.setProps({ maxVisible: undefined });
      await flushPromises();

      expect([lowered, wrapper.element.firstElementChild.getAttribute('role')]).toEqual([['1', '2'], 'tablist']);
    });

    it('moves focus to the next row when a wrapper removes the focused row\'s tab', async () => {
      // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
      vi.stubGlobal('CSS', { escape: value => value });
      const removed = ref(null);
      // A wrapper re-renders on its own, so the group doesn't.
      const TabList = { setup: () => () => tabs().filter(tab => tab.key !== removed.value) };
      capped(3);
      mockSlots = { tabs: () => h(TabList) };
      await updateWrapper();
      await resize(2000);
      await openMenu();
      row('4').focus();

      removed.value = 4;
      await flushPromises();

      expect(document.activeElement).toBe(row('5'));
    });

    // A capped column shows the smaller of the cap and what fits its container's set height, or the cap when the
    // container sets no height: at mount, after a cap change, after the container's height changes, and once the cap
    // is unset.
    describe('in a column', () => {
      // Every tab and More are 36px tall. The column's height is a set height, or with 'auto' as tall as the tabs and
      // More it shows; before its first layout, More takes its place in the column too, hidden. With a set height the
      // tablist shrinks to what's left of it, as the column's CSS has it.
      let height = 'auto';
      const head = () => wrapper.find('[data-qa="dt-tab-group-menu"]');
      const moreTakesPlace = () => head().classes('d-tablist__head--pending') ||
        !wrapper.find('[data-qa="dt-tab-group-more"]').classes('d-tablist__head-more--hidden');
      const tabsHeight = () => visibleIds().length * 36;
      const columnHeight = () => (height === 'auto' ? tabsHeight() + (moreTakesPlace() ? 36 : 0) : height);
      const resizeColumn = async (newHeight = height) => {
        height = newHeight;
        head().element.getBoundingClientRect = () => ({ height: columnHeight() });
        wrapper.find('[role="tablist"]').element.getBoundingClientRect = () => ({
          height: Math.min(tabsHeight(), columnHeight() - (moreTakesPlace() ? 36 : 0)),
        });
        wrapper.find('[data-qa="dt-tab-group-more"]').element.getBoundingClientRect = () => ({ height: 36 });
        const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-tab-group-menu'));
        observer.callback([...observer.targets].map(target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: columnHeight() }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] })));
        await nextTick();
        await nextTick();
      };

      // As the group's CSS has it: the hidden tabs and a hidden More are out of the flow.
      let style;
      beforeEach(() => {
        style = document.head.appendChild(document.createElement('style'));
        style.textContent = '.d-tablist__item--overflow-hidden, .d-tablist__head-more--hidden { position: absolute; }';
      });

      afterEach(() => {
        height = 'auto';
        style.remove();
      });

      // Capped at 3 the column is 144px tall (three tabs and More). Read as room, 144px would keep it at three.
      it('follows the cap alone in a column with no set height, also once the cap is raised', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      // A size change measures the column again with every tab in it: with a set height, the tablist shrinks to it.
      it('shows the smaller of the cap and what fits in a column with a set height, also after a size change', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await resizeColumn();
        const atMount = visibleIds();

        await wrapper.setProps({ size: 200 });
        await flushPromises();
        await resizeColumn();
        await resizeColumn();

        expect([atMount, visibleIds()]).toEqual([['1', '2', '3', '4'], ['1', '2', '3', '4']]);
      });

      // 144px is three tabs and More exactly, as tall as a column with no set height that shows three. A set height
      // doesn't change when the tabs do, so no new measurement comes.
      // 200px fits four tabs beside More.
      it('shows the smaller of the cap and what fits a set height as the cap is raised and lowered', async () => {
        capped(2, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await resizeColumn();
        const atTwo = visibleIds();

        await wrapper.setProps({ maxVisible: 6 });
        await flushPromises();
        const atSix = visibleIds();
        await wrapper.setProps({ maxVisible: 3 });
        await flushPromises();

        expect([atTwo, atSix, visibleIds()]).toEqual([['1', '2'], ['1', '2', '3', '4'], ['1', '2', '3']]);
      });

      it('keeps to a set height that the tabs it shows fill exactly', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();

        await resizeColumn(144);
        await flushPromises();

        expect(visibleIds()).toEqual(['1', '2', '3']);
      });

      it('shows every tab again once the cap is unset with overflow="menu" in a column with no set height', async () => {
        capped(3, { orientation: 'vertical', overflow: 'menu' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await wrapper.setProps({ maxVisible: undefined });
        await flushPromises();
        await resizeColumn();

        expect(visibleIds()).toEqual(LABELS.map((label, i) => `${i + 1}`));
      });

      // A height set or removed without changing the column's size fires no observer. `releaseHeight` stands for that:
      // the column's height changes for the page, and nothing is reported. The next layout is the earliest that knows.
      const releaseHeight = () => {
        height = 'auto';
        head().element.getBoundingClientRect = () => ({ height: columnHeight() });
      };

      // DLT-4082, equal height removed: the set height equals the column's own height (three tabs and More) and is
      // then removed. No resize reports it, so the next layout (here a new selection) has to find it.
      it('shows the cap once a set height equal to the column\'s own height is removed', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        const atSetHeight = visibleIds();

        releaseHeight();
        await wrapper.setProps({ selected: 'p2' });
        await flushPromises();

        expect([atSetHeight, visibleIds()]).toEqual([['1', '2', '3'], ['1', '2', '3', '4', '5']]);
      });

      // A maximum height of 60px clamps the column once the check shows more tabs: it reads taller than the height
      // checked, and the group re-renders (and refreshes) before the check runs. It must settle on More alone.
      const clampedResize = async () => {
        const clamped = () => Math.min(columnHeight(), 60);
        head().element.getBoundingClientRect = () => ({ height: clamped() });
        wrapper.find('[role="tablist"]').element.getBoundingClientRect = () => ({ height: tabsHeight() });
        wrapper.find('[data-qa="dt-tab-group-more"]').element.getBoundingClientRect = () => ({ height: 36 });
        const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-tab-group-menu'));
        observer.callback([...observer.targets].map(target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: clamped() }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] })));
        await nextTick();
        await nextTick();
      };

      it('settles on More alone in a column whose maximum height clamps the check\'s layout', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();

        await clampedResize();
        await clampedResize();
        await clampedResize();
        await flushPromises();

        expect(visibleIds()).toEqual([]);
      });

      // DLT-4082, More alone: only More fits the set height (36px), and the height is then removed.
      it('shows the cap once the set height is removed from a column that showed More alone', async () => {
        // As the group's CSS has it with More alone: the tablist leaves the flow, so neither a gap before More nor the
        // tablist's own edges count.
        style.textContent += '.d-tablist--overflow-collapsed { position: absolute; padding-block-start: 2px; } ' +
          '.d-tablist__head--collapsed { row-gap: 4px; }';
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(36);
        const alone = visibleIds();

        releaseHeight();
        await wrapper.setProps({ selected: 'p2' });
        await flushPromises();

        expect([alone, visibleIds()]).toEqual([[], ['1', '2', '3', '4', '5']]);
      });

      // DLT-4082, menu open at exact fit: the More menu is open at an exact-fit set height (144px) and the cap is
      // raised. The menu stays open and focus stays on its row.
      it('keeps the menu open and focus on its row when raising the cap at an exact-fit set height', async () => {
        // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        await openMenu();
        row('5').focus();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        expect([visibleIds(), rows().length > 0, document.activeElement]).toEqual([['1', '2', '3'], true, row('5')]);
      });

      // DLT-4082, the count never changes while More's menu is open: a raised cap applies once, when the menu closes.
      it('keeps the count while the menu is open in a column with no set height, and applies the raised cap on close', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([['1', '2', '3'], ['1', '2', '3', '4', '5']]);
      });

      it('keeps the count while the menu is open when the set height shrinks, and applies it on close', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await openMenu();

        await resizeColumn(144);
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([['1', '2', '3', '4'], ['1', '2', '3']]);
      });

      // A raised cap is a changed input, not growth: at 180px (four tabs and More exactly) it shows the fourth tab at
      // once with the menu closed, and so after the menu closes.
      it('shows a tab a raised cap allows at a height that fits it exactly, once the menu closes', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(180);
        await openMenu();

        await wrapper.setProps({ maxVisible: 4 });
        await flushPromises();
        await keydown(row('5'), 'Escape');

        expect(visibleIds()).toEqual(['1', '2', '3', '4']);
      });

      // With the menu in More's wrapper, focus on a row is focus on More. The height just matched the content (a set
      // height equal to it, or none), which is only presumed absent until a layout shows more: that must not let a
      // smaller reported height shrink the held count.
      it('keeps the count with focus on a row in More\'s wrapper when the height only now equals the content', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(10, { orientation: 'vertical', overflowMenuProps: { appendTo: 'parent' } });
        await updateWrapper();
        await resizeColumn(200);
        await openMenu();
        row('5').focus();

        // Four tabs and More now equal the column's height, while the observer reports a smaller one.
        head().element.getBoundingClientRect = () => ({ height: 180 });
        const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-tab-group-menu'));
        observer.callback([...observer.targets].map(target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: 108 }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] })));
        await nextTick();
        await nextTick();

        expect(visibleIds()).toEqual(['1', '2', '3', '4']);
      });

      it('keeps More alone while the menu is open when the set height grows, and applies it on close', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(36);
        await openMenu();

        await resizeColumn(200);
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([[], ['1', '2', '3', '4']]);
      });

      // The heights reported while the menu is open still count: 144px was checked, 200px replaced it, and removing
      // the height leaves the column at 144px again, which is not the height that was checked.
      it('checks the column again on close when other heights were reported while the menu was open', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        await openMenu();

        await resizeColumn(200);
        await resizeColumn('auto');
        await keydown(row('5'), 'Escape');

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      it('applies a raised cap once the menu closes by a click outside it', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();
        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        const outside = document.body.appendChild(document.createElement('button'));
        row('4').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
        await flushPromises();

        outside.remove();
        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      // Focus on a closed More stays there when a new selection repeats the column's height check: the check's
      // temporary layout shows every tab and hides More, and focus would follow the selected tab to it.
      it('keeps focus on a closed More when the selection changes at an exact-fit set height, with the cap at the tab count', async () => {
        capped(10, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        trigger().element.focus();

        await wrapper.setProps({ selected: 'p9' });
        await flushPromises();

        expect([visibleIds(), document.activeElement]).toEqual([['1', '2', '9'], trigger().element]);
      });

      // The check waits while More holds focus. Once focus leaves the group, it runs, and the height that was removed
      // in the meantime shows every tab.
      it('shows every tab once focus leaves a held More and the set height was removed', async () => {
        const outside = document.body.appendChild(document.createElement('button'));
        capped(10, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        trigger().element.focus();
        await wrapper.setProps({ selected: 'p9' });
        await flushPromises();
        const held = visibleIds();
        releaseHeight();

        // The group lays out again in a timeout after focusout, once the focus move has settled.
        outside.focus();
        await new Promise(resolve => setTimeout(resolve));
        await flushPromises();

        outside.remove();
        expect([held, visibleIds()]).toEqual([['1', '2', '9'], LABELS.map((label, i) => `${i + 1}`)]);
      });

      // DLT-4082, second removal at the same height: auto, 200, auto, 200, auto. The column's first return to auto
      // was checked, and the second has to be checked again.
      it('shows the cap after a set height is removed a second time at the same height', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn(200);
        await resizeColumn('auto');
        await resizeColumn(200);
        await resizeColumn('auto');

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });
    });
  });

  describe('Vertical', () => {
    // A column: the layout runs on block sizes. Every tab (unless given its own height) and More are 36px tall.
    const resizeColumn = async (available, heights = {}) => {
      const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-tab-group-menu'));
      observer.callback([...observer.targets].map(target => (target.dataset?.qa === 'dt-tab-group-menu'
        ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: available }] }
        : { target, borderBoxSize: [{ inlineSize: 120, blockSize: heights[target.id?.replace('dt-tab-', '')] ?? 36 }] })));
      await nextTick();
      await nextTick();
    };

    it('keeps the tabs that fit in the column, in written order, with the selected tab pinned last', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();

      await resizeColumn(200);

      expect([visibleIds(), triggerName()]).toEqual([['1', '2', '3', '9'], 'More, 6 hidden tabs']);
    });

    // Hiding a tab would otherwise narrow the column, which resizes the hidden tabs measured at its width: the observer
    // loops. The column keeps the width it has with every tab in it (120px in the stand-in measurements).
    it('keeps the column at its full width while tabs are in the menu, and fixes it with More alone', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      const head = () => wrapper.find('[data-qa="dt-tab-group-menu"]').attributes('style');

      await resizeColumn(200);
      const beside = head();
      await resizeColumn(60);

      expect([beside, head()]).toEqual(['min-inline-size: 120px;', 'min-inline-size: 120px; inline-size: 120px;']);
    });

    it('shows every tab again when the group turns into a column, until the column is measured', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(390);
      const inRow = visibleIds().length;

      await wrapper.setProps({ orientation: 'vertical' });

      expect([inRow, visibleIds().length]).toEqual([4, 10]);
    });

    // The column's sizes are heights: a row laid out from them before it's measured would hide the wrong tabs.
    it('shows every tab again when a column turns into a row, until the row is measured', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      const inColumn = visibleIds().length;

      await wrapper.setProps({ orientation: 'horizontal' });

      expect([inColumn < 10, visibleIds().length]).toEqual([true, 10]);
    });

    // A row would shorten the selected tab to fit; a column doesn't, even with room to spare beside More.
    it('shows More alone as soon as the selected tab doesn\'t fit beside it', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();

      await resizeColumn(150, { 9: 200 });

      expect([visibleIds(), triggerName()]).toEqual([[], 'Members, Views, 10 tabs']);
    });

    it('opens the column\'s menu beside More, clear of the divider', async () => {
      mockProps = { orientation: 'vertical' };
      await updateWrapper();

      expect(wrapper.findComponent({ name: 'DtPopover' }).props('offset')).toEqual([0, 13]);
    });

    // A new size remeasures the column with every tab in it, so the menu's rows go: the menu closes, and focus goes to
    // More, which is back once the column is measured.
    it('closes the menu and returns focus to More when the column\'s size changes while a row has focus', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      await openMenu();
      row('6').focus();

      await wrapper.setProps({ size: 100 });
      await flushPromises();
      // A browser drops focus from More while it's hidden for the remeasure; jsdom doesn't hide it.
      trigger().element.blur();
      await resizeColumn(200);

      expect([trigger().attributes('aria-expanded'), document.activeElement === trigger().element]).toEqual(['false', true]);
    });

    it('leaves focus where the user moved it before the column is measured again', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      await openMenu();
      row('6').focus();
      const elsewhere = document.body.appendChild(document.createElement('input'));

      await wrapper.setProps({ size: 100 });
      await flushPromises();
      elsewhere.focus();
      await resizeColumn(200);

      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('roves Up and Down over the tabs in the column only', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      tabEl('3').focus();

      await wrapper.find('[role="tablist"]').trigger('keydown.down');

      expect(document.activeElement.id).toBe('dt-tab-9');
    });

    it('moves Down from the last tab in the column to More, and Up on More back to it with the menu closed', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      tabEl('9').focus();

      await wrapper.find('[role="tablist"]').trigger('keydown.down');
      const onMore = document.activeElement === trigger().element;
      await keydown(trigger().element, 'ArrowUp');

      expect([onMore, document.activeElement.id, trigger().attributes('aria-expanded')]).toEqual([true, 'dt-tab-9', 'false']);
    });

    it('moves Up from the first tab in the column to More', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      tabEl('1').focus();

      await wrapper.find('[role="tablist"]').trigger('keydown.up');

      expect(document.activeElement).toBe(trigger().element);
    });

    it('still opens the column\'s menu with Down on More', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      trigger().element.focus();

      await keydown(trigger().element, 'ArrowDown');

      expect(trigger().attributes('aria-expanded')).toBe('true');
    });
  });

  describe('Menu rows', () => {
    it('renders #overflowItem as a row\'s content, without mounting the tab\'s own slot again', async () => {
      mockSlots = {
        tabs: () => [...tabs().slice(0, 5), h(DtTab, { key: 6, id: '6', panelId: 'p6' }, () => h('b', { 'data-qa': 'tab-6-label' }, 'Billing'))],
        overflowItem: ({ tab }) => `Row ${tab.id}`,
      };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').textContent.trim(), document.querySelectorAll('[data-qa="tab-6-label"]').length]).toEqual(['Row 6', 1]);
    });

    // DtButton's order: leading, then the start icon; the end icon, then trailing.
    it('puts a tab\'s slots in a row in DtButton\'s order', async () => {
      mockSlots = {
        tabs: () => [...tabs().slice(0, 5), h(DtTab, { key: 6, id: '6', panelId: 'p6', rel: 'noopener', href: '#billing' }, {
          default: () => 'Billing',
          leading: () => h('i', { 'data-qa': 'fixture-leading' }),
          icon: () => h('i', { 'data-qa': 'fixture-icon' }),
          endIcon: () => h('i', { 'data-qa': 'fixture-end' }),
          trailing: () => h('i', { 'data-qa': 'fixture-trailing' }),
        })],
      };
      await updateWrapper();
      await resize(390);

      await openMenu();

      const slots = [...row('6').querySelectorAll('[data-qa^="fixture-"]')].map(el => el.dataset.qa);
      expect([slots, row('6').getAttribute('rel')])
        .toEqual([['fixture-leading', 'fixture-icon', 'fixture-end', 'fixture-trailing'], 'noopener']);
    });

    it('updates a tab\'s place in the set when a reorder keeps the same row and menu', async () => {
      const order = ref(['1', '2', '3', '4']);
      mockProps = { selected: 'p4' };
      mockSlots = { tabs: () => order.value.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`)) };
      await updateWrapper();
      await resize(240);

      order.value = ['1', '2', '4', '3'];
      await flushPromises();

      expect([visibleIds(), tabEl('4').getAttribute('aria-posinset')]).toEqual([['1', '4'], '3']);
    });

    it('gives #overflow the total count and every tab before the first measurement, so More is sized at its widest', async () => {
      const overflow = vi.fn(() => h(DtTabOverflow));
      mockSlots = { overflow };
      await updateWrapper();

      const { count, hiddenTabs } = overflow.mock.lastCall[0];
      expect([count, hiddenTabs.length]).toEqual([10, 10]);
    });

    it('updates the places in the set when a component inside the tabs slot reorders its tabs', async () => {
      const order = ref(['1', '2', '3', '4']);
      const Wrapper = { render: () => order.value.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`)) };
      mockProps = { selected: 'p4' };
      mockSlots = { tabs: () => h(Wrapper) };
      await updateWrapper();
      await resize(800);

      order.value = ['4', '1', '2', '3'];
      await flushPromises();

      expect(tabEl('4').getAttribute('aria-posinset')).toBe('1');
    });

    // Same invariant, renamed by a component inside the tabs slot, which updates without the group.
    it('moves a hidden tab renamed by a component inside the tabs slot into the menu under its new id', async () => {
      const ids = ref(LABELS.map((_, i) => `${i + 1}`));
      // Keyed by place: a rename changes the id of the mounted tab.
      const Wrapper = { render: () => ids.value.map((id, i) => h(DtTab, { key: i, id, panelId: `p${i + 1}` }, () => LABELS[i])) };
      mockSlots = { tabs: () => h(Wrapper) };
      await updateWrapper();
      await resize(390);

      ids.value = ids.value.map(id => (id === '6' ? '66' : id));
      await flushPromises();
      const inRow = visibleIds().includes('66');
      await openMenu();

      expect([inRow, row('66') !== undefined, row('6') === undefined]).toEqual([false, true, true]);
    });

    // Invariant: a tab keeps its measured size when its id changes under the same element, and two mounted tabs that
    // swap ids each keep their own. Nothing resizes, so no new measurement comes.
    it('keeps each tab\'s measured size when two mounted tabs swap ids', async () => {
      const ids = ref(['a', 'b', 'c', 'd']);
      mockProps = { selected: 'pc' };
      // Keyed by place: a swap renames the two mounted tabs instead of moving them.
      mockSlots = { tabs: () => ids.value.map((id, i) => h(DtTab, { key: i, id, panelId: `p${id}` }, () => `Tab ${id}`)) };
      await updateWrapper();
      // a 80, b 200, c 80, d 80: 440px of tabs in 350px, so More shows.
      await resize(350, { b: 200 });

      ids.value = ['b', 'a', 'c', 'd'];
      await flushPromises();

      // b (now the first element) is 80px and a is 200px: still 440px, so More still shows, and a is in the menu.
      expect([visibleIds(), wrapper.find('[data-qa="dt-tab-group-more"]').classes('d-tablist__head-more--hidden')])
        .toEqual([['b', 'c'], false]);
    });

    it('acts for the tab mounted now when tabs are re-created under the same ids', async () => {
      const version = ref(1);
      const clicks = [];
      mockSlots = {
        tabs: () => LABELS.map((label, i) => h(DtTab, {
          key: `${version.value}-${i + 1}`,
          id: `${i + 1}`,
          panelId: `p${i + 1}`,
          onClick: () => clicks.push(`v${version.value}-${i + 1}`),
        }, () => label)),
      };
      await updateWrapper();
      await resize(390);
      version.value = 2;
      await flushPromises();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();

      expect([clicks, document.activeElement]).toEqual([['v2-6'], document.getElementById('dt-tab-6')]);
    });

    it('settles, and acts for the tab mounted now, when the parent re-creates the tabs on each render', async () => {
      const errors = [];
      vi.spyOn(console, 'error').mockImplementation(error => errors.push(String(error)));
      vi.spyOn(console, 'warn').mockImplementation(warning => errors.push(String(warning)));
      // A new component definition on each call, as a renderer that compiles its template per render does: the tabs
      // remount whenever the group renders.
      mockSlots = { tabs: () => h({ render: tabs }) };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const shown = rows().map(r => r.dataset.tabId);

      row('6').click();
      await flushPromises();

      expect([errors, shown, document.activeElement])
        .toEqual([[], ['5', '6', '7', '8', '9', '10'], document.getElementById('dt-tab-6')]);
    });
  });

  // DLT-4064: with every tab in More, the menu opens on the selected row.
  describe('Opening on the selected row', () => {
    let scrolled;
    let blocks;

    beforeEach(() => {
      scrolled = [];
      blocks = [];
      // jsdom has no CSS.escape, which finds a row by its id (the ids here have nothing to escape).
      vi.stubGlobal('CSS', { escape: id => id });
      // jsdom has no scrollIntoView: it records which row the menu asked to bring into view, and how.
      HTMLElement.prototype.scrollIntoView = function (options) {
        scrolled.push(this.dataset.tabId);
        blocks.push(options?.block);
      };
    });

    afterEach(() => {
      delete HTMLElement.prototype.scrollIntoView;
    });

    // jsdom never runs DtPopover's show transition: this is the end of it, so DtPopover focuses its initial element
    // and reports `opened` through DtDropdown, as in a browser.
    const settle = async () => {
      wrapper.findComponent(DtPopover).findComponent({ ref: 'content' }).vm.$emit('after-enter');
      await flushPromises();
    };

    const openCollapsed = async (props = { selected: 'p9' }) => {
      mockProps = props;
      await updateWrapper();
      await resize(100);
    };

    it('focuses and scrolls to the selected row when a click opens the menu', async () => {
      await openCollapsed();

      await openMenu();
      await settle();

      expect([document.activeElement, scrolled.at(-1)]).toEqual([row('9'), '9']);
    });

    it('forgets an Up that an inert group refused', async () => {
      await openCollapsed();
      trigger().element.focus();
      // Inert in the same task as the key, before the menu opens.
      const refused = keydown(trigger().element, 'ArrowUp');
      wrapper.element.setAttribute('inert', '');
      await refused;
      wrapper.element.removeAttribute('inert');

      await openMenu();
      await settle();

      expect(document.activeElement).toBe(row('9'));
    });

    it('scrolls to the selected row as the menu shows, before DtPopover reports it opened', async () => {
      await openCollapsed();

      await openMenu();
      await flushPromises();

      // No `opened` yet: the row is already in view when the first frame paints, not a fifth of a second later.
      expect(scrolled).toEqual(['9']);
    });

    it('aligns the selected row to the nearest edge', async () => {
      await openCollapsed();

      await openMenu();
      await settle();

      // jsdom doesn't scroll, so this pins the alignment asked for. Centering can scroll ancestor containers, including
      // the page; the Storybook play checks the page's real scroll offset.
      expect(new Set(blocks)).toEqual(new Set(['nearest']));
    });

    // DLT-4191 race 1. The first row is also where a key opens DtDropdown, so a pointer on it can't be told apart
    // from the key's own highlight by comparing rows; any row the pointer reaches during the enter transition wins.
    it.each([
      ['a click', 0],
      ['a click', 4],
      ['Down', 0],
      ['Down', 4],
    ])('leaves the row the pointer reached while %s opens the menu (row index %i) alone', async (opening, index) => {
      await openCollapsed();
      if (opening === 'Down') {
        trigger().element.focus();
        await keydown(trigger().element, 'ArrowDown');
      } else {
        await openMenu();
      }
      rows()[index].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      // The transition lasts long enough for the menu to render the person's move.
      await flushPromises();
      await settle();

      expect(document.activeElement).toBe(rows()[index]);
    });

    // DLT-4191 race 2: closing and opening again before the leave transition ends must not keep the last open's
    // highlight, which looked like the person's own choice.
    it('opens on the selected row again after a row was chosen, the menu closed and More clicked during the close', async () => {
      await openCollapsed();
      await openMenu();
      await settle();
      await keydown(row('9'), 'ArrowUp');
      // The person's own choice, which the next open must not mistake for a start.
      expect(document.activeElement).toBe(row('8'));
      await keydown(row('8'), 'Escape');

      await openMenu();
      await settle();

      expect(document.activeElement).toBe(row('9'));
    });

    it('focuses and scrolls to the selected row when Down opens the menu', async () => {
      await openCollapsed();
      trigger().element.focus();

      await keydown(trigger().element, 'ArrowDown');
      await settle();

      expect([document.activeElement, scrolled.at(-1)]).toEqual([row('9'), '9']);
    });

    it('still opens on the last row with Up', async () => {
      await openCollapsed();
      trigger().element.focus();

      await keydown(trigger().element, 'ArrowUp');
      await settle();

      expect(document.activeElement).toBe(row('10'));
    });

    it('opens on the selected link row in a navigation group', async () => {
      // In navigation mode, selected names a tab by its id and every tab links to its own route.
      mockTabProps = Object.fromEntries(LABELS.map((_, i) => [i + 1, { to: `/view-${i + 1}` }]));
      await openCollapsed({ selected: '9', navigation: true });
      await openMenu();
      await settle();

      expect(document.activeElement).toBe(row('9'));
    });

    it('scrolls to no row when the selected tab shows outside More', async () => {
      mockProps = { selected: 'p1' };
      await updateWrapper();
      await resize(390);
      trigger().element.focus();

      await keydown(trigger().element, 'ArrowDown');
      await settle();

      // The selected tab isn't a row, so nothing is brought into view.
      expect(scrolled).toEqual([]);
    });
  });

  describe('Interactivity Tests', () => {
    it('emits before-change with the keydown, then change, for Enter on a row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');

      const [[event, payload]] = wrapper.emitted('before-change');
      expect([event.type, payload, wrapper.emitted('change')[0][0].selected]).toEqual(['keydown', { selected: 'p6' }, 'p6']);
    });

    it('keeps focus and the highlight on a menu row when a relayout moves tabs into the menu above it', async () => {
      // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
      vi.stubGlobal('CSS', { escape: value => value });
      await updateWrapper();
      await resize(700);
      await openMenu();
      row('9').focus();

      // Tabs 4 to 7 move into the menu above row 9.
      await resize(350);

      // DtDropdown's highlight moves with focus, so the arrow keys go on from this row.
      expect([document.activeElement === row('9'), row('9').classList.contains('d-list-item--highlighted')])
        .toEqual([true, true]);
    });

    it('brings a hidden tab back only once the row has the band to spare', async () => {
      await updateWrapper();
      await resize(799);

      // The band (16px) isn't spare at 810: 800px of tabs needs 816.
      await resize(810);
      const short = visibleIds().length;
      await resize(817);

      expect([short, visibleIds().length]).toEqual([9, 10]);
    });

    it('closes the menu and focuses the picked tab, now pinned in the row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), ' ');
      await resize(390);

      expect([trigger().attributes('aria-expanded'), document.activeElement.id, visibleIds()])
        .toEqual(['false', 'dt-tab-6', ['1', '2', '3', '6']]);
    });

    it('keeps the menu open and the selection when before-change cancels a pick', async () => {
      mockAttrs = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');

      expect([trigger().attributes('aria-expanded'), wrapper.emitted('change')]).toEqual(['true', undefined]);
    });

    it('keeps the menu open and the selection when before-change cancels a click on a row', async () => {
      mockAttrs = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();

      expect([trigger().attributes('aria-expanded'), wrapper.emitted('change')]).toEqual(['true', undefined]);
    });

    // A pick from More is a click on that tab: the tab's click (once), then before-change (even when the click was
    // prevented, as in the row), then the change unless either was prevented. A prevented pick leaves the menu open.
    it('runs a pick from More as a click on the tab in the row does, a prevented click included', async () => {
      const calls = [];
      const preventing = id => ({ onClick: event => { calls.push(`click ${id}`); event.preventDefault(); } });
      mockTabProps = { 2: preventing(2), 6: { onClick: () => calls.push('click 6') }, 7: preventing(7) };
      mockAttrs = {
        onBeforeChange: (event, { selected }) => calls.push(`before-change ${selected}`),
        onChange: ({ selected }) => calls.push(`change ${selected}`),
      };
      await updateWrapper();
      await resize(390);

      tabEl('2').click();
      await flushPromises();
      await openMenu();
      row('7').click();
      await flushPromises();
      const openAfterPrevented = trigger().attributes('aria-expanded');
      row('6').click();
      await flushPromises();

      expect([calls, openAfterPrevented]).toEqual([[
        'click 2', 'before-change p2',
        'click 7', 'before-change p7',
        'click 6', 'before-change p6', 'change p6',
      ], 'true']);
    });

    it('picks the panel a tab\'s passed-through aria-controls names, as the row does', async () => {
      mockTabProps = { 6: { 'aria-controls': 'dt-panel-x6' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();

      expect(wrapper.emitted('change')[0][0].selected).toBe('x6');
    });

    // On the tab, a passed-through aria-label wins over the label prop: the row is named as the tab is.
    it('names a row for an aria-label passed through to its tab', async () => {
      mockTabProps = { 6: { 'aria-label': 'Invoices' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([tabEl('6').getAttribute('aria-label'), row('6').getAttribute('aria-label')]).toEqual(['Invoices', 'Invoices']);
    });

    // An empty aria-label clears the tab's name, which then comes from its text: the row's too.
    it('names a row by its text when an empty aria-label is passed through to its tab', async () => {
      mockTabProps = { 6: { label: 'Invoices', 'aria-label': '' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').getAttribute('aria-label'), row('6').textContent.trim()]).toEqual([null, 'Billing']);
    });

    it('keeps a row inert when its tab passes aria-disabled', async () => {
      mockTabProps = { 6: { 'aria-disabled': 'true' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();

      expect([wrapper.emitted('before-change'), wrapper.emitted('change')]).toEqual([undefined, undefined]);
    });

    it('ignores Enter, Space and clicks on a disabled row', async () => {
      mockTabProps = { 6: { disabled: true } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');
      await keydown(row('6'), ' ');
      row('6').click();
      await flushPromises();

      expect(wrapper.emitted('before-change')).toBeUndefined();
    });

    // In the body the menu's own listener does this ('Where the menu renders'); in More's wrapper, the wrapper's.
    it('ignores a held key\'s repeats on a row in More\'s wrapper', async () => {
      mockProps = { overflowMenuProps: { appendTo: 'parent' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter', { repeat: true });

      expect(wrapper.emitted('before-change')).toBeUndefined();
    });

    it('gives a link row the tab\'s destination, target, rel and referrer policy', async () => {
      mockTabProps = { 6: { href: '#billing', target: '_blank', rel: 'noopener', referrerpolicy: 'no-referrer' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect(['href', 'target', 'rel', 'referrerpolicy'].map(name => row('6').getAttribute(name)))
        .toEqual(['#billing', '_blank', 'noopener', 'no-referrer']);
    });

    // A router link row renders an anchor too: a browser-owned opening (a middle click) uses its referrer policy.
    it('gives a router link row the tab\'s referrer policy', async () => {
      mockTabProps = { 6: { to: '/billing', referrerpolicy: 'no-referrer' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').getAttribute('href'), row('6').getAttribute('referrerpolicy')]).toEqual(['/billing', 'no-referrer']);
    });

    // Space follows no link in a Dialtone menu (DLT-3997); Enter and a click do.
    it('does nothing for Space on a link row', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), ' ');

      expect([wrapper.emitted('before-change'), trigger().attributes('aria-expanded')]).toEqual([undefined, 'true']);
    });

    it('stops a link row\'s navigation when before-change cancels its click', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      mockAttrs = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();
      let clickEvent;
      document.addEventListener('click', event => { clickEvent = event; }, { once: true });

      row('6').click();
      await flushPromises();

      expect([clickEvent.defaultPrevented, wrapper.emitted('change')]).toEqual([true, undefined]);
    });

    // As DtListItem's link rows: the browser opens the link elsewhere, and the group emits nothing, the tab's own
    // @click included.
    it('leaves a modified or middle click on a link row to the browser: nothing emitted, and the menu closes', async () => {
      const clicks = [];
      mockTabProps = { 6: { href: '#billing', onClick: () => clicks.push('click 6') } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      const modified = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
      row('6').dispatchEvent(modified);
      await flushPromises();
      const afterModified = trigger().attributes('aria-expanded');
      await openMenu();
      const middle = new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 });
      row('6').dispatchEvent(middle);
      await flushPromises();

      expect([clicks, wrapper.emitted('before-change'), wrapper.emitted('change'), afterModified,
        trigger().attributes('aria-expanded'), modified.defaultPrevented, middle.defaultPrevented])
        .toEqual([[], undefined, undefined, 'false', 'false', false, false]);
    });

    it('navigates a router link row once for a click', async () => {
      mockTabProps = { 6: { to: '/billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const push = vi.spyOn(router, 'push');

      row('6').click();
      await flushPromises();

      expect([push.mock.calls.length, wrapper.emitted('change')[0][0].selected]).toEqual([1, 'p6']);
    });

    it('opens the menu at overflowMenuProps.placement', async () => {
      mockProps = { overflowMenuProps: { placement: 'bottom-start' } };
      await updateWrapper();

      expect(wrapper.findComponent({ name: 'DtDropdown' }).props('placement')).toBe('bottom-start');
    });

    // The More menu shows the Dialtone scrollbar unless the group opts out; the app's dropdown default doesn't change it.
    it.each([
      [undefined, true],
      [{ scrollbar: false }, false],
      [{ scrollbar: true }, true],
    ])('gives the menu the Dialtone scrollbar by default, overflowMenuProps %o: %s', async (overflowMenuProps, expected) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps };
      await updateWrapper();

      expect([wrapper.findComponent({ name: 'DtDropdown' }).props('scrollbar'),
        warn.mock.calls.filter(([message]) => String(message).includes('overflowMenuProps.scrollbar')).length])
        .toEqual([expected, 0]);
    });

    // The app's dropdown switch, provided as false, turns the More menu's default off; the group's own setting wins.
    it.each([
      [false, undefined, false],
      [true, undefined, true],
      [false, { scrollbar: true }, true],
    ])('follows the app\'s dropdown scrollbar switch %s when overflowMenuProps is %o', async (appDefault, overflowMenuProps, expected) => {
      wrapper = mount(DtTabGroup, {
        attachTo: document.body,
        props: { ...baseProps, overflowMenuProps },
        slots: { tabs },
        global: { plugins: [DtFocustrapDirective], provide: { [DROPDOWN_SCROLLBAR_DEFAULT_KEY]: appDefault } },
      });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'DtDropdown' }).props('scrollbar')).toBe(expected);
    });

    it('picks once for a second click on a closing menu\'s row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      const sixth = row('6');

      sixth.click();
      sixth.click();
      await flushPromises();

      expect(wrapper.emitted('before-change').length).toBe(1);
    });

    // The menu renders in the body, so a lock on the group, or on anything around it, doesn't reach it.
    it('closes the menu when something around the group is made inert while it\'s open', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      wrapper.element.parentElement.setAttribute('inert', '');
      await flushPromises();

      expect(trigger().attributes('aria-expanded')).toBe('false');
    });

    // Nothing changes for the observer to see: the lock was there before it started watching.
    it('doesn\'t stay open in a group that\'s already inert', async () => {
      await updateWrapper();
      await resize(390);
      wrapper.element.setAttribute('inert', '');

      await openMenu();

      expect(trigger().attributes('aria-expanded')).toBe('false');
    });

    it('closes the menu in a shadow root when something there is made inert', async () => {
      await mountInShadowRoot();
      await resize(390);
      await openMenu();

      wrapper.element.parentElement.setAttribute('inert', '');
      await flushPromises();

      expect(trigger().attributes('aria-expanded')).toBe('false');
    });

    it('stops watching for inert when unmounted with the menu open', async () => {
      const observe = vi.spyOn(MutationObserver.prototype, 'observe');
      const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
      await updateWrapper();
      await resize(390);
      await openMenu();
      const watcher = observe.mock.contexts[observe.mock.calls.findIndex(([, options]) => options.attributeFilter?.join() === 'inert')];

      wrapper.unmount();

      expect(disconnect.mock.contexts).toContain(watcher);
      // For afterEach to unmount.
      await updateWrapper();
    });

    // The pick comes in the same task as the lock, before anything can react to it.
    it.each([
      ['a click on a tab row', {}, () => new MouseEvent('click', { bubbles: true, cancelable: true })],
      ['a click on a link row', { href: '#billing' }, () => new MouseEvent('click', { bubbles: true, cancelable: true })],
      ['a click on a router link row', { to: '/billing' }, () => new MouseEvent('click', { bubbles: true, cancelable: true })],
      ['a modified click', { href: '#billing' }, () => new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true })],
      ['a middle click', { href: '#billing' }, () => new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 })],
      ['Enter on a link row', { href: '#billing' }, () => new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })],
    ])('refuses %s once the group has been made inert', async (_, tabProps, pickEvent) => {
      mockTabProps = { 6: tabProps };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const push = vi.spyOn(router, 'push');
      const event = pickEvent();
      wrapper.element.setAttribute('inert', '');

      row('6').dispatchEvent(event);
      await flushPromises();

      expect([event.defaultPrevented, push.mock.calls.length, wrapper.emitted('before-change'), wrapper.emitted('change'),
        trigger().attributes('aria-expanded')]).toEqual([true, 0, undefined, undefined, 'false']);
    });

    // The rows the menu showed stay while it fades; the row, the count and #overflow's hidden tabs don't wait.
    it('keeps the closing menu\'s rows, and updates everything else, until the menu has closed', async () => {
      mockSlots = {
        overflow: ({ count, hiddenTabs }) => [
          h(DtTabOverflow),
          h('span', { 'data-qa': 'hidden-tabs' }, `${count}: ${hiddenTabs.map(tab => tab.id)}`),
        ],
      };
      await updateWrapper();
      // A wider sixth tab: picking it changes the count too.
      await resize(390, { 6: 160 });
      await openMenu();
      // Held by reference: the closed popover takes the menu out of the document.
      const menu = document.getElementById(trigger().attributes('aria-controls'));
      const menuRows = () => [...menu.querySelectorAll('[data-qa="dt-tab-overflow-item"]')].map(r => r.dataset.tabId);

      row('6').click();
      await flushPromises();
      const whileClosing = menuRows();
      const [strip, hidden] = [visibleIds(), wrapper.find('[data-qa="hidden-tabs"]').text()];
      wrapper.findComponent(DtPopover).findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();

      expect([whileClosing, strip, hidden, menuRows()]).toEqual([
        ['5', '6', '7', '8', '9', '10'],
        ['1', '2', '6'],
        '7: 3,4,5,7,8,9,10',
        ['3', '4', '5', '7', '8', '9', '10'],
      ]);
    });

    // An orientation change closes the menu and, in the same task, empties the layout's menu.
    it('keeps the closing menu\'s rows when the orientation changes while it\'s open', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      const menu = document.getElementById(trigger().attributes('aria-controls'));

      await wrapper.setProps({ orientation: 'vertical' });
      await flushPromises();

      expect([...menu.querySelectorAll('[data-qa="dt-tab-overflow-item"]')].map(r => r.dataset.tabId))
        .toEqual(['5', '6', '7', '8', '9', '10']);
    });

    it('asks nothing before re-picking the selected tab', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      row('9').click();
      await flushPromises();

      expect([wrapper.emitted('before-change'), wrapper.emitted('change')]).toEqual([undefined, undefined]);
    });

    it('swallows a held Enter\'s repeats after Enter on a link row picks it', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      // The browser turns Enter on a link into a click; jsdom doesn't, so the click follows by hand.
      row('6').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      row('6').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
      await flushPromises();
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      document.body.dispatchEvent(repeat);

      expect([wrapper.emitted('change')[0][0].selected, repeat.defaultPrevented]).toEqual(['p6', true]);
    });

    it('lets a later held Enter through after a link row is clicked without a pointer', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      document.body.dispatchEvent(repeat);

      expect(repeat.defaultPrevented).toBe(false);
    });

    it('warns about an unsupported overflowMenuProps key once, however often the props are given again', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps: { modal: true } };
      await updateWrapper();

      await wrapper.setProps({ overflowMenuProps: { modal: true } });
      await wrapper.setProps({ overflowMenuProps: { modal: true, maxHeight: '200px' } });

      expect(warn.mock.calls.filter(([message]) => message.includes('overflowMenuProps.modal')).length).toBe(1);
    });

    // A parent may pass null while its options load.
    it('opens the menu with overflowMenuProps null', async () => {
      mockProps = { overflowMenuProps: null };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect(rows().map(r => r.dataset.tabId)).toEqual(['5', '6', '7', '8', '9', '10']);
    });

    // By default the menu renders in the body, so a container that clips (overflow hidden or auto, a card, a dialog)
    // doesn't cut it off. appendTo 'parent' keeps it in More's wrapper, next to More in the reading order.
    describe('Where the menu renders', () => {
      const menuEl = () => document.getElementById(trigger().attributes('aria-controls'));
      const focusout = (el, relatedTarget) => {
        el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget }));
        return flushPromises();
      };

      it('renders the menu outside the group by default', async () => {
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([wrapper.element.contains(menuEl()), document.body.contains(menuEl())]).toEqual([false, true]);
      });

      it('keeps the menu in More\'s wrapper with appendTo parent, without a warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([wrapper.find('[data-qa="dt-tab-group-more"]').element.contains(menuEl()), warn.mock.calls.length])
          .toEqual([true, 0]);
      });

      it('picks a row with Enter, and ignores a held key\'s repeats as in the wrapper', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();

        await keydown(row('5'), 'Enter', { repeat: true });
        await keydown(row('6'), 'Enter');

        expect(wrapper.emitted('change')?.map(([event]) => event.selected)).toEqual(['p6']);
      });

      it('stays open when focus moves from More into the menu', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();

        await focusout(trigger().element, row('6'));

        expect(trigger().attributes('aria-expanded')).toBe('true');
      });

      it('closes when focus leaves the menu and More', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();
        const outside = document.body.appendChild(document.createElement('button'));

        await focusout(row('6'), outside);

        expect(trigger().attributes('aria-expanded')).toBe('false');
        outside.remove();
      });

      it('moves Tab from the menu to what follows More, and Shift+Tab to More', async () => {
        await updateWrapper();
        await resize(390);
        const after = wrapper.element.appendChild(document.createElement('button'));
        await openMenu();
        row('6').focus();

        await keydown(row('6'), 'Tab');
        const onTab = document.activeElement;
        await openMenu();
        row('6').focus();
        await keydown(row('6'), 'Tab', { shiftKey: true });

        expect([onTab === after, document.activeElement === trigger().element]).toEqual([true, true]);
      });

      // In More's wrapper, a menu that scrolls is itself a keyboard stop in Chromium: left to the browser, Shift+Tab
      // from a row lands on the closing menu and focus falls to the page. It goes to More, as in the body.
      it('moves Shift+Tab from the menu to More with appendTo parent', async () => {
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);
        await openMenu();
        row('6').focus();
        const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });

        row('6').dispatchEvent(shiftTab);
        await flushPromises();

        expect([shiftTab.defaultPrevented, document.activeElement === trigger().element, trigger().attributes('aria-expanded')])
          .toEqual([true, true, 'false']);
      });

      // DtPopover places the menu as it opens; a change to appendTo while it's open waits for the next open.
      it('keeps Tab from a row going on from More when appendTo changes to parent while the menu is open', async () => {
        // The update keeps focus on the row, by its id; jsdom has no CSS.escape, and the ids need no escaping.
        vi.stubGlobal('CSS', { escape: value => value });
        await updateWrapper();
        await resize(390);
        const after = wrapper.element.appendChild(document.createElement('button'));
        await openMenu();
        row('6').focus();

        await wrapper.setProps({ overflowMenuProps: { appendTo: 'parent' } });
        await flushPromises();
        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(after);
      });

      it('keeps closing on focus out when appendTo changes to parent while open, and opens next in More\'s wrapper', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();
        const outside = document.body.appendChild(document.createElement('button'));

        await wrapper.setProps({ overflowMenuProps: { appendTo: 'parent' } });
        await flushPromises();
        await focusout(row('6'), outside);
        const afterFocusout = trigger().attributes('aria-expanded');
        await openMenu();

        expect([afterFocusout, wrapper.find('[data-qa="dt-tab-group-more"]').element.contains(menuEl())])
          .toEqual(['false', true]);
        outside.remove();
      });

      it('leaves Tab from a row to the browser when appendTo changes to body while the menu is open', async () => {
        // As above: the update keeps focus on the row, by its id.
        vi.stubGlobal('CSS', { escape: value => value });
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);
        await openMenu();
        row('6').focus();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

        await wrapper.setProps({ overflowMenuProps: { appendTo: 'body' } });
        await flushPromises();
        row('6').dispatchEvent(tab);

        expect(tab.defaultPrevented).toBe(false);
      });

      // In the body the menu is outside the group's tree: it takes the group's direction and color mode as it opens.
      // jsdom doesn't inherit direction, so the group's resolved direction is given; the browser probe checks layout.
      it('lays the menu in the body out in the group\'s direction, in a right-to-left section', async () => {
        const section = document.body.appendChild(document.createElement('div'));
        section.setAttribute('dir', 'rtl');
        const computed = window.getComputedStyle;
        vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
          const style = computed(el, pseudo);
          if (section.contains(el)) Object.defineProperty(style, 'direction', { value: 'rtl' });
          return style;
        });
        await updateWrapper(section);
        await resize(390);

        await openMenu();

        expect([document.body.contains(menuEl()), wrapper.element.contains(menuEl()), menuEl().getAttribute('dir')])
          .toEqual([true, false, 'rtl']);
        wrapper.unmount();
        section.remove();
        await updateWrapper(); // for afterEach's unmount
      });

      it('gives the menu in the body the color mode of the section around the group', async () => {
        const section = document.body.appendChild(document.createElement('div'));
        section.setAttribute('data-dt-mode', 'dark');
        await updateWrapper(section);
        await resize(390);

        await openMenu();

        expect([wrapper.element.contains(menuEl()), menuEl().getAttribute('data-dt-mode')]).toEqual([false, 'dark']);
        wrapper.unmount();
        section.remove();
        await updateWrapper(); // for afterEach's unmount
      });

      // The menu renders in the group's own document, under its root's mode: only a section inside it is passed on.
      it('gives the menu no color mode of its own in an iframe document whose root sets the mode', async () => {
        const frame = document.body.appendChild(document.createElement('iframe'));
        const frameDocument = frame.contentDocument;
        frameDocument.documentElement.setAttribute('data-dt-mode', 'dark');
        await updateWrapper(frameDocument.body);
        await resize(390);

        await openMenu();

        const menu = frameDocument.getElementById(trigger().attributes('aria-controls'));
        expect([Boolean(menu), menu?.getAttribute('data-dt-mode')]).toEqual([true, null]);
        wrapper.unmount();
        frame.remove();
        await updateWrapper(); // for afterEach's unmount
      });

      // Invariant: Tab from the open menu in the body goes to the first control after More in the composed tree's
      // order, a control inside another shadow root (a web component after the group) included.
      it('moves Tab from the menu to a control in a shadow root that follows More', async () => {
        await updateWrapper();
        await resize(390);
        const host = wrapper.element.appendChild(document.createElement('div'));
        const inShadow = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('button'));
        wrapper.element.appendChild(document.createElement('button'));
        await openMenu();
        row('6').focus();

        await keydown(row('6'), 'Tab');

        expect([document.activeElement === host, host.shadowRoot.activeElement === inShadow]).toEqual([true, true]);
      });

      // Same invariant, in the browser's order: a slot stands where the light-DOM controls assigned to it render.
      it('moves Tab from the menu to a slotted control before a shadow root\'s own control after the slot', async () => {
        await updateWrapper();
        await resize(390);
        const host = wrapper.element.appendChild(document.createElement('div'));
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.append(document.createElement('slot'), document.createElement('button'));
        const slotted = host.appendChild(document.createElement('button'));
        await openMenu();
        row('6').focus();

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(slotted);
      });

      it('moves Tab from the menu to a summary that follows More', async () => {
        await updateWrapper();
        await resize(390);
        const details = wrapper.element.appendChild(document.createElement('details'));
        const summary = details.appendChild(document.createElement('summary'));
        summary.textContent = 'More options';
        await openMenu();
        row('6').focus();

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(summary);
      });

      // Editable text, and in WebKit media with controls, take focus but report tabIndex -1 without a tabindex
      // attribute (jsdom focuses neither: a summary reporting -1 stands in). An explicit tabindex="-1" is no Tab stop.
      it('moves Tab from the menu past an explicit tabindex -1 to an element that reports -1 but takes focus', async () => {
        await updateWrapper();
        await resize(390);
        const skipped = wrapper.element.appendChild(document.createElement('button'));
        skipped.setAttribute('tabindex', '-1');
        const details = wrapper.element.appendChild(document.createElement('details'));
        const editable = details.appendChild(document.createElement('summary'));
        Object.defineProperty(editable, 'tabIndex', { value: -1 });
        await openMenu();
        row('6').focus();

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(editable);
      });

      it('warns about another appendTo and renders the menu in the body', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { overflowMenuProps: { appendTo: 'root' } };
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([warn.mock.calls.some(([message]) => message.includes('overflowMenuProps.appendTo')),
          wrapper.element.contains(menuEl()), document.body.contains(menuEl())]).toEqual([true, false, true]);
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('marks More as a menu button whose expanded state and controlled menu follow the menu', async () => {
      await updateWrapper();
      await resize(390);
      const closed = [trigger().attributes('aria-haspopup'), trigger().attributes('aria-expanded'), trigger().attributes('aria-controls')];

      await openMenu();

      expect([closed, trigger().attributes('aria-expanded'), document.getElementById(trigger().attributes('aria-controls'))?.getAttribute('role')])
        .toEqual([['menu', 'false', undefined], 'true', 'menu']);
    });

    it('disables More when the group is disabled', async () => {
      mockProps = { disabled: true };
      await updateWrapper();

      await resize(390);

      expect(trigger().attributes('disabled')).toBe('');
    });

    it('closes the menu and disables More when the group is disabled while the menu is open', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await wrapper.setProps({ disabled: true });
      await flushPromises();

      expect([trigger().attributes('aria-expanded'), trigger().attributes('disabled')]).toEqual(['false', '']);
    });

    it('opens the menu on Down without scrolling the page', async () => {
      await updateWrapper();
      await resize(390);
      const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });

      trigger().element.dispatchEvent(down);
      await flushPromises();

      expect([down.defaultPrevented, trigger().attributes('aria-expanded')]).toEqual([true, 'true']);
    });

    it('sends focus to More, not back to a row, after a pick while only More shows', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();
      row('3').focus();
      const focused = [];
      document.addEventListener('focusin', event => focused.push(event.target.dataset.qa), { signal: listeners.signal });

      await keydown(row('3'), 'Enter');

      expect(focused).toEqual(['dt-tab-overflow']);
    });

    it('sends focus to More when a keyboard pick\'s change handler removes the picked tab', async () => {
      const order = ref(LABELS.map((_, i) => `${i + 1}`));
      mockSlots = { tabs: () => order.value.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => LABELS[Number(id) - 1])) };
      mockAttrs = { onChange: () => { order.value = order.value.filter(id => id !== '6'); } };
      await updateWrapper();
      await resize(390);
      await openMenu();
      row('6').focus();

      await keydown(row('6'), 'Enter');
      await flushPromises();

      expect(document.activeElement).toBe(trigger().element);
    });

    it('focuses the selected tab when the focused row\'s tab is removed and the rest fit', async () => {
      const order = ref(['1', '2', '3', '4', '5']);
      mockSlots = { tabs: () => order.value.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`)) };
      await updateWrapper();
      await resize(390);
      await openMenu();
      row('5').focus();
      // More is hidden now: a browser won't focus it, so focus must not go there on the way.
      const focused = [];
      document.addEventListener('focusin', event => focused.push(event.target.id), { signal: listeners.signal });

      order.value = ['1', '2', '3', '4'];
      await flushPromises();

      expect(focused).toEqual(['dt-tab-1']);
    });

    it('doesn\'t announce a menu for DtTabOverflow outside a menu group', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const alone = mount(DtTabOverflow);

      expect(alone.attributes('aria-haspopup')).toBeUndefined();
      alone.unmount();
    });

    it('closes the menu and focuses More on Escape', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Escape');

      expect([trigger().attributes('aria-expanded'), document.activeElement]).toEqual(['false', trigger().element]);
    });

    it('lists the rows as single choices, the selected one checked, when only More shows', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect([new Set(rows().map(r => r.getAttribute('role'))), row('9').getAttribute('aria-checked')])
        .toEqual([new Set(['menuitemradio']), 'true']);
    });

    it('hands focus to More when a resize hides the focused tab', async () => {
      await updateWrapper();
      await resize(800);
      tabEl('7').focus();

      await resize(390);

      expect(document.activeElement).toBe(trigger().element);
    });

    it('hands focus to More when a resize hides the focused tab, inside a shadow root', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(800);
      shadow.getElementById('dt-tab-7').focus();

      await resize(390);

      expect(shadow.activeElement).toBe(shadow.querySelector('[data-qa="dt-tab-overflow"]'));
      host.remove();
    });

    // In a shadow root, DtPopover's 'body' is the document's body, outside the group's tree: the menu stays in More's
    // wrapper by default, so Tab follows the shadow tree's own order (the group leaves it to the browser).
    it('keeps the menu in More\'s wrapper inside a shadow root, and leaves Tab from a row to the browser', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = shadow.querySelector('[data-qa="dt-tab-overflow"]');
      more.click();
      await flushPromises();
      const menu = shadow.getElementById(more.getAttribute('aria-controls'));
      const row6 = menu?.querySelector('[data-tab-id="6"]');
      row6?.focus();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, composed: true });

      row6?.dispatchEvent(tab);
      await flushPromises();

      expect([Boolean(menu), tab.defaultPrevented, more.getAttribute('aria-expanded')]).toEqual([true, false, 'false']);
      host.remove();
    });

    it('closes the menu on a click on More after focus moves to it from a row, inside a shadow root', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = shadow.querySelector('[data-qa="dt-tab-overflow"]');
      more.click();
      await flushPromises();
      const menuId = more.getAttribute('aria-controls');
      const row6 = shadow.getElementById(menuId).querySelector('[data-tab-id="6"]');
      row6.focus();

      // A pointer down on More moves focus there from the row, then the click lands.
      row6.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: more }));
      more.focus();
      more.click();
      await flushPromises();

      expect(more.getAttribute('aria-expanded')).toBe('false');
      host.remove();
    });

    it('keeps the menu in More\'s wrapper inside a shadow root when appendTo is body, with one warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps: { appendTo: 'body' } };
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = shadow.querySelector('[data-qa="dt-tab-overflow"]');

      more.click();
      await flushPromises();
      const inShadow = Boolean(shadow.getElementById(more.getAttribute('aria-controls')));
      more.click();
      await flushPromises();
      more.click();
      await flushPromises();

      expect([inShadow, warn.mock.calls.filter(([message]) => message.includes('shadow root')).length]).toEqual([true, 1]);
      host.remove();
    });

    // Where the menu renders is decided as it opens, so a group moved after mount follows its new tree.
    it('keeps the menu in More\'s wrapper when the group moves into a shadow root after mount', async () => {
      await updateWrapper();
      await resize(390);
      const host = document.body.appendChild(document.createElement('div'));
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.appendChild(wrapper.element.parentElement);

      await openMenu();

      expect(Boolean(shadow.getElementById(trigger().attributes('aria-controls')))).toBe(true);
      host.remove();
    });

    it('renders the menu in the body when the group moves out of a shadow root after mount', async () => {
      const { host } = await mountInShadowRoot();
      await resize(390);
      document.body.appendChild(wrapper.element.parentElement);

      await openMenu();

      const menu = document.getElementById(trigger().attributes('aria-controls'));
      expect([Boolean(menu), wrapper.element.contains(menu)]).toEqual([true, false]);
      host.remove();
    });

    it('closes the menu and focuses the tab when a resize brings the focused row\'s tab back', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      row('5').focus();

      // 400px for five tabs, plus the 16px band a hidden tab needs to come back.
      await resize(486);

      expect([trigger().attributes('aria-expanded'), document.activeElement.id]).toEqual(['false', 'dt-tab-5']);
    });

    it('focuses the selected tab when More goes away with focus on it', async () => {
      mockProps = { selected: 'p2' };
      await updateWrapper();
      await resize(390);
      trigger().element.focus();

      await resize(1000);

      expect(document.activeElement.id).toBe('dt-tab-2');
    });

    it('keeps one tab stop in the row when a resize hides the tab focus last left', async () => {
      await updateWrapper();
      await resize(800);
      tabEl('7').focus();
      tabEl('7').blur();

      await resize(390);

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    it('has one tab stop, the selected tab, before the first measurement', async () => {
      mockProps = { selected: 'p3' };
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-3']);
    });

    it('has one tab stop, the selected tab, when the mode switches back to menu before any measurement', async () => {
      await updateWrapper();
      await resize(390);

      await wrapper.setProps({ overflow: 'wrap' });
      await wrapper.setProps({ overflow: 'menu' });
      await flushPromises();

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    it('makes the first enabled tab in the row the tab stop when no tab is selected', async () => {
      mockProps = { selected: '' };
      mockTabProps = { 1: { disabled: true } };
      await updateWrapper();

      await resize(390);

      expect(tabStops()).toEqual(['dt-tab-2']);
    });

    it('keeps one tab stop when a tab is given a tabIndex', async () => {
      mockTabProps = { 3: { tabIndex: 0 } };
      await updateWrapper();

      await resize(800);

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    describe('Arrow keys and More', () => {
      const arrow = key => wrapper.find('[role="tablist"]').trigger(`keydown.${key}`);

      it('moves Right from the last tab in the row to More, and Right on More to the first tab', async () => {
        await updateWrapper();
        await resize(390);
        tabEl('4').focus();

        await arrow('right');
        const onMore = document.activeElement === trigger().element;
        await keydown(trigger().element, 'ArrowRight');

        expect([onMore, document.activeElement.id]).toEqual([true, 'dt-tab-1']);
      });

      // A disabled group's More is a disabled button, which can't take focus: the row's arrows and End stay in the row.
      it('wraps Right from the last tab, and moves End to the last tab, in a disabled group', async () => {
        mockProps = { disabled: true };
        await updateWrapper();
        await resize(390);
        tabEl('4').focus();

        await arrow('right');
        const right = document.activeElement.id;
        await arrow('end');

        expect([right, document.activeElement.id]).toEqual(['dt-tab-1', 'dt-tab-4']);
      });

      it('reaches More, and comes back, when the consumer gives DtTabOverflow its own data-qa', async () => {
        mockSlots = { overflow: () => h(DtTabOverflow, { 'data-qa': 'views-more' }) };
        await updateWrapper();
        await resize(390);
        const more = wrapper.find('[data-qa="views-more"]').element;
        tabEl('4').focus();

        await arrow('right');
        const onMore = document.activeElement === more;
        await keydown(more, 'ArrowRight');

        expect([onMore, document.activeElement.id]).toEqual([true, 'dt-tab-1']);
      });

      it('moves Left from the first tab in the row to More, and Left on More to the last tab', async () => {
        await updateWrapper();
        await resize(390);
        tabEl('1').focus();

        await arrow('left');
        const onMore = document.activeElement === trigger().element;
        await keydown(trigger().element, 'ArrowLeft');

        expect([onMore, document.activeElement.id]).toEqual([true, 'dt-tab-4']);
      });

      it('selects nothing when an arrow lands on More, with automatic activation', async () => {
        mockProps = { activationMode: 'auto' };
        await updateWrapper();
        await resize(390);
        tabEl('4').focus();

        await arrow('right');

        expect([document.activeElement === trigger().element, wrapper.emitted('change')]).toEqual([true, undefined]);
      });

      it('moves End to More, selecting nothing, with automatic activation', async () => {
        mockProps = { activationMode: 'auto' };
        await updateWrapper();
        await resize(390);
        tabEl('2').focus();

        await arrow('end');

        expect([document.activeElement === trigger().element, wrapper.emitted('change')]).toEqual([true, undefined]);
      });

      it('moves Home on More to the first tab, selecting it as Home on a tab does with automatic activation', async () => {
        mockProps = { activationMode: 'auto', selected: 'p9' };
        await updateWrapper();
        await resize(390);
        trigger().element.focus();

        await keydown(trigger().element, 'Home');

        expect([document.activeElement.id, wrapper.emitted('change')?.at(-1)?.[0]?.selected]).toEqual(['dt-tab-1', 'p1']);
      });

      it('moves Right and Left on More to a tab, selecting it as an arrow on a tab does with automatic activation', async () => {
        mockProps = { activationMode: 'auto', selected: 'p9' };
        await updateWrapper();
        await resize(390);
        trigger().element.focus();

        await keydown(trigger().element, 'ArrowRight');
        const right = [document.activeElement.id, wrapper.emitted('change')?.at(-1)?.[0]?.selected];
        trigger().element.focus();
        await keydown(trigger().element, 'ArrowLeft');
        const left = [document.activeElement.id, wrapper.emitted('change')?.at(-1)?.[0]?.selected];

        // Selecting tab 1 unpins tab 9, so the row then ends at tab 4.
        expect([right, left]).toEqual([['dt-tab-1', 'p1'], ['dt-tab-4', 'p4']]);
      });

      it('keeps focus on More for End, without scrolling the page', async () => {
        await updateWrapper();
        await resize(390);
        trigger().element.focus();
        const end = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true });

        trigger().element.dispatchEvent(end);
        await flushPromises();

        expect([document.activeElement === trigger().element, end.defaultPrevented]).toEqual([true, true]);
      });

      it('moves End to the last tab when every tab fits and More is hidden', async () => {
        await updateWrapper();
        await resize(900);
        tabEl('2').focus();

        await arrow('end');

        expect(document.activeElement.id).toBe('dt-tab-10');
      });

      it('keeps one tab stop in the row while focus is on More', async () => {
        await updateWrapper();
        await resize(390);
        tabEl('4').focus();

        await arrow('right');

        expect([document.activeElement === trigger().element, tabStops().length]).toEqual([true, 1]);
      });

      it('wraps within the row when every tab fits and More is hidden', async () => {
        await updateWrapper();
        await resize(900);
        tabEl('10').focus();

        await arrow('right');

        expect(document.activeElement.id).toBe('dt-tab-1');
      });

      it('keeps focus on More alone for Left and Right', async () => {
        mockProps = { selected: 'p9' };
        await updateWrapper();
        await resize(100);
        trigger().element.focus();

        await keydown(trigger().element, 'ArrowRight');
        await keydown(trigger().element, 'ArrowLeft');

        expect([visibleIds(), document.activeElement === trigger().element]).toEqual([[], true]);
      });
    });

    // The group rendered on the server, then hydrated in a container in the document.
    const hydrate = async () => {
      const app = () => createSSRApp({ render: () => h(DtTabGroup, { ...baseProps }, { tabs }) })
        .use(DtFocustrapDirective);
      const html = await renderToString(app());
      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);
      const client = app();
      client.mount(container);
      await flushPromises();
      return { html, container, client };
    };

    it('server-renders and hydrates without a mismatch, pending until the first measurement', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { html, container, client } = await hydrate();

      // DtPopover's own generated ids differ between server and client in any DtDropdown; that's not this group's.
      const mismatches = warn.mock.calls.filter(([message, ...rest]) => /hydration/i.test(message) &&
        !rest.some(arg => arg?.dataset?.qa?.startsWith('dt-popover') || /DtPopover|dt-popover/.test(String(arg?.outerHTML ?? ''))));
      expect([html.includes('d-tablist__head--pending'), mismatches]).toEqual([true, []]);
      client.unmount();
      container.remove();
      await updateWrapper(); // for afterEach's unmount
    });

    // Generated ids count differently on the server and in the browser, and hydration keeps the server's id on the
    // menu: More must still name and find its menu.
    it('names its menu with aria-controls after hydration', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { container, client } = await hydrate();
      await resize(390);

      const more = container.querySelector('[data-qa="dt-tab-overflow"]');
      more.click();
      await flushPromises();
      const menu = document.getElementById(more.getAttribute('aria-controls'));

      expect(menu?.querySelectorAll('[data-qa="dt-tab-overflow-item"]').length).toBe(6);
      client.unmount();
      container.remove();
      await updateWrapper(); // for afterEach's unmount
    });
  });

  // In navigation mode, selected names a tab by its id, and every tab links to its own route.
  describe('Navigation mode', () => {
    beforeEach(() => {
      mockProps = { navigation: true, selected: '9' };
      mockTabProps = Object.fromEntries(LABELS.map((_, i) => [i + 1, { to: `/view-${i + 1}` }]));
    });

    it('pins the current tab in the row, with no set positions on the links', async () => {
      await updateWrapper();

      await resize(390);

      expect([visibleIds(), tabEl('9').getAttribute('aria-posinset'), tabEl('9').getAttribute('aria-setsize')])
        .toEqual([['1', '2', '3', '9'], null, null]);
    });

    it('lists the rows as links when only More shows, the current one marked as the page', async () => {
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect([new Set(rows().map(r => r.getAttribute('role'))), row('9').getAttribute('aria-checked'),
        row('9').getAttribute('aria-current'), rows().filter(r => r.hasAttribute('aria-current')).length])
        .toEqual([new Set(['menuitem']), null, 'page', 1]);
    });

    // A row whose link is the current route isn't the current page unless selected names its tab.
    it('marks no other row as the page, though its link matches the route', async () => {
      await updateWrapper();
      await router.push('/view-6');
      await resize(100);
      await openMenu();

      expect([row('6').getAttribute('aria-current'), row('9').getAttribute('aria-current')]).toEqual([null, 'page']);
    });

    // As default tabs' More alone, the current row shows the check; it stays a menuitem, so nothing is checked for ARIA.
    it('shows the check on the current row when only More shows', async () => {
      await updateWrapper();
      await resize(100);
      await openMenu();

      const checked = rows().filter(r => r.querySelector('[data-qa="dt-item-layout-selected-wrapper"]'));
      expect([checked.map(r => r.dataset.tabId), row('9').getAttribute('aria-checked')]).toEqual([['9'], null]);
    });

    // As in the row, a tab's own aria-current wins.
    it('keeps a tab\'s own aria-current on its row', async () => {
      mockTabProps[9] = { ...mockTabProps[9], 'aria-current': 'location' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect(row('9').getAttribute('aria-current')).toBe('location');
    });

    it('follows a row\'s link without changing the selection or emitting, and focuses More', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      const push = vi.spyOn(router, 'push');

      row('6').click();
      await flushPromises();

      expect([push.mock.calls, visibleIds(), wrapper.emitted('change'), wrapper.emitted('before-change'),
        document.activeElement]).toEqual([[['/view-6']], ['1', '2', '3', '9'], undefined, undefined, trigger().element]);
    });

    // As a pick in default tabs: focus goes to the picked tab, here once the route has selected it and it's in the row.
    it('focuses the picked tab when the route selects it', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      row('6').click();
      await flushPromises();
      await wrapper.setProps({ selected: '6' });
      await resize(390);
      await flushPromises();

      expect([visibleIds(), document.activeElement]).toEqual([['1', '2', '3', '6'], tabEl('6')]);
    });

    // The menu reopened while the route was on its way: focus in it stays put. In the group (appendTo: 'parent') the
    // menu is inside the group, beside the row.
    it('leaves focus in a reopened menu when the route selects the picked tab', async () => {
      // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
      vi.stubGlobal('CSS', { escape: value => value });
      mockProps = { ...mockProps, overflowMenuProps: { appendTo: 'parent' } };
      const onFocus = vi.fn();
      mockTabProps[6] = { ...mockTabProps[6], onFocus };
      await updateWrapper();
      await resize(390);
      await openMenu();
      row('6').click();
      await flushPromises();
      await openMenu();
      row('7').focus();

      await wrapper.setProps({ selected: '6' });
      await resize(390);
      await flushPromises();

      // The tab's focus event: focus never went there, even for a moment.
      expect([onFocus.mock.calls.length, document.activeElement]).toEqual([0, row('7')]);
    });

    // The route changed to a tab in the menu: it joins the row, and the indicator slides there from the old one.
    it('slides the indicator to a current tab that was in the menu', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        const n = Number(this.id.replace('dt-tab-', '')) || 0;
        return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 };
      });
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      await updateWrapper();
      await resize(390);

      await wrapper.setProps({ selected: '6' });
      await resize(390);
      await flushPromises();

      expect([visibleIds(), animate.mock.calls.some(([frames]) => frames[0].translate)]).toEqual([['1', '2', '3', '6'], true]);
    });
  });
});
