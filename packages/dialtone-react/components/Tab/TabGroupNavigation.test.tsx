import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Mock } from 'vitest';
import { DtLinkProvider, useLinkComponent, type DtLinkComponent, type DtRouterLinkProps } from '../../common/link';
import { createMemoryRouter } from '../../tests/helpers/router';
import { DtTab, type DtTabProps } from './Tab';
import { DtTabGroup, type DtTabGroupProps } from './TabGroup';

const VIEWS = ['all', 'company', 'shared'];

const baseProps: DtTabGroupProps = { ariaLabel: 'Contacts', navigation: true, selected: 'company' };

let mockProps: Partial<DtTabGroupProps> = {};
let mockSlots: { tabs?: ReactNode; children?: ReactNode } = {};
let mockTabProps: Record<string, Partial<DtTabProps>> = {};

// Each tab links to its own route; /company/:id is under "company".
const tabs = () => VIEWS.map(id => <DtTab key={id} id={id} to={`/${id}`} {...mockTabProps[id]}>{id}</DtTab>);

// jsdom has no layout: give each tab a box at its index × 100, so the indicator has a distance to travel.
const stubTabRects = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
  const n = VIEWS.indexOf(this.id.replace('dt-tab-', '')) + 1;
  return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 } as DOMRect;
});

// The memory router's link, marking an exact match of the current route aria-current="page" as Vue's RouterLink does.
// The shared helper's link doesn't, so without this the group's own marking would never have anything to replace.
function ExactMatchLinks ({ router, children }: {
  router: ReturnType<typeof createMemoryRouter>['router'];
  children?: ReactNode;
}) {
  const Base = useLinkComponent();
  const [Link] = useState<DtLinkComponent>(() => function ExactMatchLink (props: DtRouterLinkProps) {
    const current = useSyncExternalStore(router.subscribe, () => router.path);
    const exact = router.resolve(props.to) === current;
    return Base ? <Base aria-current={exact ? 'page' : undefined} {...props} /> : null;
  });
  return <DtLinkProvider component={Link}>{children}</DtLinkProvider>;
}

const settle = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 0)); });

describe('DtTabGroup navigation mode Tests', () => {
  let view: RenderResult;
  let router: ReturnType<typeof createMemoryRouter>['router'];
  let Provider: ReturnType<typeof createMemoryRouter>['Provider'];
  let warnSpy: Mock;
  let animate: Mock<(frames: Keyframe[]) => { cancel: Mock }>;

  const groupUi = () => (
    <Provider>
      <ExactMatchLinks router={router}>
        <DtTabGroup {...baseProps} {...mockProps} tabs={mockSlots.tabs ?? tabs()}>{mockSlots.children}</DtTabGroup>
      </ExactMatchLinks>
    </Provider>
  );

  const updateWrapper = async () => {
    ({ router, Provider } = createMemoryRouter('/company/42'));
    view = render(groupUi());
    await settle();
  };

  const setProps = async (patch: Partial<DtTabGroupProps>) => {
    mockProps = { ...mockProps, ...patch };
    view.rerender(groupUi());
    await settle();
  };

  const nav = () => view.container.querySelector<HTMLElement>('[data-qa="dt-tab-group"]') as HTMLElement;
  const list = () => nav().firstElementChild as HTMLElement;
  const tabEl = (id: string) => document.getElementById(`dt-tab-${id}`) as HTMLElement;
  const allTabs = () => [...view.container.querySelectorAll<HTMLElement>('[data-qa="dt-tab"]')];
  const currentIds = () => allTabs().filter(tab => tab.getAttribute('aria-current') === 'page').map(tab => tab.id);
  const tabStops = () => allTabs().filter(tab => tab.getAttribute('tabindex') === '0').map(tab => tab.id);
  const focus = (el: HTMLElement) => act(() => { el.focus(); });
  const keydown = async (el: Element, key: string) => {
    const notPrevented = fireEvent.keyDown(el, { key, code: key === ' ' ? 'Space' : key });
    await settle();
    return { defaultPrevented: !notPrevented };
  };
  const click = async (el: Element) => {
    fireEvent.click(el);
    await settle();
  };
  const activeId = () => document.activeElement?.id;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    view.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // jsdom has no animate: the indicator tests stub it.
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    mockProps = {};
    mockSlots = {};
    mockTabProps = {};
  });

  describe('Presentation Tests', () => {
    it('renders a nav landmark named by aria-label, around a list with no tablist role', async () => {
      await updateWrapper();

      expect([nav().tagName, nav().getAttribute('aria-label')]).toEqual(['NAV', 'Contacts']);
      expect(['role', 'aria-label', 'aria-orientation'].map(name => list().getAttribute(name))).toEqual([null, null, null]);
    });

    it('renders each tab as a link with no tab role, selection or panel reference', async () => {
      await updateWrapper();

      const tab = tabEl('all');
      expect([tab.tagName, tab.getAttribute('href')]).toEqual(['A', '/all']);
      expect(['role', 'aria-selected', 'aria-controls'].map(name => tab.getAttribute(name))).toEqual([null, null, null]);
      expect(view.container.querySelector('[aria-controls]')).toBeNull();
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

      expect(tabEl('company').getAttribute('aria-current')).toBe('location');
    });

    it('needs no panelId, with no warning', async () => {
      await updateWrapper();

      expect(warnSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['a tab with neither to nor href', () => { mockTabProps = { all: { to: undefined } }; }, 'navigation tabs should be links'],
      ['panels in the default slot', () => { mockSlots = { children: <div>panel</div> }; }, 'renders no panels'],
    ])('warns once in development for %s, and nothing else', async (_, setup, message) => {
      setup();
      await updateWrapper();

      expect(warnSpy.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining(message)]);
    });

    // React-only: Vue's slot is there or not; React's children can be given and still render nothing.
    it.each([
      ['null', null],
      ['a false condition', false],
    ])('doesn\'t warn about panels when the children are %s', async (_, children) => {
      mockSlots = { children };
      await updateWrapper();

      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('Interactivity Tests', () => {
    it('makes the tab the selected prop names the current one', async () => {
      await updateWrapper();

      await setProps({ selected: 'shared' });

      expect(currentIds()).toEqual(['dt-tab-shared']);
    });

    it('marks a tab current from its own selected prop', async () => {
      mockProps = { selected: undefined };
      mockTabProps = { shared: { selected: true } };
      await updateWrapper();

      expect(currentIds()).toEqual(['dt-tab-shared']);
    });

    // The route is the source of truth: the consumer sets selected from it.
    it('follows the link on a click without changing the selection or emitting', async () => {
      const onChange = vi.fn();
      const onBeforeChange = vi.fn();
      mockProps = { onChange, onBeforeChange };
      await updateWrapper();
      focus(tabEl('shared'));

      await click(tabEl('shared'));

      expect([router.path, currentIds(), onChange.mock.calls.length, onBeforeChange.mock.calls.length])
        .toEqual(['/shared', ['dt-tab-company'], 0, 0]);
    });

    // A tab is disabled by its prop or, as the group reads it everywhere, its aria-disabled attribute.
    it.each([
      ['disabled', { disabled: true }],
      ['aria-disabled', { 'aria-disabled': 'true' as const }],
    ])('keeps a tab disabled with %s from navigating', async (_, disabled) => {
      mockTabProps = { shared: disabled };
      await updateWrapper();

      await click(tabEl('shared'));

      // With no href, the anchor states its link role itself.
      expect([tabEl('shared').getAttribute('href'), tabEl('shared').getAttribute('role'), router.path])
        .toEqual([null, 'link', '/company/42']);
    });
  });

  describe('Accessibility Tests', () => {
    it('has one tab stop, on the current tab', async () => {
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-company']);
    });

    // A route no tab stands for (a detail page, a 404): the strip is still reachable.
    it.each([undefined, 'scroll'] as const)('has one tab stop, on the first tab, when no tab is current (overflow %s)', async overflow => {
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
    it.each<[string, { id?: string; disabled?: boolean }, string[]]>([
      ['renamed so none is current', { id: 'company-2' }, ['dt-tab-all']],
      ['disabled while first', { disabled: true }, ['dt-tab-company']],
    ])('keeps one tab stop when a tab is %s without the group re-rendering', async (_, change, stops) => {
      const handle = { set: (_changed: boolean) => {} };
      const target = change.id ? 'company' : 'all';
      function OwnTabs () {
        const [changed, setChanged] = useState(false);
        useLayoutEffect(() => { handle.set = setChanged; }, []);
        return (
          <div>
            {VIEWS.map(id => (
              <DtTab key={id} id={id} to={`/${id}`} {...(changed && id === target ? change : {})}>{id}</DtTab>
            ))}
          </div>
        );
      }
      mockProps = { selected: change.id ? 'company' : 'elsewhere' };
      mockSlots = { tabs: <OwnTabs /> };
      await updateWrapper();

      act(() => handle.set(true));
      await settle();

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

      await setProps({ navigation: false, selected });

      expect(tabStops()).toEqual(stops);
    });

    it.each(['manual', 'auto'] as const)('moves focus with the arrow keys, selecting nothing, in %s activation mode', async activationMode => {
      const onChange = vi.fn();
      mockProps = { activationMode, onChange };
      await updateWrapper();
      focus(tabEl('company'));

      await keydown(document.activeElement as Element, 'ArrowRight');

      expect([activeId(), currentIds(), onChange.mock.calls.length]).toEqual(['dt-tab-shared', ['dt-tab-company'], 0]);
    });

    // The route changes while another link has focus: the next arrow starts from the focused link.
    it('moves on from the focused link after an outside route change', async () => {
      await updateWrapper();
      focus(tabEl('company'));
      await keydown(document.activeElement as Element, 'ArrowLeft');

      await setProps({ selected: 'shared' });
      await keydown(document.activeElement as Element, 'ArrowRight');

      expect(activeId()).toBe('dt-tab-company');
    });

    it('moves focus to the first and last tabs with Home and End', async () => {
      await updateWrapper();
      focus(tabEl('company'));

      await keydown(document.activeElement as Element, 'Home');
      const afterHome = activeId();
      await keydown(document.activeElement as Element, 'End');

      expect([afterHome, activeId()]).toEqual(['dt-tab-all', 'dt-tab-shared']);
    });

    // The browser turns an Enter the group leaves alone into the link's click.
    it('leaves Enter to the link, and follows the link on Space', async () => {
      await updateWrapper();
      focus(tabEl('shared'));

      const enter = await keydown(document.activeElement as Element, 'Enter');
      const routeAfterEnter = router.path;
      await keydown(document.activeElement as Element, ' ');

      expect([enter.defaultPrevented, routeAfterEnter, router.path]).toEqual([false, '/company/42', '/shared']);
    });
  });

  describe('Indicator Tests', () => {
    beforeEach(() => {
      stubTabRects();
      animate = vi.fn((_frames: Keyframe[]) => ({ cancel: vi.fn() }));
      Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, writable: true, value: animate });
    });

    const slides = () => animate.mock.calls.map(([frames]) => frames[0].translate).filter(Boolean);

    // A client-side route change: the group stays mounted, and the indicator slides from company (200) to shared (300).
    it('slides to the new current tab when selected changes', async () => {
      await updateWrapper();

      await setProps({ selected: 'shared' });

      expect(slides()).toEqual(['-100px 0']);
    });

    it('doesn\'t slide when the user prefers reduced motion', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
      await updateWrapper();

      await setProps({ selected: 'shared' });

      expect(animate).not.toHaveBeenCalled();
    });
  });
});
