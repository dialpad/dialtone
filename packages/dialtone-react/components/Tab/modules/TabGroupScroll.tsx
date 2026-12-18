import {
  Component,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../../common/cx';
import { useScrollbar } from '../../../common/scrollbar';
import { useScrollbarAdapterContext } from '../../../common/scrollbar/scrollbar_adapter_key';

// Internal to DtTabGroup: rendered only when `overflow` is `scroll`. The scrollbar's host wraps a viewport, which wraps
// the tablist, so nothing of the scrollbar sits inside role="tablist", and the selection indicator scrolls with the
// tabs.

/** What the group calls on the scroller: Vue's exposed `reveal`. */
export interface TabGroupScrollHandle {
  /** Brings a tab into view with the smallest scroll that clears the scroll padding (the fade plus a peek). */
  reveal: (tabEl: HTMLElement | null | undefined) => void;
}

export interface DtTabGroupScrollProps {
  /** 'horizontal' or 'vertical' */
  orientation?: 'horizontal' | 'vertical';
  /** Returns the selected tab's element, or nothing when no tab is selected. */
  selectedTab: () => HTMLElement | null | undefined;
  /** What a tab is, for finding the focused one: a navigation group's tabs are links, with no tab role. */
  tabSelector?: string;
  /** Modifier classes for the host, from the group (borderless). */
  hostClass?: ClassValue;
  children?: ReactNode;
  ref?: Ref<TabGroupScrollHandle>;
}

// Vue's try/catch around `scrollbarDirective.mounted`: a hook that throws in its effect would unmount the group, so the
// scrollbar runs in a child that an error boundary can give up on, leaving the row on its native scrollbar.
function ScrollbarStarter ({ el }: { el: HTMLElement }) {
  useScrollbar(el, { showScrollbar: 'move' });
  return null;
}

interface ScrollbarGuardProps {
  onError: (error: unknown) => void;
  children?: ReactNode;
}

class ScrollbarGuard extends Component<ScrollbarGuardProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError () {
    return { failed: true };
  }

  componentDidCatch (error: unknown) {
    this.props.onError(error);
  }

  render () {
    return this.state.failed ? null : this.props.children;
  }
}

// The reader's ways of scrolling the row, watched without handling them.
const READER_INPUTS = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const;

export function DtTabGroupScroll ({
  orientation = 'horizontal', selectedTab, tabSelector = '[role="tab"]', hostClass = '', children, ref,
}: DtTabGroupScrollProps) {
  const rootEl = useRef<HTMLDivElement>(null);
  const viewportEl = useRef<HTMLDivElement>(null);
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  const [fade, setFade] = useState({ start: false, end: false });
  const isVertical = orientation === 'vertical';

  // The app's scrollbar (DtScrollbarProvider), if it installed one. Without it the viewport keeps a thin native
  // scrollbar.
  const hasScrollbar = useScrollbarAdapterContext() !== null;
  // The native scrollbar stays hidden for the overlay one.
  // Until the overlay fails to start.
  const [overlay, setOverlay] = useState(hasScrollbar);
  // The overlay scrollbar starts on the first pointer over the row: it shows itself when it starts on a row that's
  // already scrolled, and starting it at mount would show it for every arrival on a tab far down the row. Until then
  // the native scrollbar is hidden (d-tablist__scroll--overlay) and the edge fades say the row continues.
  const [scrollbarEl, setScrollbarEl] = useState<HTMLDivElement | null>(null);
  const scrollbarFailed = (error: unknown) => {
    setOverlay(false);
    console.error('DtTabGroup: the scrollbar directive failed to start; the row keeps its native scrollbar.', error);
  };

  // Non-rendered state, like the closure variables of Vue's component.
  const state = useRef({
    selectedWasInView: true,
    // Whether the reader has scrolled the row since the group last placed it. A scroll without them is the page's
    // layout moving the row: a container setting up its own scrollbar (DtBox's scrollbar) shrinks it for a moment,
    // which pulls the position back to the start.
    readerScrolled: false,
    // The tab the group last placed (the selected tab on arrival, the focused tab after a move), whether it was whole
    // in view, and the scroll position that left: the group's own scroll isn't the page moving the row.
    placed: null as HTMLElement | null,
    placedWasInView: true,
    ownPosition: null as number | null,
    // The tab that had focus when the group last looked, and whether it was whole in view: a resize keeps it whole
    // only then, so the reader's scroll away from it stays.
    focused: null as Element | null,
    focusedWasInView: false,
    // The viewport's and the tablist's sizes when the group last looked: a scroll that comes with a size change is the
    // layout moving the row; one without is deliberate (page code, find in page, a screen reader's cursor) and stays.
    // Before the row's first measurement any scroll is layout: a container setting up its own scrollbar (DtBox's)
    // moves the row into its wrapper, which resets the position, ahead of the observer's first delivery.
    lastSize: '',
    measured: false,
  });

  const rowSize = () => {
    const viewport = viewportEl.current;
    const tablist = viewport?.firstElementChild as HTMLElement | null | undefined;
    return viewport
      ? `${viewport.clientWidth}x${viewport.clientHeight}|${tablist?.offsetWidth}x${tablist?.offsetHeight}`
      : '';
  };

  /** Scroll the viewport, never the page, so the tab sits clear of the edge fades; see `reveal`. */
  const scrollViewportBy = (delta: number) => {
    if (Math.abs(delta) < 0.5) return;
    viewportEl.current?.scrollBy?.(
      isVertical ? { top: delta, behavior: 'instant' } : { left: delta, behavior: 'instant' },
    );
  };

  const scrollPosition = () => {
    const viewport = viewportEl.current as HTMLDivElement;
    return isVertical ? viewport.scrollTop : viewport.scrollLeft;
  };

  /** Whether a tab is whole in the viewport, within a pixel. */
  const inView = (el: Element) => {
    const view = (viewportEl.current as HTMLDivElement).getBoundingClientRect();
    const tab = el.getBoundingClientRect();
    return isVertical
      ? tab.top >= view.top - 1 && tab.bottom <= view.bottom + 1
      : tab.left >= view.left - 1 && tab.right <= view.right + 1;
  };

  // The tab that has focus, when focus is in the tablist.
  const focusedTab = (): Element | null => {
    const tablist = viewportEl.current?.firstElementChild;
    const active = (tablist?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    return active && tablist?.contains(active) ? active.closest(tabSelector) : null;
  };

  // Which tab has focus, and whether it's whole in view: on every look, and when focus arrives without the group
  // scrolling (page code, Shift+Tab back, a click on a disabled tab), so the next resize knows to keep it whole.
  const recordFocus = () => {
    const s = state.current;
    s.focused = viewportEl.current ? focusedTab() : null;
    s.focusedWasInView = Boolean(s.focused) && inView(s.focused as Element);
  };

  /** The fades follow the scroll position; also remembers whether the selected tab is fully in view. */
  const updateState = () => {
    const viewport = viewportEl.current;
    if (!viewport) return;
    const s = state.current;
    // Right to left, scrollLeft runs from 0 down to negative values.
    const position = Math.abs(scrollPosition());
    const max = isVertical
      ? viewport.scrollHeight - viewport.clientHeight
      : viewport.scrollWidth - viewport.clientWidth;
    const next = { start: position >= 1, end: max - position >= 1 };
    setFade(prev => (prev.start === next.start && prev.end === next.end ? prev : next));

    const selected = selectedTab();
    if (selected) s.selectedWasInView = inView(selected);
    if (s.placed?.isConnected) s.placedWasInView = inView(s.placed);
    recordFocus();
    s.lastSize = rowSize();
  };

  const reveal = (tabEl: HTMLElement | null | undefined) => {
    const s = state.current;
    s.readerScrolled = false;
    if (tabEl) s.placed = tabEl;
    const viewport = viewportEl.current;
    if (viewport && tabEl) {
      const view = viewport.getBoundingClientRect();
      const tab = tabEl.getBoundingClientRect();
      const style = getComputedStyle(viewport);
      const [viewStart, viewEnd, tabStart, tabEnd] = isVertical
        ? [view.top, view.bottom, tab.top, tab.bottom]
        : [view.left, view.right, tab.left, tab.right];
      const inset = parseFloat(isVertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart) || 0;
      const viewSize = viewEnd - viewStart;
      const tabSize = tabEnd - tabStart;
      const rtl = !isVertical && style.direction === 'rtl';

      // A tab too wide for the padded box is centered, and one wider than the viewport aligns to its start.
      if (tabSize >= viewSize) {
        scrollViewportBy(rtl ? tabEnd - viewEnd : tabStart - viewStart);
      } else if (tabSize > viewSize - 2 * inset) {
        scrollViewportBy((tabStart + tabEnd) / 2 - (viewStart + viewEnd) / 2);
      } else if (tabStart < viewStart + inset) {
        scrollViewportBy(tabStart - (viewStart + inset));
      } else if (tabEnd > viewEnd - inset) {
        scrollViewportBy(tabEnd - (viewEnd - inset));
      }
      s.ownPosition = scrollPosition();
    }
    updateState();
  };

  useImperativeHandle(ref, () => ({ reveal }));

  // The group's own scroll, the reader's and any other deliberate scroll are left alone. A scroll that comes with a
  // change in the row's size (the page's layout moving it) brings back the tab the group last placed, if it was in
  // view.
  const onScroll = () => {
    const s = state.current;
    const own = s.ownPosition !== null && Math.abs(scrollPosition() - s.ownPosition) < 1;
    const layoutMoved = !s.measured || rowSize() !== s.lastSize;
    if (!own && !s.readerScrolled && layoutMoved && s.placedWasInView && s.placed?.isConnected) reveal(s.placed);
    else updateState();
  };

  // A resize keeps a focused tab that was whole in view whole, so the resize never puts focus under a fade.
  // Otherwise it keeps a visible selected tab visible, and leaves one the reader scrolled away alone.
  const onResize = () => {
    const s = state.current;
    const tab = focusedTab();
    if (tab && tab === s.focused && s.focusedWasInView) reveal(tab as HTMLElement);
    else if (s.selectedWasInView) reveal(selectedTab());
    else updateState();
    s.measured = true;
  };

  const startScrollbar = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (scrollbarEl || !overlay || event.pointerType === 'touch') return;
    setScrollbarEl(hostEl);
  };

  // Observers and listeners call the latest closures.
  const latest = useRef({ onResize, onScroll, recordFocus, reveal, selectedTab });
  latest.current = { onResize, onScroll, recordFocus, reveal, selectedTab };

  useLayoutEffect(() => {
    const root = rootEl.current as HTMLDivElement;
    const s = state.current;
    s.measured = false;
    latest.current.reveal(latest.current.selectedTab());

    const onReaderInput = () => { state.current.readerScrolled = true; };
    const onFocusIn = () => latest.current.recordFocus();
    for (const type of READER_INPUTS) root.addEventListener(type, onReaderInput, { passive: true, capture: true });
    // Not a reader input (focus isn't a scroll), and not the whole updateState, which would also take the row's size
    // that a pending layout scroll still compares against.
    root.addEventListener('focusin', onFocusIn);

    let resizeObserver: ResizeObserver | null = null;
    // Without ResizeObserver (as in the menu), nothing reports the first measurement: only a size change is layout.
    if (typeof ResizeObserver === 'undefined') {
      s.measured = true;
    } else {
      resizeObserver = new ResizeObserver(() => latest.current.onResize());
      if (viewportEl.current) resizeObserver.observe(viewportEl.current);
      const tablist = viewportEl.current?.firstElementChild;
      if (tablist) resizeObserver.observe(tablist);
    }

    return () => {
      resizeObserver?.disconnect();
      for (const type of READER_INPUTS) root.removeEventListener(type, onReaderInput, { capture: true });
      root.removeEventListener('focusin', onFocusIn);
    };
    // Set up once per mount, as Vue's onMounted; the closures it calls are the latest through `latest`.
  }, []);

  return (
    <div
      ref={rootEl}
      className={cx(
        'd-tablist__scroll',
        hostClass,
        {
          'd-tablist__scroll--overlay': overlay,
          'd-tablist__scroll--vertical': isVertical,
          'd-tablist__scroll--fade-start': fade.start,
          'd-tablist__scroll--fade-end': fade.end,
        },
      )}
      data-qa="dt-tab-group-scroll"
      onPointerEnter={startScrollbar}
    >
      {scrollbarEl && (
        <ScrollbarGuard onError={scrollbarFailed}>
          <ScrollbarStarter el={scrollbarEl} />
        </ScrollbarGuard>
      )}
      {/* The scrollbar's host keeps a static class: the scrollbar adds its own class to it, which a class binding here
          would remove on every update. */}
      <div ref={setHostEl} className="d-tablist__scroll-host" data-qa="dt-tab-group-scroll-host">
        <div
          ref={viewportEl}
          className="d-tablist__scroll-viewport"
          data-qa="dt-tab-group-scroll-viewport"
          onScroll={() => latest.current.onScroll()}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
