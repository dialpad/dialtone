import { config, mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { flushPromises } from '@/common/utils';
import { DtListItemGroup } from '@/components/ListItemGroup';
import { DtListItem } from '@/components/ListItem';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import DtDropdown from './Dropdown.vue';
import SrOnlyCloseButton from '@/common/sr_only_close_button.vue';
import { DtPopover } from '@/components/Popover';
import { DROPDOWN_SCROLLBAR_DEFAULT_KEY } from './DropdownConstants';

const MOCK_HIGHLIGHT_STUB = vi.fn();
const MOCK_UPDATE_OPEN_STUB = vi.fn();

const baseProps = {
  open: true,
};
const baseSlots = {
  anchor: anchorAttrs => h('button', {
    id: 'anchor',
    ref: element => { consumerTrigger = element; },
    'aria-expanded': anchorAttrs['aria-expanded'],
    'aria-controls': anchorAttrs['aria-controls'],
    'aria-haspopup': anchorAttrs['aria-haspopup'],
  }, 'Open menu'),
  list: `<ul id="list">
    <li role="menuitem">1</li>
    <li role="menuitem">2</li>
    <li role="menuitem">3</li>
  </ul>`,
};
const baseAttrs = {};

let consumerTrigger;
let mockProps = {};
let mockSlots = {};
let mockAttrs = {};

describe('DtDropdown Tests', () => {
  let wrapper;
  let anchorElement;
  let listWrapper;
  let popover;
  let popoverContent;
  let closeButton;

  const updateWrapper = () => {
    wrapper = mount(DtDropdown, {
      props: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      attrs: { ...baseAttrs, ...mockAttrs },
      global: {
        stubs: {
          transition: false,
        },
      },
      attachTo: document.body,
    });

    anchorElement = wrapper.find('#anchor');
    popover = wrapper.findComponent({ ref: 'popover' });
    popoverContent = popover.findComponent({ ref: 'content' });
    listWrapper = popoverContent.find('[data-qa="dt-dropdown-list-wrapper"]');
    closeButton = wrapper.findComponent(SrOnlyCloseButton);
  };

  beforeAll(() => {
    // RequestAnimationFrame and cancelAnimationFrame are undefined in the scope
    // Need to mock them to avoid error
    config.global.renderStubDefaultSlot = true;
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    config.global.renderStubDefaultSlot = false;
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
    mockAttrs = {};
    vi.restoreAllMocks();
    wrapper.unmount();
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('should render the visually hidden close button', () => {
      expect(closeButton.exists()).toBe(true);
    });

    describe('When a list is provided', () => {
      it('should render the list wrapper', () => {
        expect(listWrapper.exists()).toBe(true);
      });

      it('should render the anchor', () => {
        expect(anchorElement.exists()).toBe(true);
      });

      it('should render the list', () => {
        expect(listWrapper.find('#list').exists()).toBe(true);
      });
    });

    describe('scrollbar', () => {
      const mountWithAppDefault = (appDefault, props = {}, component = DtDropdown) => mount(component, {
        props: { ...baseProps, ...props },
        slots: baseSlots,
        global: { provide: { [DROPDOWN_SCROLLBAR_DEFAULT_KEY]: appDefault }, stubs: { transition: false } },
        attachTo: document.body,
      });

      describe('When scrollbar is not set and the app sets no default', () => {
        it('should leave the popover on the native scrollbar', () => {
          expect(popover.props('scrollbar')).toBe(false);
        });
      });

      describe('When scrollbar is set', () => {
        it('should turn the popover scrollbar on', async () => {
          await wrapper.setProps({ scrollbar: true });

          expect(popover.props('scrollbar')).toBe(true);
        });

        it('should treat a bare attribute as on', async () => {
          await wrapper.setProps({ scrollbar: '' });

          expect(popover.props('scrollbar')).toBe(true);
        });
      });

      describe('When the app turns it on for every dropdown', () => {
        it('should turn the popover scrollbar on for a dropdown that does not set it', () => {
          const appWrapper = mountWithAppDefault(true);

          expect(appWrapper.findComponent({ ref: 'popover' }).props('scrollbar')).toBe(true);
          appWrapper.unmount();
        });

        it('should let one dropdown opt out with scrollbar false', () => {
          const appWrapper = mountWithAppDefault(true, { scrollbar: false });

          expect(appWrapper.findComponent({ ref: 'popover' }).props('scrollbar')).toBe(false);
          appWrapper.unmount();
        });

        it('should not reach a DtPopover used on its own', () => {
          const popoverWrapper = mountWithAppDefault(true, {}, DtPopover);

          expect(popoverWrapper.props('scrollbar')).toBe(false);
          popoverWrapper.unmount();
        });
      });

      describe('When the app default is anything other than true', () => {
        it('should leave the popover on the native scrollbar', () => {
          const appWrapper = mountWithAppDefault('always');

          expect(appWrapper.findComponent({ ref: 'popover' }).props('scrollbar')).toBe(false);
          appWrapper.unmount();
        });
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When the dropdown is not open', () => {
      it('aria-expanded should be "false"', () => {
        mockProps = { open: false };

        updateWrapper();

        expect(anchorElement.attributes('aria-expanded')).toBe('false');
      });
    });

    describe('When the dropdown is open', () => {
      it('should forward popup attributes without overwriting the consumer ref', () => {
        expect(anchorElement.attributes('aria-expanded')).toBe('true');
        expect(anchorElement.attributes('aria-controls')).toBe(popoverContent.attributes('id'));
        expect(anchorElement.attributes('aria-haspopup')).toBe('menu');
        expect(consumerTrigger).toBe(anchorElement.element);
      });
    });
  });

  describe('Interactivity Tests', () => {
    beforeEach(() => {
      mockAttrs = { onHighlight: MOCK_HIGHLIGHT_STUB, 'onUpdate:open': MOCK_UPDATE_OPEN_STUB };

      updateWrapper();
    });

    describe('When the highlightIndex changes', () => {
      beforeEach(() => {
        wrapper.vm.setHighlightIndex(1);
      });

      it('should call listener', () => {
        expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalled();
      });

      it('should emit highlight event', () => {
        expect(wrapper.emitted().highlight.length).toBe(1);
      });
    });

    it('should pass listeners to the popover', async () => {
      await wrapper.findComponent(DtPopover).vm.$emit('update:open', false);

      expect(MOCK_UPDATE_OPEN_STUB).toHaveBeenCalledWith(false);
    });

    describe('When mouseleave is detected on the list wrapper', () => {
      it('should reset the highlightIndex', async () => {
        await listWrapper.trigger('mouseleave');

        expect(wrapper.vm.highlightIndex).toBe(-1);
      });
    });

    describe('When visually hidden close button is clicked', () => {
      it('should close the dropdown', async () => {
        await closeButton.trigger('click');

        expect(anchorElement.attributes('aria-expanded')).toBe('false');
      });
    });
  });
});

describe('Dropdown menu roles and controlled arrow opt-in', () => {
  let wrapper;
  let visibilityChanges;
  let actions;
  beforeEach(() => {
    visibilityChanges = vi.fn();
    actions = [];
    vi.stubGlobal('requestAnimationFrame', vi.fn());
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });
  const mountMenu = (props = {}, onKeydown, list, attrs = {}, stubs = { transition: false }) => {
    wrapper = mount(DtDropdown, {
      props: { open: true, visibilityChangeCallback: visibilityChanges, ...props },
      attrs: { onKeydown, ...attrs },
      slots: {
        anchor: attrs => h('button', {
          'data-qa': 'trigger',
          'aria-expanded': attrs['aria-expanded'],
        }, 'Choose'),
        list: list || (() => [
          h('li', { role: 'presentation', 'data-qa': 'heading' }, 'Choices'),
          h(DtListItem, { role: 'menuitemradio', id: 'radio:one', 'data-qa': 'radio-one', selected: true,
            navigationType: 'arrow-keys', onClick: () => actions.push('Alpha') }, () => 'Alpha'),
          h('li', { role: 'separator' }),
          h(DtListItem, { role: 'menuitem', id: 'action', 'data-qa': 'action-row',
            navigationType: 'arrow-keys',
            onClick: () => actions.push('Beta') }, () => 'Beta'),
          h(DtListItem, {
            role: 'menuitemradio', id: 'radio two', 'data-qa': 'radio-two',
            navigationType: 'arrow-keys',
            onClick: () => actions.push('Bravo'),
          }, () => h('span', { role: 'img', 'aria-label': 'Bravo icon', 'data-qa': 'nested-role' }, 'Bravo')),
          h('li', { role: 'menuitemradio', tabindex: -1 }, 'No ID'),
        ]),
      },
      global: { plugins: [DtFocustrapDirective], stubs },
      attachTo: document.body,
    });
    return wrapper.findComponent(DtPopover);
  };
  afterEach(() => { wrapper.unmount(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('preserves consumer popup classes alongside the arrow-key menu class', async () => {
    const popover = mountMenu({}, undefined, undefined, {
      'dialog-class': ['consumer-kebab', { 'consumer-active': true }],
      dialogClass: { 'consumer-camel': true, 'consumer-inactive': false },
    });
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    expect(content.classes()).toEqual(expect.arrayContaining([
      'consumer-kebab', 'consumer-active', 'consumer-camel', 'd-dropdown__menu--arrow-keys',
    ]));
    expect(content.classes()).not.toContain('consumer-inactive');
    for (const navigationType of ['tab', 'none']) {
      await wrapper.setProps({ navigationType });
      expect(content.classes()).not.toContain('d-dropdown__menu--arrow-keys');
      expect(content.classes()).toEqual(expect.arrayContaining([
        'consumer-kebab', 'consumer-active', 'consumer-camel',
      ]));
    }
    await wrapper.setProps({ navigationType: 'arrow-keys' });
    expect(content.classes()).toContain('d-dropdown__menu--arrow-keys');
    await wrapper.setProps({ dialogClass: 'consumer-updated', 'dialog-class': ['consumer-kebab-updated'] });
    expect(content.classes()).toEqual(expect.arrayContaining([
      'consumer-updated', 'consumer-kebab-updated', 'd-dropdown__menu--arrow-keys',
    ]));
    expect(content.classes()).not.toContain('consumer-camel');
    expect(content.classes()).not.toContain('consumer-kebab');
  });

  it('navigates mixed menu roles without changing the checked row', async () => {
    const popover = mountMenu();
    await flushPromises();
    const list = popover.findComponent({ ref: 'content' }).find('[data-qa="dt-dropdown-list-wrapper"]');
    const send = (key, code = key) => list.trigger('keydown', { key, code });
    await send('ArrowDown');
    expect(document.activeElement.id).toBe('radio:one');
    await send('ArrowDown');
    expect(document.activeElement.id).toBe('action');
    await send('b', 'KeyB');
    expect(document.activeElement.id).toBe('radio two');
    await send('End');
    expect(document.activeElement.id).toBe('radio two');
    await send('ArrowDown');
    expect(document.activeElement.id).toBe('radio:one');
    await send('ArrowUp');
    expect(document.activeElement.id).toBe('radio two');
    await send('Home');
    expect(document.activeElement.id).toBe('radio:one');
    expect(list.find('[data-qa="radio-one"]').attributes('aria-checked')).toBe('true');
    expect(list.find('[data-qa="radio-two"]').attributes('aria-checked')).toBe('false');
  });

  // Assistive technology can move focus onto the hidden Close; arrows return to the rows from there.
  it('returns arrows from a focused screen-reader Close to the first and last rows', async () => {
    const popover = mountMenu();
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    const close = content.get('[data-qa="dt-sr-only-close-button"]');
    const send = (target, key) => target.trigger('keydown', { key, code: key });
    // Start each press from the middle row so the result comes from Close, not from the row position.
    for (const [key, row] of [['ArrowDown', 'radio:one'], ['ArrowUp', 'radio two']]) {
      content.get('[data-qa="action-row"]').element.focus();
      await content.get('[data-qa="action-row"]').trigger('mousemove');
      close.element.focus();
      await send(close, key);
      expect(document.activeElement.id).toBe(row);
    }
  });

  it('targets the owning menu row when hovering nested-role content', async () => {
    const popover = mountMenu();
    await flushPromises();
    const list = popover.findComponent({ ref: 'content' });
    list.element.focus();
    await list.find('[data-qa="nested-role"]').trigger('mousemove');
    expect(document.activeElement.id).toBe('radio two');
    await list.get('[data-qa="action-row"]').trigger('mousemove');
    expect(document.activeElement.id).toBe('action');
    await list.get('[data-qa="action-row"]').trigger('keydown', { key: 'Enter', code: 'Enter' });
    await list.get('[data-qa="action-row"]').trigger('keydown', { key: ' ', code: 'Space' });
    expect(actions).toEqual(['Beta', 'Beta']);
    expect(wrapper.emitted('highlight')).toEqual([[1]]);
  });

  it('keeps focus off the hidden Close in an empty keyboard-opened menu', async () => {
    const popover = mountMenu({ open: null }, undefined, () => []);
    await wrapper.get('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    const close = content.get('[data-qa="dt-sr-only-close-button"]');
    for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End']) {
      expect(document.activeElement).not.toBe(close.element);
      await content.trigger('keydown', { key, code: key });
    }
    expect(document.activeElement).not.toBe(close.element);
  });

  it.each([
    { target: 'a consumer focus target', attrs: { initialFocusElement: '#refresh' }, focused: 'refresh' },
    { target: 'an unset focus target', attrs: { 'initial-focus-element': undefined }, focused: 'export' },
  ])('opens a menu with a disabled first row by keyboard onto $target', async ({ attrs, focused }) => {
    mountMenu({ open: null }, undefined, () => [
      h(DtListItem, { id: 'export', role: 'menuitem', navigationType: 'arrow-keys', disabled: true }, () => 'Export'),
      h(DtListItem, { id: 'rename', role: 'menuitem', navigationType: 'arrow-keys' }, () => 'Rename'),
      h(DtListItem, { id: 'refresh', role: 'menuitem', navigationType: 'arrow-keys' }, () => 'Refresh'),
    ], attrs);
    await wrapper.get('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    await flushPromises();
    expect(document.activeElement.id).toBe(focused);
  });

  it.each(['dialog', 'listbox'])('preserves legacy row boundaries with popup role=%s', async role => {
    const popover = mountMenu({ role });
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    expect(content.attributes('role')).toBe(role);
    expect(content.classes()).not.toContain('d-dropdown__menu--arrow-keys');
    await content.trigger('keydown', { key: 'End', code: 'End' });
    expect(document.activeElement.id).toBe('radio two');
    await content.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(document.activeElement.id).toBe('radio:one');
    await content.trigger('keydown', { key: 'ArrowUp', code: 'ArrowUp' });
    expect(document.activeElement.id).toBe('radio two');
  });

  it('preserves custom callbacks at the application row boundaries', async () => {
    const beginning = vi.fn();
    const end = vi.fn();
    const popover = mountMenu({ onBeginningOfList: beginning, onEndOfList: end });
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    await content.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    await content.trigger('keydown', { key: 'ArrowUp', code: 'ArrowUp' });
    expect(beginning).toHaveBeenCalledExactlyOnceWith();
    expect(document.activeElement.id).toBe('radio:one');
    await content.trigger('keydown', { key: 'End', code: 'End' });
    expect(document.activeElement.id).toBe('radio two');
    await content.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(end).toHaveBeenCalledExactlyOnceWith();
    expect(document.activeElement.id).toBe('radio two');
    expect(actions).toEqual([]);
  });

  it.each([false, true])('dismisses the owning Close without a choice event with showCloseButton=%s',
    async showCloseButton => {
      const foreign = mount(DtPopover, {
        props: { open: true, modal: false },
        slots: { anchor: () => h('button', { 'data-qa': 'foreign-trigger' }, 'Another popup') },
        global: { plugins: [DtFocustrapDirective], stubs: { transition: false } },
        attachTo: document.body,
      });
      try {
        const popover = mountMenu({ showCloseButton });
        await flushPromises();
        const content = popover.findComponent({ ref: 'content' });
        const close = content.get(showCloseButton
          ? '[data-qa="dt-popover-close"]'
          : '[data-qa="dt-sr-only-close-button"]');
        if (showCloseButton) await close.trigger('click');
        else await close.trigger('keydown', { key: ' ', code: 'Space' });
        await flushPromises();
        expect(wrapper.get('[data-qa="trigger"]').attributes('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(wrapper.get('[data-qa="trigger"]').element);
        expect(foreign.get('[data-qa="foreign-trigger"]').attributes('aria-expanded')).toBe('true');
        expect(wrapper.emitted('highlight')).toEqual([[-1]]);
        expect(actions).toEqual([]);
        expect(visibilityChanges.mock.calls).toEqual([[true], [false]]);
      } finally {
        foreign.unmount();
      }
    });

  it('preserves non-li rows without pointer-driven menu focus or highlight events', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItem, { id: 'div-first', role: 'menuitem', elementType: 'div',
        navigationType: 'arrow-keys' }, () => 'First'),
      h(DtListItem, { id: 'div-second', role: 'menuitem', elementType: 'div',
        navigationType: 'arrow-keys' }, () => 'Second'),
    ]);
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    content.element.focus();
    await content.get('#div-second').trigger('mousemove');
    expect(document.activeElement).toBe(content.element);
    expect(wrapper.emitted('highlight')).toBeUndefined();
  });

  it('navigates anchor arrows when initially open with the opt-in', async () => {
    mountMenu({ open: true, forwardAnchorArrowKeys: true });
    await flushPromises();
    await wrapper.find('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(visibilityChanges.mock.calls).toEqual([[true]]);
    expect(wrapper.emitted('keydown')[0][0].defaultPrevented).toBe(true);
    expect(document.activeElement.id).toBe('radio:one');
  });

  it('moves through menuitem and menuitemcheckbox rows with the arrow keys', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItem, { id: 'refresh', role: 'menuitem', navigationType: 'arrow-keys' }, () => 'Refresh'),
      h(DtListItem, { id: 'unread', role: 'menuitemcheckbox', navigationType: 'arrow-keys' }, () => 'Unread'),
      h(DtListItem, { id: 'muted', role: 'menuitemcheckbox', navigationType: 'arrow-keys' }, () => 'Muted'),
    ]);
    await flushPromises();
    const menu = popover.findComponent({ ref: 'content' });
    const press = async key => {
      await menu.trigger('keydown', { key, code: key });
      return document.activeElement.id;
    };
    expect(await press('ArrowDown')).toBe('refresh');
    expect(await press('ArrowDown')).toBe('unread');
    expect(await press('ArrowDown')).toBe('muted');
    expect(await press('ArrowUp')).toBe('unread');
  });

  it('preserves legacy highlight notifications when hovering a group heading', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItemGroup, { id: 'sort-options', heading: 'Sort order' }, () => [
        h(DtListItem, { id: 'newest', role: 'menuitemradio', selected: true,
          navigationType: 'arrow-keys' }, () => 'Newest'),
        h(DtListItem, { id: 'oldest', role: 'menuitemradio', navigationType: 'arrow-keys' }, () => 'Oldest'),
        h(DtListItem, { id: 'refresh', role: 'menuitem', navigationType: 'arrow-keys' }, () => 'Refresh'),
      ]),
    ]);
    await flushPromises();
    const list = popover.findComponent({ ref: 'content' });
    await list.get('#oldest').trigger('mousemove');
    expect(wrapper.emitted('highlight')).toEqual([[1]]);
    await list.get('#sort-options-heading').trigger('mousemove');
    await list.get('#sort-options-heading').trigger('mousemove');
    expect(wrapper.emitted('highlight')).toEqual([[1], [-1]]);
    expect(list.get('#oldest').classes()).not.toContain('d-list-item--highlighted');
    expect(document.activeElement.id).toBe('oldest');
    expect(list.get('#newest').attributes('aria-checked')).toBe('true');
  });

  it('moves the pointer highlight onto a disabled row while the menu keeps focus', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItem, {
        id: 'rename', 'data-qa': 'rename-row',
        role: 'menuitem', navigationType: 'arrow-keys',
      }, () => 'Rename'),
      h(DtListItem, {
        id: 'export', 'data-qa': 'export-row',
        role: 'menuitem', navigationType: 'arrow-keys', disabled: true,
      }, () => 'Export'),
      h(DtListItem, {
        id: 'refresh', 'data-qa': 'refresh-row',
        role: 'menuitem', navigationType: 'arrow-keys',
      }, () => 'Refresh'),
    ]);
    await flushPromises();
    const menu = popover.findComponent({ ref: 'content' });
    // Start with focus on an enabled row, so hovering the disabled one must move it.
    await menu.get('[data-qa="rename-row"]').trigger('mousemove');
    await menu.get('[data-qa="export-row"]').trigger('mousemove');
    // Focusing the row would show the keyboard focus ring under the pointer.
    expect(document.activeElement).toBe(menu.element);
    await menu.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(document.activeElement.id).toBe('refresh');
  });

  it('keeps Space from scrolling the menu while the pointer rests on a disabled row', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItem, {
        id: 'newest', 'data-qa': 'newest-row',
        role: 'menuitemradio', navigationType: 'arrow-keys',
      }, () => 'Newest'),
      h(DtListItem, {
        id: 'archived', 'data-qa': 'archived-row',
        role: 'menuitemradio', navigationType: 'arrow-keys', disabled: true,
      }, () => 'Archived'),
    ]);
    await flushPromises();
    const menu = popover.findComponent({ ref: 'content' });
    await menu.get('[data-qa="archived-row"]').trigger('mousemove');
    const space = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    menu.element.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
  });

  it('focuses a hovered disabled row when the menu content cannot take focus', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItem, {
        id: 'rename', 'data-qa': 'rename-row',
        role: 'menuitem', navigationType: 'arrow-keys',
      }, () => 'Rename'),
      h(DtListItem, {
        id: 'export', 'data-qa': 'export-row',
        role: 'menuitem', navigationType: 'arrow-keys', disabled: true,
      }, () => 'Export'),
    ], { contentTabindex: null });
    await flushPromises();
    const menu = popover.findComponent({ ref: 'content' });
    await menu.get('[data-qa="rename-row"]').trigger('mousemove');
    await menu.get('[data-qa="export-row"]').trigger('mousemove');
    // Leaving focus on Rename would let Enter activate a row the pointer isn't on.
    expect(document.activeElement.id).toBe('export');
  });

  describe('When the list has link rows', () => {
    // Mounts Rename and one more row, then rests the pointer on Rename so the next move starts from it.
    const mountWithRow = async (rowProps, content) => {
      const popover = mountMenu({}, undefined, () => [
        h(DtListItem, {
          id: 'rename', 'data-qa': 'rename-row', role: 'menuitem', navigationType: 'arrow-keys',
        }, () => 'Rename'),
        h(DtListItem, { role: 'menuitem', navigationType: 'arrow-keys', ...rowProps }, content),
      ]);
      await flushPromises();
      const menu = popover.findComponent({ ref: 'content' });
      await menu.get('[data-qa="rename-row"]').trigger('mousemove');
      return menu;
    };

    it('moves the pointer highlight and focus onto a link row from content inside it', async () => {
      const menu = await mountWithRow(
        { id: 'settings', 'data-qa': 'settings-row', href: '#settings' },
        () => h('span', { 'data-qa': 'settings-label' }, 'Settings'),
      );
      await menu.get('[data-qa="settings-label"]').trigger('mousemove');

      expect(document.activeElement.id).toBe('settings');
      expect(menu.get('[data-qa="settings-row"]').classes()).toContain('d-list-item--highlighted');
    });

    it('keeps focus on the menu for a hovered disabled link row', async () => {
      const menu = await mountWithRow(
        { id: 'settings', 'data-qa': 'settings-row', href: '#settings', disabled: true },
        () => 'Settings',
      );
      await menu.get('[data-qa="settings-row"]').trigger('mousemove');

      expect(document.activeElement).toBe(menu.element);
    });

    it('leaves the highlight on the focused row for a hovered link row the menu does not navigate', async () => {
      const menu = await mountWithRow(
        { id: 'calendar', 'data-qa': 'calendar-row', role: 'listitem', navigationType: 'tab', href: '#calendar' },
        () => 'Calendar',
      );
      await menu.get('[data-qa="calendar-row"]').trigger('mousemove');

      expect(document.activeElement.id).toBe('rename');
      expect(menu.get('[data-qa="rename-row"]').classes()).toContain('d-list-item--highlighted');
    });

    it('moves focus onto a disabled link row by arrow key', async () => {
      // The row's default navigation type, as a consumer that omits it gets.
      const menu = await mountWithRow(
        { id: 'settings', href: '#settings', disabled: true, navigationType: undefined },
        () => 'Settings',
      );
      await menu.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });

      // Focus left on Rename would let Enter activate a row the highlight isn't on.
      expect(document.activeElement.id).toBe('settings');
    });

    it('highlights a link row from list content inside it', async () => {
      const menu = await mountWithRow(
        { id: 'settings', href: '#settings', type: 'custom' },
        () => h('ul', [h('li', { 'data-qa': 'settings-detail' }, 'Settings')]),
      );
      await menu.get('[data-qa="settings-detail"]').trigger('mousemove');

      expect(document.activeElement.id).toBe('settings');
    });

    it('highlights a list item row through a plain link inside it', async () => {
      const menu = await mountWithRow(
        { id: 'help', type: 'custom' },
        () => h('a', { href: '#help', 'data-qa': 'help-link' }, 'Help'),
      );
      await menu.get('[data-qa="help-link"]').trigger('mousemove');

      expect(document.activeElement.id).toBe('help');
    });

    it('highlights a list item row through an anchor without an id styled as a list item', async () => {
      // A fresh pointer-opened menu: nothing is highlighted yet, so the highlight id is empty too.
      const popover = mountMenu({}, undefined, () => [
        h(DtListItem, { id: 'help', role: 'menuitem', navigationType: 'arrow-keys', type: 'custom' },
          () => h('a', { class: 'd-list-item', 'data-qa': 'help-anchor' }, 'Help')),
      ]);
      await flushPromises();
      const menu = popover.findComponent({ ref: 'content' });
      await menu.get('[data-qa="help-anchor"]').trigger('mousemove');

      expect(document.activeElement.id).toBe('help');
    });

    it('leaves Enter on a link row uncanceled for the browser to activate', async () => {
      const popover = mountMenu({}, undefined, () => [
        h(DtListItem, {
          id: 'settings', 'data-qa': 'settings-row', role: 'menuitem', navigationType: 'arrow-keys',
          href: '#settings', onClick: () => actions.push('Settings'),
        }, () => 'Settings'),
      ]);
      await flushPromises();
      const row = popover.findComponent({ ref: 'content' }).get('[data-qa="settings-row"]').element;
      row.focus();
      const enter = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
      row.dispatchEvent(enter);

      expect(enter.defaultPrevented).toBe(false);
      expect(actions).toEqual([]);
    });
  });

  it('keeps the menu context through a neutral wrapper and an explicitly labelled group', async () => {
    const popover = mountMenu({}, undefined, () => [
      h(DtListItemGroup, { id: 'sort-group', heading: 'Sort order' }, () => [
        h(DtListItem, { role: 'menuitemradio', selected: true, navigationType: 'arrow-keys' }, () => 'Newest'),
      ]),
      h(DtListItem, { role: 'menuitem', navigationType: 'arrow-keys' }, () => 'Refresh'),
    ]);
    await flushPromises();
    const menu = popover.findComponent({ ref: 'content' });
    const list = menu.find('[data-qa="dt-dropdown-list-wrapper"]');
    const group = list.find('[role="group"]');
    expect(menu.attributes('role')).toBe('menu');
    expect(list.attributes('role')).toBe('none');
    expect(group.find('[role="menuitemradio"]').element.parentElement).toBe(group.element);
    expect(group.element.parentElement).toBe(list.element);
    expect(group.element.parentElement.closest('ul:not([role]), ol:not([role])')).toBeNull();
    expect(list.find('[role="menuitem"]').element.parentElement).toBe(list.element);
  });

  it('keeps closing-content arrows out of the closed-anchor opening path', async () => {
    const popover = mountMenu({ open: true, forwardAnchorArrowKeys: true });
    await flushPromises();
    const content = popover.findComponent({ ref: 'content' });
    const list = content.find('[data-qa="dt-dropdown-list-wrapper"]');
    let releaseFocus;
    let focusRequested;
    const leaving = new Promise(resolve => { focusRequested = resolve; });
    vi.spyOn(popover.vm, 'getFirstFocusableElement').mockImplementationOnce(() => {
      focusRequested();
      return new Promise(resolve => { releaseFocus = resolve; });
    });
    await wrapper.setProps({ open: false });
    await leaving;
    await list.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(wrapper.emitted('keydown')).toHaveLength(1);
    expect(wrapper.emitted('keydown')[0][0].defaultPrevented).toBe(true);
    expect(wrapper.find('[data-qa="trigger"]').attributes('aria-expanded')).toBe('false');
    releaseFocus(wrapper.find('[data-qa="trigger"]').element);
    await flushPromises();
  });

  it.each([
    { code: 'ArrowUp', showCloseButton: false },
    { code: 'ArrowDown', showCloseButton: true },
  ])('preserves first-row keyboard focus on $code opening with showCloseButton=$showCloseButton',
    async ({ code, showCloseButton }) => {
      mountMenu({ open: null, showCloseButton });
      await wrapper.find('[data-qa="trigger"]').trigger('keydown', { key: code, code });
      await flushPromises();
      expect(wrapper.emitted('keydown')).toHaveLength(1);
      expect(document.activeElement.id).toBe('radio:one');
    });

  it('forwards one closed controlled arrow without suppressing an ancestor and forgets ignored modality', async () => {
    mountMenu({ open: false, forwardAnchorArrowKeys: true });
    const ancestor = vi.fn();
    wrapper.element.parentElement.addEventListener('keydown', ancestor);
    await wrapper.find('[data-qa="trigger"]').trigger('keydown', {
      key: 'ArrowDown', code: 'ArrowDown',
    });
    expect(wrapper.emitted('keydown')).toHaveLength(1);
    const event = wrapper.emitted('keydown')[0][0];
    expect(ancestor).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(false);
    await nextTick();
    await wrapper.find('[data-qa="trigger"]').trigger('click');
    await wrapper.setProps({ open: true });
    await flushPromises();
    expect(document.activeElement.getAttribute('role')).toBe('menu');
  });

  it('records keyboard modality before the parent accepts opening', async () => {
    mountMenu({ open: false, forwardAnchorArrowKeys: true }, () => {
      wrapper.setProps({ open: true });
    });
    await wrapper.find('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    await flushPromises();
    expect(visibilityChanges.mock.calls).toEqual([[true]]);
    expect(document.activeElement.id).toBe('radio:one');
  });

  it('keeps controlled anchor arrows silent by default', async () => {
    mountMenu({ open: false });
    await wrapper.find('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(wrapper.emitted('keydown')).toBeUndefined();
    expect(wrapper.find('[data-qa="trigger"]').attributes('aria-expanded')).toBe('false');
  });

  // DLT-4191: DtDropdown owns the menu's starting highlight.
  describe('initialHighlightId', () => {
    let scrolled;
    const rowsOf = (disabledId) => () => ['Alpha', 'Beta', 'Gamma', 'Delta'].map((label, i) => h(DtListItem, {
      id: `r${i + 1}`, role: 'menuitem', navigationType: 'arrow-keys', disabled: `r${i + 1}` === disabledId,
    }, () => label));
    const menuOf = popover => popover.findComponent({ ref: 'content' });
    // DtPopover reports `opened` once its show transition ends, which jsdom never runs.
    const settle = async popover => {
      menuOf(popover).vm.$emit('after-enter');
      await flushPromises();
    };
    const key = (popover, name, code = name) => menuOf(popover).trigger('keydown', { key: name, code });
    // The row DtListItem renders as highlighted.
    const highlightedRow = () => document.querySelector('.d-list-item--highlighted')?.id ?? '';
    const pointerOn = (popover, id) => menuOf(popover).get(`#${id}`).trigger('mousemove');
    // The enter and leave transitions stay stubbed: nothing completes until `settle`, as during a real fade.
    const hold = (props, list = rowsOf()) => mountMenu({ open: null, ...props }, undefined, list, {}, {});

    beforeEach(() => {
      scrolled = [];
      HTMLElement.prototype.scrollIntoView = function (options) { scrolled.push([this.id, options?.block]); };
    });
    afterEach(() => { delete HTMLElement.prototype.scrollIntoView; });

    it.each([
      ['a key', 'r1'],
      ['a click', ''],
    ])('opens as it always did without it: %s starts on %j', async (opening, highlighted) => {
      const popover = mountMenu({ open: null, forwardAnchorArrowKeys: true }, undefined, rowsOf());
      const trigger = wrapper.get('[data-qa="trigger"]');
      if (opening === 'a key') await trigger.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      else await trigger.trigger('click');
      await settle(popover);

      expect(highlightedRow()).toBe(highlighted);
    });

    // The first open of a menu nobody controls: DtPopover has no list to show until it renders the open, so applying
    // the row from a tick scheduled by its visibility watcher came before the list and missed it.
    it.each([
      ['a click', trigger => trigger.trigger('click')],
      ['ArrowDown', trigger => trigger.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' })],
    ])('highlights, focuses and scrolls to the row when %s opens a menu the first time, before it reports opened', async (_, open) => {
      hold({ initialHighlightId: 'r3' });

      await open(wrapper.get('[data-qa="trigger"]'));
      await flushPromises();

      expect([highlightedRow(), document.activeElement.id, scrolled, wrapper.emitted('opened')])
        .toEqual(['r3', 'r3', [['r3', 'nearest']], undefined]);
    });

    it('applies the row to a menu that is open when it mounts', async () => {
      mountMenu({ open: true, initialHighlightId: 'r3' }, undefined, rowsOf(), {}, {});
      await flushPromises();

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    it.each([
      ['a pointer on the first row', popover => pointerOn(popover, 'r1'), 'r1'],
      ['a pointer on another row', popover => pointerOn(popover, 'r2'), 'r2'],
      ['ArrowDown', popover => key(popover, 'ArrowDown'), 'r4'],
      ['ArrowUp', popover => key(popover, 'ArrowUp'), 'r2'],
      ['Home', popover => key(popover, 'Home'), 'r1'],
      ['End', popover => key(popover, 'End'), 'r4'],
      ['typing a letter', popover => key(popover, 'd', 'KeyD'), 'r4'],
    ])('lets %s during the enter transition win over the start row', async (_, input, expected) => {
      const popover = hold({ initialHighlightId: 'r3' });
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await flushPromises();

      await input(popover);
      expect(wrapper.emitted('opened')).toBeUndefined();
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual([expected, expected]);
    });

    // Tab moves focus out of the rows to the footer or Close: that is the person's input, and the end of the fade keeps it.
    it.each(['Tab', 'Shift+Tab'])('keeps focus where %s moved it during the enter transition', async name => {
      const popover = hold({ initialHighlightId: 'r3' }, () => [...rowsOf()(), h('button', { id: 'foot' }, 'Footer')]);
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await flushPromises();
      expect(document.activeElement.id).toBe('r3');

      await menuOf(popover).trigger('keydown', { key: 'Tab', code: 'Tab', shiftKey: name === 'Shift+Tab' });
      // The browser moves focus right after the keydown, before any timer, and the fade may end straight after it.
      document.getElementById('foot').focus();
      await nextTick();
      await settle(popover);

      expect(document.activeElement.id).toBe('foot');
    });

    it('leaves focus outside a non-modal menu that Tab left during the enter transition', async () => {
      const outside = document.body.appendChild(document.createElement('button'));
      outside.id = 'outside';
      try {
        const popover = hold({ initialHighlightId: 'r3', modal: false });
        await wrapper.get('[data-qa="trigger"]').trigger('click');
        await flushPromises();

        await menuOf(popover).trigger('keydown', { key: 'Tab', code: 'Tab' });
        outside.focus();
        await nextTick();
        await settle(popover);

        expect(document.activeElement.id).toBe('outside');
      } finally {
        outside.remove();
      }
    });

    // A disabled row is reachable by keyboard: DtDropdown focuses it, and the end of the fade keeps focus there.
    it('keeps focus on a disabled row an arrow key reached during the enter transition', async () => {
      const popover = hold({ initialHighlightId: 'r2' }, rowsOf('r3'));
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await flushPromises();

      await key(popover, 'ArrowDown');
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    // DtPopover reports no close for a leave a reopen cancelled, so the arrow that reopens finds the last open's state.
    it('starts on the row when an anchor arrow reopens the menu before its close finishes', async () => {
      const popover = hold({ initialHighlightId: 'r3' });
      const trigger = wrapper.get('[data-qa="trigger"]');
      await trigger.trigger('click');
      await settle(popover);
      await key(popover, 'ArrowUp');
      await key(popover, 'Escape');

      await trigger.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      await flushPromises();

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    it('starts on the row again when the menu reopens before its close finishes', async () => {
      const popover = hold({ open: false, initialHighlightId: 'r3' });
      await wrapper.setProps({ open: true });
      await settle(popover);
      await key(popover, 'ArrowUp');
      // The person's own choice, which the next open must not take for a start.
      expect(document.activeElement.id).toBe('r2');

      // Closed and opened again before DtPopover's leave transition ends: it never reports that close.
      await wrapper.setProps({ open: false });
      await wrapper.setProps({ open: true });
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    // An unset consumer binding counts as none, as the disabled-row focus correction already treats it.
    it('keeps focus on the start row when the consumer binds initialFocusElement to undefined', async () => {
      const popover = hold({ initialHighlightId: 'r3', initialFocusElement: undefined });
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await flushPromises();
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    // The prop is read when the menu opens: a change during the fade applies to the next open.
    it('starts on the row the opening read when initialHighlightId is cleared during the fade', async () => {
      const popover = hold({ initialHighlightId: 'r3', forwardAnchorArrowKeys: true });
      await wrapper.get('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      await flushPromises();

      await wrapper.setProps({ initialHighlightId: undefined });
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    it('opens as it always did when no row has the id and the pointer reaches a row during the fade', async () => {
      const popover = hold({ initialHighlightId: 'missing' });
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await flushPromises();

      await pointerOn(popover, 'r2');
      await settle(popover);

      expect(document.activeElement.id).not.toBe('r2');
    });

    it('does not keep the last open\'s highlight when the next open has no row with the id', async () => {
      const popover = hold({ open: false, initialHighlightId: 'r3' });
      await wrapper.setProps({ open: true });
      await settle(popover);
      await key(popover, 'ArrowUp');
      expect(highlightedRow()).toBe('r2');

      // Closed and opened again before DtPopover's leave transition ends, so no close was reported.
      await wrapper.setProps({ open: false });
      await wrapper.setProps({ initialHighlightId: 'missing' });
      await wrapper.setProps({ open: true });
      await settle(popover);

      expect(highlightedRow()).toBe('');
    });

    it('opens as it always did when no row has the id', async () => {
      const popover = mountMenu({ open: null, initialHighlightId: 'missing', forwardAnchorArrowKeys: true }, undefined, rowsOf());
      await wrapper.get('[data-qa="trigger"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      await settle(popover);

      expect(highlightedRow()).toBe('r1');
    });

    it('focuses a disabled start row, as an arrow key does', async () => {
      const popover = hold({ initialHighlightId: 'r3' }, rowsOf('r3'));
      await wrapper.get('[data-qa="trigger"]').trigger('click');
      await settle(popover);

      expect([highlightedRow(), document.activeElement.id]).toEqual(['r3', 'r3']);
    });

    it.each(['Enter', 'NumpadEnter'])('focuses the first row when %s on the trigger opens the menu', async code => {
      const popover = mountMenu({ open: null }, undefined, rowsOf());
      const trigger = wrapper.get('[data-qa="trigger"]');
      await trigger.trigger('keydown', { key: 'Enter', code });
      // The click the browser sends for Enter on a button.
      await trigger.trigger('click');
      await settle(popover);

      expect(document.activeElement.id).toBe('r1');
    });
  });
});
