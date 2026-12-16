import {
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import {
  RESIZABLE_HANDLE_CENTER_OFFSET_PX,
  buildHandleId,
  useResizableContext,
  type ResizableResetBehavior,
} from './ResizableConstants';
import { pixelsToPercentage } from './ResizableUtils';
import { CLICK_MOVE_TOLERANCE_PX } from './Composables/UseResizableCalculations';
import { useResizableKeyboard } from './Composables/UseResizableKeyboard';
import type { LayoutResult } from './Composables/ComputeLayout';

interface DtResizableHandleOwnProps {
  /** ID of the panel before this handle. Auto-detected from layout order if not set. */
  beforePanelId?: string | null;

  /** ID of the panel after this handle. Auto-detected from layout order if not set. */
  afterPanelId?: string | null;

  /** Disable resize interaction for this handle. */
  disabled?: boolean;

  /** Additional CSS classes applied to the handle element. */
  className?: ClassValue;

  /** Disable the double-click reset behavior. */
  disableResetOnDoubleClick?: boolean;

  /**
   * Which panels to reset on double-click.
   * @values 'both', 'before', 'after', 'all'
   */
  resetBehavior?: ResizableResetBehavior;

  /** Override the default aria-label for i18n. The `aria-label` attribute does the same, as it does in Vue. */
  ariaLabel?: string | null;

  /** The handle element. */
  ref?: Ref<HTMLDivElement>;
}

export type DtResizableHandleProps = DtResizableHandleOwnProps
  & Omit<HTMLAttributes<HTMLDivElement>, keyof DtResizableHandleOwnProps | 'children'>;

const EMPTY_LAYOUT: LayoutResult = { panels: new Map(), handles: [] };
const NO_MESSAGES: Record<string, string> = {};
const NO_STYLES: Record<string, string> = {};
const noop = () => {};
const noopReset = () => false;

/**
 * A draggable separator between two DtResizablePanels.
 */
export function DtResizableHandle ({
  beforePanelId = null,
  afterPanelId = null,
  disabled = false,
  className = '',
  disableResetOnDoubleClick = false,
  resetBehavior = 'both',
  ariaLabel = null,
  'aria-label': ariaLabelAttr,
  style,
  onPointerDown,
  onDoubleClick,
  onKeyDown,
  onFocus,
  onBlur,
  ref,
  ...attrs
}: DtResizableHandleProps) {
  // ── Context from DtResizable ─────────────────────────────────────────────

  const ctx = useResizableContext();
  const layout = ctx?.layout ?? EMPTY_LAYOUT;
  const panels = ctx?.panels ?? [];
  const direction = ctx?.direction ?? 'row';
  const containerSize = ctx?.containerSize ?? 1000;
  const activeHandleId = ctx?.activeHandleId;
  const startResize = ctx?.startResize ?? noop;
  const stopResize = ctx?.stopResize ?? noop;
  const resetPanels = ctx?.resetPanels ?? noopReset;
  const registerHandle = ctx?.registerHandle ?? noop;
  const unregisterHandle = ctx?.unregisterHandle ?? noop;
  const saveToStorage = ctx?.saveToStorage ?? null;
  const collapsePanel = ctx?.collapsePanel ?? null;
  const commitPanelSize = ctx?.commitPanelSize ?? null;
  const emitResizeEnd = ctx?.emitResizeEnd ?? null;
  const announce = ctx?.announce ?? null;
  const panelMap = ctx?.panelMap ?? new Map();
  const injectedMessages = ctx?.messages ?? NO_MESSAGES;
  const offsetHandleStyles = ctx?.offsetHandleStyles ?? NO_STYLES;

  // ── Layout-driven position ───────────────────────────────────────────────

  // Without explicit ids the handle pairs with the panels on either side of it in document order within its own
  // group. Document order (not sibling walking) keeps working when a panel or handle sits inside a wrapper element,
  // and it skips the panels of a nested group. They are re-read when the group's panel ids change, because panels
  // can mount, unmount and reorder after this handle mounted.
  const [domBeforePanelId, setDomBeforePanelId] = useState<string | null>(null);
  const [domAfterPanelId, setDomAfterPanelId] = useState<string | null>(null);

  let handlePosition = null;
  if (layout.handles.length > 0) {
    const beforeId = beforePanelId ?? domBeforePanelId;
    const afterId = afterPanelId ?? domAfterPanelId;
    if (beforeId && afterId) {
      const id = buildHandleId(beforeId, afterId);
      handlePosition = layout.handles.find(h => h.id === id) ?? null;
    }
  }

  /** The composite handle identifier used by the drag system */
  const handleId = handlePosition?.id ?? '';

  /** Panel ID before this handle (from layout result) */
  const resolvedBeforePanelId = handlePosition?.beforePanelId ?? beforePanelId ?? '';

  /** Panel ID after this handle (from layout result) */
  const resolvedAfterPanelId = handlePosition?.afterPanelId ?? afterPanelId ?? '';

  /** Whether this handle is currently the active drag handle */
  const isActive = !!(handleId && activeHandleId === handleId);

  /**
   * Handle is disabled when:
   * - the `disabled` prop is set, OR
   * - the layout marks this handle as disabled (adjacent collapsed/non-resizable panel)
   */
  const isDisabled = disabled || (handlePosition?.disabled ?? false);

  // ── Position styles from layout ──────────────────────────────────────────

  const handleStyles: CSSProperties = handlePosition
    ? {
        insetInlineStart: `${Math.max(0, handlePosition.left - RESIZABLE_HANDLE_CENTER_OFFSET_PX)}px`,
        visibility: '' as CSSProperties['visibility'],
        ...offsetHandleStyles,
      }
    : { visibility: 'hidden' };

  // ── ARIA values ──────────────────────────────────────────────────────────

  const label = ariaLabel ?? ariaLabelAttr ?? null;
  let computedAriaLabel: string;
  if (label) {
    computedAriaLabel = label;
  } else {
    const before = resolvedBeforePanelId || 'first';
    const after = resolvedAfterPanelId || 'second';
    const template = injectedMessages.handleAriaLabel
      ?? 'Resize handle between {before} and {after} panels';
    computedAriaLabel = template.replace('{before}', before).replace('{after}', after);
  }

  const beforePanel = panelMap.get(resolvedBeforePanelId);

  let ariaValueText = '';
  if (beforePanel) {
    const template = injectedMessages.ariaValueText ?? '{panelId}: {pixels}px';
    ariaValueText = template
      .replace('{panelId}', resolvedBeforePanelId)
      .replace('{pixels}', String(Math.round(beforePanel.pixelSize)));
  }

  const hasValues = Boolean(beforePanel && containerSize);
  const ariaValueNow = hasValues && beforePanel
    ? Math.floor(pixelsToPercentage(beforePanel.collapsed ? 0 : beforePanel.pixelSize || 0, containerSize))
    : 0;
  const ariaValueMin = hasValues && beforePanel
    ? Math.floor(pixelsToPercentage(beforePanel.userMinSizePixels || 0, containerSize))
    : 0;
  const ariaValueMax = hasValues && beforePanel
    ? Math.floor(pixelsToPercentage(beforePanel.userMaxSizePixels || containerSize, containerSize))
    : 100;

  // ── Handle DOM element ───────────────────────────────────────────────────

  const handleElement = useRef<HTMLDivElement | null>(null);
  const setHandleElement = useCallback((el: HTMLDivElement | null) => {
    handleElement.current = el;
    if (typeof ref === 'function') return ref(el);
    if (ref) ref.current = el;
  }, [ref]);

  // Chromium matches :focus-visible on a script focus when nothing else had focus,
  // so a click would leave the keyboard focus ring behind. This flag hides it until
  // a key is pressed or focus leaves.
  const [focusedByPointer, setFocusedByPointer] = useState(false);

  // True from pointerdown until the pointer is released or cancelled. Keys are
  // ignored while it is set, and it clears on release even when Escape cancelled
  // the drag first (a cancelled drag never reports its end to the group).
  const pointerIsDown = useRef(false);
  const stopWatchingPointerUp = useRef<(() => void) | null>(null);

  // The press's document listeners outlive the render that started it, so they read the latest values.
  const latest = useRef({ isDisabled, stopResize });
  useLayoutEffect(() => {
    latest.current = { isDisabled, stopResize };
  });

  // ── Keyboard resize ──────────────────────────────────────────────────────

  const keyboard = useResizableKeyboard({
    panels,
    direction,
    containerSize,
    beforePanelId: resolvedBeforePanelId,
    afterPanelId: resolvedAfterPanelId,
    handleElement,
    beforePanelLeft: layout.panels.get(resolvedBeforePanelId)?.left ?? 0,
    onResize (beforeId, beforeSize, afterId, afterSize) {
      if (commitPanelSize) {
        commitPanelSize(beforeId, beforeSize, 'keyboard');
        commitPanelSize(afterId, afterSize, 'keyboard');
      } else {
        saveToStorage?.();
      }
      emitResizeEnd?.(handleId);
    },
    onCollapse (panelId, collapsed) { collapsePanel?.(panelId, collapsed); },
    onReset (beforeId, afterId) {
      if (resetPanels?.(beforeId, afterId, 'both')) emitResizeEnd?.(handleId);
    },
    onSizeAnnouncement (msg) { announce?.(msg); },
    messages: injectedMessages,
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────

  // Vue registers its component instance; the handle's element stands in for it.
  const onMount = useEffectEvent((el: HTMLDivElement | null) => registerHandle(el));
  const onUnmount = useEffectEvent((el: HTMLDivElement | null) => unregisterHandle(el));

  // Mount and unmount only, as Vue's onMounted/onUnmounted.
  useLayoutEffect(() => {
    const el = handleElement.current;
    onMount(el);
    return () => {
      stopWatchingPointerUp.current?.();
      onUnmount(el);
    };
  }, []);

  const resolveDomNeighbors = useEffectEvent(() => {
    const el = handleElement.current;
    const group = el?.closest('.d-resizable');
    if (!el || !group) return;

    let before: string | null = null;
    let after: string | null = null;
    for (const panelEl of group.querySelectorAll<HTMLElement>('.d-resizable-panel[data-panel-id]')) {
      if (panelEl.closest('.d-resizable') !== group) continue;

      const position = panelEl.compareDocumentPosition(el);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
        before = panelEl.dataset.panelId ?? null;
      } else if (position & Node.DOCUMENT_POSITION_PRECEDING && after === null) {
        after = panelEl.dataset.panelId ?? null;
      }
    }
    setDomBeforePanelId(before);
    setDomAfterPanelId(after);
  });

  // On mount, and whenever the group's panels change (Vue's mount hook and its post-flush watcher on the panel ids).
  const panelIdsKey = panels.map(p => p.id).join('\n');
  useLayoutEffect(() => {
    resolveDomNeighbors();
  }, [panelIdsKey]);

  // ── Event handlers ───────────────────────────────────────────────────────

  function handlePointerDown (event: PointerEvent<HTMLDivElement>) {
    // Only the primary button; a missing value (synthetic test events) counts as primary.
    if (!isDisabled && !(event.button > 0)) startPress(event);
    onPointerDown?.(event);
  }

  function startPress (event: PointerEvent<HTMLDivElement>) {
    // preventDefault stops text selection during a drag, but it also stops the
    // browser from focusing the handle.
    event.preventDefault();

    // Focus the handle only on a click without a drag, so dragging does not pull
    // focus out of a composer or editor inside a panel. preventScroll keeps the
    // page from jumping to the handle.
    stopWatchingPointerUp.current?.();
    const { clientX, clientY } = event;
    // Farthest the pointer got from the press. A drag that comes back to its
    // start is still a drag, so the release point alone cannot decide.
    let travel = 0;
    // Escape cancels the drag; the release that follows must not focus the handle.
    let canceled = false;
    const onEscape = (keyEvent: globalThis.KeyboardEvent) => {
      if (keyEvent.key === 'Escape') canceled = true;
    };
    const trackTravel = (pointerEvent: globalThis.PointerEvent) => {
      travel = Math.max(travel, Math.hypot(pointerEvent.clientX - clientX, pointerEvent.clientY - clientY));
    };
    const onPointerMove = (moveEvent: globalThis.PointerEvent) => {
      // No button held means the release never reached the document (the pointer
      // went up outside the window, or the browser dropped the event). End the
      // press and the drag without focusing or committing, so keys work again.
      if (moveEvent.buttons === 0) {
        stopWatchingPointerUp.current?.();
        latest.current.stopResize();
        return;
      }
      trackTravel(moveEvent);
    };
    const onPointerEnd = (endEvent: globalThis.PointerEvent) => {
      stopWatchingPointerUp.current?.();
      if (endEvent.type === 'pointercancel') return;
      trackTravel(endEvent);
      if (canceled || travel > CLICK_MOVE_TOLERANCE_PX) return;
      // The parent can disable the handle while the pointer is down.
      if (latest.current.isDisabled) return;
      setFocusedByPointer(true);
      handleElement.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerEnd);
    document.addEventListener('pointercancel', onPointerEnd);
    document.addEventListener('keydown', onEscape);
    stopWatchingPointerUp.current = () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerEnd);
      document.removeEventListener('pointercancel', onPointerEnd);
      document.removeEventListener('keydown', onEscape);
      pointerIsDown.current = false;
      stopWatchingPointerUp.current = null;
    };
    pointerIsDown.current = true;

    startResize(handleId, { x: clientX, y: clientY });
  }

  function handleDoubleClick (event: MouseEvent<HTMLDivElement>) {
    if (!disableResetOnDoubleClick && !isDisabled && resolvedBeforePanelId && resolvedAfterPanelId) {
      if (resetPanels(resolvedBeforePanelId, resolvedAfterPanelId, resetBehavior)) emitResizeEnd?.(handleId);
    }
    onDoubleClick?.(event);
  }

  function handleKeyDown (event: KeyboardEvent<HTMLDivElement>) {
    // A handle can be disabled while it holds focus (or between pointerdown and pointerup), and
    // commitDrag overwrites any size a key step sets mid-drag.
    if (!isDisabled && !pointerIsDown.current) {
      setFocusedByPointer(false);
      keyboard.handleKeyDown(event);
    }
    onKeyDown?.(event);
  }

  function handleFocusEvent (event: FocusEvent<HTMLDivElement>) {
    keyboard.handleFocus();
    onFocus?.(event);
  }

  function handleBlurEvent (event: FocusEvent<HTMLDivElement>) {
    setFocusedByPointer(false);
    keyboard.handleBlur();
    onBlur?.(event);
  }

  return (
    <div
      ref={setHandleElement}
      data-qa="dt-resizable-handle"
      className={cx(
        'd-resizable-handle',
        `d-resizable-handle--${direction}`,
        className,
        {
          'd-resizable-handle--active': isActive,
          'd-resizable-handle--disabled': isDisabled,
          'd-resizable-handle--pointer-focus': focusedByPointer,
        },
      )}
      style={{ ...handleStyles, ...style }}
      data-handle-id={handleId}
      tabIndex={isDisabled ? -1 : 0}
      role="separator"
      aria-orientation={direction === 'row' ? 'vertical' : 'horizontal'}
      aria-label={computedAriaLabel}
      aria-valuenow={ariaValueNow}
      aria-valuemin={ariaValueMin}
      aria-valuemax={ariaValueMax}
      aria-controls={`dt-resizable-panel-${resolvedBeforePanelId}`}
      aria-valuetext={ariaValueText}
      aria-disabled={isDisabled || undefined}
      {...attrs}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onFocus={handleFocusEvent}
      onBlur={handleBlurEvent}
    >
      <div className="d-resizable-handle__indicator" />
    </div>
  );
}
