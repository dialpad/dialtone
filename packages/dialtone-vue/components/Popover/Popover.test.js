import { DtDropdown } from '@/components/Dropdown';
import { DtListItem } from '@/components/ListItem';
import { DtModal } from '@/components/Modal';
import { defineComponent, h, nextTick, ref, Transition } from 'vue';
import { mount } from '@vue/test-utils';
import { DtPopover } from '@/components/Popover';
import { DtTooltip } from '@/components/Tooltip';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { flushPromises } from '@/common/utils';
import SrOnlyCloseButtonComponent from '@/common/sr_only_close_button.vue';
import { SCROLLBAR_ADAPTER_KEY } from '@/directives/scrollbar_directive/scrollbar_adapter_key';

const MOCK_DEFAULT_SLOT_MESSAGE = 'Message';
const MOCK_HEADER_CONTENT = 'Popover Title';
const MOCK_FOOTER_CONTENT = 'Popover Footer';

const baseProps = {
  id: 'popover-id',
  showCloseButton: true,
  initialFocusElement: 'first',
};
const baseSlots = {
  content: MOCK_DEFAULT_SLOT_MESSAGE,
  headerContent: MOCK_HEADER_CONTENT,
  footerContent: MOCK_FOOTER_CONTENT,
  anchor: '<template #anchor="{ attrs }">' +
                  '<button data-qa="dt-button" v-bind="attrs">Click me</button>' +
                '</template>',
};

let manualTransitions = false;
let mockProps = {};
let mockSlots = {};

describe('DtPopover Tests', () => {
  let wrapper;
  let popoverWindow;
  let anchor;
  let button;
  let mainContent;
  let headerContent;
  let footerContent;
  let closeButton;

  const updateWrapper = () => {
    wrapper = mount(DtPopover, {
      props: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        plugins: [DtFocustrapDirective],
        stubs: {
          transition: manualTransitions,
        },
      },
      attachTo: document.body,
    });

    popoverWindow = wrapper.findComponent({ ref: 'content' });
    anchor = wrapper.find('[data-qa="dt-popover-anchor"]');
    button = wrapper.find('[data-qa="dt-button"]');
    mainContent = popoverWindow.find('[data-qa="dt-popover-content"]');
    headerContent = wrapper.findComponent({ ref: 'popover__header' });
    footerContent = wrapper.findComponent({ ref: 'popover__footer' });
    closeButton = popoverWindow.find('[data-qa="dt-popover-close"]');
  };

  const completeTransition = async phase => {
    popoverWindow.vm.$emit(`after-${phase}`);
    await flushPromises();
  };

  beforeAll(() => {
    // RequestAnimationFrame and cancelAnimationFrame are undefined in the scope
    // Need to mock them to avoid error
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
    manualTransitions = false;
    vi.restoreAllMocks();
    wrapper.unmount();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  describe('Presentation Tests', () => {
    describe('When Popover is open', () => {
      beforeEach(async () => {
        await button.trigger('click');
      });

      it('should render the component', () => {
        expect(wrapper.exists()).toBe(true);
      });

      it('should render the popover', () => {
        expect(popoverWindow.exists()).toBe(true);
      });

      it.skip('should render the main content', () => {
        mainContent = wrapper.findComponent({ ref: 'popover__content' });

        expect(mainContent.text()).toBe(MOCK_DEFAULT_SLOT_MESSAGE);
      });

      it('should render the header content', () => {
        headerContent = wrapper.findComponent({ ref: 'popover__header' });

        expect(headerContent.text()).toBe(MOCK_HEADER_CONTENT);
      });

      it('should render the footer content', () => {
        footerContent = wrapper.findComponent({ ref: 'popover__footer' });

        expect(footerContent.text()).toBe(MOCK_FOOTER_CONTENT);
      });

      it('should render the anchor slot', () => {
        expect(anchor.text()).toBe('Click me');
      });

      it('should not render the visually hidden close button', () => {
        const buttonExists = wrapper.findComponent(SrOnlyCloseButtonComponent).exists();

        expect(buttonExists).toBe(false);
      });

      describe('When showCloseButton is false', () => {
        beforeEach(async () => {
          await wrapper.setProps({ showCloseButton: false });
        });

        it('should contain a visually hidden close button', async () => {
          const buttonExists = await wrapper.findComponent(SrOnlyCloseButtonComponent).exists();

          expect(buttonExists).toBe(true);
        });
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When open prop is true', () => {
      it('popover content is displayed', async () => {
        await wrapper.setProps({ open: true });

        expect(popoverWindow.isVisible()).toBe(true);
      });

      describe('When anchor is clicked', () => {
        it('should not close the popover', async () => {
          await button.trigger('click');

          expect(popoverWindow.isVisible()).toBe(true);
        });
      });
    });

    describe('When open prop is false', () => {
      beforeEach(async () => {
        await wrapper.setProps({ open: false });
      });

      it('popover content should not be displayed', async () => {
        expect(popoverWindow.isVisible()).toBe(false);
      });

      describe('When anchor is clicked', () => {
        it('should not open the popover', async () => {
          await button.trigger('click');

          expect(popoverWindow.isVisible()).toBe(false);
        });
      });

      describe('When anchor is clicked but it\'s disabled', () => {
        it('should not open the popover', async () => {
          button.element.disabled = 'disabled';
          await button.trigger('click');

          expect(popoverWindow.isVisible()).toBe(false);

          button.element.disabled = undefined;
        });
      });
    });

    describe('When openOnContext prop is true', () => {
      beforeEach(async () => {
        await wrapper.setProps({ openOnContext: true });
      });

      it('popover content should not be displayed', async () => {
        expect(popoverWindow.isVisible()).toBe(false);
      });

      describe('When anchor is clicked', () => {
        beforeEach(async () => {
          await button.trigger('click');
        });

        it('should not open the popover', () => {
          expect(popoverWindow.isVisible()).toBe(false);
        });
      });

      describe('When anchor is right-clicked', () => {
        it('should open the popover', async () => {
          await button.trigger('contextmenu');

          expect(popoverWindow.isVisible()).toBe(true);
        });
      });
    });

    describe('When open prop is unset (default behaviour)', () => {
      beforeEach(async () => {
        mockProps = { open: null };

        updateWrapper();
      });

      describe('When anchor is clicked', () => {
        beforeEach(async () => {
          await button.trigger('click');
        });

        it('should open the popover', async () => {
          expect(popoverWindow.isVisible()).toBe(true);
        });

        describe('When a "dt-popover-close" event is emitted in the window object', () => {
          it('should close opened popover', async () => {
            await button.trigger('click');

            window.dispatchEvent(new window.Event('dt-popover-close'));

            expect(popoverWindow.isVisible()).toBe(false);
          });
        });

        describe('When esc is pressed', () => {
          it('should close the popover', async () => {
            await popoverWindow.trigger('keydown', { key: 'Escape' });

            expect(popoverWindow.isVisible()).toBe(false);
          });
        });

        describe.skip('When close button is activated', () => {
          it('should close the popover', async () => {
            closeButton = wrapper.find('[data-qa="dt-popover-close"]');

            await closeButton.trigger('click');

            expect(popoverWindow.isVisible()).toBe(false);
          });
        });

        describe('When sr-only close button is enabled and activated', () => {
          it('should close the popover', async () => {
            await wrapper.setProps({ showCloseButton: false });
            await wrapper.findComponent(SrOnlyCloseButtonComponent).trigger('click');

            expect(popoverWindow.isVisible()).toBe(false);
          });
        });
      });
    });
  });

  it('completes real lazy-show enter and leave hooks', async () => {
    await button.trigger('click');
    await flushPromises();
    expect(wrapper.emitted('opened')[0][0]).toBe(true);
    await button.trigger('click');
    await flushPromises();
    expect(wrapper.emitted('opened')[1]).toEqual([false]);
  });

  describe('Popper Options Tests', () => {
    it('defaults the boundary to "clippingParents"', () => {
      const flipModifier = wrapper.vm.popperOptions().modifiers.find(modifier => modifier.name === 'flip');

      expect(flipModifier.options.boundary).toBe('clippingParents');
    });

    describe('When boundary prop is set', () => {
      beforeEach(() => {
        mockProps = { boundary: document.body };
        updateWrapper();
      });

      it('passes the boundary to the flip modifier options', () => {
        const flipModifier = wrapper.vm.popperOptions().modifiers.find(modifier => modifier.name === 'flip');

        expect(flipModifier.options.boundary).toBe(document.body);
      });
    });

    describe('When boundary prop changes while the popover is open', () => {
      it('updates the tippy instance with the new popperOptions', async () => {
        await wrapper.setProps({ open: true });
        const setPropsSpy = vi.spyOn(wrapper.vm.tip, 'setProps');

        await wrapper.setProps({ boundary: document.body });

        expect(setPropsSpy).toHaveBeenCalledWith({ popperOptions: wrapper.vm.popperOptions() });
      });
    });

    describe('When offset or fallbackPlacements are mutated in place', () => {
      it('passes the mutated offset to the tippy instance', async () => {
        mockProps = { open: true, offset: [0, 4] };
        updateWrapper();
        await flushPromises();

        const setPropsSpy = vi.spyOn(wrapper.vm.tip, 'setProps');
        wrapper.vm.offset[1] = 20;
        await wrapper.vm.$nextTick();

        expect(setPropsSpy).toHaveBeenCalledWith(expect.objectContaining({
          offset: [0, 20],
        }));
      });

      it('passes the mutated fallbackPlacements to the tippy instance', async () => {
        mockProps = { open: true, fallbackPlacements: ['auto'] };
        updateWrapper();
        await flushPromises();

        const setPropsSpy = vi.spyOn(wrapper.vm.tip, 'setProps');
        wrapper.vm.fallbackPlacements.push('bottom');
        await wrapper.vm.$nextTick();

        const { popperOptions } = setPropsSpy.mock.calls[0][0];
        const flipModifier = popperOptions.modifiers.find(modifier => modifier.name === 'flip');

        expect(flipModifier.options.fallbackPlacements).toEqual(['auto', 'bottom']);
      });
    });
  });

  describe('getReferenceClientRect fallback (DLT-3607)', () => {
    it('returns a zero rect instead of undefined when anchorEl is null', () => {
      wrapper.vm.anchorEl = null;

      const rect = wrapper.vm.getReferenceClientRect(false);

      expect(rect).toEqual({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0 });
    });
  });

  describe('When isOpen becomes true before an anchor element has been resolved (DLT-3607)', () => {
    it('does not initialize a tippy instance with a null anchor', async () => {
      wrapper.vm.isOpen = false;
      await wrapper.vm.$nextTick();
      wrapper.vm.anchorEl = null;
      const initSpy = vi.spyOn(wrapper.vm, 'initTippyInstance');

      wrapper.vm.isOpen = true;
      await wrapper.vm.$nextTick();

      expect(initSpy).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility Tests', () => {
    describe('When popover is open', () => {
      beforeEach(async () => {
        await wrapper.setProps({ open: true });
      });

      it('aria-expanded should be set correctly on the anchor', () => {
        expect(button.attributes('aria-expanded')).toBe('true');
      });

      it('aria-controls should be set correctly on the anchor', () => {
        expect(button.attributes('aria-controls')).toBe('popover-id');
      });

      it('aria-haspopup should be set correctly on the anchor', () => {
        expect(button.attributes('aria-haspopup')).toBe('dialog');
      });

      it('aria-hidden should be set correctly on the content window', () => {
        expect(popoverWindow.attributes('aria-hidden')).toBe('false');
      });

      it('aria-labelledby should be set correctly on the content window', () => {
        expect(popoverWindow.attributes('aria-labelledby')).toBe(wrapper.vm.labelledBy);
      });

      it('uses an explicit accessible label without an automatic label reference', async () => {
        await wrapper.setProps({ ariaLabel: 'Filter by' });

        expect(popoverWindow.attributes('aria-label')).toBe('Filter by');
        expect(popoverWindow.attributes('aria-labelledby')).toBeUndefined();
      });
    });

    describe('When popover is closed', () => {
      beforeEach(async () => {
        await wrapper.setProps({ open: false });
      });

      it('should have correct aria attributes on the anchor', async () => {
        expect(button.attributes('aria-expanded')).toBe('false');
      });

      it('should have correct aria attributes on the content window', async () => {
        expect(popoverWindow.attributes('aria-hidden')).toBe('true');
      });
    });
  });

  describe('Built-in menu close semantics', () => {
    it.each([
      { showCloseButton: false, modal: false },
      { showCloseButton: false, modal: true },
      { showCloseButton: true, modal: false },
      { showCloseButton: true, modal: true },
    ])('updates popup and native Close semantics with showCloseButton=$showCloseButton, modal=$modal',
      async ({ showCloseButton, modal }) => {
        wrapper.unmount();
        manualTransitions = true;
        mockProps = { role: 'dialog', showCloseButton, modal };
        updateWrapper();
        await button.trigger('click');
        await completeTransition('enter');
        const close = popoverWindow.get(showCloseButton
          ? '[data-qa="dt-popover-close"]'
          : '[data-qa="dt-sr-only-close-button"]');
        const nativeClose = close.element;
        expect(close.attributes('role')).toBeUndefined();
        expect(nativeClose.tagName).toBe('BUTTON');
        expect(nativeClose.tabIndex).toBe(0);

        await wrapper.setProps({ role: 'menu' });
        expect.soft(popoverWindow.attributes('aria-modal')).toBeUndefined();
        expect.soft(close.attributes('role')).toBe('menuitem');
        // Only the screen-reader-only Close leaves the menu Tab sequence; the visible Close stays tabbable.
        expect(nativeClose.tabIndex).toBe(showCloseButton ? 0 : -1);
        expect(close.attributes('aria-label')).toBe('Click to close');
        expect(close.element).toBe(nativeClose);
        await wrapper.setProps({ role: 'dialog' });
        expect(close.attributes('role')).toBeUndefined();
        expect(nativeClose.tabIndex).toBe(0);
        await wrapper.setProps({ role: 'menu' });

        nativeClose.focus();
        await close.trigger('click');
        expect(button.attributes('aria-expanded')).toBe('false');
        expect(wrapper.emitted('opened').map(([open]) => open)).toEqual([true]);
        await completeTransition('leave');
        expect(wrapper.emitted('opened').map(([open]) => open)).toEqual([true, false]);
        if (modal) expect(document.activeElement).toBe(button.element);
      });
  });

  describe('Focus trapping', () => {
    const MOCK_TRAP_CONTENT =
      '<button data-qa="trap-first">One</button><button data-qa="trap-last">Two</button>';

    describe('When modal and open', () => {
      beforeEach(async () => {
        mockProps = { modal: true };
        mockSlots = { content: MOCK_TRAP_CONTENT };

        updateWrapper();
        await wrapper.setProps({ open: true });
        await flushPromises();
      });

      it('wraps focus from the last element to the first on Tab', async () => {
        const first = popoverWindow.find('[data-qa="dt-popover-close"]').element;
        const last = popoverWindow.find('[data-qa="trap-last"]').element;

        last.focus();
        await popoverWindow.trigger('keydown', { key: 'Tab' });

        expect(document.activeElement).toBe(first);
      });

      it('wraps focus from the first element to the last on Shift+Tab', async () => {
        const first = popoverWindow.find('[data-qa="dt-popover-close"]').element;
        const last = popoverWindow.find('[data-qa="trap-last"]').element;

        first.focus();
        await popoverWindow.trigger('keydown', { key: 'Tab', shiftKey: true });

        expect(document.activeElement).toBe(last);
      });

      it('keeps the dialog exposed until dismissal restores focus', async () => {
        popoverWindow.get('[data-qa="trap-last"]').element.focus();
        let restore;
        let requested;
        const focusRequested = new Promise(resolve => { requested = resolve; });
        vi.spyOn(wrapper.vm, 'getFirstFocusableElement').mockImplementationOnce(() => {
          requested();
          return new Promise(resolve => { restore = resolve; });
        });
        await popoverWindow.trigger('keydown', { key: 'Escape' });
        await focusRequested;
        expect(button.attributes('aria-expanded')).toBe('false');
        expect(popoverWindow.attributes('aria-hidden')).toBe('false');
        restore(button.element);
        await flushPromises();
        expect(document.activeElement).toBe(button.element);
        expect(popoverWindow.attributes('aria-hidden')).toBe('true');
      });
    });

    describe('When not modal', () => {
      beforeEach(async () => {
        mockProps = { modal: false };
        mockSlots = { content: MOCK_TRAP_CONTENT };

        updateWrapper();
        await wrapper.setProps({ open: true });
        await flushPromises();
      });

      it('does not trap focus (Tab is not wrapped)', async () => {
        const last = popoverWindow.find('[data-qa="trap-last"]').element;

        last.focus();
        await popoverWindow.trigger('keydown', { key: 'Tab' });

        expect(document.activeElement).toBe(last);
      });
    });

    describe('When focustrap is true and not modal', () => {
      beforeEach(async () => {
        mockProps = { modal: false, focustrap: true };
        mockSlots = { content: MOCK_TRAP_CONTENT };

        updateWrapper();
        await wrapper.setProps({ open: true });
        await flushPromises();
      });

      it('wraps focus from the last element to the first on Tab', async () => {
        const first = popoverWindow.find('[data-qa="dt-popover-close"]').element;
        const last = popoverWindow.find('[data-qa="trap-last"]').element;

        last.focus();
        await popoverWindow.trigger('keydown', { key: 'Tab' });

        expect(document.activeElement).toBe(first);
      });

      it('wraps focus from the first element to the last on Shift+Tab', async () => {
        const first = popoverWindow.find('[data-qa="dt-popover-close"]').element;
        const last = popoverWindow.find('[data-qa="trap-last"]').element;

        first.focus();
        await popoverWindow.trigger('keydown', { key: 'Tab', shiftKey: true });

        expect(document.activeElement).toBe(last);
      });

      it('closes the popover on Escape', async () => {
        await popoverWindow.trigger('keydown', { key: 'Escape' });
        await flushPromises();

        expect(popoverWindow.attributes('aria-hidden')).toBe('true');
      });

      it('restores focus to the previously focused element on Escape', async () => {
        // Close so the directive deactivates, then set a known previous focus
        await wrapper.setProps({ open: false });
        await flushPromises();
        button.element.focus();

        // Reopen — directive activates and captures button as previousFocus
        await wrapper.setProps({ open: true });
        await flushPromises();

        await popoverWindow.trigger('keydown', { key: 'Escape' });
        await flushPromises();

        expect(document.activeElement).toBe(button.element);
      });
    });

    describe('When there are no focusable elements and the content ref is unset (DLT-3550)', () => {
      beforeEach(async () => {
        mockProps = { showCloseButton: false, initialFocusElement: 'first' };
        mockSlots = { content: 'No focusable elements here' };

        updateWrapper();
        await wrapper.setProps({ open: true });
        await flushPromises();
      });

      it('does not throw when a delayed after-enter callback fires against a stale content ref', () => {
        const domEl = wrapper.vm.$refs.popover__content;
        wrapper.vm.$refs.content = null;

        expect(() => wrapper.vm.focusFirstElementIfNeeded(domEl)).not.toThrow();
      });
    });
  });

  describe('When a press lands on a tooltip bubble anchored inside the popover content', () => {
    let tooltipWrapper;

    const mountPopoverWithTooltip = async () => {
      tooltipWrapper = mount(DtPopover, {
        props: { id: 'popover-tooltip-id', open: true },
        slots: {
          anchor: '<template #anchor="{ attrs }"><button v-bind="attrs">Click me</button></template>',
          content: () => h(DtTooltip, { delay: false, message: 'Tip text' }, {
            anchor: (attrs) => h('button', { ...attrs }, 'Item'),
            default: () => 'Tip text',
          }),
        },
        // Manual transitions: update:open(false) is emitted once the leave transition completes.
        global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
        attachTo: document.body,
      });
      await flushPromises();
      // The popover content is appended to body, so it is outside tooltipWrapper.
      document.body.querySelector('[data-qa="dt-tooltip-anchor"]').dispatchEvent(new MouseEvent('mouseenter'));
      await flushPromises();
    };

    const press = (el) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

    afterEach(() => {
      tooltipWrapper.unmount();
    });

    it('should keep the popover open', async () => {
      await mountPopoverWithTooltip();
      const bubble = document.body.querySelector('[data-qa="dt-tooltip"]');
      expect(bubble.closest('[data-tippy-root]')._tippy.state.isVisible).toBe(true);

      press(bubble);
      await flushPromises();
      tooltipWrapper.findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();

      expect(tooltipWrapper.emitted('update:open')?.some(([open]) => open === false) ?? false).toBe(false);
    });

    it('should still close the popover when the press lands outside it', async () => {
      await mountPopoverWithTooltip();

      press(document.body);
      await flushPromises();
      tooltipWrapper.findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();

      expect(tooltipWrapper.emitted('update:open')?.some(([open]) => open === false)).toBe(true);
    });
  });

  describe('Pass-through class props', () => {
    it('Should apply anchorClass to the anchor wrapper', () => {
      mockProps = { anchorClass: 'my-anchor-class' };
      updateWrapper();

      anchor = wrapper.find('[data-qa="dt-popover-anchor"]');

      expect(anchor.classes()).toContain('my-anchor-class');
    });
  });

  describe('contentMode Tests', () => {
    it('should set data-dt-mode on dialog when contentMode is set', () => {
      mockProps = { contentMode: 'dark' };
      updateWrapper();
      popoverWindow = wrapper.findComponent({ ref: 'content' });

      expect(popoverWindow.attributes('data-dt-mode')).toBe('dark');
    });

    it('should invert root mode when contentMode is invert', async () => {
      document.documentElement.setAttribute('data-dt-mode', 'light');
      mockProps = { contentMode: 'invert' };
      updateWrapper();
      await wrapper.vm.$nextTick();
      popoverWindow = wrapper.findComponent({ ref: 'content' });

      expect(popoverWindow.attributes('data-dt-mode')).toBe('dark');

      document.documentElement.removeAttribute('data-dt-mode');
    });
  });

  describe('When component is unmounting', () => {
    it('sets transition: none on content element to cancel in-flight transitions', () => {
      const contentEl = popoverWindow.element;
      wrapper.unmount();
      expect(contentEl.style.transition).toBe('none');
    });
  });

  it.each([DtPopover, DtDropdown])('preserves bubbling open-change DOM events through $name', async Component => {
    wrapper.unmount();
    const listener = vi.fn();
    const content = () => h(Component === DtDropdown ? DtListItem : 'button', {
      role: Component === DtDropdown ? 'menuitem' : undefined,
      'data-qa': 'custom-event',
      onClick: event => event.currentTarget.dispatchEvent(new CustomEvent('open-change', {
        bubbles: true, detail: 'consumer-state',
      })),
    }, Component === DtDropdown ? () => 'Dispatch' : 'Dispatch');
    wrapper = mount(Component, {
      props: { open: true, appendTo: 'parent', modal: false },
      attrs: { onOpenChange: listener },
      slots: { anchor: () => h('button', 'Open'), [Component === DtDropdown ? 'list' : 'content']: content },
      global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
      attachTo: document.body,
    });
    expect(listener).not.toHaveBeenCalled();
    await wrapper.get('[data-qa="custom-event"]').trigger('click');
    expect(listener.mock.calls).toEqual([[expect.objectContaining({ detail: 'consumer-state' })]]);
  });

  it.each([DtPopover, DtDropdown])('preserves an existing wrapper open-change around $name', async Component => {
    wrapper.unmount();
    const listener = vi.fn();
    const Wrapper = defineComponent({
      name: 'ExistingOverlayWrapper',
      props: { open: Boolean },
      watch: { open (value) { this.$emit('open-change', value); } },
      render () {
        return h(Component, { open: this.open }, {
          anchor: () => h('button', 'Open'),
          [Component === DtDropdown ? 'list' : 'content']: () => h(Component === DtDropdown ? 'li' : 'p',
            Component === DtDropdown ? { role: 'menuitem' } : {}, 'Action'),
        });
      },
    });
    wrapper = mount(Wrapper, {
      props: { open: false }, attrs: { onOpenChange: listener },
      global: { plugins: [DtFocustrapDirective], stubs: { transition: true } }, attachTo: document.body,
    });
    await wrapper.setProps({ open: true });
    await wrapper.setProps({ open: false });
    expect(listener.mock.calls).toEqual([[true], [false]]);
  });

  describe('logical visibility and transition generations', () => {
    let scrollWasLocked;
    let visibilityChanges;
    beforeEach(() => {
      scrollWasLocked = document.documentElement.classList.contains('d-of-hidden');
      document.documentElement.classList.remove('d-of-hidden');
      wrapper.unmount();
      manualTransitions = true;
      visibilityChanges = vi.fn();
      mockProps.visibilityChangeCallback = visibilityChanges;
      mockSlots.content = ({ close }) => h('button', { 'data-qa': 'inside', onClick: close }, 'Action');
      updateWrapper();
    });
    afterEach(() => {
      document.documentElement.classList.toggle('d-of-hidden', scrollWasLocked);
    });

    const suspendNextFocus = () => {
      let release;
      let started;
      const requested = new Promise(resolve => { started = resolve; });
      vi.spyOn(wrapper.vm, 'getFirstFocusableElement').mockImplementationOnce(() => {
        started();
        return new Promise(resolve => { release = resolve; });
      });
      return { requested, release: element => release(element) };
    };

    it('reports an initially open state during creation before terminal notifications', async () => {
      wrapper.unmount();
      let anchorRendered = false;
      const logicalChanges = [];
      mockProps = {
        open: true,
        visibilityChangeCallback: value => logicalChanges.push({ value, anchorRendered }),
      };
      mockSlots.anchor = ({ attrs }) => {
        anchorRendered = true;
        return h('button', { ...attrs, 'data-qa': 'dt-button' }, 'Open');
      };
      updateWrapper();
      await nextTick();
      expect(logicalChanges).toEqual([{ value: true, anchorRendered: false }]);
      expect(popoverWindow.attributes('aria-hidden')).toBe('false');
      expect(button.attributes('aria-expanded')).toBe('true');
      expect(wrapper.emitted('opened')).toBeUndefined();
      expect(wrapper.emitted('update:open')).toBeUndefined();
      await completeTransition('enter');
      expect(wrapper.emitted('opened')[0][0]).toBe(true);
      expect(wrapper.emitted('update:open')).toEqual([[true]]);
      expect(logicalChanges).toHaveLength(1);
    });

    it('notifies actual logical changes synchronously once per change', async () => {
      const opening = button.trigger('click');
      expect(visibilityChanges.mock.calls).toEqual([[true]]);
      await opening;
      const closing = popoverWindow.trigger('keydown', { key: 'Escape' });
      expect(visibilityChanges.mock.calls).toEqual([[true], [false]]);
      await closing;
      await popoverWindow.trigger('keydown', { key: 'Escape' });
      expect(visibilityChanges.mock.calls).toEqual([[true], [false]]);
      expect(wrapper.emitted('opened')).toBeUndefined();
    });

    it.each([null, false])('retains completed transition updates with open=%s', async open => {
      await wrapper.setProps({ open });
      if (open === null) await button.trigger('click');
      else await wrapper.setProps({ open: true });
      expect(wrapper.emitted('opened')).toBeUndefined();
      await completeTransition('enter');
      expect(wrapper.emitted('opened')[0][0]).toBe(true);
      await popoverWindow.find('[data-qa="inside"]').trigger('click');
      expect(wrapper.emitted('opened')).toHaveLength(1);
      await completeTransition('leave');
      expect(wrapper.emitted('opened')[1]).toEqual([false]);
      expect(wrapper.emitted('update:open')).toEqual(open === null ? undefined : [[true], [false]]);
    });

    it('does not treat a same-flush prop rewrite as a reopen request', async () => {
      await wrapper.setProps({ open: true });
      await popoverWindow.trigger('keydown', { key: 'Escape' });
      wrapper.setProps({ open: false });
      await wrapper.setProps({ open: true });
      expect(button.attributes('aria-expanded')).toBe('false');
      await wrapper.setProps({ open: false });
      await wrapper.setProps({ open: true });
      expect(button.attributes('aria-expanded')).toBe('true');
    });

    it('ignores a canceled leave without requiring an after-leave callback', async () => {
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
      await wrapper.setProps({ open: false });
      await wrapper.setProps({ open: true });
      expect(visibilityChanges.mock.calls).toEqual([[true], [false], [true]]);
      expect(wrapper.emitted('opened')).toHaveLength(1);
      expect(popoverWindow.attributes('aria-hidden')).toBe('false');
    });

    it('finishes initial focus before notifying a consumer that chooses another target', async () => {
      wrapper.unmount();
      mockSlots.content = () => [
        h('button', { 'data-qa': 'first-target' }, 'First'),
        h('input', { 'data-qa': 'consumer-target' }),
      ];
      mockProps.onOpened = open => {
        if (open) popoverWindow.get('[data-qa="consumer-target"]').element.focus();
      };
      updateWrapper();
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
      expect(document.activeElement).toBe(popoverWindow.get('[data-qa="consumer-target"]').element);
    });

    it('focuses a documented HTMLElement target inside the popover', async () => {
      await wrapper.setProps({ open: true });
      const target = popoverWindow.get('[data-qa="inside"]').element;
      await wrapper.setProps({ initialFocusElement: target });
      await completeTransition('enter');
      expect(document.activeElement).toBe(target);
      expect(wrapper.emitted('opened')[0][0]).toBe(true);
    });

    it('stops a running leave before stale focus and terminal effects after reopen', async () => {
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
      await wrapper.setProps({ open: false });
      const focus = suspendNextFocus();
      const contentButton = popoverWindow.find('[data-qa="inside"]').element;
      popoverWindow.vm.$emit('after-leave');
      await focus.requested;
      await wrapper.setProps({ open: true });
      contentButton.focus();
      focus.release(button.element);
      await flushPromises();
      expect(document.activeElement).toBe(contentButton);
      expect(document.documentElement.classList.contains('d-of-hidden')).toBe(true);
      expect(popoverWindow.element.isConnected).toBe(true);
      expect(wrapper.emitted('opened')).toHaveLength(1);
      expect(wrapper.emitted('update:open')).toEqual([[true]]);
      expect(popoverWindow.attributes('aria-hidden')).toBe('false');
    });

    it('stops a running enter before stale focus and terminal effects after close', async () => {
      await wrapper.setProps({ open: true });
      const focus = suspendNextFocus();
      button.element.focus();
      popoverWindow.vm.$emit('after-enter');
      await focus.requested;
      await wrapper.setProps({ open: false });
      focus.release(popoverWindow.find('[data-qa="inside"]').element);
      await flushPromises();
      expect(document.activeElement).toBe(button.element);
      expect(document.documentElement.classList.contains('d-of-hidden')).toBe(false);
      expect(wrapper.emitted('opened')).toBeUndefined();
      expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('keeps consumer focus when closing and replacing the initial target during enter', async () => {
      wrapper.unmount();
      mockProps = { modal: false };
      mockSlots.content = () => [
        h('button', {
          'data-qa': 'inside',
          onFocus: () => {
            wrapper.setProps({
              open: false,
              initialFocusElement: popoverWindow.find('[data-qa="replacement-target"]').element,
            });
            button.element.focus();
          },
        }, 'First action'),
        h('button', { 'data-qa': 'replacement-target' }, 'Next opening target'),
      ];
      updateWrapper();
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
      expect(document.activeElement).toBe(button.element);
      expect(button.attributes('aria-expanded')).toBe('false');
      expect(wrapper.emitted('opened')).toBeUndefined();
    });

    it('stops stale enter effects when a focus listener closes the popover', async () => {
      await wrapper.setProps({ initialFocusElement: 'dialog' });
      await wrapper.setProps({ open: true });
      popoverWindow.element.addEventListener('focus', async () => {
        await nextTick();
        await wrapper.setProps({ open: false });
      }, { once: true });
      await completeTransition('enter');
      expect(wrapper.emitted('opened')).toBeUndefined();
      expect(document.documentElement.classList.contains('d-of-hidden')).toBe(false);
      expect(button.attributes('aria-expanded')).toBe('false');
    });

    it('stops stale leave effects when a focus listener reopens the popover', async () => {
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
      await wrapper.setProps({ open: false });
      button.element.addEventListener('focus', async () => {
        await wrapper.setProps({ open: true });
      }, { once: true });
      await completeTransition('leave');
      expect(wrapper.emitted('opened')).toHaveLength(1);
      expect(document.documentElement.classList.contains('d-of-hidden')).toBe(true);
      expect(button.attributes('aria-expanded')).toBe('true');
    });

    describe('When a dialog opened from the popover takes focus before the popover finishes closing', () => {
      let dialog;
      let dialogInput;

      beforeEach(async () => {
        dialog = document.createElement('dialog');
        dialog.setAttribute('open', '');
        dialogInput = document.createElement('input');
        dialog.appendChild(dialogInput);
        document.body.appendChild(dialog);
        await wrapper.setProps({ open: true });
        await completeTransition('enter');
        await wrapper.setProps({ open: false });
        dialogInput.focus();
        await completeTransition('leave');
      });

      afterEach(() => {
        dialog.remove();
      });

      const addToPage = element => {
        document.body.appendChild(element);
        onTestFinished(() => element.remove());
      };

      const closeDialog = () => {
        dialogInput.blur();
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      };

      it('should leave focus in the dialog', () => {
        expect(document.activeElement).toBe(dialogInput);
      });

      it('should return focus to the anchor when the dialog closes', () => {
        closeDialog();

        expect(document.activeElement).toBe(button.element);
      });

      it('should return focus to the anchor when the closed dialog still holds focus', () => {
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));

        expect(document.activeElement).toBe(button.element);
      });

      it('should wait for the next close when the dialog reopened before the close event arrived', () => {
        dialog.dispatchEvent(new Event('close'));
        expect(document.activeElement).toBe(dialogInput);

        closeDialog();
        expect(document.activeElement).toBe(button.element);
      });

      it('should return focus to the anchor when the open dialog is removed', async () => {
        // Browsers don't fire close for a dialog that is removed while open.
        dialog.remove();
        await flushPromises();

        expect(document.activeElement).toBe(button.element);
      });

      it('should leave focus in the dialog when other elements are removed', async () => {
        const other = document.createElement('div');
        document.body.appendChild(other);
        await flushPromises();
        other.remove();
        await flushPromises();

        expect(document.activeElement).toBe(dialogInput);
      });

      it('should not return focus when other elements are removed while the open dialog has lost focus', async () => {
        const other = document.createElement('div');
        document.body.appendChild(other);
        dialogInput.blur();
        other.remove();
        await flushPromises();

        expect(document.activeElement).toBe(document.body);
      });

      it('should return focus only once', async () => {
        closeDialog();
        button.element.blur();
        dialog.dispatchEvent(new Event('close'));
        dialog.remove();
        await flushPromises();

        expect(document.activeElement).toBe(document.body);
      });

      it('should leave focus alone when the popover is unmounted before the dialog closes', () => {
        const anchorEl = button.element;
        wrapper.unmount();
        // Back on the page, so that a leftover listener could focus it.
        addToPage(anchorEl);
        closeDialog();

        expect(document.activeElement).toBe(document.body);
      });

      describe('When the anchor is replaced while the dialog is open', () => {
        let replacement;

        beforeEach(async () => {
          replacement = document.createElement('button');
          button.element.replaceWith(replacement);
          await flushPromises();
        });

        it('should return focus to the new anchor when the dialog closes', () => {
          closeDialog();

          expect(document.activeElement).toBe(replacement);
        });

        it('should leave focus in the dialog until it closes', () => {
          expect(document.activeElement).toBe(dialogInput);
        });

        it('should leave focus alone when the new anchor is gone too', () => {
          const onError = vi.fn();
          window.addEventListener('error', onError);
          replacement.remove();
          closeDialog();
          window.removeEventListener('error', onError);

          expect(document.activeElement).toBe(document.body);
          expect(onError).not.toHaveBeenCalled();
        });
      });

      describe('When a second dialog opens over the first', () => {
        let secondDialog;
        let secondInput;

        beforeEach(() => {
          secondDialog = document.createElement('dialog');
          secondDialog.setAttribute('open', '');
          secondInput = document.createElement('input');
          secondDialog.appendChild(secondInput);
          document.body.appendChild(secondDialog);
          secondInput.focus();
          dialog.removeAttribute('open');
          dialog.dispatchEvent(new Event('close'));
        });

        afterEach(() => {
          secondDialog.remove();
        });

        const closeSecondDialog = () => {
          secondDialog.removeAttribute('open');
          secondDialog.dispatchEvent(new Event('close'));
        };

        it('should leave focus in the second dialog when the first closes', () => {
          expect(document.activeElement).toBe(secondInput);
        });

        it('should return focus to the anchor when the second dialog closes', () => {
          secondInput.blur();
          closeSecondDialog();

          expect(document.activeElement).toBe(button.element);
        });

        it('should return focus to the anchor when the second dialog leaves focus in the closed first one', () => {
          dialogInput.focus();
          closeSecondDialog();

          expect(document.activeElement).toBe(button.element);
        });

        it('should return focus to the anchor when the second dialog is removed', async () => {
          secondDialog.remove();
          await flushPromises();

          expect(document.activeElement).toBe(button.element);
        });
      });

      it('should not move focus that something else took when the dialog closed', () => {
        const target = document.createElement('button');
        addToPage(target);
        target.focus();
        closeDialog();

        expect(document.activeElement).toBe(target);
      });

      describe('When the page has an iframe named "host"', () => {
        beforeEach(() => {
          // A browser exposes a named iframe as a document property that returns its window.
          Object.defineProperty(document, 'host', { value: window, configurable: true });
        });

        afterEach(() => {
          delete document.host;
        });

        it('should return focus to the anchor when the dialog closes', () => {
          closeDialog();

          expect(document.activeElement).toBe(button.element);
        });
      });

      describe('When the page runs inside an iframe', () => {
        let outerPage;

        beforeEach(() => {
          // jsdom can't run the tests inside an iframe, so a stand-in reports what the page around it has focused.
          outerPage = {};
          const frameElement = { getRootNode: () => outerPage };
          outerPage.activeElement = frameElement;
          vi.spyOn(document.defaultView, 'frameElement', 'get').mockReturnValue(frameElement);
          dialogInput.blur();
        });

        it('should return focus to the anchor when focus is in the iframe', () => {
          closeDialog();

          expect(document.activeElement).toBe(button.element);
        });

        it('should not take focus from an element in the page around the iframe', () => {
          outerPage.activeElement = document.createElement('button');
          closeDialog();

          expect(document.activeElement).toBe(document.body);
        });

        it('should not take focus from an element in the page around two nested iframes', () => {
          const topPage = { activeElement: document.createElement('button') };
          outerPage.defaultView = { frameElement: { getRootNode: () => topPage } };
          closeDialog();

          expect(document.activeElement).toBe(document.body);
        });
      });

      it('should not move focus to the anchor when the popover is open again', async () => {
        await wrapper.setProps({ open: true });
        await completeTransition('enter');
        document.activeElement.blur();
        closeDialog();

        expect(document.activeElement).toBe(document.body);
      });
    });

    describe.each([
      {
        location: 'a shadow root',
        createRoot: () => {
          const host = document.createElement('div');
          document.body.appendChild(host);
          const root = host.attachShadow({ mode: 'open' });
          return { host, root, container: root };
        },
      },
      {
        location: 'an iframe',
        createRoot: () => {
          const host = document.createElement('iframe');
          document.body.appendChild(host);
          const root = host.contentDocument;
          return { host, root, container: root.body };
        },
      },
      {
        location: 'an iframe inside a shadow root',
        createRoot: () => {
          // jsdom doesn't load an iframe inside a shadow root, so a button there stands in for the frame element.
          const host = document.createElement('div');
          const shadowHost = document.createElement('div');
          const iframe = document.createElement('iframe');
          host.append(shadowHost, iframe);
          document.body.appendChild(host);
          const frame = document.createElement('button');
          shadowHost.attachShadow({ mode: 'open' }).appendChild(frame);
          const root = iframe.contentDocument;
          Object.defineProperty(root.defaultView, 'frameElement', { value: frame });
          return { host, frame, root, container: root.body };
        },
      },
    ])('When the anchor and the dialog are in $location', ({ createRoot }) => {
      let host;
      let root;
      let outerFocus;
      let dialog;
      let dialogInput;

      beforeEach(async () => {
        const { frame, container, ...created } = createRoot();
        outerFocus = frame ?? created.host;
        ({ host, root } = created);
        container.appendChild(wrapper.element.parentElement);
        dialog = root.ownerDocument?.createElement('dialog') ?? root.createElement('dialog');
        dialog.setAttribute('open', '');
        dialogInput = dialog.ownerDocument.createElement('input');
        dialog.appendChild(dialogInput);
        container.appendChild(dialog);
        await wrapper.setProps({ open: true });
        await completeTransition('enter');
        await wrapper.setProps({ open: false });
        outerFocus.focus();
        dialogInput.focus();
        await completeTransition('leave');
      });

      afterEach(() => {
        host.remove();
      });

      const closeDialog = () => {
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      };

      it('should leave focus in the dialog', () => {
        expect(root.activeElement).toBe(dialogInput);
      });

      it('should return focus to the anchor when the dialog closes', () => {
        closeDialog();

        expect(root.activeElement).toBe(button.element);
      });

      it('should return focus to the anchor when the open dialog is removed', async () => {
        dialog.remove();
        await flushPromises();

        expect(root.activeElement).toBe(button.element);
      });

      it('should return focus to the anchor when no element on the page has focus', () => {
        dialogInput.blur();
        outerFocus.blur();
        expect(document.activeElement).toBe(document.body);
        closeDialog();

        expect(root.activeElement).toBe(button.element);
      });

      it.each([
        ['keeps its focused element', () => {}],
        ['has no focused element', () => dialogInput.blur()],
      ])('should not move focus that an element outside took while the dialog %s', (_, prepareDialog) => {
        const target = document.createElement('button');
        document.body.appendChild(target);
        onTestFinished(() => target.remove());
        prepareDialog();
        target.focus();
        closeDialog();

        expect(document.activeElement).toBe(target);
        expect(root.activeElement).not.toBe(button.element);
      });
    });

    describe('When the popover or its anchor is inside an open dialog', () => {
      let dialog;

      beforeEach(() => {
        dialog = document.createElement('dialog');
        dialog.setAttribute('open', '');
        document.body.appendChild(dialog);
      });

      afterEach(() => {
        dialog.remove();
      });

      it('should return focus to the anchor when the popover content still holds focus', async () => {
        await wrapper.setProps({ appendTo: dialog });
        await wrapper.setProps({ open: true });
        await completeTransition('enter');
        popoverWindow.get('[data-qa="inside"]').element.focus();
        expect(dialog.contains(document.activeElement)).toBe(true);
        await wrapper.setProps({ open: false });
        await completeTransition('leave');

        expect(document.activeElement).toBe(button.element);
      });

      it('should return focus to an anchor in the dialog when another element there has focus', async () => {
        dialog.appendChild(wrapper.element.parentElement);
        const dialogInput = document.createElement('input');
        dialog.appendChild(dialogInput);
        await wrapper.setProps({ open: true });
        await completeTransition('enter');
        await wrapper.setProps({ open: false });
        dialogInput.focus();
        await completeTransition('leave');

        expect(document.activeElement).toBe(button.element);
      });
    });

    describe('When a dropdown item opens a DtModal', () => {
      let modalInput;

      beforeEach(async () => {
        // jsdom has the open property but not the methods. Browsers fire close asynchronously.
        Object.assign(HTMLDialogElement.prototype, {
          show () { this.open = true; },
          close () {
            this.open = false;
            Promise.resolve().then(() => this.dispatchEvent(new Event('close')));
          },
        });
        wrapper.unmount();
        wrapper = mount({
          components: { DtDropdown, DtListItem, DtModal },
          data: () => ({ isModalOpen: false }),
          template: `<div>
            <dt-dropdown>
              <template #anchor="{ attrs }"><button data-qa="dt-button" v-bind="attrs">Actions</button></template>
              <template #list="{ close }">
                <dt-list-item role="menuitem" data-qa="menu-item" @click="isModalOpen = true; close()">
                  Rename
                </dt-list-item>
              </template>
            </dt-dropdown>
            <dt-modal v-model:open="isModalOpen" initial-focus-element="#new-name">
              <input id="new-name" data-qa="modal-input">
            </dt-modal>
          </div>`,
        }, {
          global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
          attachTo: document.body,
        });
        button = wrapper.get('[data-qa="dt-button"]');
        popoverWindow = wrapper.findComponent(DtPopover).findComponent({ ref: 'content' });
        await button.trigger('click');
        await completeTransition('enter');
        await popoverWindow.get('[data-qa="menu-item"]').trigger('click');
        await completeModalTransition('enter');
        modalInput = wrapper.get('[data-qa="modal-input"]');
        await completeTransition('leave');
      });

      afterEach(() => {
        // The modal closes its dialog when it unmounts.
        wrapper.unmount();
        delete HTMLDialogElement.prototype.show;
        delete HTMLDialogElement.prototype.close;
      });

      const completeModalTransition = async phase => {
        wrapper.findComponent(DtModal).findComponent(Transition).vm.$emit(`after-${phase}`);
        await flushPromises();
      };

      it('should keep focus in the modal', () => {
        expect(document.activeElement).toBe(modalInput.element);
      });

      it('should return focus to the anchor when the modal closes', async () => {
        await modalInput.trigger('keydown', { key: 'Escape' });
        await completeModalTransition('leave');

        expect(document.activeElement).toBe(button.element);
      });
    });

    it.each(['enter', 'leave'])('stops a suspended %s completion after disposal', async phase => {
      await wrapper.setProps({ open: true });
      if (phase === 'leave') await wrapper.setProps({ open: false });
      const focus = suspendNextFocus();
      const nativeFocus = vi.spyOn(button.element, 'focus');
      popoverWindow.vm.$emit(`after-${phase}`);
      await focus.requested;
      wrapper.unmount();
      focus.release(button.element);
      await flushPromises();
      expect(nativeFocus).not.toHaveBeenCalled();
      expect(wrapper.emitted('opened')).toBeUndefined();
      expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('does not forward or toggle boolean anchor arrows without opt-in', async () => {
      await wrapper.setProps({ open: false });
      let arrowEvent;
      button.element.addEventListener('keydown', event => { arrowEvent = event; }, { once: true });
      await button.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      expect(arrowEvent.defaultPrevented).toBe(true);
      expect(wrapper.emitted('keydown')).toBeUndefined();
      await wrapper.setProps({ forwardAnchorArrowKeys: true });
      await button.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      expect(wrapper.emitted('keydown')).toHaveLength(1);
      expect(button.attributes('aria-expanded')).toBe('false');
    });
  });

  describe('scroll lock release', () => {
    const root = document.documentElement;
    const isLocked = (lockClass = 'd-of-hidden') => root.classList.contains(lockClass);
    let otherPopovers;
    let parentBox;

    const openPopover = async () => {
      await wrapper.setProps({ open: true });
      await completeTransition('enter');
    };

    const mountOpenedPopover = async (id, attachTo = document.body) => {
      const popover = mount(DtPopover, {
        props: { ...baseProps, id, open: true },
        slots: baseSlots,
        global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
        attachTo,
      });
      otherPopovers.push(popover);
      popover.findComponent({ ref: 'content' }).vm.$emit('after-enter');
      await flushPromises();
      return popover;
    };

    const isParentBoxLowered = () => parentBox.classList.contains('d-zi-popover');

    beforeEach(() => {
      wrapper.unmount();
      manualTransitions = true;
      updateWrapper();
      otherPopovers = [];
      parentBox = document.createElement('div');
      parentBox.className = 'tippy-box';
      document.body.appendChild(parentBox);
    });

    afterEach(() => {
      otherPopovers.forEach(popover => popover.unmount());
      parentBox.remove();
      root.removeAttribute('data-overlayscrollbars');
    });

    it.each([
      ['d-of-hidden', false],
      ['d-scrollbar-disabled', true],
    ])('releases %s when unmounted while open', async (lockClass, overlayScrollbars) => {
      if (overlayScrollbars) root.setAttribute('data-overlayscrollbars', '');
      await openPopover();
      expect(isLocked(lockClass)).toBe(true);
      wrapper.unmount();
      expect(isLocked(lockClass)).toBe(false);
    });

    it('releases the lock when unmounted during the close transition', async () => {
      await openPopover();
      await wrapper.setProps({ open: false });
      wrapper.unmount();
      expect(isLocked()).toBe(false);
    });

    it('releases the lock it acquired after its anchor is detached', async () => {
      await openPopover();
      wrapper.element.remove();
      await wrapper.setProps({ open: false });
      await completeTransition('leave');
      expect(isLocked()).toBe(false);
    });

    it('releases the lock when modal is switched off while open and retakes it when switched back on', async () => {
      await openPopover();
      await wrapper.setProps({ modal: false });
      expect(isLocked()).toBe(false);
      await wrapper.setProps({ modal: true });
      expect(isLocked()).toBe(true);
    });

    it('moves the lock to the new anchor\'s context when the anchor is replaced while open', async () => {
      const nestedAnchor = document.createElement('button');
      parentBox.appendChild(nestedAnchor);
      await openPopover();
      await wrapper.setProps({ externalAnchorElement: nestedAnchor });
      expect(isLocked()).toBe(false);
      expect(isParentBoxLowered()).toBe(true);
      wrapper.unmount();
      expect(isParentBoxLowered()).toBe(false);
    });

    it('keeps the lock while the anchor is briefly missing', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const showAnchor = ref(true);
      wrapper.unmount();
      mockSlots.anchor = ({ attrs }) => (showAnchor.value ? h('button', attrs, 'Open') : null);
      updateWrapper();
      await openPopover();
      showAnchor.value = false;
      await flushPromises();
      showAnchor.value = true;
      await flushPromises();
      expect(isLocked()).toBe(true);
      wrapper.unmount();
      expect(isLocked()).toBe(false);
    });

    it('keeps a successor popover locked when the previous one finishes closing', async () => {
      await openPopover();
      await wrapper.setProps({ open: false });
      const successor = await mountOpenedPopover('successor-popover');
      await completeTransition('leave');
      expect(isLocked()).toBe(true);
      successor.unmount();
      expect(isLocked()).toBe(false);
    });

    it('keeps the parent popover z-index until the last open nested popover unmounts', async () => {
      parentBox.appendChild(wrapper.element);
      const sibling = await mountOpenedPopover('sibling-popover', parentBox);
      await openPopover();
      wrapper.unmount();
      expect(isParentBoxLowered()).toBe(true);
      sibling.unmount();
      expect(isParentBoxLowered()).toBe(false);
    });
  });

  describe('appendTo behavior', () => {
    describe('when anchor is inside a <dialog> element and appendTo is "body"', () => {
      it('should append the popover to the dialog element, not body', async () => {
        const dialogEl = document.createElement('dialog');
        document.body.appendChild(dialogEl);

        const localWrapper = mount(DtPopover, {
          props: { ...baseProps, open: null },
          slots: { ...baseSlots },
          global: { plugins: [DtFocustrapDirective], stubs: { transition: false } },
          attachTo: dialogEl,
        });

        const btn = localWrapper.find('[data-qa="dt-button"]');
        await btn.trigger('click');

        expect(localWrapper.vm.tip.popper.parentElement).toBe(dialogEl);

        localWrapper.unmount();
        document.body.removeChild(dialogEl);
      });
    });

    describe('when anchor is NOT inside a <dialog> element and appendTo is "body"', () => {
      it('should append the popover to document.body', async () => {
        const localWrapper = mount(DtPopover, {
          props: { ...baseProps, open: null },
          slots: { ...baseSlots },
          global: { plugins: [DtFocustrapDirective], stubs: { transition: false } },
          attachTo: document.body,
        });

        const btn = localWrapper.find('[data-qa="dt-button"]');
        await btn.trigger('click');

        expect(localWrapper.vm.tip.popper.parentElement).toBe(document.body);

        localWrapper.unmount();
      });
    });

    describe('when anchor is inside a <dialog> but appendTo is explicitly set', () => {
      it('should use the explicit appendTo target, bypassing dialog detection', async () => {
        const dialogEl = document.createElement('dialog');
        document.body.appendChild(dialogEl);

        const localWrapper = mount(DtPopover, {
          props: { ...baseProps, open: null, appendTo: 'parent' },
          slots: { ...baseSlots },
          global: { plugins: [DtFocustrapDirective], stubs: { transition: false } },
          attachTo: dialogEl,
        });

        const btn = localWrapper.find('[data-qa="dt-button"]');
        await btn.trigger('click');

        // 'parent' means the popover container element, not the dialog
        expect(localWrapper.vm.tip.popper.parentElement).not.toBe(dialogEl);

        localWrapper.unmount();
        document.body.removeChild(dialogEl);
      });
    });

    describe('scrim target (modal=true)', () => {
      const mountModalPopover = async (extraProps, attachTo) => {
        const localWrapper = mount(DtPopover, {
          props: { ...baseProps, open: true, modal: true, ...extraProps },
          slots: { ...baseSlots },
          global: { plugins: [DtFocustrapDirective], stubs: { transition: false } },
          attachTo,
        });
        await flushPromises();
        return localWrapper;
      };

      describe('when appendTo is "body" (default) and anchor is inside a <dialog>', () => {
        it('places the scrim in the dialog, matching the content target', async () => {
          const dialogEl = document.createElement('dialog');
          document.body.appendChild(dialogEl);

          const localWrapper = await mountModalPopover({}, dialogEl);
          const scrim = dialogEl.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(dialogEl);
          expect(localWrapper.vm.tip.popper.parentElement).toBe(dialogEl);

          localWrapper.unmount();
          document.body.removeChild(dialogEl);
        });
      });

      describe('when appendTo is "body" (default) and anchor is NOT inside a <dialog>', () => {
        it('places the scrim in document.body, matching the content target', async () => {
          const localWrapper = await mountModalPopover({}, document.body);
          const scrim = document.body.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(document.body);
          expect(localWrapper.vm.tip.popper.parentElement).toBe(document.body);

          localWrapper.unmount();
        });
      });

      describe('when appendTo is "parent"', () => {
        it('places the scrim under the anchor\'s parent element', async () => {
          const container = document.createElement('div');
          document.body.appendChild(container);

          const localWrapper = await mountModalPopover({ appendTo: 'parent' }, container);
          const scrim = container.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(localWrapper.vm.anchorEl.parentElement);

          localWrapper.unmount();
          document.body.removeChild(container);
        });
      });

      describe('when appendTo is "root"', () => {
        it('places the scrim in window.parent.document.body when same-origin', async () => {
          const localWrapper = await mountModalPopover({ appendTo: 'root' }, document.body);
          const scrim = document.body.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(window.parent.document.body);

          localWrapper.unmount();
        });

        it('falls back to the anchor\'s parent element when the parent window is cross-origin', async () => {
          // Matches the content's own fallback: initTippyInstance falls back to Tippy's
          // 'parent' sentinel (the anchor's parentElement) when window.parent throws.
          const originalParentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent');
          Object.defineProperty(window, 'parent', {
            configurable: true,
            get () {
              throw new Error('cross-origin');
            },
          });

          // window.parent is shared global state — restore it in finally so a failed
          // mount/assertion here can't leave every later test unable to access window.parent.
          let localWrapper;
          try {
            localWrapper = await mountModalPopover({ appendTo: 'root' }, document.body);
            const scrim = document.body.querySelector('[data-qa="dt-popover-scrim"]');

            expect(scrim.parentElement).toBe(localWrapper.vm.anchorEl.parentElement);
          } finally {
            localWrapper?.unmount();
            Object.defineProperty(window, 'parent', originalParentDescriptor);
          }
        });
      });

      describe('when appendTo is an explicit HTMLElement', () => {
        it('places the scrim in that element, matching the content target', async () => {
          const customTarget = document.createElement('div');
          document.body.appendChild(customTarget);

          const localWrapper = await mountModalPopover({ appendTo: customTarget }, document.body);
          const scrim = customTarget.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(customTarget);
          expect(localWrapper.vm.tip.popper.parentElement).toBe(customTarget);

          localWrapper.unmount();
          document.body.removeChild(customTarget);
        });
      });

      describe('when appendTo changes while the popover is already open', () => {
        it('does not move the scrim independently of the content (both stay put until reopened)', async () => {
          // The scrim target is resolved in initTippyInstance() at the same moment as the
          // content's target, not as a live computed off appendTo -- otherwise the scrim would
          // reactively follow a mid-open appendTo change while the already-rendered Tippy
          // content (which only re-resolves on open) stayed behind, drifting apart.
          const container = document.createElement('div');
          document.body.appendChild(container);

          const localWrapper = await mountModalPopover({}, document.body);
          const scrimParentBefore = document.body.querySelector('[data-qa="dt-popover-scrim"]').parentElement;
          const contentParentBefore = localWrapper.vm.tip.popper.parentElement;

          await localWrapper.setProps({ appendTo: 'parent' });

          const scrim = document.body.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(scrimParentBefore);
          expect(localWrapper.vm.tip.popper.parentElement).toBe(contentParentBefore);

          localWrapper.unmount();
          document.body.removeChild(container);
        });

        it('resolves both scrim and content to the new target on the next open', async () => {
          const container = document.createElement('div');
          document.body.appendChild(container);

          const localWrapper = await mountModalPopover({}, container);

          await localWrapper.setProps({ open: false });
          await flushPromises();
          await localWrapper.setProps({ appendTo: 'parent', open: true });
          await flushPromises();

          const scrim = container.querySelector('[data-qa="dt-popover-scrim"]');

          expect(scrim.parentElement).toBe(localWrapper.vm.anchorEl.parentElement);
          expect(localWrapper.vm.tip.popper.parentElement).toBe(localWrapper.vm.anchorEl.parentElement);

          localWrapper.unmount();
          document.body.removeChild(container);
        });
      });
    });
  });

  describe('When anchor slot content changes', () => {
    it('should attach the tippy instance to the new DOM node', async () => {
      const component = {
        template: `
          <dt-popover ref="popover" :open="open">
            <template #anchor>
              <div v-if="showAlternateAnchor" class="testanchor">Anchor 1</div>
              <div v-else class="testanchor">Anchor 2</div>
              <div v-if="showExtraneous">will not be the anchor</div>
            </template>
            <template #content>
              <div class="content">Hello</div>
            </template>
          </dt-popover>
        `,
        components: {
          DtPopover,
        },
        props: ['showAlternateAnchor', 'showExtraneous', 'open'],
      };
      const wrapper = mount(component, {
        props: { showAlternateAnchor: false },
        global: {
          plugins: [DtFocustrapDirective],
          stubs: {
            transition: false,
          },
        },
        attachTo: document.body,
      })

      let popoverWindow = wrapper.findComponent({ ref: 'popover' }).findComponent({ ref: 'content' });
      expect(popoverWindow.isVisible()).toBe(false);
      await wrapper.setProps({ open: true});
      expect(popoverWindow.isVisible()).toBe(true);
      await wrapper.setProps({ open: false});
      expect(popoverWindow.isVisible()).toBe(false);

      await wrapper.setProps({ showAlternateAnchor: true});
      popoverWindow = wrapper.findComponent({ ref: 'popover' }).findComponent({ ref: 'content' });

      expect(popoverWindow.isVisible()).toBe(false);
      await wrapper.setProps({ open: true});
      expect(popoverWindow.isVisible()).toBe(true);
      await wrapper.setProps({ open: false});
      expect(popoverWindow.isVisible()).toBe(false);

      await wrapper.setProps({ open: true});
      const popover = wrapper.findComponent({ ref: 'popover' });
      vi.spyOn(popover.vm, 'initTippyInstance');
      await wrapper.setProps({ showExtraneous: true });
      expect(popover.vm.initTippyInstance).not.toHaveBeenCalled();

      wrapper.unmount();
    });
  });

  // The Dialtone scrollbar on the content region. The scrollbar itself (OverlayScrollbars) has its own tests;
  // here a stand-in adapter records what DtPopover asks of it, and when.
  describe('scrollbar prop', () => {
    let frames;
    let resizeCallbacks;
    let observed;
    let unobserved;
    let scrollbarWrapper;

    const makeAdapter = ({ stylesheet = true } = {}) => ({
      // Whether overlayscrollbars.css is loaded where the element renders.
      hasStylesheet: vi.fn(() => stylesheet),
      create: vi.fn((el) => {
        const bar = document.createElement('div');
        bar.className = 'os-scrollbar';
        el.append(bar);
        return { bars: [bar], destroy: vi.fn(() => bar.remove()) };
      }),
    });

    const mountWithScrollbar = (props = {}, { adapter = makeAdapter(), transitionStubbed = true } = {}) => {
      scrollbarWrapper = mount(DtPopover, {
        props: { ...baseProps, open: true, scrollbar: true, ...props },
        slots: { ...baseSlots, content: '<ul data-qa="list"><li tabindex="-1" data-qa="row">One</li></ul>' },
        global: {
          plugins: [DtFocustrapDirective],
          provide: adapter ? { [SCROLLBAR_ADAPTER_KEY]: adapter } : {},
          stubs: { transition: transitionStubbed },
        },
        attachTo: document.body,
      });
      return adapter;
    };

    // The dialog is teleported: reach it through its component.
    const content = () => scrollbarWrapper.findComponent({ ref: 'content' }).find('[data-qa="dt-popover-content"]');
    const dialog = () => content().element.parentElement;
    const overflow = (el = content().element) => {
      Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 400 });
      Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 });
    };
    // Lets Vue apply pending updates, then runs `count` animation frames, then lets the creation task run.
    const runFrames = async (count) => {
      for (let i = 0; i < count; i++) {
        await nextTick();
        frames.splice(0).forEach(callback => callback(performance.now()));
      }
      await new Promise(resolve => setTimeout(resolve, 10));
    };
    // The popover's enter transition ends (Vue's after-enter), then the creation task runs.
    const enter = async () => {
      scrollbarWrapper.findComponent({ ref: 'content' }).vm.$emit('after-enter');
      await runFrames(3);
    };
    // The popover's leave transition ends (Vue's after-leave; the transition is stubbed here).
    const leave = async () => {
      scrollbarWrapper.findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await runFrames(0);
    };

    beforeEach(() => {
      frames = [];
      resizeCallbacks = [];
      observed = [];
      unobserved = [];
      vi.stubGlobal('ScrollTimeline', class {});
      vi.stubGlobal('requestAnimationFrame', (callback) => frames.push(callback));
      vi.stubGlobal('cancelAnimationFrame', (id) => { frames[id - 1] = () => {}; });
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { resizeCallbacks.push(callback); }
        observe (target, options) { observed.push({ target, options }); }
        unobserve (target) { unobserved.push(target); }
        disconnect () {}
      });
    });

    afterEach(() => {
      scrollbarWrapper?.unmount();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    describe('When scrollbar is not set', () => {
      it('should leave the content element exactly as today', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = mountWithScrollbar({ scrollbar: false });
        overflow();
        await runFrames(4);

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();
        expect(content().classes()).not.toContain('d-scrollbar');
        expect(adapter.create).not.toHaveBeenCalled();
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When scrollbar is on', () => {
      // overlayscrollbars.css hides the native scrollbar on this attribute, so a classic scrollbar's gutter is
      // never there to disappear when the Dialtone bar is created.
      it('should hide the native scrollbar before the popover first paints', async () => {
        mountWithScrollbar();
        await nextTick();

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeDefined();
      });

      it('should create the scrollbar on the content element once the enter transition has ended', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        await runFrames(3);

        expect(adapter.create).not.toHaveBeenCalled();

        await enter();

        expect(adapter.create).toHaveBeenCalledWith(content().element);
      });

      // Vue's after-enter waits for every property's transition; the opacity's own end can come first.
      it('should not start on the fade\'s end while another property is still moving', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        // jsdom doesn't expand the transition shorthand: the longhands, as `opacity .1s, transform .3s` gives.
        dialog().style.transitionProperty = 'opacity, transform';
        dialog().style.transitionDuration = '0.1s, 0.3s';
        await runFrames(1);
        dialog().dispatchEvent(Object.assign(new Event('transitionend'), { propertyName: 'opacity' }));
        await runFrames(0);

        expect(adapter.create).not.toHaveBeenCalled();
      });

      it('should create it once the popover\'s real enter transition reports its end', async () => {
        const adapter = mountWithScrollbar({ open: false }, { transitionStubbed: false });
        await scrollbarWrapper.setProps({ open: true });
        overflow();
        // Vue's Transition finds no CSS duration in jsdom and ends after its next frames.
        await runFrames(4);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      it('should add the Dialtone scrollbar theme once created', async () => {
        mountWithScrollbar();
        overflow();
        await enter();

        expect(content().classes()).toContain('d-scrollbar');
      });

      // Creating it inside a ResizeObserver callback would resize what it observes ("ResizeObserver loop" errors).
      it('should wait for the content to overflow, then create it in a task of its own', async () => {
        const adapter = mountWithScrollbar();
        await enter();

        expect(adapter.create).not.toHaveBeenCalled();

        overflow();
        resizeCallbacks.forEach(callback => callback([]));

        expect(adapter.create).not.toHaveBeenCalled();

        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      it('should create nothing if the popover closes before the enter transition ends', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        await scrollbarWrapper.setProps({ open: false });
        await enter();

        expect(adapter.create).not.toHaveBeenCalled();
      });

      it('should keep the scrollbar through a close and reopen', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        await enter();
        await scrollbarWrapper.setProps({ open: false });
        await scrollbarWrapper.setProps({ open: true });
        await enter();

        expect(adapter.create).toHaveBeenCalledTimes(1);
        expect(adapter.create.mock.results[0].value.destroy).not.toHaveBeenCalled();
      });

      it('should keep focus on the focused row when creating the scrollbar moves the rows', async () => {
        const adapter = makeAdapter();
        const create = adapter.create.getMockImplementation();
        // OverlayScrollbars re-appends the element's children when it initializes, which drops focus.
        adapter.create.mockImplementation((el) => {
          el.append(...el.children);
          return create(el);
        });
        mountWithScrollbar({}, { adapter });
        overflow();
        const row = content().find('[data-qa="row"]').element;
        row.focus();
        await enter();

        expect(document.activeElement).toBe(row);
      });
    });

    describe('When scrollbar is turned off after the scrollbar was created', () => {
      it('should remove it and give the native scrollbar back', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        await enter();
        await scrollbarWrapper.setProps({ scrollbar: false });

        expect(adapter.create.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();
        expect(content().classes()).not.toContain('d-scrollbar');
      });
    });

    describe('When the popover unmounts', () => {
      it('should remove the scrollbar', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        await enter();
        scrollbarWrapper.unmount();
        scrollbarWrapper = null;

        expect(adapter.create.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
      });
    });

    describe('When the browser has no scroll-driven animations', () => {
      it('should keep the native scrollbar and log nothing', async () => {
        vi.stubGlobal('ScrollTimeline', undefined);
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = mountWithScrollbar();
        overflow();
        await enter();

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();
        expect(adapter.create).not.toHaveBeenCalled();
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When the prop is on but the app never installed DtScrollbarDirective', () => {
      it('should render the same content element as with the prop off', async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        mountWithScrollbar({ scrollbar: false }, { adapter: null });
        await runFrames(3);
        const off = content().html();
        scrollbarWrapper.unmount();
        mountWithScrollbar({ scrollbar: true }, { adapter: null });
        await runFrames(3);

        expect(content().html()).toBe(off);
      });

      // One note for the whole app, naming what the reader set: DtDropdown's prop, DtPopover's, or the app default.
      it('should say once per app what is missing, naming DtDropdown and the app default', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        scrollbarWrapper = mount({
          components: { DtPopover },
          template: `<div>
            <dt-popover v-for="n in 2" :key="n" :id="'p' + n" open scrollbar>
              <template #anchor="{ attrs }"><button v-bind="attrs">Open</button></template>
              <template #content><p>Content</p></template>
            </dt-popover>
          </div>`,
        }, { global: { plugins: [DtFocustrapDirective] }, attachTo: document.body });
        await runFrames(3);

        expect(info).toHaveBeenCalledTimes(1);
        expect(info.mock.calls[0][0]).toMatch(/DtDropdown/);
        expect(info.mock.calls[0][0]).toMatch(/DROPDOWN_SCROLLBAR_DEFAULT_KEY/);
      });
    });

    describe('When the app never installed DtScrollbarDirective', () => {
      it('should keep the native scrollbar and say what is missing', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        mountWithScrollbar({}, { adapter: null });
        overflow();
        await runFrames(3);

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();
        expect(info).toHaveBeenCalledWith(expect.stringContaining('DtScrollbarDirective'));
      });
    });

    // Creating the scrollbar moves the content's children (an iframe would reload): without the stylesheet,
    // nothing is created at all.
    describe('When the app has the directive but not its stylesheet', () => {
      it('should keep the native scrollbar without creating it and say what is missing', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = mountWithScrollbar({}, { adapter: makeAdapter({ stylesheet: false }) });
        overflow();
        await enter();

        expect(adapter.create).not.toHaveBeenCalled();
        expect(info).toHaveBeenCalledWith(expect.stringContaining('overlayscrollbars.css'));
      });

      // Invariant: no creation without the stylesheet, and the native scrollbar stays. A stylesheet that arrives
      // later would otherwise hide the native scrollbar on the initialize attribute with no Dialtone bar to replace it.
      it('should drop the initialize attribute, then create it on a later open once the stylesheet is there', async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = makeAdapter();
        adapter.hasStylesheet.mockReturnValueOnce(false);
        mountWithScrollbar({}, { adapter });
        overflow();
        await enter();

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();

        await scrollbarWrapper.setProps({ open: false });
        await leave();
        await scrollbarWrapper.setProps({ open: true });
        await enter();

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      // A close and reopen in one task isn't a new open: the content never hid, so the native scrollbar stays until a
      // real one, and no scrollbar at all is never the result.
      it('should keep the native scrollbar through a close and reopen in one task after the stylesheet arrives', async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = makeAdapter();
        adapter.hasStylesheet.mockReturnValueOnce(false);
        mountWithScrollbar({ open: null }, { adapter });
        const anchor = scrollbarWrapper.find('[data-qa="dt-button"]').element;
        anchor.click();
        await nextTick();
        overflow();
        await enter();
        anchor.click();
        anchor.click();
        await runFrames(3);

        expect(content().attributes('data-overlayscrollbars-initialize')).toBeUndefined();
        expect(adapter.create).not.toHaveBeenCalled();
      });
    });

    // Invariant: a creation that throws leaves the popover native: no error escapes, focus stays, nothing is logged.
    describe('When creating the scrollbar throws', () => {
      it('should keep the native scrollbar and the focused row', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        const adapter = makeAdapter();
        adapter.create.mockImplementation(() => { throw new TypeError('unsupported keyframes'); });
        mountWithScrollbar({}, { adapter });
        overflow();
        const row = content().find('[data-qa="row"]').element;
        row.focus();
        await enter();

        expect(document.activeElement).toBe(row);
        expect(content().classes()).not.toContain('d-scrollbar');
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When the browser has no scroll-driven animations and the app never installed the directive', () => {
      it('should log nothing', async () => {
        vi.stubGlobal('ScrollTimeline', undefined);
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        mountWithScrollbar({}, { adapter: null });
        await runFrames(3);

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When the scheduling races the popover', () => {
      // The creation task is posted when the enter transition ends; a close before it runs ends that open cycle.
      it('should create nothing if the popover closes after creation is queued', async () => {
        const adapter = mountWithScrollbar();
        overflow();
        scrollbarWrapper.findComponent({ ref: 'content' }).vm.$emit('after-enter');
        await scrollbarWrapper.setProps({ open: false });
        await runFrames(3);

        expect(adapter.create).not.toHaveBeenCalled();
      });

      // Invariant: nothing is created for an open cycle that has ended. The content's change is seen before Vue
      // has applied the close, so the open state is read from the popover itself, not from the last render.
      it('should create nothing when the content changes in the same task as a close', async () => {
        const adapter = mountWithScrollbar();
        await enter();
        content().element.append(document.createElement('div'));
        overflow();
        scrollbarWrapper.setProps({ open: false });
        await runFrames(0);

        expect(adapter.create).not.toHaveBeenCalled();
      });
    });

    // While the prop is on, the native scrollbar is hidden from the start: the Dialtone one must follow even when no
    // new enter transition comes.
    describe('When the popover stays shown without a new enter transition', () => {
      it('should create it when the prop turns on while the popover is open', async () => {
        const adapter = mountWithScrollbar({ scrollbar: false });
        overflow();
        await enter();
        await scrollbarWrapper.setProps({ scrollbar: true });
        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      // v-show sees no change after a close and reopen in one task, so there's no enter transition to wait for.
      it('should still create it after a close and reopen in one task', async () => {
        const adapter = mountWithScrollbar({ open: null });
        const anchor = scrollbarWrapper.find('[data-qa="dt-button"]').element;
        anchor.click();
        await enter();
        anchor.click();
        anchor.click();
        await runFrames(0);
        content().element.append(document.createElement('div'));
        overflow();
        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });
    });

    // Invariant: content that starts to overflow after the popover opened creates it.
    describe('When the content starts to overflow after opening', () => {
      it('should create it when a child added later makes the content overflow', async () => {
        const adapter = mountWithScrollbar();
        await enter();
        // Already at its height limit: the element's own box doesn't change when a row is added.
        content().element.append(document.createElement('div'));
        overflow();
        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      it('should create it when text changed in place makes the content overflow', async () => {
        const adapter = mountWithScrollbar();
        await enter();
        content().find('[data-qa="row"]').element.firstChild.data = 'A label long enough to wrap';
        overflow();
        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      it('should create it when a row added inside a child makes the content overflow', async () => {
        const adapter = mountWithScrollbar();
        await enter();
        content().find('[data-qa="list"]').element.append(document.createElement('li'));
        overflow();
        await runFrames(0);

        expect(adapter.create).toHaveBeenCalledTimes(1);
      });

      // A child's padding or border can grow while its content box stays the same.
      it('should watch each child\'s border box', async () => {
        mountWithScrollbar();
        await enter();
        const list = content().find('[data-qa="list"]').element;

        expect(observed).toContainEqual({ target: list, options: { box: 'border-box' } });
      });

      it('should stop watching a child once it is removed', async () => {
        mountWithScrollbar();
        await enter();
        const list = content().find('[data-qa="list"]').element;
        list.remove();
        await runFrames(0);

        expect(unobserved).toContain(list);
      });
    });
  });
});
