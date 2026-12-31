import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import DtListItem from './ListItem.vue';
import { LIST_ITEM_NAVIGATION_TYPES } from './ListItemConstants';
import {
  createStartedRouter,
  createTestRouter,
  dispatchClick,
  dispatchMouseEvent,
  goBack,
} from '@/tests/helpers/router';

const MOCK_CLICK_STUB = vi.fn();

const baseProps = {
  id: 'dt-item',
  navigationType: LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS,
  role: 'option',
};
const baseAttrs = {
  onClick: MOCK_CLICK_STUB,
};
const baseProvide = {
  highlightId: () => 'dt-item2',
};

let mockProps = {};
let mockAttrs = {};
let mockProvide = {};

describe('DtListItem tests', () => {
  let wrapper;
  let listItemWrapper;

  const updateWrapper = () => {
    wrapper = mount(DtListItem, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      global: {
        provide: { ...baseProvide, ...mockProvide },
      },
    });

    listItemWrapper = wrapper.find('[data-qa="dt-list-item-wrapper"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockProvide = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    describe('When navigation type is set to tab', () => {
      beforeEach(async () => {
        await wrapper.setProps({
          navigationType: LIST_ITEM_NAVIGATION_TYPES.TAB,
        });
      });

      it('should apply the focusable class to the wrapper.', () => {
        expect(wrapper.classes('d-list-item--focusable')).toBe(true);
      });

      it('should add tabindex 0 to the wrapper.', () => {
        expect(wrapper.attributes('tabindex') === '0').toBe(true);
      });
    });

    describe('When navigation type is set to none', () => {
      beforeEach(async () => {
        await wrapper.setProps({
          navigationType: LIST_ITEM_NAVIGATION_TYPES.NONE,
        });
      });

      it('should not apply the classes to the wrapper.', () => {
        expect(wrapper.classes('d-list-item--focusable')).toBe(false);
        expect(wrapper.classes('d-list-item--highlighted')).toBe(false);
      });

      it('should add tabindex -1 to the wrapper.', () => {
        expect(wrapper.attributes('tabindex') === '-1').toBe(true);
      });
    });

    describe('When item is not highlighted', () => {
      it('should not apply the class to the wrapper.', () => {
        expect(wrapper.classes('d-list-item--highlighted')).toBe(false);
      });

      it('aria-selected should not be set', () => {
        expect(wrapper.attributes('aria-selected')).toBe('false');
      });
    });

    describe('When item is highlighted', () => {
      beforeEach(async () => {
        await wrapper.setProps({
          id: 'dt-item2',
        });
      });

      it('should apply the class to the wrapper.', () => {
        expect(wrapper.classes('d-list-item--highlighted')).toBe(true);
      });

      it('aria-selected should be set to "true"', () => {
        expect(wrapper.attributes('aria-selected') === 'true').toBe(true);
      });
    });

    describe('When item is selected', () => {
      it('should render checkmark icon', async () => {
        await wrapper.setProps({ selected: true });
        await vi.dynamicImportSettled();

        const icon = wrapper.find('[data-qa="dt-icon"]');

        expect(icon.exists()).toBe(true);
        expect(icon.classes('d-icon--check')).toBe(true);
      });
    });

    describe('When element type is provided', () => {
      it('should use the provided element type on the wrapper.', async () => {
        await wrapper.setProps({ elementType: 'div' });

        expect(wrapper.element.tagName).toBe('DIV');
      });
    });

    describe('When element type is not provided', () => {
      it('should use the default element type on the wrapper.', () => {
        expect(wrapper.element.tagName).toBe('LI');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When "Enter" key is pressed', () => {
      beforeEach(async () => {
        await wrapper.trigger('keydown', { code: 'Enter' });
      });

      it('should call listener', async () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalled();
      });

      it('should emit click event', () => {
        expect(wrapper.emitted().click.length).toBe(1);
      });
    });

    describe('When "Space" key is pressed', () => {
      beforeEach(async () => {
        await wrapper.trigger('keydown', { code: 'Space' });
      });

      it('should call listener', async () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalled();
      });

      it('should emit click event', () => {
        expect(wrapper.emitted().click.length).toBe(1);
      });
    });

    describe('When mousemove is triggered', () => {
      it('should emit mousemove event', async () => {
        await wrapper.trigger('mousemove');

        expect(wrapper.emitted().mousemove.length).toBe(1);
      });
    });

    describe('When mouseleave is triggered', () => {
      it('should emit mouseleave event', async () => {
        await wrapper.trigger('mouseleave');

        expect(wrapper.emitted().mouseleave.length).toBe(1);
      });
    });
  });

  describe('Disabled Tests', () => {
    describe('When disabled is not set', () => {
      it('renders the same root attributes as before the prop existed', () => {
        expect(wrapper.attributes()).toEqual({
          id: 'dt-item',
          class: 'd-list-item',
          tabindex: '-1',
          role: 'option',
          'aria-selected': 'false',
        });
      });

      it('passes a consumer aria-disabled through and still emits click', async () => {
        mockAttrs = { 'aria-disabled': 'true' };
        updateWrapper();

        await wrapper.trigger('click');

        expect(wrapper.attributes('aria-disabled')).toBe('true');
        expect(wrapper.classes()).toEqual(['d-list-item']);
        expect(wrapper.emitted('click')).toHaveLength(1);
      });
    });

    describe('When disabled', () => {
      beforeEach(() => {
        mockProps = { disabled: true };
        updateWrapper();
      });

      it('sets aria-disabled and the disabled modifier together', () => {
        expect(wrapper.attributes('aria-disabled')).toBe('true');
        expect(wrapper.classes()).toEqual(['d-list-item', 'd-list-item--disabled']);
      });

      it('emits pointer events except click', async () => {
        await wrapper.trigger('click');
        await wrapper.trigger('mousemove');
        await wrapper.trigger('mouseleave');

        expect(wrapper.emitted()).toEqual({
          mousemove: [[expect.any(MouseEvent)]],
          mouseleave: [[expect.any(MouseEvent)]],
        });
      });

      it('cancels the native activation of a disabled link row', () => {
        mockProps = { disabled: true, elementType: 'a' };
        mockAttrs = { href: '/settings' };
        updateWrapper();
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        wrapper.element.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
      });

      it('keeps the keyboard highlight', async () => {
        // baseProvide highlights dt-item2.
        await wrapper.setProps({ id: 'dt-item2' });

        expect(wrapper.classes()).toEqual(['d-list-item', 'd-list-item--highlighted', 'd-list-item--disabled']);
        expect(wrapper.attributes('aria-selected')).toBe('true');
      });

      it('stays focusable for tab navigation', async () => {
        await wrapper.setProps({ navigationType: LIST_ITEM_NAVIGATION_TYPES.TAB });

        expect(wrapper.attributes('tabindex')).toBe('0');
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When type is "default" and "wrapperClass" prop is provided', () => {
      beforeEach(async () => {
        await wrapper.setProps({ wrapperClass: 'custom-class' });
      });

      it('should apply the provided class to the wrapper.', () => {
        expect(listItemWrapper.element.classList.contains('custom-class')).toBe(true);
      });
    });
  });

  describe('Slot Forwarding Tests', () => {
    describe('When start slot is provided', () => {
      beforeEach(() => {
        mockProps = {};
        wrapper = mount(DtListItem, {
          props: { ...baseProps },
          attrs: { ...baseAttrs },
          global: {
            provide: { ...baseProvide },
          },
          slots: { start: 'start content' },
        });
      });

      it('should forward start slot to item layout', () => {
        expect(wrapper.text()).toContain('start content');
      });
    });

    describe('When end slot is provided', () => {
      beforeEach(() => {
        mockProps = {};
        wrapper = mount(DtListItem, {
          props: { ...baseProps },
          attrs: { ...baseAttrs },
          global: {
            provide: { ...baseProvide },
          },
          slots: { end: 'end content' },
        });
      });

      it('should forward end slot to item layout', () => {
        expect(wrapper.text()).toContain('end content');
      });
    });

    describe('When left slot is provided (deprecated)', () => {
      beforeEach(() => {
        mockProps = {};
        wrapper = mount(DtListItem, {
          props: { ...baseProps },
          attrs: { ...baseAttrs },
          global: {
            provide: { ...baseProvide },
          },
          slots: { left: 'left content' },
        });
      });

      it('should forward left slot to item layout', () => {
        expect(wrapper.text()).toContain('left content');
      });
    });

    describe('When right slot is provided (deprecated)', () => {
      beforeEach(() => {
        mockProps = {};
        wrapper = mount(DtListItem, {
          props: { ...baseProps },
          attrs: { ...baseAttrs },
          global: {
            provide: { ...baseProvide },
          },
          slots: { right: 'right content' },
        });
      });

      it('should forward right slot to item layout', () => {
        expect(wrapper.text()).toContain('right content');
      });
    });
  });
});

describe('ListItem contextual roles', () => {
  it('keeps ordinary selected list content as listitem', () => {
    const item = mount(DtListItem, { props: { selected: true } });
    expect(item.attributes('role')).toBe('listitem');
    expect(item.attributes('aria-selected')).toBeUndefined();
    expect(item.attributes('aria-checked')).toBeUndefined();
    item.unmount();
  });

  describe.each(['menuitemradio', 'menuitemcheckbox'])('as a %s', role => {
    it('keeps checked state independent of highlight', async () => {
      const item = mount(DtListItem, {
        props: { id: 'choice', role, selected: true, navigationType: 'arrow-keys' },
      });
      expect(item.attributes('role')).toBe(role);
      expect(item.attributes('aria-checked')).toBe('true');
      expect(item.attributes('aria-selected')).toBeUndefined();
      expect(item.find('[data-qa="dt-item-layout-selected-wrapper"]').exists()).toBe(true);
      await item.trigger('mousemove');
      expect(item.classes()).toContain('d-list-item--highlighted');
      expect(item.attributes('aria-checked')).toBe('true');
      await item.setProps({ selected: false });
      expect(item.attributes('aria-checked')).toBe('false');
      expect(item.find('[data-qa="dt-item-layout-selected-wrapper"]').exists()).toBe(false);
      await item.setProps({ selected: null });
      expect(item.attributes('aria-checked')).toBe('false');
      item.unmount();
    });

    it.each(['Enter', 'Space'])('activates a row once on %s with the default action prevented', async code => {
      const item = mount(DtListItem, {
        props: { id: 'choice', role, navigationType: 'arrow-keys' },
      });
      await item.trigger('keydown', { key: code === 'Space' ? ' ' : code, code });
      expect(item.emitted('click')).toHaveLength(1);
      expect(item.emitted('click')[0][0].defaultPrevented).toBe(true);
      expect(item.attributes('aria-checked')).toBe('false');
      item.unmount();
    });

    it.each(['Enter', 'Space'])('refuses %s on a disabled row with the default action still prevented', async code => {
      const item = mount(DtListItem, {
        props: { id: 'choice', role, navigationType: 'arrow-keys', disabled: true, selected: true },
      });
      await item.trigger('keydown', { key: code === 'Space' ? ' ' : code, code });
      expect(Object.keys(item.emitted())).toEqual(['keydown']);
      expect(item.emitted('keydown')[0][0].defaultPrevented).toBe(true);
      expect(item.attributes('aria-checked')).toBe('true');
      item.unmount();
    });
  });

  it.each(['Enter', 'NumpadEnter', 'Space'])('toggles a checkbox row once while %s is held, without scrolling', async code => {
    const item = mount(DtListItem, {
      props: { role: 'menuitemcheckbox', navigationType: 'arrow-keys' },
    });
    const key = { Space: ' ', NumpadEnter: 'Enter' }[code] ?? code;
    await item.trigger('keydown', { key, code });
    await item.trigger('keydown', { key, code, repeat: true });
    expect(item.emitted('click')).toHaveLength(1);
    expect(item.emitted('keydown')[1][0].defaultPrevented).toBe(true);
    item.unmount();
  });

  it('preserves option highlight markup without inferring a radio', async () => {
    const item = mount(DtListItem, { props: { role: 'option', selected: true, navigationType: 'arrow-keys' } });
    expect(item.attributes('role')).toBe('option');
    expect(item.attributes('aria-selected')).toBe('false');
    expect(item.attributes('aria-checked')).toBeUndefined();
    await item.trigger('mousemove');
    expect(item.attributes('aria-selected')).toBe('true');
    item.unmount();
  });

  it('highlights a menuitem without aria-selected, which menuitem does not support', async () => {
    const item = mount(DtListItem, { props: { role: 'menuitem', selected: true, navigationType: 'arrow-keys' } });
    await item.trigger('mousemove');
    expect(item.classes()).toContain('d-list-item--highlighted');
    expect(item.attributes('aria-selected')).toBeUndefined();
    expect(item.attributes('aria-checked')).toBeUndefined();
    item.unmount();
  });
});

describe('ListItem links', () => {
  let router;
  let item;

  const mountItem = (props, { attrs = {}, withRouter = true, slots = { default: 'Settings' } } = {}) => {
    item = mount(DtListItem, {
      props,
      attrs,
      slots,
      global: withRouter ? { plugins: [router] } : {},
      attachTo: document.body,
    });
    return item;
  };

  // A dispatched event exposes defaultPrevented; trigger() doesn't return the event.
  const dispatchKey = (el, code) => {
    const event = new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  // Whether the click reached the document uncanceled; then cancels it, since jsdom can't navigate.
  const isLeftToBrowser = async (el, init) => {
    let leftToBrowser;
    document.addEventListener('click', event => {
      leftToBrowser = !event.defaultPrevented;
      event.preventDefault();
    }, { once: true });
    await dispatchClick(el, init);
    return leftToBrowser;
  };

  beforeEach(async () => {
    router = await createStartedRouter('/c');
    // Counting calls catches a second navigation to the same place, which the final route can't show.
    vi.spyOn(router, 'push');
    vi.spyOn(router, 'replace');
  });

  afterEach(() => {
    item?.unmount();
    item = undefined;
    vi.restoreAllMocks();
  });

  describe('Presentation', () => {
    it('renders an anchor with href, target and rel, ignoring elementType', () => {
      mountItem({ href: '#settings', target: '_blank', rel: 'noopener', elementType: 'div', role: 'menuitem' });

      expect(item.element.tagName).toBe('A');
      expect(item.attributes()).toMatchObject({ href: '#settings', target: '_blank', rel: 'noopener', role: 'menuitem' });
      expect(item.classes()).toContain('d-list-item--link');
    });

    it('renders a router link for to, with the router href and without target or rel', () => {
      mountItem({ to: '/settings', href: '#ignored', target: '_blank', rel: 'noopener', role: 'menuitem' });

      expect(item.element.tagName).toBe('A');
      expect(item.attributes('href')).toBe('/settings');
      expect(item.attributes('target')).toBeUndefined();
      expect(item.attributes('rel')).toBeUndefined();
    });

    it('marks an exact-active router link row as the current page', () => {
      mountItem({ to: '/c', role: 'menuitem' });

      expect(item.attributes('aria-current')).toBe('page');
      expect(item.classes()).toEqual(expect.arrayContaining(['router-link-active', 'router-link-exact-active']));
    });

    // A standalone link keeps the link role and the browser's tab stop; every other link row is focusable
    // by script whether or not it's disabled, and is a tab stop only with navigation-type tab.
    it.each([
      ['a standalone link row', {}, undefined, undefined],
      ['a disabled standalone link row', { disabled: true }, 'link', '-1'],
      ['a disabled standalone router link row', { to: '/settings', disabled: true }, 'link', '-1'],
      ['a menu link row', { role: 'menuitem' }, 'menuitem', '-1'],
      ['a disabled menu link row', { role: 'menuitem', disabled: true }, 'menuitem', '-1'],
      ['a tab-navigated menu link row', { role: 'menuitem', navigationType: 'tab' }, 'menuitem', '0'],
      ['an arrow-key menu link row', { role: 'menuitem', navigationType: 'arrow-keys' }, 'menuitem', '-1'],
    ])('gives %s its role and tabindex', (_, props, role, tabindex) => {
      mountItem({ href: '#settings', ...props });

      expect(item.attributes('role')).toBe(role);
      expect(item.attributes('tabindex')).toBe(tabindex);
    });

    // Vue Test Utils' RouterLinkStub passes its slot values as refs, with no current route.
    it.each([false, true])('renders a to row under RouterLinkStub (router installed: %s)', withRouter => {
      item = mount(DtListItem, {
        props: { to: '/settings', role: 'menuitem' },
        attrs: { 'data-qa': 'row' },
        global: { stubs: { RouterLink: RouterLinkStub }, plugins: withRouter ? [router] : [] },
      });
      const row = item.get('[data-qa="row"]');

      expect(row.element.tagName).toBe('A');
      expect(row.attributes('href')).not.toBe('[object Object]');
      expect(row.attributes('aria-current')).toBeUndefined();
      expect(row.classes()).not.toContain('router-link-active');
    });

    it('renders a to row under RouterLinkStub without a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      item = mount(DtListItem, {
        props: { to: '/settings', role: 'menuitem' },
        global: { stubs: { RouterLink: RouterLinkStub } },
      });

      expect(warn).not.toHaveBeenCalled();
    });

    it('leaves keypad Enter on a to row to the browser', () => {
      mountItem({ to: '/settings', role: 'menuitem' });
      const event = new KeyboardEvent('keydown', { key: 'Enter', code: 'NumpadEnter', bubbles: true, cancelable: true });
      item.element.dispatchEvent(event);

      expect(item.emitted('click')).toBeUndefined();
      expect(event.defaultPrevented).toBe(false);
      expect(router.push).not.toHaveBeenCalled();
    });

    it('renders an empty href', () => {
      mountItem({ elementType: 'a', href: '' });

      expect(item.attributes('href')).toBe('');
    });

    it('uses the router\'s active class names, including empty ones', async () => {
      router = createTestRouter({ linkActiveClass: '', linkExactActiveClass: 'is-current' });
      router.push('/');
      await router.isReady();
      mountItem({ to: '/', role: 'menuitem' });

      expect(item.classes()).toContain('is-current');
      expect(item.classes()).not.toContain('router-link-active');
    });

    it('renders an inert anchor and warns once when to is set without a router', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountItem({ to: '/settings', role: 'menuitem' }, { withRouter: false });
      await item.setProps({ to: '/a' });

      expect(item.element.tagName).toBe('A');
      expect(item.attributes('href')).toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('requires vue-router');
    });
  });

  describe('Interactivity', () => {
    it.each([
      ['href', { href: '#settings' }],
      ['to', { to: '/settings' }],
    ])('leaves Enter on a %s row to the browser, then emits once for its click', async (_, linkProps) => {
      mountItem({ ...linkProps, role: 'menuitem', navigationType: 'arrow-keys' });

      const keydown = dispatchKey(item.element, 'Enter');
      expect(keydown.defaultPrevented).toBe(false);
      expect(item.emitted('click')).toBeUndefined();

      // Stands in for the browser's native activation, which jsdom doesn't perform on Enter.
      await dispatchClick(item.element);
      expect(item.emitted('click')).toHaveLength(1);
    });

    it('navigates once on a router link row click', async () => {
      mountItem({ to: '/settings', role: 'menuitem' });

      const click = await dispatchClick(item.element);

      expect(router.push).toHaveBeenCalledTimes(1);
      expect(router.currentRoute.value.fullPath).toBe('/settings');
      expect(click.defaultPrevented).toBe(true);
    });

    it('replaces the history entry when replace is set', async () => {
      mountItem({ to: '/a', replace: true, role: 'menuitem' });

      await dispatchClick(item.element);
      expect(router.currentRoute.value.fullPath).toBe('/a');

      await goBack(router);
      // A push would land back on /c.
      expect(router.currentRoute.value.fullPath).toBe('/');
    });

    it('emits click before navigating, so a click handler can cancel the navigation', async () => {
      mountItem({ to: '/settings', role: 'menuitem' }, { attrs: { onClick: event => event.preventDefault() } });

      await dispatchClick(item.element);

      expect(router.push).not.toHaveBeenCalled();
      expect(router.currentRoute.value.fullPath).toBe('/c');
    });

    it('emits click without navigating for Space, as a non-link row does', async () => {
      mountItem({ to: '/settings', role: 'menuitem', navigationType: 'arrow-keys' });

      dispatchKey(item.element, 'Space');
      await flushPromises();

      expect(item.emitted('click')).toHaveLength(1);
      expect(item.emitted('click')[0][0]).toBeInstanceOf(KeyboardEvent);
      expect(router.push).not.toHaveBeenCalled();
    });

    it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])('leaves a %s click on a router link row to the browser', async modifier => {
      mountItem({ to: '/settings', role: 'menuitem' });

      expect(await isLeftToBrowser(item.element, { [modifier]: true })).toBe(true);
      expect(router.push).not.toHaveBeenCalled();
      expect(item.emitted('click')).toHaveLength(1);
    });

    it('activates a menu radio link row through the browser and keeps its checked state', async () => {
      mountItem({ to: '/settings', role: 'menuitemradio', selected: true, navigationType: 'arrow-keys' });

      const keydown = dispatchKey(item.element, 'Enter');
      await dispatchClick(item.element);

      expect(keydown.defaultPrevented).toBe(false);
      expect(item.emitted('click')).toHaveLength(1);
      expect(router.push).toHaveBeenCalledTimes(1);
      expect(item.attributes('aria-checked')).toBe('true');
    });

    it('keeps emitting click for Enter on an element-type="a" row without href', () => {
      mountItem({ elementType: 'a', role: 'menuitem' });

      dispatchKey(item.element, 'Enter');

      expect(item.emitted('click')).toHaveLength(1);
    });

    it('keeps emitting click for Enter a parent already canceled on a link row', () => {
      // The browser won't activate a link for a canceled Enter, so the row has to emit.
      document.addEventListener('keydown', event => event.preventDefault(), { capture: true, once: true });
      mountItem({ href: '#settings', role: 'menuitem' });

      dispatchKey(item.element, 'Enter');

      expect(item.emitted('click')).toHaveLength(1);
    });

    it('emits click once for Enter its own keydown listener cancels on a link row', () => {
      mountItem({ href: '#settings', role: 'menuitem' }, { attrs: { onKeydown: event => event.preventDefault() } });

      const keydown = dispatchKey(item.element, 'Enter');

      expect(keydown.defaultPrevented).toBe(true);
      expect(item.emitted('click')).toHaveLength(1);
    });

    it('keeps emitting click for Enter pressed on content inside a link row', () => {
      mountItem({ href: '#settings', role: 'menuitem' }, { slots: { default: '<span data-qa="inner">Settings</span>' } });

      dispatchKey(item.find('[data-qa="inner"]').element, 'Enter');

      expect(item.emitted('click')).toHaveLength(1);
    });

    it('activates a consumer element-type="a" row once per Enter and once per Space', async () => {
      const onSelect = vi.fn();
      mountItem({
        elementType: 'a',
        role: 'link',
        navigationType: 'tab',
        href: '#calendar',
        target: '_blank',
        rel: 'noopener noreferrer',
      }, { attrs: { onClick: onSelect } });

      expect(item.attributes()).toMatchObject({ href: '#calendar', target: '_blank', rel: 'noopener noreferrer' });

      dispatchKey(item.element, 'Enter');
      await dispatchClick(item.element);
      expect(onSelect).toHaveBeenCalledTimes(1);

      dispatchKey(item.element, 'Space');
      expect(onSelect).toHaveBeenCalledTimes(2);
    });
  });

  describe('Disabled', () => {
    it.each([
      ['href', { href: '#settings', target: '_blank', rel: 'noopener' }],
      ['to', { to: '/settings' }],
    ])('renders a disabled %s row without a destination', (_, linkProps) => {
      mountItem({ ...linkProps, role: 'menuitem', disabled: true });

      expect(item.element.tagName).toBe('A');
      expect(item.attributes('href')).toBeUndefined();
      expect(item.attributes('target')).toBeUndefined();
      expect(item.attributes('rel')).toBeUndefined();
      expect(item.attributes('aria-disabled')).toBe('true');
    });

    it('ignores a click on a disabled router link row', async () => {
      mountItem({ to: '/settings', role: 'menuitem', disabled: true });

      const click = await dispatchClick(item.element);

      expect(click.defaultPrevented).toBe(true);
      expect(item.emitted('click')).toBeUndefined();
      expect(router.push).not.toHaveBeenCalled();
    });

    it.each(['Enter', 'Space'])('ignores %s on a disabled router link row', async code => {
      mountItem({ to: '/settings', role: 'menuitem', disabled: true });

      const keydown = dispatchKey(item.element, code);
      await flushPromises();

      expect(keydown.defaultPrevented).toBe(true);
      expect(item.emitted('click')).toBeUndefined();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('ignores a middle click on a disabled link row', async () => {
      const onAuxclick = vi.fn();
      mountItem({ href: '#settings', role: 'menuitem', disabled: true }, { attrs: { onAuxclick } });

      const auxclick = await dispatchMouseEvent(item.element, 'auxclick', { button: 1 });

      expect(auxclick.defaultPrevented).toBe(true);
      expect(onAuxclick).not.toHaveBeenCalled();
    });

    // Vue skips a listener attached in the millisecond of an event another of the row's listeners saw
    // first, so only a disabled link row, which ignores middle click anyway, carries the guard.
    it.each([
      ['an enabled link row', { href: '#settings' }],
      ['a row that isn\'t a link', {}],
    ])('passes a middle click to %s in the millisecond it mounts', (_, props) => {
      vi.spyOn(Date, 'now').mockReturnValue(1000);
      const onAuxclick = vi.fn();
      mountItem({ ...props, role: 'menuitem' }, { attrs: { onAuxclick } });

      item.element.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));

      expect(onAuxclick).toHaveBeenCalledTimes(1);
    });

    it('leaves middle click alone on a disabled row that isn\'t a link', async () => {
      const onAuxclick = vi.fn();
      mountItem({ role: 'menuitem', disabled: true }, { attrs: { onAuxclick } });

      const auxclick = await dispatchMouseEvent(item.element, 'auxclick', { button: 1 });

      expect(auxclick.defaultPrevented).toBe(false);
      expect(onAuxclick).toHaveBeenCalledTimes(1);
    });

    it('keeps the same focused element when a router link row becomes disabled', async () => {
      mountItem({ to: '/settings', role: 'menuitem', navigationType: 'arrow-keys' });
      const element = item.element;
      element.focus();

      await item.setProps({ disabled: true });

      expect(item.element).toBe(element);
      expect(document.activeElement).toBe(element);
      expect(item.attributes('href')).toBeUndefined();
    });
  });
});

describe('ListItem keypad Enter', () => {
  const press = el => {
    const event = new KeyboardEvent('keydown', { key: 'Enter', code: 'NumpadEnter', bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  it.each([
    ['a menu row', { role: 'menuitem' }, 1, false],
    ['a menu radio', { role: 'menuitemradio', id: 'radio' }, 1, true],
    ['a menu checkbox', { role: 'menuitemcheckbox', id: 'checkbox' }, 1, true],
    ['an option', { role: 'option' }, 1, false],
    ['a disabled row', { role: 'menuitem', disabled: true }, 0, true],
    ['a link row, left to the browser', { role: 'menuitem', href: '#settings' }, 0, false],
    ['a button row, left to the browser', { elementType: 'button' }, 0, false],
    ['a summary row, left to the browser', { elementType: 'summary' }, 0, false],
  ])('on %s', (name, props, clicks, prevented) => {
    const item = mount(DtListItem, { props: { navigationType: 'arrow-keys', ...props } });
    const event = press(item.element);
    expect(item.emitted('click') ?? []).toHaveLength(clicks);
    expect(event.defaultPrevented).toBe(prevented);
    item.unmount();
  });

  it.each([
    ['<button>More</button>', 'button', 0],
    ['<a href="#more">More</a>', 'a', 0],
    ['<input>', 'input', 0],
    ['<select></select>', 'select', 0],
    ['<textarea></textarea>', 'textarea', 0],
    ['<div contenteditable="true">More</div>', '[contenteditable]', 0],
    ['<div contenteditable="true"><span tabindex="0">More</span></div>', 'span', 0],
    ['<audio controls></audio>', 'audio', 0],
    ['<video controls></video>', 'video', 0],
    ['<span tabindex="0">More</span>', 'span', 1],
  ])('on %s inside a row', (html, selector, clicks) => {
    const item = mount(DtListItem, { slots: { default: html } });
    press(item.find(selector).element);
    expect(item.emitted('click') ?? []).toHaveLength(clicks);
    item.unmount();
  });

  // Only the row's own content decides: an editable ancestor isn't the row's control.
  it('clicks a row that sits inside an editable element', () => {
    const editor = document.body.appendChild(document.createElement('div'));
    editor.setAttribute('contenteditable', 'true');
    const item = mount(DtListItem, { attachTo: editor });
    press(item.element);
    expect(item.emitted('click')).toHaveLength(1);
    item.unmount();
    editor.remove();
  });

  it('emits click once when the row keydown listener cancels it on a link row', () => {
    const item = mount(DtListItem, { props: { href: '#settings' }, attrs: { onKeydown: e => e.preventDefault() } });
    press(item.element);
    expect(item.emitted('click')).toHaveLength(1);
    item.unmount();
  });
});
