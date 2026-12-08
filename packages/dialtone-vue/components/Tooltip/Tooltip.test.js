import { mount, flushPromises } from '@vue/test-utils';
import DtTooltip from './Tooltip.vue';
import {
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_DIRECTIONS,
  TOOLTIP_DELAY_MS,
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

      describe('When mouseleave tooltip', () => {
        it('should hide tooltip', async () => {
          await anchor.trigger('mouseenter');
          await anchor.trigger('mouseleave');
          await flushPromises();
          tippyContent = document.body.querySelector('.tippy-content');

          expect(tippyContent.getAttribute('data-state')).not.toBe('visible');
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
