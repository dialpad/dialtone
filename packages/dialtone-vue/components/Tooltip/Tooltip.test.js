import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h, shallowRef } from 'vue';
import DtTooltip from './Tooltip.vue';
import {
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_DIRECTIONS,
  TOOLTIP_DELAY_MS,
  TOOLTIP_LEAVE_DELAY_MS,
} from './TooltipConstants';

const MOCK_GET_ROOT_NODE = () => document;

// jsdom doesn't like this.anchor?.getRootNode() so use document.body.
const baseProps = { delay: false, appendTo: document.body };
const baseSlots = {
  default: 'Test message',
  anchor: `<template #anchor="attrs"><button data-qa="dt-button" v-bind="attrs">Hover me</button></template>`,
};

let mockProps = {};
let mockSlots = {};

describe('DtTooltip tests', () => {
  let wrapper;
  let tooltipContainer;
  let tooltip;
  let tippyContent;
  let tippyBox;
  let anchor;

  const updateWrapper = () => {
    wrapper = mount(DtTooltip, {
      props: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        stubs: {
          transition: false,
        },
      },
    });

    tooltipContainer = wrapper.find('[data-qa="dt-tooltip-container"]');
    tooltip = document.body.querySelector('[data-qa="dt-tooltip"]');
    tippyContent = document.body.querySelector('.tippy-content');
    tippyBox = document.body.querySelector('.tippy-box');
    anchor = wrapper.find('[data-qa="dt-tooltip-anchor"]');

    // Mock getRootNode after wrapper is created
    wrapper.vm.$el.getRootNode = MOCK_GET_ROOT_NODE;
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
    // manually unmount or else the jsdom persists between tests
    wrapper.unmount();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  describe('Presentation Tests', () => {
    describe('when tooltip is open', () => {
      beforeEach(() => {
        mockProps = { open: true };

        updateWrapper();
      });

      it('should render the component', () => {
        expect(wrapper.exists()).toBe(true);
      });

      it('should render the container', () => {
        expect(tooltipContainer.exists()).toBe(true);
      });

      it('should render the tooltip', () => {
        expect(tooltip).not.toBeNull();
      });

      it('should render the anchor', () => {
        expect(anchor.text()).toBe('Hover me');
      });

      it('should render the message', () => {
        expect(tooltip.textContent).toBe('Test message');
      });

      it('should render an arrow by default', () => {
        expect(wrapper.vm.tip.popper.querySelector('.tippy-svg-arrow')).not.toBeNull();
      });

      it('should not render an arrow initially when showArrow is false', () => {
        wrapper.unmount();
        mockProps = { open: true, showArrow: false };
        updateWrapper();

        expect(wrapper.vm.tip.popper.querySelector('.tippy-arrow, .tippy-svg-arrow')).toBeNull();
      });

      it('should remove the arrow when showArrow changes to false', async () => {
        await wrapper.setProps({ showArrow: false });

        expect(wrapper.vm.tip.popper.querySelector('.tippy-svg-arrow')).toBeNull();
      });

      it('should restore the arrow when showArrow changes to true', async () => {
        wrapper.unmount();
        mockProps = { open: true, showArrow: false };
        updateWrapper();

        await wrapper.setProps({ showArrow: true });

        expect(wrapper.vm.tip.popper.querySelector('.tippy-svg-arrow')).not.toBeNull();
      });

      describe('When tooltip content is a space character', () => {
        it('should not render the content', async () => {
          wrapper.unmount();
          mockProps = { open: true, message: ' ' };
          updateWrapper();
          expect(tippyContent.getAttribute('data-state')).not.toBe('visible');
        });
      });

      describe('When inverted is true', () => {
        it('should have the inverted class set', async () => {
          await wrapper.setProps({ open: true, inverted: true });
          expect([...tooltip.classList].includes(TOOLTIP_KIND_MODIFIERS.inverted)).not.toBeNull();
        });
      });

      describe('When contentMode is set', () => {
        it('should set data-dt-mode on tooltip content', async () => {
          await wrapper.setProps({ open: true, contentMode: 'dark' });

          expect(tooltip.getAttribute('data-dt-mode')).toBe('dark');
        });

        it('should invert root mode when contentMode is invert', async () => {
          document.documentElement.setAttribute('data-dt-mode', 'light');
          await wrapper.setProps({ open: true, contentMode: 'invert' });
          await wrapper.vm.$nextTick();

          expect(tooltip.getAttribute('data-dt-mode')).toBe('dark');

          document.documentElement.removeAttribute('data-dt-mode');
        });
      });

      it.each(TOOLTIP_DIRECTIONS)('when placement is %s should have correct data-placement attribute', async (placement) => {
        wrapper.unmount();
        mockProps = { open: true, placement, fallbackPlacements: [] };
        updateWrapper();

        await flushPromises();
        tippyBox = document.body.querySelector('.tippy-box');

        expect(tippyBox.getAttribute('data-placement')).toBe(placement);
      });

      describe('When offset or fallbackPlacements are mutated in place', () => {
        it('should pass the mutated offset to the tippy instance', async () => {
          wrapper.unmount();
          mockProps = { open: true, offset: [0, 12] };
          updateWrapper();
          await flushPromises();

          const setPropsSpy = vi.spyOn(wrapper.vm.tip, 'setProps');
          wrapper.vm.offset[1] = 20;
          await wrapper.vm.$nextTick();

          expect(setPropsSpy).toHaveBeenCalledWith(expect.objectContaining({
            offset: [0, 20],
          }));
        });

        it('should pass the mutated fallbackPlacements to the tippy instance', async () => {
          wrapper.unmount();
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
  });

  describe('Interactivity Tests', () => {
    describe('When open prop is true', () => {
      it('should display tooltip', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        expect(tippyContent.getAttribute('data-state')).toBe('visible');
      });
    });

    describe('When open prop is true and Escape is pressed', () => {
      it('should ask the parent to close and leave the tooltip to the prop', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await flushPromises();

        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
        expect(document.body.querySelector('.tippy-content').getAttribute('data-state')).toBe('visible');
      });

      it('should let later Escapes through when the parent keeps it open', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();
        const press = () => {
          const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
          document.body.dispatchEvent(event);
          return event;
        };

        expect(press().defaultPrevented).toBe(true);
        expect(press().defaultPrevented).toBe(false);
      });
    });

    describe('When open prop is false', () => {
      it('should not display tooltip', async () => {
        mockProps = { open: true };
        updateWrapper();
        await wrapper.setProps({ open: false });

        expect(tippyContent.getAttribute('data-state')).not.toBe('visible');
      });
    });

    describe('When open prop is unset (default behaviour)', () => {
      beforeEach(() => {
        mockProps = { open: null };
        updateWrapper();
      });

      describe('When mouseenter tooltip', () => {
        it('should display tooltip', async () => {
          await anchor.trigger('mouseenter');
          await flushPromises();
          tippyContent = document.body.querySelector('.tippy-content');

          expect(tippyContent.getAttribute('data-state')).toBe('visible');
        });
      });

      describe('When the pointer leaves the anchor', () => {
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';

        beforeEach(async () => {
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          await anchor.trigger('mouseenter');
          await anchor.trigger('mouseleave');
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should keep the tooltip open for the default 100 ms leave delay', async () => {
          await vi.advanceTimersByTimeAsync(99);

          expect(isVisible()).toBe(true);
        });

        it('should hide the tooltip after the default 100 ms leave delay', async () => {
          await vi.advanceTimersByTimeAsync(100);

          expect(isVisible()).toBe(false);
        });

        it('should stay open while the pointer rests on the tooltip', async () => {
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseenter'));
          await vi.advanceTimersByTimeAsync(500);

          expect(isVisible()).toBe(true);
        });

        it('should hide after the pointer leaves the tooltip', async () => {
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseenter'));
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseleave'));
          await vi.advanceTimersByTimeAsync(100);

          expect(isVisible()).toBe(false);
        });

        it('should stay open when the pointer returns to the anchor', async () => {
          await anchor.trigger('mouseenter');
          await vi.advanceTimersByTimeAsync(500);

          expect(isVisible()).toBe(true);
        });

        it('should keep focus where it is when the tooltip is clicked', () => {
          const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
          wrapper.vm.tip.popper.querySelector('.d-tooltip').dispatchEvent(press);

          expect(press.defaultPrevented).toBe(true);
        });

        it('should hide at once on Escape during the leave delay', async () => {
          await anchor.trigger('keydown', { code: 'Escape', key: 'Escape' });
          await flushPromises();

          expect(isVisible()).toBe(false);
        });
      });

      describe('When leaveDelay is set', () => {
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';

        const leaveAnchor = async (leaveDelay) => {
          mockProps = { open: null, leaveDelay };
          updateWrapper();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          await anchor.trigger('mouseenter');
          await anchor.trigger('mouseleave');
        };

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should hide at once when it is 0', async () => {
          await leaveAnchor(0);

          expect(isVisible()).toBe(false);
        });

        it('should keep the tooltip open for the whole time when it is 500', async () => {
          await leaveAnchor(500);
          await vi.advanceTimersByTimeAsync(499);

          expect(isVisible()).toBe(true);
        });

        it('should hide the tooltip when the time is up when it is 500', async () => {
          await leaveAnchor(500);
          await vi.advanceTimersByTimeAsync(500);

          expect(isVisible()).toBe(false);
        });
      });

      describe('When the tooltip is appended to the anchor parent', () => {
        // the bubble is not under document.body here, so ask tippy instead of the page
        const isVisible = () => wrapper.vm.tip.state.isVisible;
        let button;

        beforeEach(async () => {
          wrapper.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, appendTo: 'parent' };
          updateWrapper();
          button = wrapper.find('[data-qa="dt-button"]').element;
          await anchor.trigger('mouseenter');
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseenter'));
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should be shown inside the anchor wrapper, so moving back never re-enters it', () => {
          expect(isVisible()).toBe(true);
          expect(anchor.element.contains(wrapper.vm.tip.popper)).toBe(true);
        });

        it('should stay open when the pointer moves from the tooltip back onto the anchor', async () => {
          expect(isVisible()).toBe(true);
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseleave', { relatedTarget: button }));
          await vi.advanceTimersByTimeAsync(500);

          expect(isVisible()).toBe(true);
        });

        it('should still hide when the pointer moves from the tooltip to somewhere else', async () => {
          expect(isVisible()).toBe(true);
          wrapper.vm.tip.popper.dispatchEvent(new MouseEvent('mouseleave', { relatedTarget: document.body }));
          await vi.advanceTimersByTimeAsync(100);

          expect(isVisible()).toBe(false);
        });
      });

      describe('When leaveDelay is not a number from 0 to 2147483647', () => {
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';

        it('should be flagged by the prop validator (Vue never calls it for null)', () => {
          const { validator } = DtTooltip.props.leaveDelay;

          expect([-1, NaN, Infinity, 2147483648].some(validator)).toBe(false);
          expect([0, 100, 2147483647].every(validator)).toBe(true);
        });

        describe.each([null, NaN, -1, 2147483648])('with %s', (leaveDelay) => {
          beforeEach(async () => {
            mockProps = { open: null, leaveDelay };
            updateWrapper();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            await anchor.trigger('mouseenter');
            await anchor.trigger('mouseleave');
          });

          afterEach(() => {
            vi.useRealTimers();
          });

          it('should keep the tooltip open for the default 100 ms', async () => {
            await vi.advanceTimersByTimeAsync(99);

            expect(isVisible()).toBe(true);
          });

          it('should hide the tooltip after the default 100 ms', async () => {
            await vi.advanceTimersByTimeAsync(100);

            expect(isVisible()).toBe(false);
          });
        });
      });

      describe('When the tooltip is controlled', () => {
        it('should let the pointer through to what is under it', async () => {
          mockProps = { open: true };
          updateWrapper();
          await flushPromises();

          expect(wrapper.vm.tip.popper.style.pointerEvents).toBe('none');
        });
      });

      describe('When the tooltip is shown', () => {
        it('should describe the anchor and not mark it expanded', async () => {
          await anchor.trigger('mouseenter');
          await flushPromises();
          const button = wrapper.find('[data-qa="dt-button"]').element;
          const describedBy = button.getAttribute('aria-describedby');

          expect(describedBy).toBeTruthy();
          expect(document.getElementById(describedBy).textContent).toContain('Test message');
          expect(button.hasAttribute('aria-expanded')).toBe(false);
        });
      });

      describe('When the anchor gets focus and delay is on', () => {
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';
        let button;

        beforeEach(() => {
          // unmount the wrapper from the outer beforeEach before mounting the replacement, so two
          // tooltips never share document.body
          wrapper.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, delay: true };
          updateWrapper();
          button = wrapper.find('[data-qa="dt-button"]').element;
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should show at once for keyboard focus', async () => {
          // jsdom never matches :focus-visible, so stand in for a keyboard focus
          vi.spyOn(button, 'matches').mockImplementation(selector => selector === ':focus-visible');
          await anchor.trigger('focusin');
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should not show for focus that is not visible', async () => {
          const matches = vi.spyOn(button, 'matches').mockReturnValue(false);
          await anchor.trigger('focusin');
          await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);

          expect(isVisible()).toBe(false);

          // baseline: the same tooltip does render for focus that is visible
          matches.mockImplementation(selector => selector === ':focus-visible');
          await anchor.trigger('focusin');
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should still wait for the delay on pointer hover', async () => {
          await anchor.trigger('mouseenter');
          await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
          expect(isVisible()).toBe(false);

          await vi.advanceTimersByTimeAsync(1);
          expect(isVisible()).toBe(true);
        });
      });

      describe('When enterDelay is set', () => {
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';

        const mountWith = (props) => {
          // unmount the wrapper from the outer beforeEach before mounting the replacement, so two
          // tooltips never share document.body
          wrapper.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, ...props };
          updateWrapper();
        };

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should show on hover after the enter delay and not before', async () => {
          mountWith({ delay: true, enterDelay: 500 });
          await anchor.trigger('mouseenter');
          await vi.advanceTimersByTimeAsync(499);
          expect(isVisible()).toBe(false);

          await vi.advanceTimersByTimeAsync(1);
          expect(isVisible()).toBe(true);
        });

        it('should show at once when delay is false', async () => {
          mountWith({ delay: false, enterDelay: 500 });
          await anchor.trigger('mouseenter');
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should use the default delay for a negative value', async () => {
          mountWith({ delay: true, enterDelay: -1 });
          await anchor.trigger('mouseenter');
          await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
          expect(isVisible()).toBe(false);

          await vi.advanceTimersByTimeAsync(1);
          expect(isVisible()).toBe(true);
        });
      });

      describe('When Escape is pressed while focus is outside the anchor', () => {
        let outside;
        let outsideKeys;
        const isVisible = () => document.body.querySelector('.tippy-content')?.getAttribute('data-state') === 'visible';
        const pressEscape = () => {
          const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
          outside.dispatchEvent(event);
          return event;
        };

        beforeEach(async () => {
          outside = document.createElement('input');
          outsideKeys = vi.fn();
          outside.addEventListener('keydown', outsideKeys);
          document.body.appendChild(outside);
          outside.focus();
          await anchor.trigger('mouseenter');
          await flushPromises();
        });

        afterEach(() => {
          outside.remove();
        });

        it('should hide the tooltip', async () => {
          pressEscape();
          await flushPromises();

          expect(isVisible()).toBe(false);
        });

        it('should mark the first Escape as handled and still let other listeners see it', async () => {
          const event = pressEscape();

          expect(event.defaultPrevented).toBe(true);
          expect(outsideKeys).toHaveBeenCalledTimes(1);
        });

        it('should let a listener that checks defaultPrevented skip the first Escape only', async () => {
          const closeSomething = vi.fn();
          outside.addEventListener('keydown', (e) => { if (!e.defaultPrevented) closeSomething(); });
          pressEscape();
          await flushPromises();

          expect(closeSomething).not.toHaveBeenCalled();

          pressEscape();

          expect(closeSomething).toHaveBeenCalledTimes(1);
        });

        it('should not mark the next Escape as handled once the tooltip is hidden', async () => {
          pressEscape();
          await flushPromises();
          const event = pressEscape();

          expect(event.defaultPrevented).toBe(false);
          expect(outsideKeys).toHaveBeenCalledTimes(2);
        });

        it('should leave Escape to an input method that is composing', async () => {
          const event = new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true });
          outside.dispatchEvent(event);
          await flushPromises();

          expect(event.defaultPrevented).toBe(false);
          expect(isVisible()).toBe(true);
        });

        it('should leave Escape alone when WebKit reports an IME key code', async () => {
          const event = new KeyboardEvent('keydown', { key: 'Escape', keyCode: 229, bubbles: true, cancelable: true });
          outside.dispatchEvent(event);
          await flushPromises();

          expect(event.defaultPrevented).toBe(false);
          expect(isVisible()).toBe(true);
        });

        it('should keep the tooltip open when a composing Escape reaches the anchor', async () => {
          anchor.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', isComposing: true, bubbles: true, cancelable: true }));
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should keep the tooltip open when WebKit reports an IME key code on the anchor', async () => {
          anchor.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 229, bubbles: true, cancelable: true }));
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should ignore other keys', async () => {
          outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          await flushPromises();

          expect(isVisible()).toBe(true);
          expect(outsideKeys).toHaveBeenCalledTimes(1);
        });

        it('should let Escape through when there is no content to show', async () => {
          // replace the open tooltip from beforeEach with an empty one
          wrapper.unmount();
          mockSlots = { default: ' ' };
          updateWrapper();
          await anchor.trigger('mouseenter');
          await flushPromises();
          const event = pressEscape();

          expect(event.defaultPrevented).toBe(false);
        });

        it('should remove its document listener once unmounted', async () => {
          const removeSpy = vi.spyOn(document, 'removeEventListener');
          wrapper.unmount();
          const removedKeydown = removeSpy.mock.calls.some(([type, , capture]) => type === 'keydown' && capture === true);
          removeSpy.mockRestore();
          // remount so the shared afterEach can unmount again
          updateWrapper();

          expect(removedKeydown).toBe(true);
        });
      });

      describe('When focusout tooltip', () => {
        it('should display tooltip', async () => {
          await anchor.trigger('mouseenter');
          await anchor.trigger('focusout');
          await flushPromises();
          tippyContent = document.body.querySelector('.tippy-content');

          expect(tippyContent.getAttribute('data-state')).not.toBe('visible');
        });
      });
    });

    describe('When enabled prop is false', () => {
      describe('When mouseenter on anchor', () => {
        it('should not display tooltip', async () => {
          mockProps = { enabled: false };
          updateWrapper();

          await anchor.trigger('mouseenter');
          await flushPromises();
          tippyContent = document.body.querySelector('.tippy-content');

          expect(tippyContent).toBeNull();
        });
      });
    });

    describe('Z-index behavior with modals', () => {
      afterEach(() => {
        // Clean up any modal elements added during tests
        const modals = document.querySelectorAll('.d-modal, .d-modal--transparent');
        modals.forEach(modal => modal.remove());
      });

      it('should have higher z-index when modal is present', async () => {
        // Create a mock modal element in the DOM
        const modalElement = document.createElement('div');
        modalElement.className = 'd-modal';
        modalElement.setAttribute('aria-hidden', 'false');
        document.body.appendChild(modalElement);

        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        tippyBox = document.body.querySelector('.tippy-box');
        expect(tippyBox).not.toBeNull();

        // Get the z-index from the tooltip component's calculated value
        const tooltipZIndex = wrapper.vm.calculateAnchorZindex();

        // Modal z-index is 600, modal-element is 650, so tooltip should be 651
        expect(tooltipZIndex).toBe(651);
        expect(tooltipZIndex).toBeGreaterThan(650); // Greater than modal-element z-index
      });

      it('should have higher z-index when transparent modal is present', async () => {
        // Create a mock transparent modal element in the DOM
        const modalElement = document.createElement('div');
        modalElement.className = 'd-modal--transparent';
        modalElement.setAttribute('aria-hidden', 'false');
        document.body.appendChild(modalElement);

        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        tippyBox = document.body.querySelector('.tippy-box');
        expect(tippyBox).not.toBeNull();

        // Get the z-index from the tooltip component's calculated value
        const tooltipZIndex = wrapper.vm.calculateAnchorZindex();

        expect(tooltipZIndex).toBe(651);
        expect(tooltipZIndex).toBeGreaterThan(650); // Greater than modal-element z-index
      });

      it('should have higher z-index when native dialog modal is open', async () => {
        // Create a mock native dialog modal with [open] attribute
        const modalElement = document.createElement('dialog');
        modalElement.className = 'd-modal';
        modalElement.setAttribute('open', '');
        document.body.appendChild(modalElement);

        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        tippyBox = document.body.querySelector('.tippy-box');
        expect(tippyBox).not.toBeNull();

        // Get the z-index from the tooltip component's calculated value
        const tooltipZIndex = wrapper.vm.calculateAnchorZindex();

        expect(tooltipZIndex).toBe(651);
        expect(tooltipZIndex).toBeGreaterThan(650); // Greater than modal-element z-index
      });

      it('should have default z-index when no modal is present', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        tippyBox = document.body.querySelector('.tippy-box');
        expect(tippyBox).not.toBeNull();

        // Get the z-index from the tooltip component's calculated value
        const tooltipZIndex = wrapper.vm.calculateAnchorZindex();

        // Default tooltip z-index should be 400
        expect(tooltipZIndex).toBe(400);
      });
    });
  });

  describe('Reduced motion', () => {
    let motionQuery;

    beforeEach(() => {
      motionQuery = {
        matches: true,
        addEventListener: (type, handler) => { motionQuery.handler = handler; },
        removeEventListener: () => {},
      };
      vi.stubGlobal('matchMedia', vi.fn(() => motionQuery));
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const showThenHide = async () => {
      mockProps = { open: true };
      updateWrapper();
      await flushPromises();
      await wrapper.setProps({ open: false });
      await flushPromises();
    };

    it('should remove the tooltip at once when the OS asks for reduced motion', async () => {
      await showThenHide();

      expect(document.body.querySelector('.tippy-box')).toBeNull();
      expect(wrapper.emitted('shown')?.at(-1)).toEqual([false]);
    });

    it('should keep the fade when the OS does not ask for reduced motion', async () => {
      motionQuery.matches = false;
      await showThenHide();

      // the fade-out is still waiting for transitionend
      expect(document.body.querySelector('.tippy-box')).not.toBeNull();
    });

    it('should follow a change to the OS setting while mounted', async () => {
      motionQuery.matches = false;
      mockProps = { open: true };
      updateWrapper();
      await flushPromises();
      motionQuery.handler({ matches: true });
      await flushPromises();
      await wrapper.setProps({ open: false });
      await flushPromises();

      expect(document.body.querySelector('.tippy-box')).toBeNull();
    });
  });

  describe('appendTo behavior', () => {
    describe('when anchor is inside a <dialog> element and appendTo is "body"', () => {
      it('should append the tooltip to the dialog element, not body', async () => {
        const dialogEl = document.createElement('dialog');
        document.body.appendChild(dialogEl);

        const localWrapper = mount(DtTooltip, {
          props: { delay: false, appendTo: 'body', open: true },
          slots: { ...baseSlots },
          global: { stubs: { transition: false } },
          attachTo: dialogEl,
        });

        await flushPromises();

        const tippyBoxInDialog = dialogEl.querySelector('.tippy-box');
        expect(tippyBoxInDialog).not.toBeNull();

        localWrapper.unmount();
        document.body.removeChild(dialogEl);
      });
    });

    describe('when anchor is NOT inside a <dialog> element', () => {
      it('should append the tooltip to body', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        const tippyBoxInBody = document.body.querySelector('.tippy-box');
        expect(tippyBoxInBody).not.toBeNull();
      });
    });

    describe('when anchor is inside a <dialog> but appendTo is explicitly set to an HTMLElement', () => {
      it('should use the explicit appendTo target, bypassing dialog detection', async () => {
        const dialogEl = document.createElement('dialog');
        const explicitTarget = document.createElement('div');
        document.body.appendChild(dialogEl);
        document.body.appendChild(explicitTarget);

        const localWrapper = mount(DtTooltip, {
          props: { delay: false, appendTo: explicitTarget, open: true },
          slots: { ...baseSlots },
          global: { stubs: { transition: false } },
          attachTo: dialogEl,
        });

        await flushPromises();

        expect(explicitTarget.querySelector('.tippy-box')).not.toBeNull();
        expect(dialogEl.querySelector('.tippy-box')).toBeNull();

        localWrapper.unmount();
        document.body.removeChild(dialogEl);
        document.body.removeChild(explicitTarget);
      });
    });
  });
});

describe('DtTooltip one open at a time', () => {
  const wrappers = [];

  const mountTooltip = (message, props = {}) => {
    const wrapper = mount(DtTooltip, {
      props: { appendTo: document.body, delay: true, ...props },
      slots: {
        default: message,
        anchor: `<template #anchor="attrs"><button v-bind="attrs">${message} trigger</button></template>`,
      },
      global: { stubs: { transition: false } },
      attachTo: document.body,
    });
    wrapper.vm.$el.getRootNode = () => document;
    wrappers.push(wrapper);
    return wrapper;
  };

  const isVisible = (message) => [...document.body.querySelectorAll('.tippy-content')]
    .some(el => el.textContent.includes(message) && el.getAttribute('data-state') === 'visible');

  const anchorOf = (wrapper) => wrapper.find('[data-qa="dt-tooltip-anchor"]');

  // jsdom never matches :focus-visible, so stand in for a keyboard focus
  const focusByKeyboard = async (wrapper) => {
    const button = wrapper.find('button').element;
    vi.spyOn(button, 'matches').mockImplementation(selector => selector === ':focus-visible');
    await anchorOf(wrapper).trigger('focusin');
    await flushPromises();
  };

  const hover = async (wrapper) => {
    await anchorOf(wrapper).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
  };

  beforeAll(() => {
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.useRealTimers();
  });

  afterAll(() => {
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  it('should close a tooltip opened by keyboard focus when the pointer opens another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    await focusByKeyboard(mute);
    expect(isVisible('Mute')).toBe(true);

    await hover(hold);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Mute')).toBe(false);
  });

  it('should leave the focused tooltip closed when the pointer leaves the other one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    await hover(hold);

    await anchorOf(hold).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(false);
    expect(isVisible('Mute')).toBe(false);
  });

  it('should close a tooltip opened by the pointer when keyboard focus opens another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    await hover(mute);
    expect(isVisible('Mute')).toBe(true);

    await focusByKeyboard(hold);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Mute')).toBe(false);
  });

  it('should not open a tooltip still waiting out its delay once another has opened', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    await anchorOf(mute).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 100);
    await focusByKeyboard(hold);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Mute')).toBe(false);
  });

  it('should keep a tooltip controlled by the open prop open while another opens', async () => {
    mountTooltip('Onboarding hint', { open: true });
    await flushPromises();
    const hold = mountTooltip('Hold');

    await hover(hold);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Onboarding hint')).toBe(true);
  });

  it('should keep a tooltip open once the app takes control of it while it shows', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    await copy.setProps({ open: true });
    await flushPromises();

    await anchorOf(copy).trigger('mouseleave');
    await hover(hold);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Copied')).toBe(true);
  });

  it('should not take over from the open tooltip when the app gives up control', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    await copy.setProps({ open: true });
    await flushPromises();
    await anchorOf(copy).trigger('mouseleave');
    await hover(hold);

    // the app's "Copied" time is up while the pointer is on Hold
    await copy.setProps({ open: null });
    await flushPromises();

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Copied')).toBe(false);
  });

  it('should leave the open tooltip alone when one with no content gets hover', async () => {
    const mute = mountTooltip('Mute');
    const blank = mountTooltip(' ');
    await hover(mute);

    await hover(blank);

    expect(isVisible('Mute')).toBe(true);
  });

  it('should close a tooltip handed back by the app when another opened while the app had it', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    await copy.setProps({ open: true });
    await flushPromises();
    await anchorOf(copy).trigger('mouseleave');
    await hover(hold);
    await anchorOf(hold).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(1000);
    expect(isVisible('Hold')).toBe(false);

    await copy.setProps({ open: null });
    await flushPromises();

    expect(isVisible('Copied')).toBe(false);
  });

  it('should not cancel a pending hover when the app hands back a tooltip that already shows', async () => {
    const copy = mountTooltip('Copied', { open: true });
    await flushPromises();
    const hold = mountTooltip('Hold');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 100);

    await copy.setProps({ open: null });
    await vi.advanceTimersByTimeAsync(100);

    expect(isVisible('Hold')).toBe(true);
  });

  it('should keep a handed-back tooltip that shows when an empty one was handed back first', async () => {
    const blank = mountTooltip(' ', { open: false });
    const copy = mountTooltip('Copied', { open: true });
    await flushPromises();
    // opened through the prop, the content check keeps the empty one hidden
    await blank.setProps({ open: true });
    await flushPromises();

    await blank.setProps({ open: null });
    await copy.setProps({ open: null });
    await flushPromises();

    expect(isVisible('Copied')).toBe(true);
  });

  it('should keep a handed-back tooltip that shows when an empty one mounted open was handed back first', async () => {
    const blank = mountTooltip(' ', { open: true });
    const copy = mountTooltip('Copied', { open: true });
    await flushPromises();

    await blank.setProps({ open: null });
    await copy.setProps({ open: null });
    await flushPromises();

    expect(isVisible('Copied')).toBe(true);
  });

  it('should close an empty tooltip mounted open once the app hands it back', async () => {
    const blank = mountTooltip(' ', { open: true });
    const hold = mountTooltip('Hold');
    await flushPromises();

    await blank.setProps({ open: null });
    await hover(hold);

    const visible = document.body.querySelectorAll('.tippy-content[data-state="visible"]');
    expect(visible.length).toBe(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should not show a tooltip disabled during its delay, nor close the open one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(hold);
    await anchorOf(mute).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 100);

    await mute.setProps({ enabled: false });
    await vi.advanceTimersByTimeAsync(100);

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Mute')).toBe(false);
  });

  it('should not close other tooltips when a controlled tooltip opens', async () => {
    const hint = mountTooltip('Onboarding hint', { open: false });
    const hold = mountTooltip('Hold');
    await hover(hold);

    await hint.setProps({ open: true });
    await flushPromises();

    expect(isVisible('Onboarding hint')).toBe(true);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should keep a hovered tooltip open when the pointer crosses a neighbor on its way to the bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS - 20);
    await anchorOf(hold).trigger('mouseleave');
    mute.vm.tip.popper.dispatchEvent(new MouseEvent('mouseenter'));
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should open the neighbor once the hovered tooltip closes when the pointer does not reach its bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS - 1);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should not open a neighbor the pointer left before the open tooltip closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(20);
    await anchorOf(hold).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS - 20 + 1);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should still open a waiting neighbor when focus that is not from the keyboard lands on the open tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    // for example a popover handing focus back to its anchor
    await anchorOf(mute).trigger('focusin');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should not let a tooltip with no content stop a waiting neighbor', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const empty = mountTooltip('', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    // no mouseleave on Hold: the empty tooltip's anchor could sit inside Hold's
    await anchorOf(empty).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should open a waiting neighbor after the hover delay when the open tooltip has a longer leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should not hold back a neighbor with a delay when the open tooltip has a longer leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold');
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await hover(hold);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should not open a waiting neighbor when Escape closes the open tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should not open a waiting neighbor once keyboard focus opens another tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    await focusByKeyboard(park);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Park')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should keep a waiting neighbor open once keyboard focus opens it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    await focusByKeyboard(hold);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should show a tooltip at once, with no fade, when the pointer reaches it soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);
    expect(isVisible('Mute')).toBe(false);

    await vi.advanceTimersByTimeAsync(100);
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(0);

    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).toBe('0ms');
  });

  it('should show a neighbor with no hover delay or fade as soon as the open tooltip closes', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS - 1);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).toBe('0ms');
  });

  it('should show a neighbor with a long enterDelay as soon as the open tooltip closes', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { enterDelay: 500 });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    expect(isVisible('Hold')).toBe(true);
  });

  it.each([0, 500])('should wait at most 300 ms for a leaving neighbor whatever its enterDelay (%s)', async (enterDelay) => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold', { delay: false, enterDelay });
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);

    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    expect(isVisible('Hold')).toBe(true);
  });

  it('should keep the open tooltip when the pointer crosses a neighbor with a hover delay on its way to the bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);

    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS - 20);
    await anchorOf(hold).trigger('mouseleave');
    mute.vm.tip.popper.dispatchEvent(new MouseEvent('mouseenter'));
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should fade in a crossed neighbor that the app opens later', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await anchorOf(hold).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(1000);

    await hold.setProps({ open: true });
    await flushPromises();

    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).not.toBe('0ms');
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after Escape closed another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after leaving a controlled one', async () => {
    const hint = mountTooltip('Onboarding hint', { open: true });
    const hold = mountTooltip('Hold');
    await flushPromises();
    await anchorOf(hint).trigger('mouseenter');
    await anchorOf(hint).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Onboarding hint')).toBe(true);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should fade in a tooltip opened by keyboard focus soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    await focusByKeyboard(hold);

    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).not.toBe('0ms');
  });

  it('should wait the hover delay for a tooltip the pointer reaches well after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS + 400);

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should wait the hover delay once the tooltip the pointer just left is removed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);
    mute.unmount();

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);

    expect(isVisible('Hold')).toBe(false);
  });

  it('should keep a tooltip opened by keyboard focus when the pointer passes over a neighbor soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    const park = mountTooltip('Park');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);
    await focusByKeyboard(hold);

    await anchorOf(park).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(50);
    await anchorOf(park).trigger('mouseleave');

    expect(isVisible('Hold')).toBe(true);
    expect(isVisible('Park')).toBe(false);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after Escape closed one that opened at once', async () => {
    const one = mountTooltip('One');
    const two = mountTooltip('Two');
    const three = mountTooltip('Three');
    await hover(one);
    await anchorOf(one).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);
    await anchorOf(two).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(0);
    expect(isVisible('Two')).toBe(true);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await vi.advanceTimersByTimeAsync(20);
    await anchorOf(two).trigger('mouseleave');
    await anchorOf(three).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Three')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Three')).toBe(true);
  });

  it('should show the next tooltip at once after the pointer leaves one with no leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 0 });
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(0);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should wait the hover delay for a neighbor when the pointer leaves a tooltip opened by keyboard focus', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    await anchorOf(mute).trigger('mouseenter');
    await anchorOf(mute).trigger('mouseleave');

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after leaving one opened by keyboard focus', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    await anchorOf(mute).trigger('mouseenter');
    await anchorOf(mute).trigger('mouseleave');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);
    expect(isVisible('Mute')).toBe(false);

    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
    expect(isVisible('Hold')).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(isVisible('Hold')).toBe(true);
  });

  it('should show a waiting tooltip with no fade when a click focuses its anchor', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    // jsdom never matches :focus-visible, so this is focus from a click
    await anchorOf(hold).trigger('focusin');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).toBe('0ms');
  });

  it('should let go of a tooltip the pointer left once it closes, and still skip the delay for the neighbor it handed off to', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(TOOLTIP_LEAVE_DELAY_MS);

    expect(isVisible('Mute')).toBe(false);
    expect(isVisible('Hold')).toBe(true);
    expect(hold.vm.tip.popper.querySelector('.tippy-box').style.transitionDuration).toBe('0ms');
    expect(globalThis.__DtTooltipRegistry.leavingByPointer).not.toBe(mute.vm.closeNow);
  });

  it('should keep the open tooltip when keyboard focus returns to it while a neighbor waits', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    await focusByKeyboard(mute);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Mute')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should not open a neighbor that stopped waiting when the pointer reached one inside it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    // Park's anchor sits inside Hold's: the pointer enters both without leaving Hold
    await anchorOf(hold).trigger('mouseenter');
    await anchorOf(park).trigger('mouseenter');
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Park')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should keep a waiting tooltip open once the app takes control of it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    await hold.setProps({ open: true });
    await flushPromises();
    await focusByKeyboard(park);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(true);
  });

  it('should not open a waiting tooltip after the app takes control and hands it back', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    await hold.setProps({ open: false });
    await flushPromises();
    await hold.setProps({ open: null });
    await flushPromises();
    await focusByKeyboard(park);
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Park')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should keep a keyboard-opened tooltip when the open one is removed in the same moment', async () => {
    const park = mountTooltip('Park');
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    // The app moves keyboard focus and removes the open tooltip before Vue updates
    const button = park.find('button').element;
    vi.spyOn(button, 'matches').mockImplementation(selector => selector === ':focus-visible');
    anchorOf(park).trigger('focusin');
    wrappers.splice(wrappers.indexOf(mute), 1);
    mute.unmount();
    await flushPromises();
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Park')).toBe(true);
    expect(isVisible('Hold')).toBe(false);
  });

  it('should not let the anchor of a tooltip removed while mounting stop a waiting neighbor', async () => {
    const external = document.createElement('button');
    document.body.appendChild(external);
    const removed = mount(DtTooltip, {
      props: { appendTo: document.body, delay: false, externalAnchorElement: external },
      slots: { default: 'Removed' },
      global: { stubs: { transition: false } },
      attachTo: document.body,
    });
    removed.unmount();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    external.dispatchEvent(new MouseEvent('mouseenter'));
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(true);
    external.remove();
  });

  it('should not open a waiting tooltip after another copy of Dialtone opened one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    // An older copy shares the page-wide registry but claims without cancelling waiters
    const registry = globalThis.__DtTooltipRegistry;
    const otherCopyClose = vi.fn();
    registry.openings += 1;
    const previous = registry.close;
    registry.close = otherCopyClose;
    previous();
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(false);
    expect(otherCopyClose).not.toHaveBeenCalled();
    registry.close = null;
  });

  it('should not let the anchor of a removed tooltip stop a waiting neighbor', async () => {
    const external = document.createElement('button');
    document.body.appendChild(external);
    const removed = mount(DtTooltip, {
      props: { appendTo: document.body, delay: false, externalAnchorElement: external },
      slots: { default: 'Removed' },
      global: { stubs: { transition: false } },
      attachTo: document.body,
    });
    await flushPromises();
    removed.unmount();
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    await anchorOf(mute).trigger('mouseleave');
    await anchorOf(hold).trigger('mouseenter');

    external.dispatchEvent(new MouseEvent('mouseenter'));
    await vi.advanceTimersByTimeAsync(1000);

    expect(isVisible('Hold')).toBe(true);
    external.remove();
  });
});

describe('DtTooltip when its external anchor changes', () => {
  const wrappers = [];
  let first;
  let second;

  const mountTooltip = async (props, message = 'Mute') => {
    const wrapper = mount(DtTooltip, {
      // transition off: a fading tooltip waits for transitionend, which jsdom never fires
      props: { appendTo: document.body, delay: false, transition: false, ...props },
      slots: { default: message },
      attachTo: document.body,
    });
    wrappers.push(wrapper);
    await flushPromises();
    return wrapper;
  };

  // Unmounts within the test, so afterEach doesn't unmount it again.
  const unmountNow = (wrapper) => {
    wrappers.splice(wrappers.indexOf(wrapper), 1);
    wrapper.unmount();
  };

  const hover = async (element) => {
    element.dispatchEvent(new MouseEvent('mouseenter'));
    await flushPromises();
  };

  const tippyRoots = () => document.body.querySelectorAll('[data-tippy-root]').length;

  const describedText = (element) =>
    document.getElementById(element.getAttribute('aria-describedby'))?.textContent.trim();

  const addButton = (id) => {
    const button = document.createElement('button');
    button.id = id;
    document.body.appendChild(button);
    return button;
  };

  beforeAll(() => {
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  beforeEach(() => {
    first = addButton('first-anchor');
    second = addButton('second-anchor');
  });

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    first.remove();
    second.remove();
  });

  afterAll(() => {
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  it('should close when its anchor is removed while open', async () => {
    await mountTooltip({ externalAnchorElement: first });
    await hover(first);

    first.remove();
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should ask a controlled parent to close when its anchor is removed while open', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });

    first.remove();
    await flushPromises();

    expect(wrapper.emitted('update:open').at(-1)).toEqual([false]);
    expect(tippyRoots()).toBe(0);
  });

  it('should not open when its anchor is removed while waiting out the enter delay', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const wrapper = await mountTooltip({ externalAnchorElement: first, delay: true });
    await hover(first);

    first.remove();
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
    vi.useRealTimers();

    expect(tippyRoots()).toBe(0);
    expect(wrapper.emitted('shown')).toBeUndefined();
  });

  it('should close when its anchor is removed with a shadow host it sits in', async () => {
    const outerHost = document.createElement('div');
    document.body.appendChild(outerHost);
    const innerHost = document.createElement('div');
    outerHost.attachShadow({ mode: 'open' }).appendChild(innerHost);
    const shadowButton = document.createElement('button');
    innerHost.attachShadow({ mode: 'open' }).appendChild(shadowButton);
    await mountTooltip({ externalAnchorElement: shadowButton });
    await hover(shadowButton);

    innerHost.remove();
    await flushPromises();

    expect(tippyRoots()).toBe(0);
    outerHost.remove();
  });

  it('should close a controlled tooltip when its anchor prop becomes null', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });

    await wrapper.setProps({ externalAnchorElement: null });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should open a controlled tooltip again on a new anchor after its anchor was removed', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });
    first.remove();
    await flushPromises();

    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(describedText(second)).toBe('Mute');
  });

  it('should close a v-model:open tooltip when its anchor is swapped while open', async () => {
    const wrapper = await mountTooltip({
      externalAnchorElement: first,
      open: true,
      'onUpdate:open': (open) => wrapper.setProps({ open }),
    });

    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(wrapper.emitted('update:open')).toContainEqual([false]);
    expect(tippyRoots()).toBe(0);
  });

  it('should open a v-model:open tooltip on the new anchor when both change in one update', async () => {
    const wrapper = await mountTooltip({
      externalAnchorElement: first,
      open: false,
      'onUpdate:open': (open) => wrapper.setProps({ open }),
    });

    await wrapper.setProps({ externalAnchorElement: second, open: true });
    await flushPromises();

    expect(wrapper.emitted('update:open')).not.toContainEqual([false]);
    expect(describedText(second)).toBe('Mute');
  });

  it('should not open on the old anchor when a hover and an anchor change land in one update', async () => {
    const wrapper = await mountTooltip({
      externalAnchorElement: first,
      'onUpdate:open': (open) => wrapper.setProps({ open }),
    });

    first.dispatchEvent(new MouseEvent('mouseenter'));
    await wrapper.setProps({ externalAnchorElement: second, open: true });
    await flushPromises();

    expect(wrapper.emitted('update:open')).not.toContainEqual([false]);
    expect(describedText(second)).toBe('Mute');
  });

  it('should still open after its anchor prop changes and changes back in one update', async () => {
    const anchor = shallowRef(first);
    let revert = false;
    const Parent = defineComponent({
      name: 'FlipsAnchorBack',
      setup: () => () => h(DtTooltip, {
        appendTo: document.body,
        delay: false,
        transition: false,
        externalAnchorElement: anchor.value,
        // puts the first anchor back in the same flush, before the tooltip's after-render watcher runs
        onVnodeBeforeUpdate: () => {
          if (!revert) return;
          revert = false;
          anchor.value = first;
        },
      }, { default: () => 'Mute' }),
    });
    wrappers.push(mount(Parent, { attachTo: document.body }));
    await flushPromises();
    revert = true;
    anchor.value = second;
    await flushPromises();

    await hover(first);

    expect(describedText(first)).toBe('Mute');
  });

  it('should leave Escape alone after a selector change that names the same anchor', async () => {
    const wrapper = await mountTooltip({ externalAnchor: '#first-anchor', open: true });
    // the parent keeps open true, so the first Escape leaves it shown
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.setProps({ externalAnchor: 'button#first-anchor' });
    await flushPromises();

    const press = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    document.dispatchEvent(press);

    expect(press.defaultPrevented).toBe(false);
  });

  it('should not fail when its parent unmounts it while hearing that its anchor was removed', async () => {
    const errors = [];
    const onError = (event) => errors.push(event.error);
    window.addEventListener('error', onError);
    const wrapper = await mountTooltip({
      externalAnchorElement: first,
      open: true,
      'onUpdate:open': () => unmountNow(wrapper),
    });

    first.remove();
    await flushPromises();
    window.removeEventListener('error', onError);

    expect(errors).toEqual([]);
  });

  it('should say it closed when the box is removed with its anchor while fading out', async () => {
    const container = document.createElement('div');
    container.appendChild(first);
    document.body.appendChild(container);
    const wrapper = await mountTooltip({
      externalAnchorElement: first, appendTo: 'parent', transition: true, leaveDelay: 0,
    });
    await hover(first);
    first.dispatchEvent(new MouseEvent('mouseleave'));
    await flushPromises();

    container.remove();
    await flushPromises();

    expect(wrapper.emitted('shown')).toContainEqual([false]);
  });

  it('should say it closed when its anchor is removed along with the box mid-fade', async () => {
    const container = document.createElement('div');
    container.appendChild(first);
    document.body.appendChild(container);
    const wrapper = await mountTooltip({ externalAnchorElement: first, appendTo: 'parent', transition: true });
    await hover(first);

    container.remove();
    await flushPromises();

    expect(wrapper.emitted('shown')).toContainEqual([false]);
  });

  it('should not show when mounted open on an anchor outside the document', async () => {
    await mountTooltip({ externalAnchorElement: document.createElement('button'), open: true });

    expect(tippyRoots()).toBe(0);
  });

  it('should show a tooltip whose open stays true on its new anchor', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });

    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(describedText(second)).toBe('Mute');
  });

  it('should not show a controlled tooltip on a new anchor that is outside the document', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });

    await wrapper.setProps({ externalAnchorElement: document.createElement('button') });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should let Escape close a controlled tooltip shown again on its new anchor', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });
    // the parent keeps open true, so the first Escape leaves it shown
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    const press = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    document.dispatchEvent(press);

    expect(press.defaultPrevented).toBe(true);
  });

  it('should not show an empty controlled tooltip on its new anchor', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: false }, '');
    await wrapper.setProps({ open: true });
    await flushPromises();

    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should close when its anchor is swapped while open', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first });
    await hover(first);

    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it.each([
    ['externalAnchorElement', (id) => document.getElementById(id)],
    ['externalAnchor', (id) => `#${id}`],
  ])('should describe the new anchor, not the old one, after %s changes while open', async (prop, toValue) => {
    const wrapper = await mountTooltip({ [prop]: toValue('first-anchor') });
    await hover(first);
    await wrapper.setProps({ [prop]: toValue('second-anchor') });
    await flushPromises();

    await hover(first);
    await hover(second);

    expect(first.hasAttribute('aria-describedby')).toBe(false);
    expect(describedText(second)).toBe('Mute');
  });

  it('should leave nothing behind when unmounted after a swap while open', async () => {
    const wrapper = await mountTooltip({ externalAnchorElement: first, open: true });
    await wrapper.setProps({ externalAnchorElement: second });
    await flushPromises();

    unmountNow(wrapper);

    expect(tippyRoots()).toBe(0);
  });

  describe('When it stops watching for its anchor being removed', () => {
    // Each observer the tooltip starts, and whether it is still observing.
    let observing;

    beforeEach(() => {
      observing = new Set();
      const { observe, disconnect } = MutationObserver.prototype;
      vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (...args) {
        observing.add(this);
        return observe.apply(this, args);
      });
      vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(function () {
        observing.delete(this);
        return disconnect.call(this);
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      ['it closes', () => first.dispatchEvent(new MouseEvent('mouseleave'))],
      ['its anchor is swapped', (wrapper) => wrapper.setProps({ externalAnchorElement: second })],
      ['it is unmounted', (wrapper) => unmountNow(wrapper)],
    ])('should observe nothing once %s', async (_, act) => {
      const wrapper = await mountTooltip({ externalAnchorElement: first, leaveDelay: 0 });
      await hover(first);
      expect(observing.size).toBe(1);

      await act(wrapper);
      await flushPromises();

      expect(observing.size).toBe(0);
    });
  });
});
