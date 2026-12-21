import { act, cleanup, fireEvent, render, screen, within, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import type { Instance, Placement, ReferenceElement } from 'tippy.js';
import type { Mock } from 'vitest';
import { DtTooltip, type DtTooltipProps } from './Tooltip';
import {
  TOOLTIP_DELAY_MS,
  TOOLTIP_DIRECTIONS,
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_LEAVE_DELAY_MS,
} from './TooltipConstants';

// As in the Vue tests: no delay, and an explicit body rather than the 'body' lookup.
const baseProps: DtTooltipProps = { delay: false, appendTo: document.body };

let mockProps: DtTooltipProps = {};

// The library's hooks are data-qa attributes, and tippy's markup has classes rather than roles (except role="tooltip").
const qa = (name: string) => document.querySelector(`[data-qa="${name}"]`);
const tippyContent = () => document.body.querySelector('.tippy-content');
const tippyRoot = () => document.body.querySelector<HTMLElement>('[data-tippy-root]');
const anchorButton = () => screen.getByRole('button', { name: 'Hover me' });

// tippy keeps its instance on the anchor element.
const tippyInstance = (reference: Element = anchorButton()): Instance => {
  const instance = (reference as ReferenceElement)._tippy;
  if (!instance) throw new Error('The anchor has no tippy instance');
  return instance;
};

// Vue Test Utils' flushPromises: lets tippy's popper finish its promise-based first update.
const flushPromises = () => act(() => new Promise<void>(resolve => { setTimeout(resolve, 0); }));

// Vue Test Utils' `trigger('mouseenter')` and friends, and a native event on an element React doesn't listen to.
const anchorWrapper = () => qa('dt-tooltip-anchor') as HTMLElement;
const mouseEnter = (element: Element) => fireEvent.mouseEnter(element);
const mouseLeave = (element: Element) => fireEvent.mouseLeave(element);
const dispatch = (target: EventTarget, event: Event) => { act(() => { target.dispatchEvent(event); }); };
// Moves fake timers on (Vitest's `advanceTimersByTimeAsync`), inside act so what the timers set off renders.
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const isVisible = () => tippyContent()?.getAttribute('data-state') === 'visible';

const originalRequestAnimationFrame =globalThis.requestAnimationFrame;
const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;

beforeAll(() => {
  // RequestAnimationFrame and cancelAnimationFrame are mocked as in the Vue tests, so tippy's sticky loop never runs.
  globalThis.requestAnimationFrame = vi.fn();
  globalThis.cancelAnimationFrame = vi.fn();
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  globalThis.requestAnimationFrame = originalRequestAnimationFrame;
  globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
});

describe('DtTooltip tests', () => {
  let result: RenderResult;
  let user: UserEvent;

  const tooltip = (props: DtTooltipProps) => (
    <DtTooltip {...baseProps} anchor={<button data-qa="dt-button">Hover me</button>} {...props}>Test message</DtTooltip>
  );
  const updateWrapper = () => {
    result = render(tooltip(mockProps));
  };
  // Vue's wrapper.setProps: re-render with the props merged in.
  const setProps = (props: DtTooltipProps) => {
    mockProps = { ...mockProps, ...props };
    result.rerender(tooltip(mockProps));
  };

  beforeEach(() => {
    user = userEvent.setup();
  });

  afterEach(() => {
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    describe('when tooltip is open', () => {
      beforeEach(() => {
        mockProps = { open: true };

        updateWrapper();
      });

      it('should render the component', () => {
        expect(result.container).not.toBeEmptyDOMElement();
      });

      it('should render the container', () => {
        expect(qa('dt-tooltip-container')).toBeInTheDocument();
      });

      it('should render the tooltip', () => {
        expect(within(screen.getByRole('tooltip')).getByText('Test message')).toHaveAttribute('data-qa', 'dt-tooltip');
      });

      it('should render the anchor', () => {
        expect(qa('dt-tooltip-anchor')).toHaveTextContent(/^Hover me$/);
      });

      it('should render the message', () => {
        expect(screen.getByRole('tooltip')).toHaveTextContent(/^Test message$/);
      });

      it('should render an arrow by default', () => {
        expect(screen.getByRole('tooltip').querySelector('.tippy-svg-arrow')).not.toBeNull();
      });

      it('should not render an arrow initially when showArrow is false', () => {
        result.unmount();
        mockProps = { open: true, showArrow: false };
        updateWrapper();

        expect(screen.getByRole('tooltip').querySelector('.tippy-arrow, .tippy-svg-arrow')).toBeNull();
      });

      it('should remove the arrow when showArrow changes to false', () => {
        setProps({ showArrow: false });

        expect(screen.getByRole('tooltip').querySelector('.tippy-svg-arrow')).toBeNull();
      });

      it('should restore the arrow when showArrow changes to true', () => {
        result.unmount();
        mockProps = { open: true, showArrow: false };
        updateWrapper();

        setProps({ showArrow: true });

        expect(screen.getByRole('tooltip').querySelector('.tippy-svg-arrow')).not.toBeNull();
      });

      describe('When tooltip content is a space character', () => {
        it('should not render the content', () => {
          result.unmount();
          mockProps = { open: true, message: ' ' };
          updateWrapper();
          expect(tippyContent()).not.toHaveAttribute('data-state', 'visible');
        });
      });

      describe('When inverted is true', () => {
        it('should have the inverted class set', () => {
          setProps({ open: true, inverted: true });
          expect(qa('dt-tooltip')).toHaveClass(TOOLTIP_KIND_MODIFIERS.inverted);
        });
      });

      describe('When contentMode is set', () => {
        it('should set data-dt-mode on tooltip content', () => {
          setProps({ open: true, contentMode: 'dark' });

          expect(qa('dt-tooltip')).toHaveAttribute('data-dt-mode', 'dark');
        });

        it('should invert root mode when contentMode is invert', () => {
          document.documentElement.setAttribute('data-dt-mode', 'light');
          setProps({ open: true, contentMode: 'invert' });

          expect(qa('dt-tooltip')).toHaveAttribute('data-dt-mode', 'dark');

          document.documentElement.removeAttribute('data-dt-mode');
        });
      });

      it.each(TOOLTIP_DIRECTIONS)('when placement is %s should have correct data-placement attribute', async (placement) => {
        result.unmount();
        mockProps = { open: true, placement, fallbackPlacements: [] };
        updateWrapper();

        await flushPromises();

        expect(screen.getByRole('tooltip')).toHaveAttribute('data-placement', placement);
      });

      describe('When offset or fallbackPlacements are mutated in place', () => {
        it('should pass the mutated offset to the tippy instance', async () => {
          result.unmount();
          const offset: [number, number] = [0, 12];
          mockProps = { open: true, offset };
          updateWrapper();
          await flushPromises();

          const setPropsSpy = vi.spyOn(tippyInstance(), 'setProps');
          offset[1] = 20;
          // The next render carries the same, mutated array.
          setProps({});

          expect(setPropsSpy).toHaveBeenCalledWith(expect.objectContaining({
            offset: [0, 20],
          }));
        });

        it('should pass the mutated fallbackPlacements to the tippy instance', async () => {
          result.unmount();
          const fallbackPlacements: Placement[] = ['auto'];
          mockProps = { open: true, fallbackPlacements };
          updateWrapper();
          await flushPromises();

          const setPropsSpy = vi.spyOn(tippyInstance(), 'setProps');
          fallbackPlacements.push('bottom');
          setProps({});

          const { popperOptions } = setPropsSpy.mock.calls[0][0];
          const flipModifier = popperOptions?.modifiers?.find(modifier => modifier.name === 'flip');

          expect(flipModifier?.options?.fallbackPlacements).toEqual(['auto', 'bottom']);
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

        expect(tippyContent()).toHaveAttribute('data-state', 'visible');
      });
    });

    describe('When open prop is true and Escape is pressed', () => {
      // Vue's wrapper.emitted('update:open'), as the onOpenChange callback.
      const onOpenChange = vi.fn();

      beforeEach(() => {
        onOpenChange.mockClear();
      });

      const pressEscape = () => {
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        act(() => { document.body.dispatchEvent(event); });
        return event;
      };

      it('should ask the parent to close and leave the tooltip to the prop', async () => {
        mockProps = { open: true, onOpenChange };
        updateWrapper();
        await flushPromises();
        pressEscape();
        await flushPromises();

        expect(onOpenChange).toHaveBeenLastCalledWith(false);
        expect(tippyContent()).toHaveAttribute('data-state', 'visible');
      });

      it('should let later Escapes through when the parent keeps it open', async () => {
        mockProps = { open: true, onOpenChange };
        updateWrapper();
        await flushPromises();

        expect(pressEscape().defaultPrevented).toBe(true);
        expect(pressEscape().defaultPrevented).toBe(false);
      });
    });

    describe('When open prop is false', () => {
      it('should not display tooltip', () => {
        mockProps = { open: true };
        updateWrapper();
        const content = tippyContent();
        setProps({ open: false });

        expect(content).not.toHaveAttribute('data-state', 'visible');
      });
    });

    describe('When open prop is unset (default behaviour)', () => {
      beforeEach(() => {
        mockProps = { open: null };
        updateWrapper();
      });

      describe('When mouseenter tooltip', () => {
        it('should display tooltip', async () => {
          await user.hover(anchorButton());
          await flushPromises();

          expect(tippyContent()).toHaveAttribute('data-state', 'visible');
        });
      });

      describe('When the pointer leaves the anchor', () => {
        beforeEach(async () => {
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mouseEnter(anchorWrapper());
          await advance(0);
          mouseLeave(anchorWrapper());
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should keep the tooltip open for the default 100 ms leave delay', async () => {
          await advance(99);

          expect(isVisible()).toBe(true);
        });

        it('should hide the tooltip after the default 100 ms leave delay', async () => {
          await advance(100);

          expect(isVisible()).toBe(false);
        });

        it('should stay open while the pointer rests on the tooltip', async () => {
          dispatch(tippyInstance().popper, new MouseEvent('mouseenter'));
          await advance(500);

          expect(isVisible()).toBe(true);
        });

        it('should hide after the pointer leaves the tooltip', async () => {
          dispatch(tippyInstance().popper, new MouseEvent('mouseenter'));
          dispatch(tippyInstance().popper, new MouseEvent('mouseleave'));
          await advance(100);

          expect(isVisible()).toBe(false);
        });

        it('should stay open when the pointer returns to the anchor', async () => {
          mouseEnter(anchorWrapper());
          await advance(500);

          expect(isVisible()).toBe(true);
        });

        it('should keep focus where it is when the tooltip is clicked', () => {
          const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
          dispatch(tippyInstance().popper.querySelector('.d-tooltip')!, press);

          expect(press.defaultPrevented).toBe(true);
        });

        it('should hide at once on Escape during the leave delay', async () => {
          fireEvent.keyDown(anchorWrapper(), { code: 'Escape', key: 'Escape' });
          await advance(0);

          expect(isVisible()).toBe(false);
        });
      });

      describe('When leaveDelay is set', () => {
        const leaveAnchor = async (leaveDelay: number) => {
          result.unmount();
          mockProps = { open: null, leaveDelay };
          updateWrapper();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mouseEnter(anchorWrapper());
          await advance(0);
          mouseLeave(anchorWrapper());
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
          await advance(499);

          expect(isVisible()).toBe(true);
        });

        it('should hide the tooltip when the time is up when it is 500', async () => {
          await leaveAnchor(500);
          await advance(500);

          expect(isVisible()).toBe(false);
        });
      });

      describe('When the tooltip is appended to the anchor parent', () => {
        // the bubble is not under document.body here, so ask tippy instead of the page
        const isTippyVisible = () => tippyInstance().state.isVisible;
        let button: HTMLElement;

        beforeEach(async () => {
          result.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, appendTo: 'parent' };
          updateWrapper();
          button = anchorButton();
          mouseEnter(anchorWrapper());
          await advance(0);
          dispatch(tippyInstance().popper, new MouseEvent('mouseenter'));
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should be shown inside the anchor wrapper, so moving back never re-enters it', () => {
          expect(isTippyVisible()).toBe(true);
          expect(anchorWrapper().contains(tippyInstance().popper)).toBe(true);
        });

        it('should stay open when the pointer moves from the tooltip back onto the anchor', async () => {
          expect(isTippyVisible()).toBe(true);
          dispatch(tippyInstance().popper, new MouseEvent('mouseleave', { relatedTarget: button }));
          await advance(500);

          expect(isTippyVisible()).toBe(true);
        });

        it('should still hide when the pointer moves from the tooltip to somewhere else', async () => {
          expect(isTippyVisible()).toBe(true);
          dispatch(tippyInstance().popper, new MouseEvent('mouseleave', { relatedTarget: document.body }));
          await advance(100);

          expect(isTippyVisible()).toBe(false);
        });
      });

      describe('When leaveDelay is not a number from 0 to 2147483647', () => {
        // The prop validator is a Vue internal, and Vue never calls it for null. What it flags is checked as behaviour:
        // each flagged value falls back to the 100 ms default, each accepted one is used as it is.
        const leaveWith = async (leaveDelay: number | null) => {
          result.unmount();
          mockProps = { open: null, leaveDelay };
          updateWrapper();
          mouseEnter(anchorWrapper());
          await advance(0);
          mouseLeave(anchorWrapper());
        };

        beforeEach(() => {
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should be flagged by the prop validator (Vue never calls it for null)', async () => {
          for (const flagged of [-1, NaN, Infinity, 2147483648]) {
            await leaveWith(flagged);
            await advance(99);
            expect(isVisible()).toBe(true);
            await advance(1);
            expect(isVisible()).toBe(false);
          }

          await leaveWith(0);
          expect(isVisible()).toBe(false);

          await leaveWith(100);
          await advance(99);
          expect(isVisible()).toBe(true);
          await advance(1);
          expect(isVisible()).toBe(false);

          await leaveWith(2147483647);
          await advance(1000);
          expect(isVisible()).toBe(true);
        });

        describe.each([null, NaN, -1, 2147483648])('with %s', (leaveDelay) => {
          beforeEach(async () => {
            await leaveWith(leaveDelay);
          });

          it('should keep the tooltip open for the default 100 ms', async () => {
            await advance(99);

            expect(isVisible()).toBe(true);
          });

          it('should hide the tooltip after the default 100 ms', async () => {
            await advance(100);

            expect(isVisible()).toBe(false);
          });
        });
      });

      describe('When the tooltip is controlled', () => {
        it('should let the pointer through to what is under it', async () => {
          result.unmount();
          mockProps = { open: true };
          updateWrapper();
          await flushPromises();

          expect(tippyInstance().popper.style.pointerEvents).toBe('none');
        });
      });

      describe('When the tooltip is shown', () => {
        it('should describe the anchor and not mark it expanded', async () => {
          mouseEnter(anchorWrapper());
          await flushPromises();
          const button = anchorButton();
          const describedBy = button.getAttribute('aria-describedby');

          expect(describedBy).toBeTruthy();
          expect(document.getElementById(describedBy!)!.textContent).toContain('Test message');
          expect(button.hasAttribute('aria-expanded')).toBe(false);
        });
      });

      describe('When the anchor gets focus and delay is on', () => {
        let button: HTMLElement;

        beforeEach(() => {
          // unmount the tooltip from the outer beforeEach before rendering the replacement, so two tooltips never share
          // document.body
          result.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, delay: true };
          updateWrapper();
          button = anchorButton();
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should show at once for keyboard focus', async () => {
          // jsdom never matches :focus-visible, so stand in for a keyboard focus
          vi.spyOn(button, 'matches').mockImplementation(selector => selector === ':focus-visible');
          fireEvent.focusIn(anchorWrapper());
          await advance(0);

          expect(isVisible()).toBe(true);
        });

        it('should not show for focus that is not visible', async () => {
          const matches = vi.spyOn(button, 'matches').mockReturnValue(false);
          fireEvent.focusIn(anchorWrapper());
          await advance(TOOLTIP_DELAY_MS);

          expect(isVisible()).toBe(false);

          // baseline: the same tooltip does render for focus that is visible
          matches.mockImplementation(selector => selector === ':focus-visible');
          fireEvent.focusIn(anchorWrapper());
          await advance(0);

          expect(isVisible()).toBe(true);
        });

        it('should still wait for the delay on pointer hover', async () => {
          mouseEnter(anchorWrapper());
          await advance(TOOLTIP_DELAY_MS - 1);
          expect(isVisible()).toBe(false);

          await advance(1);
          expect(isVisible()).toBe(true);
        });
      });

      describe('When enterDelay is set', () => {
        const mountWith = (props: DtTooltipProps) => {
          // unmount the render from the outer beforeEach before rendering the replacement, so two tooltips never share
          // document.body
          result.unmount();
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          mockProps = { open: null, ...props };
          updateWrapper();
        };

        afterEach(() => {
          vi.useRealTimers();
        });

        it('should show on hover after the enter delay and not before', async () => {
          mountWith({ delay: true, enterDelay: 500 });
          mouseEnter(anchorWrapper());
          await advance(499);
          expect(isVisible()).toBe(false);

          await advance(1);
          expect(isVisible()).toBe(true);
        });

        it('should show at once when delay is false', async () => {
          mountWith({ delay: false, enterDelay: 500 });
          mouseEnter(anchorWrapper());
          await advance(0);

          expect(isVisible()).toBe(true);
        });

        it('should use the default delay for a negative value', async () => {
          mountWith({ delay: true, enterDelay: -1 });
          mouseEnter(anchorWrapper());
          await advance(TOOLTIP_DELAY_MS - 1);
          expect(isVisible()).toBe(false);

          await advance(1);
          expect(isVisible()).toBe(true);
        });
      });

      describe('When Escape is pressed while focus is outside the anchor', () => {
        let outside: HTMLInputElement;
        let outsideKeys: Mock<(event: KeyboardEvent) => void>;
        const isVisible = () => tippyContent()?.getAttribute('data-state') === 'visible';
        const dispatchKey = (target: Element, init: KeyboardEventInit) => {
          const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
          act(() => { target.dispatchEvent(event); });
          return event;
        };
        const pressEscape = () => dispatchKey(outside, { key: 'Escape', code: 'Escape' });

        beforeEach(async () => {
          outside = document.createElement('input');
          outsideKeys = vi.fn<(event: KeyboardEvent) => void>();
          outside.addEventListener('keydown', outsideKeys);
          document.body.appendChild(outside);
          outside.focus();
          await user.hover(anchorButton());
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
          const event = dispatchKey(outside, { key: 'Escape', isComposing: true });
          await flushPromises();

          expect(event.defaultPrevented).toBe(false);
          expect(isVisible()).toBe(true);
        });

        it('should leave Escape alone when WebKit reports an IME key code', async () => {
          const event = dispatchKey(outside, { key: 'Escape', keyCode: 229 });
          await flushPromises();

          expect(event.defaultPrevented).toBe(false);
          expect(isVisible()).toBe(true);
        });

        it('should keep the tooltip open when a composing Escape reaches the anchor', async () => {
          dispatchKey(anchorButton(), { key: 'Escape', code: 'Escape', isComposing: true });
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should keep the tooltip open when WebKit reports an IME key code on the anchor', async () => {
          dispatchKey(anchorButton(), { key: 'Escape', code: 'Escape', keyCode: 229 });
          await flushPromises();

          expect(isVisible()).toBe(true);
        });

        it('should ignore other keys', async () => {
          dispatchKey(outside, { key: 'Enter' });
          await flushPromises();

          expect(isVisible()).toBe(true);
          expect(outsideKeys).toHaveBeenCalledTimes(1);
        });

        it('should let Escape through when there is no content to show', async () => {
          // replace the open tooltip from beforeEach with an empty one
          result.unmount();
          render(<DtTooltip {...baseProps} anchor={<button data-qa="dt-button">Hover me</button>}> </DtTooltip>);
          await user.hover(anchorButton());
          await flushPromises();
          const event = pressEscape();

          expect(event.defaultPrevented).toBe(false);
        });

        it('should remove its document listener once unmounted', async () => {
          const removeSpy = vi.spyOn(document, 'removeEventListener');
          result.unmount();
          const removedKeydown = removeSpy.mock.calls.some(([type, , capture]) => type === 'keydown' && capture === true);
          removeSpy.mockRestore();

          expect(removedKeydown).toBe(true);
        });
      });

      describe('When focusout tooltip', () => {
        it('should display tooltip', async () => {
          await user.hover(anchorButton());
          // Focus moves to the anchor, then out of it.
          await user.tab();
          await user.tab();
          await flushPromises();

          expect(anchorButton()).not.toHaveFocus();
          expect(tippyContent()).not.toHaveAttribute('data-state', 'visible');
        });
      });
    });

    describe('When enabled prop is false', () => {
      describe('When mouseenter on anchor', () => {
        it('should not display tooltip', async () => {
          mockProps = { enabled: false };
          updateWrapper();

          await user.hover(anchorButton());
          await flushPromises();

          expect(tippyContent()).toBeNull();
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

        expect(screen.getByRole('tooltip')).toBeInTheDocument();

        // Modal z-index is 600, modal-element is 650, so tooltip should be 651
        expect(tippyRoot()).toHaveStyle({ zIndex: '651' });
        expect(Number(tippyRoot()?.style.zIndex)).toBeGreaterThan(650); // Greater than modal-element z-index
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

        expect(screen.getByRole('tooltip')).toBeInTheDocument();

        expect(tippyRoot()).toHaveStyle({ zIndex: '651' });
        expect(Number(tippyRoot()?.style.zIndex)).toBeGreaterThan(650); // Greater than modal-element z-index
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

        expect(screen.getByRole('tooltip')).toBeInTheDocument();

        expect(tippyRoot()).toHaveStyle({ zIndex: '651' });
        expect(Number(tippyRoot()?.style.zIndex)).toBeGreaterThan(650); // Greater than modal-element z-index
      });

      it('should have default z-index when no modal is present', async () => {
        mockProps = { open: true };
        updateWrapper();
        await flushPromises();

        expect(screen.getByRole('tooltip')).toBeInTheDocument();

        // Default tooltip z-index should be 400
        expect(tippyRoot()).toHaveStyle({ zIndex: '400' });
      });
    });
  });

  describe('Reduced motion', () => {
    interface MotionQuery {
      matches: boolean;
      handler?: (event: { matches: boolean }) => void;
      addEventListener: (type: string, handler: (event: { matches: boolean }) => void) => void;
      removeEventListener: () => void;
    }
    let motionQuery: MotionQuery;

    beforeEach(() => {
      motionQuery = {
        matches: true,
        addEventListener: (_type, handler) => { motionQuery.handler = handler; },
        removeEventListener: () => {},
      };
      vi.stubGlobal('matchMedia', vi.fn(() => motionQuery));
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const showThenHide = async () => {
      mockProps = { ...mockProps, open: true };
      updateWrapper();
      await flushPromises();
      setProps({ open: false });
      await flushPromises();
    };

    it('should remove the tooltip at once when the OS asks for reduced motion', async () => {
      const onShown = vi.fn();
      mockProps = { onShown };
      await showThenHide();

      expect(document.body.querySelector('.tippy-box')).toBeNull();
      expect(onShown).toHaveBeenLastCalledWith(false);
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
      act(() => motionQuery.handler?.({ matches: true }));
      await flushPromises();
      setProps({ open: false });
      await flushPromises();

      expect(document.body.querySelector('.tippy-box')).toBeNull();
    });
  });

  describe('appendTo behavior', () => {
    describe('when anchor is inside a <dialog> element and appendTo is "body"', () => {
      it('should append the tooltip to the dialog element, not body', async () => {
        const dialogEl = document.createElement('dialog');
        document.body.appendChild(dialogEl);

        const localWrapper = render(tooltip({ delay: false, appendTo: 'body', open: true }), {
          container: dialogEl.appendChild(document.createElement('div')),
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

        expect(tippyRoot()?.parentElement).toBe(document.body);
        expect(screen.getByRole('tooltip')).toBeInTheDocument();
      });
    });

    describe('when anchor is inside a <dialog> but appendTo is explicitly set to an HTMLElement', () => {
      it('should use the explicit appendTo target, bypassing dialog detection', async () => {
        const dialogEl = document.createElement('dialog');
        const explicitTarget = document.createElement('div');
        document.body.appendChild(dialogEl);
        document.body.appendChild(explicitTarget);

        const localWrapper = render(tooltip({ delay: false, appendTo: explicitTarget, open: true }), {
          container: dialogEl.appendChild(document.createElement('div')),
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
  interface Mounted {
    anchor: () => HTMLElement;
    button: () => HTMLButtonElement;
    setProps: (props: DtTooltipProps) => void;
    unmount: () => void;
  }
  const mounted: Mounted[] = [];

  const mountTooltip = (message: string, props: DtTooltipProps = {}): Mounted => {
    let current: DtTooltipProps = { appendTo: document.body, delay: true, ...props };
    const ui = () => <DtTooltip {...current} anchor={<button>{message} trigger</button>}>{message}</DtTooltip>;
    const view = render(ui());
    const handle: Mounted = {
      anchor: () => view.container.querySelector<HTMLElement>('[data-qa="dt-tooltip-anchor"]')!,
      button: () => view.container.querySelector('button')!,
      setProps: (next) => {
        current = { ...current, ...next };
        view.rerender(ui());
      },
      unmount: view.unmount,
    };
    mounted.push(handle);
    return handle;
  };

  const isShown = (message: string) => [...document.body.querySelectorAll('.tippy-content')]
    .some(el => el.textContent?.includes(message) && el.getAttribute('data-state') === 'visible');

  const tipOf = (handle: Mounted) => (handle.button() as ReferenceElement)._tippy!;

  // jsdom never matches :focus-visible, so stand in for a keyboard focus
  const focusByKeyboard = async (handle: Mounted) => {
    vi.spyOn(handle.button(), 'matches').mockImplementation(selector => selector === ':focus-visible');
    fireEvent.focusIn(handle.anchor());
    await advance(0);
  };

  const hover = async (handle: Mounted) => {
    mouseEnter(handle.anchor());
    await advance(TOOLTIP_DELAY_MS);
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    mounted.splice(0).forEach(handle => handle.unmount());
    vi.useRealTimers();
  });

  it('should close a tooltip opened by keyboard focus when the pointer opens another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    await focusByKeyboard(mute);
    expect(isShown('Mute')).toBe(true);

    await hover(hold);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Mute')).toBe(false);
  });

  it('should leave the focused tooltip closed when the pointer leaves the other one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    await hover(hold);

    mouseLeave(hold.anchor());
    await advance(1000);

    expect(isShown('Hold')).toBe(false);
    expect(isShown('Mute')).toBe(false);
  });

  it('should close a tooltip opened by the pointer when keyboard focus opens another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    await hover(mute);
    expect(isShown('Mute')).toBe(true);

    await focusByKeyboard(hold);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Mute')).toBe(false);
  });

  it('should not open a tooltip still waiting out its delay once another has opened', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');

    mouseEnter(mute.anchor());
    await advance(TOOLTIP_DELAY_MS - 100);
    await focusByKeyboard(hold);
    await advance(1000);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Mute')).toBe(false);
  });

  it('should keep a tooltip controlled by the open prop open while another opens', async () => {
    mountTooltip('Onboarding hint', { open: true });
    await advance(0);
    const hold = mountTooltip('Hold');

    await hover(hold);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Onboarding hint')).toBe(true);
  });

  it('should keep a tooltip open once the app takes control of it while it shows', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    copy.setProps({ open: true });
    await advance(0);

    mouseLeave(copy.anchor());
    await hover(hold);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Copied')).toBe(true);
  });

  it('should not take over from the open tooltip when the app gives up control', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    copy.setProps({ open: true });
    await advance(0);
    mouseLeave(copy.anchor());
    await hover(hold);

    // the app's "Copied" time is up while the pointer is on Hold
    copy.setProps({ open: null });
    await advance(0);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Copied')).toBe(false);
  });

  it('should leave the open tooltip alone when one with no content gets hover', async () => {
    const mute = mountTooltip('Mute');
    const blank = mountTooltip(' ');
    await hover(mute);

    await hover(blank);

    expect(isShown('Mute')).toBe(true);
  });

  it('should close a tooltip handed back by the app when another opened while the app had it', async () => {
    const copy = mountTooltip('Copied');
    const hold = mountTooltip('Hold');
    await hover(copy);
    copy.setProps({ open: true });
    await advance(0);
    mouseLeave(copy.anchor());
    await hover(hold);
    mouseLeave(hold.anchor());
    await advance(1000);
    expect(isShown('Hold')).toBe(false);

    copy.setProps({ open: null });
    await advance(0);

    expect(isShown('Copied')).toBe(false);
  });

  it('should not cancel a pending hover when the app hands back a tooltip that already shows', async () => {
    const copy = mountTooltip('Copied', { open: true });
    await advance(0);
    const hold = mountTooltip('Hold');
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 100);

    copy.setProps({ open: null });
    await advance(100);

    expect(isShown('Hold')).toBe(true);
  });

  it('should keep a handed-back tooltip that shows when an empty one was handed back first', async () => {
    const blank = mountTooltip(' ', { open: false });
    const copy = mountTooltip('Copied', { open: true });
    await advance(0);
    // opened through the prop, the content check keeps the empty one hidden
    blank.setProps({ open: true });
    await advance(0);

    blank.setProps({ open: null });
    copy.setProps({ open: null });
    await advance(0);

    expect(isShown('Copied')).toBe(true);
  });

  it('should keep a handed-back tooltip that shows when an empty one mounted open was handed back first', async () => {
    const blank = mountTooltip(' ', { open: true });
    const copy = mountTooltip('Copied', { open: true });
    await advance(0);

    blank.setProps({ open: null });
    copy.setProps({ open: null });
    await advance(0);

    expect(isShown('Copied')).toBe(true);
  });

  it('should close an empty tooltip mounted open once the app hands it back', async () => {
    const blank = mountTooltip(' ', { open: true });
    const hold = mountTooltip('Hold');
    await advance(0);

    blank.setProps({ open: null });
    await hover(hold);

    const visible = document.body.querySelectorAll('.tippy-content[data-state="visible"]');
    expect(visible.length).toBe(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should not show a tooltip disabled during its delay, nor close the open one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(hold);
    mouseEnter(mute.anchor());
    await advance(TOOLTIP_DELAY_MS - 100);

    mute.setProps({ enabled: false });
    await advance(100);

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Mute')).toBe(false);
  });

  it('should not close other tooltips when a controlled tooltip opens', async () => {
    const hint = mountTooltip('Onboarding hint', { open: false });
    const hold = mountTooltip('Hold');
    await hover(hold);

    hint.setProps({ open: true });
    await advance(0);

    expect(isShown('Onboarding hint')).toBe(true);
    expect(isShown('Hold')).toBe(true);
  });

  it('should keep a hovered tooltip open when the pointer crosses a neighbor on its way to the bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS - 20);
    mouseLeave(hold.anchor());
    dispatch(tipOf(mute).popper, new MouseEvent('mouseenter'));
    await advance(1000);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should open the neighbor once the hovered tooltip closes when the pointer does not reach its bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS - 1);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);

    await advance(1);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should not open a neighbor the pointer left before the open tooltip closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(20);
    mouseLeave(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS - 20 + 1);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(false);
  });

  it('should still open a waiting neighbor when focus that is not from the keyboard lands on the open tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    // for example a popover handing focus back to its anchor
    fireEvent.focusIn(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should not let a tooltip with no content stop a waiting neighbor', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const empty = mountTooltip('', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    // no mouseleave on Hold: the empty tooltip's anchor could sit inside Hold's
    mouseEnter(empty.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should open a waiting neighbor after the hover delay when the open tooltip has a longer leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);

    await advance(1);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should not hold back a neighbor with a delay when the open tooltip has a longer leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold');
    await hover(mute);

    mouseLeave(mute.anchor());
    await hover(hold);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should not open a waiting neighbor when Escape closes the open tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    dispatch(document.body, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await advance(1000);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(false);
  });

  it('should not open a waiting neighbor once keyboard focus opens another tooltip', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    await focusByKeyboard(park);
    await advance(1000);

    expect(isShown('Park')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should keep a waiting neighbor open once keyboard focus opens it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    await focusByKeyboard(hold);
    await advance(1000);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  const transitionDurationOf = (handle: Mounted) =>
    tipOf(handle).popper.querySelector<HTMLElement>('.tippy-box')!.style.transitionDuration;
  const escape = () =>
    dispatch(document.body, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

  it('should show a tooltip at once, with no fade, when the pointer reaches it soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);
    expect(isShown('Mute')).toBe(false);

    await advance(100);
    mouseEnter(hold.anchor());
    await advance(0);

    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).toBe('0ms');
  });

  it('should show a neighbor with no hover delay or fade as soon as the open tooltip closes', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS - 1);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);

    await advance(1);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).toBe('0ms');
  });

  it('should show a neighbor with a long enterDelay as soon as the open tooltip closes', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { enterDelay: 500 });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    expect(isShown('Hold')).toBe(true);
  });

  it.each([0, 500])('should wait at most 300 ms for a leaving neighbor whatever its enterDelay (%s)', async (enterDelay) => {
    const mute = mountTooltip('Mute', { leaveDelay: 2000 });
    const hold = mountTooltip('Hold', { delay: false, enterDelay });
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);

    expect(isShown('Hold')).toBe(false);

    await advance(1);

    expect(isShown('Hold')).toBe(true);
  });

  it('should keep the open tooltip when the pointer crosses a neighbor with a hover delay on its way to the bubble', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);

    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS - 20);
    mouseLeave(hold.anchor());
    dispatch(tipOf(mute).popper, new MouseEvent('mouseenter'));
    await advance(1000);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should fade in a crossed neighbor that the app opens later', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    mouseLeave(hold.anchor());
    await advance(1000);

    hold.setProps({ open: true });
    await advance(0);

    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).not.toBe('0ms');
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after Escape closed another', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    escape();
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Hold')).toBe(false);

    await advance(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after leaving a controlled one', async () => {
    const hint = mountTooltip('Onboarding hint', { open: true });
    const hold = mountTooltip('Hold');
    await advance(0);
    mouseEnter(hint.anchor());
    mouseLeave(hint.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Onboarding hint')).toBe(true);
    expect(isShown('Hold')).toBe(false);

    await advance(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should fade in a tooltip opened by keyboard focus soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    await focusByKeyboard(hold);

    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).not.toBe('0ms');
  });

  it('should wait the hover delay for a tooltip the pointer reaches well after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS + 400);

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Hold')).toBe(false);

    await advance(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should wait the hover delay once the tooltip the pointer just left is removed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);
    mounted.splice(mounted.indexOf(mute), 1);
    mute.unmount();

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);

    expect(isShown('Hold')).toBe(false);
  });

  it('should keep a tooltip opened by keyboard focus when the pointer passes over a neighbor soon after another closed', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    const park = mountTooltip('Park');
    await hover(mute);
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);
    await focusByKeyboard(hold);

    mouseEnter(park.anchor());
    await advance(50);
    mouseLeave(park.anchor());

    expect(isShown('Hold')).toBe(true);
    expect(isShown('Park')).toBe(false);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after Escape closed one that opened at once', async () => {
    const one = mountTooltip('One');
    const two = mountTooltip('Two');
    const three = mountTooltip('Three');
    await hover(one);
    mouseLeave(one.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);
    mouseEnter(two.anchor());
    await advance(0);
    expect(isShown('Two')).toBe(true);

    escape();
    await advance(20);
    mouseLeave(two.anchor());
    mouseEnter(three.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Three')).toBe(false);

    await advance(1);
    expect(isShown('Three')).toBe(true);
  });

  it('should show the next tooltip at once after the pointer leaves one with no leave delay', async () => {
    const mute = mountTooltip('Mute', { leaveDelay: 0 });
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());

    mouseEnter(hold.anchor());
    await advance(0);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should hand over at once with no leave delay when both anchors share one render and one mouseout', async () => {
    render(<>
      <DtTooltip appendTo={document.body} delay leaveDelay={0} anchor={<button>Mute trigger</button>}>Mute</DtTooltip>
      <DtTooltip appendTo={document.body} delay anchor={<button>Hold trigger</button>}>Hold</DtTooltip>
    </>);
    const [muteAnchor, holdAnchor] = [...document.querySelectorAll<HTMLElement>('[data-qa="dt-tooltip-anchor"]')];
    mouseEnter(muteAnchor);
    await advance(TOOLTIP_DELAY_MS);
    expect(isShown('Mute')).toBe(true);

    // React dispatches A's leave and B's enter from this one native event, before committing either
    fireEvent.mouseOut(muteAnchor, { relatedTarget: holdAnchor });
    await advance(0);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
  });

  it('should wait the hover delay for a neighbor when the pointer leaves a tooltip opened by keyboard focus', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    mouseEnter(mute.anchor());
    mouseLeave(mute.anchor());

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Hold')).toBe(false);

    await advance(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should wait the hover delay for a tooltip the pointer reaches soon after leaving one opened by keyboard focus', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await focusByKeyboard(mute);
    mouseEnter(mute.anchor());
    mouseLeave(mute.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);
    expect(isShown('Mute')).toBe(false);

    mouseEnter(hold.anchor());
    await advance(TOOLTIP_DELAY_MS - 1);
    expect(isShown('Hold')).toBe(false);

    await advance(1);
    expect(isShown('Hold')).toBe(true);
  });

  it('should show a waiting tooltip with no fade when a click focuses its anchor', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    // jsdom never matches :focus-visible, so this is focus from a click
    fireEvent.focusIn(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).toBe('0ms');
  });

  // Vue's test reads the registry's `leavingByPointer` against the closed tooltip's `closeNow` (`.vm.`). Here the registry
  // must have let go of every tooltip that closed.
  it('should let go of a tooltip the pointer left once it closes, and still skip the delay for the neighbor it handed off to', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());
    await advance(TOOLTIP_LEAVE_DELAY_MS);

    expect(isShown('Mute')).toBe(false);
    expect(isShown('Hold')).toBe(true);
    expect(transitionDurationOf(hold)).toBe('0ms');
    const registry = (globalThis as unknown as {
      __DtTooltipRegistry: { leavingByPointer: unknown };
    }).__DtTooltipRegistry;
    expect(registry.leavingByPointer).toBeNull();
  });

  it('should keep the open tooltip when keyboard focus returns to it while a neighbor waits', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    await focusByKeyboard(mute);
    await advance(1000);

    expect(isShown('Mute')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should not open a neighbor that stopped waiting when the pointer reached one inside it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    // Park's anchor sits inside Hold's: the pointer enters both without leaving Hold
    mouseEnter(hold.anchor());
    mouseEnter(park.anchor());
    await advance(1000);

    expect(isShown('Park')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should keep a waiting tooltip open once the app takes control of it', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    hold.setProps({ open: true });
    await advance(0);
    await focusByKeyboard(park);
    await advance(1000);

    expect(isShown('Hold')).toBe(true);
  });

  it('should not open a waiting tooltip after the app takes control and hands it back', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    const park = mountTooltip('Park');
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    hold.setProps({ open: false });
    await advance(0);
    hold.setProps({ open: null });
    await advance(0);
    await focusByKeyboard(park);
    await advance(1000);

    expect(isShown('Park')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should keep a keyboard-opened tooltip when the open one is removed in the same moment', async () => {
    const park = mountTooltip('Park');
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    // The app moves keyboard focus and removes the open tooltip in one update
    vi.spyOn(park.button(), 'matches').mockImplementation(selector => selector === ':focus-visible');
    act(() => {
      fireEvent.focusIn(park.anchor());
      mounted.splice(mounted.indexOf(mute), 1);
      mute.unmount();
    });
    await advance(1000);

    expect(isShown('Park')).toBe(true);
    expect(isShown('Hold')).toBe(false);
  });

  it('should not let the anchor of a tooltip removed while mounting stop a waiting neighbor', async () => {
    const external = document.createElement('button');
    document.body.appendChild(external);
    const removed = render(
      <DtTooltip appendTo={document.body} delay={false} externalAnchorElement={external}>Removed</DtTooltip>,
    );
    removed.unmount();
    await advance(0);
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    dispatch(external, new MouseEvent('mouseenter'));
    await advance(1000);

    expect(isShown('Hold')).toBe(true);
    external.remove();
  });

  it('should not open a waiting tooltip after another copy of Dialtone opened one', async () => {
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    // An older copy shares the page-wide registry but claims without cancelling waiters
    const registry = (globalThis as unknown as {
      __DtTooltipRegistry: { openings: number; close: (() => void) | null };
    }).__DtTooltipRegistry;
    const otherCopyClose = vi.fn();
    registry.openings += 1;
    const previous = registry.close;
    registry.close = otherCopyClose;
    act(() => { previous?.(); });
    await advance(1000);

    expect(isShown('Hold')).toBe(false);
    expect(otherCopyClose).not.toHaveBeenCalled();
    registry.close = null;
  });

  it('should not let the anchor of a removed tooltip stop a waiting neighbor', async () => {
    const external = document.createElement('button');
    document.body.appendChild(external);
    const removed = render(
      <DtTooltip appendTo={document.body} delay={false} externalAnchorElement={external}>Removed</DtTooltip>,
    );
    await advance(0);
    removed.unmount();
    const mute = mountTooltip('Mute');
    const hold = mountTooltip('Hold', { delay: false });
    await hover(mute);
    mouseLeave(mute.anchor());
    mouseEnter(hold.anchor());

    dispatch(external, new MouseEvent('mouseenter'));
    await advance(1000);

    expect(isShown('Hold')).toBe(true);
    external.remove();
  });
});

// A parent that decides what an `open` tooltip does when it asks to close: it follows it (Vue's v-model:open), or
// unmounts the tooltip while it hears it.
function Parent ({ anchor, unmountOnClose = false, onOpenChange }: {
  anchor: HTMLElement;
  unmountOnClose?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [mounted, setMounted] = useState(true);
  if (!mounted) return null;
  return (
    <DtTooltip appendTo={document.body} delay={false} transition={false} externalAnchorElement={anchor} open={open}
      onOpenChange={(next) => {
        onOpenChange?.(next);
        if (!unmountOnClose) setOpen(next);
        else if (!next) setMounted(false);
      }}>
      Mute
    </DtTooltip>
  );
}

describe('DtTooltip when its external anchor changes', () => {
  interface Mounted {
    setProps: (props: DtTooltipProps) => void;
    unmount: () => void;
  }
  let first: HTMLButtonElement;
  let second: HTMLButtonElement;

  const mountTooltip = async (props: DtTooltipProps, message = 'Mute'): Promise<Mounted> => {
    // transition off: a fading tooltip waits for transitionend, which jsdom never fires
    let current: DtTooltipProps = { appendTo: document.body, delay: false, transition: false, ...props };
    const ui = () => <DtTooltip {...current}>{message}</DtTooltip>;
    const view = render(ui());
    await flushPromises();
    return {
      setProps: (next) => {
        current = { ...current, ...next };
        view.rerender(ui());
      },
      unmount: view.unmount,
    };
  };

  const hover = async (element: Element) => {
    dispatch(element, new MouseEvent('mouseenter'));
    await flushPromises();
  };

  const tippyRoots = () => document.body.querySelectorAll('[data-tippy-root]').length;

  const describedText = (element: Element) =>
    document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent?.trim();

  const addButton = (id: string) => {
    const button = document.createElement('button');
    button.id = id;
    document.body.appendChild(button);
    return button;
  };

  beforeEach(() => {
    first = addButton('first-anchor');
    second = addButton('second-anchor');
  });

  afterEach(() => {
    cleanup();
    first.remove();
    second.remove();
  });

  it('should close when its anchor is removed while open', async () => {
    await mountTooltip({ externalAnchorElement: first });
    await hover(first);

    first.remove();
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should ask a controlled parent to close when its anchor is removed while open', async () => {
    const onOpenChange = vi.fn();
    await mountTooltip({ externalAnchorElement: first, open: true, onOpenChange });

    first.remove();
    await flushPromises();

    expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
    expect(tippyRoots()).toBe(0);
  });

  it('should not open when its anchor is removed while waiting out the enter delay', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onShown = vi.fn();
    render(<DtTooltip appendTo={document.body} transition={false} externalAnchorElement={first} delay onShown={onShown}>
      Mute
    </DtTooltip>);
    await advance(0);
    dispatch(first, new MouseEvent('mouseenter'));

    first.remove();
    await advance(TOOLTIP_DELAY_MS);
    vi.useRealTimers();

    expect(tippyRoots()).toBe(0);
    expect(onShown).not.toHaveBeenCalled();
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
    const view = await mountTooltip({ externalAnchorElement: first, open: true });

    view.setProps({ externalAnchorElement: null });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should open a controlled tooltip again on a new anchor after its anchor was removed', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: true });
    first.remove();
    await flushPromises();

    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(describedText(second)).toBe('Mute');
  });

  it('should close a v-model:open tooltip when its anchor is swapped while open', async () => {
    const onOpenChange = vi.fn();
    const view = render(<Parent anchor={first} onOpenChange={onOpenChange} />);
    await flushPromises();

    view.rerender(<Parent anchor={second} onOpenChange={onOpenChange} />);
    await flushPromises();

    expect(onOpenChange.mock.calls).toContainEqual([false]);
    expect(tippyRoots()).toBe(0);
  });

  it('should say it closed when its anchor is removed along with the box mid-fade', async () => {
    const container = document.createElement('div');
    container.appendChild(first);
    document.body.appendChild(container);
    const onShown = vi.fn();
    await mountTooltip({ externalAnchorElement: first, appendTo: 'parent', transition: true, onShown });
    await hover(first);

    container.remove();
    await flushPromises();

    expect(onShown.mock.calls).toContainEqual([false]);
  });

  it('should not fail when its parent unmounts it while hearing that its anchor was removed', async () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.error);
    window.addEventListener('error', onError);
    render(<Parent anchor={first} unmountOnClose />);
    await flushPromises();

    first.remove();
    await flushPromises();
    window.removeEventListener('error', onError);

    expect(errors).toEqual([]);
  });

  it('should not bind the new anchor when its parent unmounts it while hearing that a swap closed it', async () => {
    const view = render(<Parent anchor={first} unmountOnClose />);
    await flushPromises();

    view.rerender(<Parent anchor={second} unmountOnClose />);
    await flushPromises();

    // tippy keeps its instance on the element it binds, as element._tippy
    expect((second as ReferenceElement)._tippy).toBeUndefined();
  });

  it('should not throw when its parent unmounts it while hearing that a swap closed it', async () => {
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => rejections.push(reason);
    process.on('unhandledRejection', onRejection);
    const view = render(<Parent anchor={first} unmountOnClose />);
    await flushPromises();

    view.rerender(<Parent anchor={second} unmountOnClose />);
    await flushPromises();
    // unhandled rejections are reported after the microtasks that raised them
    await new Promise(resolve => { setTimeout(resolve, 0); });
    process.off('unhandledRejection', onRejection);

    expect(rejections).toEqual([]);
  });

  it('should not show when mounted open on an anchor outside the document', async () => {
    await mountTooltip({ externalAnchorElement: document.createElement('button'), open: true });

    expect(tippyRoots()).toBe(0);
  });

  it('should show a tooltip whose open stays true on its new anchor', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: true });

    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(describedText(second)).toBe('Mute');
  });

  it('should not show a controlled tooltip on a new anchor that is outside the document', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: true });

    view.setProps({ externalAnchorElement: document.createElement('button') });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should let Escape close a controlled tooltip shown again on its new anchor', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: true });
    // the parent keeps open true, so the first Escape leaves it shown
    dispatch(document, new KeyboardEvent('keydown', { key: 'Escape' }));
    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    const press = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    dispatch(document, press);

    expect(press.defaultPrevented).toBe(true);
  });

  it('should not show an empty controlled tooltip on its new anchor', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: false }, '');
    view.setProps({ open: true });
    await flushPromises();

    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should close when its anchor is swapped while open', async () => {
    const view = await mountTooltip({ externalAnchorElement: first });
    await hover(first);

    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    expect(tippyRoots()).toBe(0);
  });

  it('should describe the new anchor, not the old one, after externalAnchorElement changes while open', async () => {
    const view = await mountTooltip({ externalAnchorElement: document.getElementById('first-anchor') });
    await hover(first);
    view.setProps({ externalAnchorElement: document.getElementById('second-anchor') });
    await flushPromises();

    await hover(first);
    await hover(second);

    expect(first.hasAttribute('aria-describedby')).toBe(false);
    expect(describedText(second)).toBe('Mute');
  });

  // React has no externalAnchor: it is deprecated in Vue, so the port takes the element only (see skips.json).
  it.skip('should describe the new anchor, not the old one, after externalAnchor changes while open', () => {});

  it('should leave nothing behind when unmounted after a swap while open', async () => {
    const view = await mountTooltip({ externalAnchorElement: first, open: true });
    view.setProps({ externalAnchorElement: second });
    await flushPromises();

    view.unmount();

    expect(tippyRoots()).toBe(0);
  });

  describe('When it stops watching for its anchor being removed', () => {
    // Each observer the tooltip starts, and whether it is still observing.
    let observing: Set<MutationObserver>;

    beforeEach(() => {
      observing = new Set();
      const { observe, disconnect } = MutationObserver.prototype;
      vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (
        this: MutationObserver, ...args: Parameters<MutationObserver['observe']>
      ) {
        observing.add(this);
        return observe.apply(this, args);
      });
      vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(function (this: MutationObserver) {
        observing.delete(this);
        return disconnect.call(this);
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      ['it closes', () => dispatch(first, new MouseEvent('mouseleave'))],
      ['its anchor is swapped', (view: Mounted) => view.setProps({ externalAnchorElement: second })],
      ['it is unmounted', (view: Mounted) => view.unmount()],
    ])('should observe nothing once %s', async (_, run) => {
      const view = await mountTooltip({ externalAnchorElement: first, leaveDelay: 0 });
      await hover(first);
      expect(observing.size).toBe(1);

      run(view);
      await flushPromises();

      expect(observing.size).toBe(0);
    });
  });
});

// Behaviour the Vue suite doesn't cover. Each expectation was checked against dialtone-vue's DtTooltip in jsdom, except
// the text anchor: jsdom has no innerText, so there Vue keeps the text and appends an empty <span> as the anchor.
describe('DtTooltip React port', () => {
  let user: UserEvent;

  beforeEach(() => {
    user = userEvent.setup();
  });

  // Real timers: Testing Library's async wrapper (which user-event goes through) waits on a setTimeout that Vitest's
  // fake timers never run.
  it('shows on hover only once the delay has passed', async () => {
    render(<DtTooltip anchor={<button>Hover me</button>} message="Tip" appendTo={document.body} />);

    await user.hover(anchorButton());
    expect(tippyRoot()).toBeNull();

    await act(() => new Promise<void>(resolve => { setTimeout(resolve, TOOLTIP_DELAY_MS); }));
    await flushPromises();
    expect(tippyContent()).toHaveAttribute('data-state', 'visible');
  });

  it('calls onShown and onOpenChange where Vue emits shown and update:open', () => {
    const onShown = vi.fn();
    const onOpenChange = vi.fn();
    const ui = (open: boolean) => (
      <DtTooltip anchor={<button>Hover me</button>} message="Tip" delay={false} transition={false} appendTo={document.body}
        open={open} onShown={onShown} onOpenChange={onOpenChange} />
    );
    const { rerender } = render(ui(false));

    rerender(ui(true));
    expect(onShown.mock.calls).toEqual([[true]]);
    expect(onOpenChange.mock.calls).toEqual([[true]]);

    rerender(ui(false));
    expect(onShown.mock.calls).toEqual([[true], [false]]);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(tippyRoot()).toBeNull();
  });

  it('calls only onShown when hovered without open', async () => {
    const onShown = vi.fn();
    const onOpenChange = vi.fn();
    render(<DtTooltip anchor={<button>Hover me</button>} message="Tip" delay={false} leaveDelay={0} transition={false}
      appendTo={document.body} onShown={onShown} onOpenChange={onOpenChange} />);

    await user.hover(anchorButton());
    await user.unhover(anchorButton());

    expect(onShown.mock.calls).toEqual([[true], [false]]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('reports the tooltip hidden when it unmounts while shown', async () => {
    const onShown = vi.fn();
    const onOpenChange = vi.fn();
    const { unmount } = render(<DtTooltip anchor={<button>Hover me</button>} message="Tip" appendTo={document.body}
      open onShown={onShown} onOpenChange={onOpenChange} />);
    await flushPromises();
    // With a transition, tippy reports shown when its transitionend fires, which jsdom never dispatches.
    expect(onShown).not.toHaveBeenCalled();

    unmount();

    expect(onShown.mock.calls).toEqual([[false]]);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(tippyRoot()).toBeNull();
  });

  it('hides on Escape from within the anchor', async () => {
    render(<DtTooltip anchor={<button>Hover me</button>} message="Tip" delay={false} appendTo={document.body} />);
    await user.click(anchorButton());
    await flushPromises();
    expect(tippyContent()).toHaveAttribute('data-state', 'visible');

    await user.keyboard('{Escape}');

    expect(tippyContent()).toHaveAttribute('data-state', 'hidden');
  });

  it('does not show a blank message opened after mount', async () => {
    const ui = (open: boolean) => <DtTooltip anchor={<button>Hover me</button>} message=" " appendTo={document.body} open={open} />;
    const { rerender } = render(ui(false));

    rerender(ui(true));
    await flushPromises();

    expect(tippyRoot()).toBeNull();
  });

  it('wraps a text anchor in a span for tippy, as Vue does in a browser', () => {
    render(<DtTooltip anchor="Hover me" message="Tip" appendTo={document.body} />);

    expect(qa('dt-tooltip-anchor')?.innerHTML).toBe('<span>Hover me</span>');
    // The span holding the text is the element tippy attaches to.
    expect(screen.getByText('Hover me')).toHaveProperty('_tippy');
  });

  it('follows an external anchor element until it unmounts', async () => {
    const external = document.body.appendChild(document.createElement('button'));
    external.textContent = 'External';
    const { container, unmount } = render(<DtTooltip externalAnchorElement={external} message="Tip" delay={false}
      leaveDelay={0} appendTo={document.body} />);
    expect(container.innerHTML).toBe('<div data-qa="dt-tooltip-container"></div>');

    await user.hover(external);
    await flushPromises();
    expect(tippyContent()).toHaveAttribute('data-state', 'visible');

    await user.unhover(external);
    expect(tippyContent()).toHaveAttribute('data-state', 'hidden');

    unmount();
    await user.hover(external);
    expect(tippyRoot()).toBeNull();
    expect((external as ReferenceElement)._tippy).toBeUndefined();
    external.remove();
  });

  // defaultOpen and the first external anchor: Vue has no defaultOpen, but its first external anchor is a rebind
  // (Tooltip.vue rebindAnchor), so these follow that path.
  describe('defaultOpen and an external anchor that arrives later', () => {
    let external: HTMLButtonElement;
    const tippyRoots = () => document.body.querySelectorAll('[data-tippy-root]').length;
    const rendered = (container: HTMLElement) =>
      container.querySelector<HTMLElement>('[data-qa="dt-tooltip-anchor"]')!;
    const ui = (anchorEl: HTMLElement | null, props: DtTooltipProps = {}, message = 'Mute') => (
      <DtTooltip appendTo={document.body} transition={false} delay={false} externalAnchorElement={anchorEl}
        anchor={<button>Rendered</button>} {...props}>{message}</DtTooltip>
    );

    beforeEach(() => {
      external = document.body.appendChild(document.createElement('button'));
    });

    afterEach(() => {
      cleanup();
      external.remove();
    });

    it('should show on hover once a defaultOpen tooltip\'s detached anchor is inserted', async () => {
      const detached = document.createElement('button');
      render(ui(detached, { defaultOpen: true }));
      await flushPromises();
      expect(tippyRoots()).toBe(0);

      document.body.appendChild(detached);
      dispatch(detached, new MouseEvent('mouseenter'));
      await flushPromises();

      expect(tippyRoots()).toBe(1);
      detached.remove();
    });

    it('should open a defaultOpen tooltip whose external anchor arrives after the first render', async () => {
      const view = render(ui(null, { defaultOpen: true }));
      await flushPromises();

      view.rerender(ui(external, { defaultOpen: true }));
      await flushPromises();

      expect(tippyRoots()).toBe(1);
      expect(document.getElementById(external.getAttribute('aria-describedby') ?? '')?.textContent?.trim())
        .toBe('Mute');
    });

    it('should not show on the first external anchor for a hover the rendered anchor was still waiting on', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const view = render(ui(null, { delay: true }));
        mouseEnter(rendered(view.container));

        view.rerender(ui(external, { delay: true }));
        await advance(TOOLTIP_DELAY_MS + 100);

        expect(tippyRoots()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should close a hover-opened tooltip when the first external anchor arrives', async () => {
      const view = render(ui(null));
      mouseEnter(rendered(view.container));
      await flushPromises();
      expect(tippyRoots()).toBe(1);

      view.rerender(ui(external));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
    });

    it('should close a tooltip the pointer left within the leave delay when the first external anchor arrives',
      async () => {
        const view = render(ui(null));
        mouseEnter(rendered(view.container));
        await flushPromises();
        mouseLeave(rendered(view.container));

        view.rerender(ui(external));
        await flushPromises();

        expect(tippyRoots()).toBe(0);
      });

    it('should show no bubble for an empty defaultOpen tooltip on a late anchor', async () => {
      const view = render(ui(null, { defaultOpen: true }, ''));
      await flushPromises();

      view.rerender(ui(external, { defaultOpen: true }, ''));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
    });

    it('should end on onShown(true) after a late anchor with defaultOpen', async () => {
      const onShown = vi.fn();
      const onOpenChange = vi.fn();
      const props = { defaultOpen: true, onShown, onOpenChange };
      const view = render(ui(null, props));
      await flushPromises();

      view.rerender(ui(external, props));
      await flushPromises();

      expect(onShown.mock.calls.at(-1)?.[0]).toBe(true);
    });

    it('should close a defaultOpen tooltip when the external anchor changes from first to second', async () => {
      const second = document.body.appendChild(document.createElement('button'));
      const view = render(ui(external, { defaultOpen: true }));
      await flushPromises();
      expect(tippyRoots()).toBe(1);

      view.rerender(ui(second, { defaultOpen: true }));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
      second.remove();
    });

    it('should stay closed when a defaultOpen tooltip loses its external anchor and gets another', async () => {
      const second = document.body.appendChild(document.createElement('button'));
      const view = render(ui(external, { defaultOpen: true }));
      await flushPromises();

      view.rerender(ui(null, { defaultOpen: true }));
      await flushPromises();
      view.rerender(ui(second, { defaultOpen: true }));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
      second.remove();
    });

    it('should end closed when a defaultOpen tooltip\'s rendered anchor was hovered before the late anchor', async () => {
      const view = render(ui(null, { defaultOpen: true }));
      await flushPromises();
      mouseEnter(rendered(view.container));
      await flushPromises();

      view.rerender(ui(external, { defaultOpen: true }));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
    });

    it('should end on onOpenChange(true) for a controlled open tooltip with a late anchor', async () => {
      const onOpenChange = vi.fn();
      const view = render(ui(null, { open: true, onOpenChange }));
      await flushPromises();

      view.rerender(ui(external, { open: true, onOpenChange }));
      await flushPromises();

      expect(onOpenChange.mock.calls.at(-1)?.[0]).toBe(true);
    });

    it('should show no bubble for an empty controlled open tooltip on a late anchor', async () => {
      const view = render(ui(null, { open: true }, ''));
      await flushPromises();

      view.rerender(ui(external, { open: true }, ''));
      await flushPromises();

      expect(tippyRoots()).toBe(0);
    });

    it('should close a tooltip whose parent follows onOpenChange when the first external anchor arrives', async () => {
      const Parent = ({ anchorEl }: { anchorEl: HTMLElement | null }) => {
        const [open, setOpen] = useState(true);
        return ui(anchorEl, { open, onOpenChange: setOpen });
      };
      const view = render(<Parent anchorEl={null} />);
      await flushPromises();

      view.rerender(<Parent anchorEl={external} />);
      await flushPromises();

      expect(tippyRoots()).toBe(0);
    });

    it('should not let a hover on the rendered anchor show on the first external anchor or close another tooltip',
      async () => {
        const pair = (anchorEl: HTMLElement | null) => (
          <>
            <DtTooltip appendTo={document.body} transition={false} delay={false}
              anchor={<button data-qa="other">Other</button>}>Other tip</DtTooltip>
            {ui(anchorEl)}
          </>
        );
        const view = render(pair(null));
        await flushPromises();
        mouseEnter(view.container.querySelector('[data-qa="other"]')!);
        await flushPromises();
        expect(tippyRoots()).toBe(1);

        await act(async () => {
          // The second anchor in the tree is this tooltip's; the first belongs to the other one.
          mouseEnter(view.container.querySelectorAll<HTMLElement>('[data-qa="dt-tooltip-anchor"]')[1]);
          view.rerender(pair(external));
        });
        await flushPromises();

        expect(external.getAttribute('aria-describedby')).toBeNull();
        expect(document.body.textContent).toContain('Other tip');
        expect(tippyRoots()).toBe(1);
      });
  });
});
