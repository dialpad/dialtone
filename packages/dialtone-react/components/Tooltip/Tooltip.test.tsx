import { act, cleanup, render, screen, within, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { Instance, Placement, ReferenceElement } from 'tippy.js';
import type { Mock } from 'vitest';
import { DtTooltip, type DtTooltipProps } from './Tooltip';
import { TOOLTIP_DELAY_MS, TOOLTIP_DIRECTIONS, TOOLTIP_KIND_MODIFIERS } from './TooltipConstants';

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

const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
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

      describe('When mouseleave tooltip', () => {
        it('should hide tooltip', async () => {
          await user.hover(anchorButton());
          await user.unhover(anchorButton());
          await flushPromises();

          expect(tippyContent()).not.toHaveAttribute('data-state', 'visible');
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
    render(<DtTooltip anchor={<button>Hover me</button>} message="Tip" delay={false} transition={false}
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
      appendTo={document.body} />);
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
});
