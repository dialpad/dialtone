import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn } from '../../common/dev';
import {
  RESIZABLE_CONTEXT_KEY,
  buildHandleId,
  type CollapseRule,
  type ResizableContext,
  type ResizableDirection,
  type ResizableGroupState,
  type ResizablePanelConfig,
  type ResizablePanelState,
  type ResizableResetBehavior,
  type ResizeSource,
  type ResizableStorageAdapter,
  type ResizableStoragePanelData,
} from './ResizableConstants';
import type { CollapseOptions } from './Composables/UseResizablePanelControls';
import type { ResizableKeyboardMessages } from './Composables/UseResizableKeyboard';
import {
  useResizablePanelControls,
  checkAutoCollapseRules,
} from './Composables/UseResizablePanelControls';
import { useResizableGroup } from './Composables/UseResizableGroup';
import { useResizeHandling } from './Composables/UseResizableCalculations';
import { useResizableAnnouncements } from './Composables/UseResizableAnnouncements';
import { useResizableOffset } from './Composables/UseResizableOffset';
import { useResizableDrag } from './Composables/UseResizableDrag';

export type ResizableSpaceAllocationStrategy = 'proportional' | 'preserve-manual';

// Module scope, so the deprecation warns once per page and not once per instance.
let hasWarnedSpaceAllocationStrategy = false;

/** What the default slot receives when it's a function: Vue's scoped slot props. */
export interface DtResizableSlotScope {
  panels: ResizablePanelState[];
  direction: ResizableDirection;
  isResizing: boolean;
  spaceAllocationStrategy: ResizableSpaceAllocationStrategy;
  resizePanel: (panelId: string, newPixelSize: number) => void;
  collapsePanel: (panelId: string, collapsed: boolean, options?: CollapseOptions) => void;
  startResize: (handleId: string, startPoint?: { x: number; y: number }) => void;
  stopResize: () => void;
}

/** What a `ref` on DtResizable receives: Vue's exposed methods and state. */
export interface DtResizableInstance {
  resizePanel: (panelId: string, newPixelSize: number) => void;
  collapsePanel: (panelId: string, collapsed: boolean, options?: CollapseOptions) => void;
  /** Returns true when the reset changed any panel size. */
  resetPanels: (beforePanelId?: string, afterPanelId?: string, behavior?: ResizableResetBehavior) => boolean;
  readonly state: ResizableGroupState;
  readonly panelConfigs: ResizablePanelConfig[];
  readonly allocationStrategy: ResizableSpaceAllocationStrategy;
}

interface DtResizableOwnProps {
  /**
   * Layout direction. 'row' for horizontal, 'column' for vertical.
   * @values 'row', 'column'
   */
  direction?: ResizableDirection;

  /** localStorage key for persisting panel sizes across page loads. Read when the component mounts. */
  storageKey?: string | null;

  /** Additional CSS classes applied to the container element. */
  className?: ClassValue;

  /**
   * Panel configurations array. When provided, panels are initialized
   * from this array instead of registering via child DtResizablePanel components.
   */
  panels?: ResizablePanelConfig[];

  /**
   * @deprecated Has no effect and will be removed in the next major version.
   * The layout engine always allocates space the same way: fixed panels keep
   * their size, panels the user resized keep their share, and the rest split
   * what is left.
   * @values 'proportional', 'preserve-manual'
   */
  spaceAllocationStrategy?: ResizableSpaceAllocationStrategy;

  /** Rules defining which panels collapse first when space is constrained */
  collapseRules?: CollapseRule[];

  /** Custom storage adapter. Overrides storageKey when both are provided. Read when the component mounts. */
  storage?: ResizableStorageAdapter | null;

  /** CSS selector for a fixed element to offset handles and panel content from. */
  offsetElement?: string | null;

  /** Explicit pixel offset. Overrides offsetElement measurement when both provided. */
  offsetAmount?: number | null;

  /**
   * Which edge(s) the offset applies to.
   * @values 'start', 'end', 'both'
   */
  offsetDirection?: 'start' | 'end' | 'both';

  /**
   * i18n message overrides for screen reader announcements.
   * Accepts keys from ResizableKeyboardMessages.
   */
  messages?: ResizableKeyboardMessages;

  /** Container for panels and handles, or a function of the group's state (Vue's scoped slot). */
  children?: ReactNode | ((scope: DtResizableSlotScope) => ReactNode);

  /**
   * Called for every committed size change, with (panelId, size, source), where source is 'drag', 'keyboard', 'api'
   * or 'reset'.
   */
  onPanelResize?: (panelId: string, size: number, source: ResizeSource) => void;

  /** Called when a panel collapses or expands, with (panelId, collapsed). */
  onPanelCollapse?: (panelId: string, collapsed: boolean) => void;

  /** Called when a resize drag begins, with (handleId). */
  onResizeStart?: (handleId: string) => void;

  /**
   * Called after every user gesture on a handle that changed sizes (drag end, each key step, or a handle reset), with
   * (handleId, sizes), where sizes maps every panel id to its size in px after the change.
   */
  onResizeEnd?: (handleId: string, sizes: Record<string, number>) => void;

  /** Vue's exposed methods and state. */
  ref?: Ref<DtResizableInstance>;
}

export type DtResizableProps = DtResizableOwnProps
  & Omit<HTMLAttributes<HTMLDivElement>, keyof DtResizableOwnProps>;

/**
 * A container of resizable panels, separated by draggable handles.
 */
export function DtResizable ({
  direction = 'row',
  storageKey = null,
  className = '',
  panels = [],
  // No default here: whether the prop was passed decides the deprecation warning. Vue's default is 'proportional'.
  spaceAllocationStrategy: spaceAllocationStrategyProp,
  collapseRules = [],
  storage = null,
  offsetElement = null,
  offsetAmount = null,
  offsetDirection = 'start',
  messages = {},
  children,
  onPanelResize,
  onPanelCollapse,
  onResizeStart,
  onResizeEnd,
  ref,
  ...attrs
}: DtResizableProps) {
  const spaceAllocationStrategy = spaceAllocationStrategyProp ?? 'proportional';

  // Vue's setup-time check: once per instance, from the props it was created with, and once per page.
  const checkedDeprecations = useRef(false);
  useEffect(() => {
    if (checkedDeprecations.current) return;
    checkedDeprecations.current = true;
    if (spaceAllocationStrategyProp === undefined || hasWarnedSpaceAllocationStrategy) return;
    hasWarnedSpaceAllocationStrategy = true;
    devWarn(
      '[DtResizable] The spaceAllocationStrategy prop has no effect and will be removed in the next major version.',
    );
  });

  // The consumer's callbacks, for operations that run outside a render (document listeners, effects).
  const callbacks = useRef({ onPanelResize, onPanelCollapse, onResizeStart, onResizeEnd });
  useLayoutEffect(() => {
    callbacks.current = { onPanelResize, onPanelCollapse, onResizeStart, onResizeEnd };
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerElement, setContainerElement] = useState<HTMLDivElement | null>(null);
  const setContainer = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setContainerElement(el);
  }, []);

  // storageKey and storage are read once, when the component mounts, as in Vue.
  const group = useResizableGroup({
    storageKey: storageKey ?? null,
    direction,
    containerElement,
    storageAdapter: storage ?? undefined,
    collapseRules,
  });

  const [isResizing, setIsResizing] = useState(false);
  const [activeHandleId, setActiveHandleId] = useState<string | undefined>(undefined);

  const resizeHandler = useResizeHandling(group.getContainerSize);

  // A reset recomputes the layout after clearing saved state, so the sizes it first sets are not always the ones that
  // stay. While this is set, resets report nothing; resetPanels reports from the final layout instead.
  const holdResizeEvents = useRef(false);

  const {
    commitPanelSize,
    resizePanel,
    collapsePanel,
    resetPanels: originalResetPanels,
    processAutoCollapseExpand,
  } = useResizablePanelControls({
    panels: group.getPanels,
    containerSize: group.getContainerSize,
    containerRef,
    onPanelResize: (panelId, size, source) => {
      if (!holdResizeEvents.current) callbacks.current.onPanelResize?.(panelId, size, source);
    },
    onPanelCollapse: (panelId, collapsed) => callbacks.current.onPanelCollapse?.(panelId, collapsed),
    updateSavedPanel: group.updateSavedPanel,
    hasSavedPanel: group.hasSavedPanel,
  });

  // Returns true when the reset changed any panel size, so callers can skip resize-end for a reset that moved nothing.
  // A panel resize is sent once per panel whose size moved, with the size the layout keeps after the reset.
  function resetPanels (
    beforePanelId?: string,
    afterPanelId?: string,
    behavior: ResizableResetBehavior = 'all',
  ): boolean {
    const snapshot = () => new Map(group.getPanels().map(
      p => [p.id, { size: Math.round(p.pixelSize), collapsed: !!p.collapsed }],
    ));
    const before = snapshot();

    holdResizeEvents.current = true;
    try {
      originalResetPanels(beforePanelId, afterPanelId, behavior);

      if (behavior === 'all') {
        group.getPanels().forEach(p => group.updateSavedPanel(p.id, { manualTargetRatio: undefined }));
        group.clearSavedState();
      } else {
        if (beforePanelId) group.updateSavedPanel(beforePanelId, { manualTargetRatio: undefined });
        if (afterPanelId) group.updateSavedPanel(afterPanelId, { manualTargetRatio: undefined });
      }
    } finally {
      holdResizeEvents.current = false;
    }

    let changed = false;
    for (const panel of group.getPanels()) {
      const previous = before.get(panel.id);
      const size = Math.round(panel.pixelSize);
      if (!previous || previous.size !== size || previous.collapsed !== !!panel.collapsed) changed = true;
      if (previous && previous.size !== size) callbacks.current.onPanelResize?.(panel.id, size, 'reset');
    }
    return changed;
  }

  function processAutoCollapse () {
    processAutoCollapseExpand();
    if (!collapseRules?.length) return;
    const current = group.getPanels();
    const panelsToCollapse = checkAutoCollapseRules(current, collapseRules, group.getContainerSize());
    if (panelsToCollapse.length === 0) return;
    const panel = current.find(p => p.id === panelsToCollapse[0]);
    if (panel && !panel.collapsed) collapsePanel(panelsToCollapse[0], true);
  }

  const { announce } = useResizableAnnouncements();

  const offset = useResizableOffset({ offsetElement, offsetAmount, offsetDirection, direction });

  // Vue keeps a set of the mounted handles; nothing reads it, but handles register as they do there.
  const [handleInstances] = useState(() => new Set<unknown>());
  const registerHandle = useCallback((inst: unknown) => { handleInstances.add(inst); }, [handleInstances]);
  const unregisterHandle = useCallback((inst: unknown) => { handleInstances.delete(inst); }, [handleInstances]);

  const drag = useResizableDrag({
    direction,
    containerRef,
    panels: group.getPanels,
    containerSize: group.getContainerSize,
    resizeHandler,
    onDragStart (handleId) {
      setIsResizing(true);
      setActiveHandleId(handleId);
      callbacks.current.onResizeStart?.(handleId);
    },
    onDragEnd (beforePanelId, afterPanelId, beforeSize, afterSize, sizesChanged) {
      const handleId = buildHandleId(beforePanelId, afterPanelId);
      setIsResizing(false);
      setActiveHandleId(undefined);

      if (sizesChanged) {
        commitPanelSize(beforePanelId, beforeSize, 'drag');
        commitPanelSize(afterPanelId, afterSize, 'drag');

        emitResizeEnd(handleId);
      }
    },
  });

  function startResize (handleId: string, startPoint?: { x: number; y: number }) {
    drag.startDrag(handleId, startPoint);
  }
  // Ends a drag without committing it. cancelDrag does not touch the active state.
  function stopResize () {
    drag.cancelDrag();
    setIsResizing(false);
    setActiveHandleId(undefined);
  }
  function savePanelsToStorage () { group.saveCurrentLayout(group.getPanels()); }
  function emitPanelResize (panelId: string, size: number, source: ResizeSource = 'api') {
    callbacks.current.onPanelResize?.(panelId, size, source);
  }

  // processAutoCollapse collapses one panel per call, and the panels effect would collapse the next one later. Repeat
  // it here, up to once per panel, so the sizes sent with resize-end show every collapse the gesture caused.
  function settleAutoCollapse () {
    const collapsedKey = () => group.getPanels().map(p => (p.collapsed ? '1' : '0')).join('');
    for (let pass = 0; pass <= group.getPanels().length; pass++) {
      const before = collapsedKey();
      processAutoCollapse();
      if (collapsedKey() === before) return;
    }
  }

  // Runs after every gesture. Auto-collapse goes first so sizes show the final layout. It is safe to repeat (the panels
  // effect also runs it): it only collapses panels that are still open and expands ones that are still collapsed.
  function emitResizeEnd (handleId: string) {
    settleAutoCollapse();
    const sizes = Object.fromEntries(group.getPanels().map(p => [p.id, Math.round(p.pixelSize)]));
    callbacks.current.onResizeEnd?.(handleId, sizes);
  }

  // Vue's post-flush watcher on the synced panels: after every layout change, collapse or expand what the container's
  // size and the collapse rules call for.
  const onPanelsChange = useEffectEvent(() => {
    if (group.syncedPanels.length > 0 && !group.isInitializing) processAutoCollapse();
  });
  useEffect(() => {
    onPanelsChange();
  }, [group.syncedPanels]);

  // Single context object for child components
  const context: ResizableContext = {
    layout: group.layout,
    panels: group.syncedPanels,
    panelMap: group.panelMap,
    direction,
    containerSize: group.containerSize,
    containerElement,
    isResizing,
    activeHandleId,
    isInitializing: group.isInitializing,
    messages: messages as Record<string, string>,
    startResize,
    stopResize,
    resetPanels,
    registerHandle,
    unregisterHandle,
    registerPanel: group.registerPanel,
    unregisterPanel: group.unregisterPanel,
    saveToStorage: savePanelsToStorage,
    announce,
    offsetHandleStyles: offset.handleStyles,
    offsetContentStyles: offset.contentStyles,
    collapsePanel,
    emitPanelResize,
    emitResizeEnd,
    commitPanelSize,
    updateSavedPanel: (panelId: string, updates: Partial<ResizableStoragePanelData>) =>
      group.updateSavedPanel(panelId, updates),
  };

  // Methods for programmatic control
  useImperativeHandle(ref, () => ({
    resizePanel,
    collapsePanel,
    resetPanels,
    state: {
      direction,
      panels: group.syncedPanels,
      containerSize: group.containerSize,
      isResizing,
      activeHandleId,
    },
    panelConfigs: panels,
    allocationStrategy: spaceAllocationStrategy,
  }));

  const scope: DtResizableSlotScope = {
    panels: group.syncedPanels,
    direction,
    isResizing,
    spaceAllocationStrategy,
    resizePanel,
    collapsePanel,
    startResize,
    stopResize,
  };

  return (
    <RESIZABLE_CONTEXT_KEY.Provider value={context}>
      <div
        ref={setContainer}
        className={cx(
          'd-resizable',
          `d-resizable--${direction}`,
          { 'd-resizable--resizing': isResizing },
          className,
        )}
        data-storage-key={storageKey || undefined}
        {...attrs}
      >
        {typeof children === 'function' ? children(scope) : children}
      </div>
    </RESIZABLE_CONTEXT_KEY.Provider>
  );
}
