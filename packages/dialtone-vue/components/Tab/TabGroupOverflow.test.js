import { mount } from '@vue/test-utils';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { OverlayScrollbars } from 'overlayscrollbars';
import { DtScrollbarDirective } from '@/directives/scrollbar_directive/scrollbar.js';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';

vi.mock('overlayscrollbars', () => {
  const OverlayScrollbarsMock = vi.fn().mockImplementation(() => ({
    destroy: vi.fn(),
    options: vi.fn(),
    elements: vi.fn(() => ({
      scrollbarVertical: { scrollbar: document.createElement('div') },
      scrollbarHorizontal: { scrollbar: document.createElement('div') },
    })),
  }));
  OverlayScrollbarsMock.plugin = vi.fn();
  return { OverlayScrollbars: OverlayScrollbarsMock, ClickScrollPlugin: vi.fn() };
});

const baseProps = { label: 'Views', selected: 'p2' };

let mockProps = {};
let mockGlobal = {};

const tabs = () => ['1', '2', '3'].map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`));

describe('DtTabGroup overflow Tests', () => {
  let wrapper;
  let warn;

  const updateWrapper = () => {
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs },
      global: mockGlobal,
    });
  };

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    globalThis.CSS = { registerProperty: vi.fn() };
    OverlayScrollbars.mockClear();
  });

  afterEach(() => {
    // Mounted with attachTo, so the next test's tabs aren't in the same document.
    wrapper?.unmount();
    wrapper = undefined;
    warn.mockRestore();
    mockProps = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    // `wrap` is today's markup: nothing of the scroll mode renders, and nothing observes sizes.
    it.each([undefined, 'wrap'])('renders the tablist as the group\'s first child when overflow is %s', overflow => {
      const resizeObserver = vi.spyOn(globalThis, 'ResizeObserver');
      mockProps = { overflow };
      updateWrapper();

      expect([
        wrapper.element.firstElementChild.getAttribute('role'),
        wrapper.find('[data-qa="dt-tab-group-scroll"]').exists(),
        resizeObserver.mock.calls.length,
      ]).toEqual(['tablist', false, 0]);
      resizeObserver.mockRestore();
    });

    it('renders the tablist inside a scroll host and viewport when overflow is scroll', () => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();

      const host = wrapper.find('[data-qa="dt-tab-group-scroll"]');
      const tablist = host.find('[data-qa="dt-tab-group-scroll-viewport"] > [role="tablist"]');
      expect([tablist.exists(), tablist.findAll(':scope > *').map(el => el.attributes('role'))])
        .toEqual([true, ['tab', 'tab', 'tab']]);
    });
  });

  describe('Interactivity Tests', () => {
    it('validates overflow against wrap, scroll and menu', () => {
      expect(['wrap', 'scroll', 'menu', 'other'].map(value => DtTabGroup.props.overflow.validator(value)))
        .toEqual([true, true, true, false]);
    });

    // The menu's DtDropdown needs the focus trap directive every Dialtone app installs; not the scrollbar's.
    it.each([undefined, 'wrap', 'scroll', 'menu'])('logs no warning without the scrollbar plugin when overflow is %s', overflow => {
      mockProps = { overflow };
      mockGlobal = { plugins: [DtFocustrapDirective] };
      updateWrapper();

      expect(warn).not.toHaveBeenCalled();
    });

    // Not at mount: started on a row that's already scrolled, the overlay scrollbar shows itself.
    it('starts the app\'s scrollbar directive on the first pointer over the row, shown on pointer movement', async () => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      const host = wrapper.find('[data-qa="dt-tab-group-scroll"]');
      const startedAtMount = OverlayScrollbars.mock.calls.length;

      await host.trigger('pointerenter');
      await host.trigger('pointerenter');

      const [[{ target }, options]] = OverlayScrollbars.mock.calls;
      expect([startedAtMount, OverlayScrollbars.mock.calls.length, target, options.scrollbars.autoHide])
        .toEqual([0, 1, wrapper.find('[data-qa="dt-tab-group-scroll-host"]').element, 'move']);
    });

    it('doesn\'t start the scrollbar on a touch', async () => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();

      await wrapper.find('[data-qa="dt-tab-group-scroll"]').trigger('pointerenter', { pointerType: 'touch' });

      expect(OverlayScrollbars).not.toHaveBeenCalled();
    });

    it.each([
      ['the group unmounts', () => wrapper.unmount()],
      ['overflow changes to wrap', () => wrapper.setProps({ overflow: 'wrap' })],
    ])('stops the scrollbar when %s', async (_, change) => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      await wrapper.find('[data-qa="dt-tab-group-scroll"]').trigger('pointerenter');

      await change();

      expect(OverlayScrollbars.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
    });

    // The scroll branch's tablist repeats wrap's listeners.
    it.each([
      ['a click', tablist => tablist.find('#dt-tab-3').trigger('click')],
      ['Enter', tablist => tablist.trigger('keydown.enter')],
      ['Space', tablist => tablist.trigger('keydown.space')],
    ])('selects with %s in scroll mode', async (_, select) => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();
      const tablist = wrapper.find('[role="tablist"]');
      document.getElementById('dt-tab-2').focus();
      await tablist.trigger('keydown.right');

      await select(tablist);

      expect([wrapper.emitted('before-change')[0][1], wrapper.emitted('change')[0][0].selected])
        .toEqual([{ selected: 'p3' }, 'p3']);
    });

    it.each([['home', 'dt-tab-1'], ['end', 'dt-tab-3']])('moves focus with %s in scroll mode, canceling its default', async (key, id) => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();
      document.getElementById('dt-tab-2').focus();
      let keydownEvent;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await wrapper.find('[role="tablist"]').trigger(`keydown.${key}`);

      expect([document.activeElement.id, keydownEvent.defaultPrevented]).toEqual([id, true]);
    });

    it('warns once, and keeps the single row, when spread is set with an explicit overflow="wrap"', async () => {
      mockProps = { spread: 'grow', overflow: 'wrap' };
      updateWrapper();
      await wrapper.setProps({ selected: 'p3' });

      expect([warn.mock.calls.length, wrapper.find('[role="tablist"]').classes('d-tablist--spread-grow')])
        .toEqual([1, true]);
      expect(warn.mock.calls[0][0]).toContain('spread keeps one row');
    });

    it('doesn\'t warn when spread is set and overflow is unset', () => {
      mockProps = { spread: 'grow' };
      updateWrapper();

      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility Tests', () => {
    it('roves with the arrow keys in scroll mode', async () => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();
      document.getElementById('dt-tab-2').focus();

      await wrapper.find('[role="tablist"]').trigger('keydown.right');

      expect(document.activeElement.id).toBe('dt-tab-3');
    });

    // In scroll mode an uncanceled arrow key would also scroll the viewport natively; in wrap it stays as today.
    it.each([['scroll', true], [undefined, false]])('cancels the arrow key\'s default when overflow is %s: %s', async (overflow, canceled) => {
      mockProps = { overflow };
      updateWrapper();
      document.getElementById('dt-tab-2').focus();
      let keydownEvent;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await wrapper.find('[role="tablist"]').trigger('keydown.right');

      expect(keydownEvent.defaultPrevented).toBe(canceled);
    });

    it('server-renders and hydrates the scroll mode without a mismatch', async () => {
      const app = () => createSSRApp({ render: () => h(DtTabGroup, { ...baseProps, overflow: 'scroll' }, { tabs }) });
      const html = await renderToString(app());
      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);

      app().mount(container);

      expect(warn.mock.calls.filter(([message]) => /hydration/i.test(message))).toEqual([]);
      container.remove();
    });
  });
});
