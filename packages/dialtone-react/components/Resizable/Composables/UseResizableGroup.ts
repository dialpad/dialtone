/**
 * useResizableGroup — Layout Controller
 *
 * Responsibilities:
 * - Maintain the registered panels (panels call registerPanel/unregisterPanel)
 * - Track the container size via a ResizeObserver
 * - Load saved state ONCE, when the group is created
 * - Derive `layout` (computeLayout()) and `syncedPanels` (ResizablePanelState[]) from those
 *
 * Vue keeps these in refs and computeds, so an operation that updates the saved state and then reads the panels sees
 * its own update straight away (resetting all panel pairs, collapsing). The port keeps the same values in state for
 * rendering, and a synchronous copy for operations: `getPanels()` and `getContainerSize()` read that copy, derived
 * the same way, so a sequence of operations in one event behaves as it does in Vue.
 *
 * @see ComputeLayout.ts — the pure layout engine
 */

import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type {
  CollapseRule,
  ResizablePanelConfig,
  ResizablePanelState,
  ResizableDirection,
  ResizableStorageAdapter,
  ResizeSource,
} from '../ResizableConstants';
import type { LayoutResult } from './ComputeLayout';
import type { SavedPanelData } from './UseResizableStorage';
import { computeLayout, lateRoomScale, ratiosForLatePanels } from './ComputeLayout';
import { isSavedPanelData, useResizableStorage } from './UseResizableStorage';
import { calculateConstraintHierarchy } from './ConstraintResolver';
import { collapseRuleThreshold } from './UseResizablePanelControls';
import { validateContainerSize } from '../ResizableUtils';

// ============================================================================
// OPTIONS
// ============================================================================

export interface UseResizableGroupOptions {
  /** Read once, when the group is created, as in Vue. */
  storageKey: string | null;
  direction: ResizableDirection;
  /** The container element: state the caller sets from a callback ref, so the group follows it. */
  containerElement: HTMLElement | null;
  /** Custom storage adapter. Overrides storageKey when provided. Read once, when the group is created. */
  storageAdapter?: ResizableStorageAdapter;
  /** The group's collapse rules. A panel that makes room for a late panel stays above its rule. */
  collapseRules?: CollapseRule[];
}

// ============================================================================
// HELPERS
// ============================================================================

/** Clamp a container dimension to a valid range. Delegates to the shared utility. */
const clampContainerSize = validateContainerSize;

/** The layout a set of shares gives with the late shares on top. */
function withLateShares (state: SavedPanelData[], shares: Map<string, number>, size: number): SavedPanelData[] {
  return state.map(s => {
    const ratio = shares.get(s.id);
    return ratio === undefined ? s : { ...s, manualTargetRatio: ratio, pixelSize: Math.round(ratio * size) };
  });
}

/**
 * The shares the late panels' room puts on top of the saved ones, or the saved ones as they are. Vue's `layoutState`
 * computed.
 */
function layoutStateOf ({ savedState, lateShares, containerSize }: GroupSource): SavedPanelData[] | null {
  if (!savedState || lateShares.size === 0) return savedState;
  return withLateShares(savedState, lateShares, containerSize);
}

/**
 * The panels a load of this saved layout opens late (see settleLoadedLayout); null when the saved panels on screen
 * leave room for the rest.
 */
function panelsLateOnLoad (
  registered: ResizablePanelConfig[],
  size: number,
  saved: Map<string, SavedPanelData>,
): string[] | null {
  let used = 0;
  registered.forEach(p => {
    const entry = saved.get(p.id);
    if (!entry || entry.collapsed) return;
    used += entry.manualTargetRatio !== undefined ? entry.manualTargetRatio * size : entry.pixelSize;
  });
  if (used < size - 1) return null;
  // A panel that starts collapsed with no saved entry loads collapsed, not late.
  return registered.filter(p => !saved.has(p.id) && !p.collapsed).map(p => p.id);
}

/**
 * A resize while a late panel is open that only moves panels which made room for it goes onto the user's shares,
 * and the late pass runs again on top. Those panels keep the same share of their room above their floors, so a
 * change on screen divided by that share is the change to the user's share, and the screen stays where the user put
 * it. A handle commits each of its panels on its own in one tick, so every commit of the tick is worked out from the
 * state at the first one.
 */
interface LateEdit {
  /** The user's shares and the screen at the first commit of the tick. */
  user: SavedPanelData[];
  screen: SavedPanelData[];
  /** The late shares of the panels that made room, at the first commit. */
  donors: Map<string, number>;
  scale: number;
}

/** The late-panel operations of the latest render (see the hook). */
interface LateOperations {
  makeRoomForLatePanel: (panelId: string) => void;
  closePanel: (panelId: string) => void;
  applyLatePanelRatios: () => void;
  settleLoadedLayout: () => void;
  saveCurrentLayout: (panels: ResizablePanelState[]) => void;
  updateSavedPanel: (panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource) => void;
}

/**
 * Build a `ResizablePanelState` from a panel config + the layout result.
 * Reads `manualTargetRatio` and `autoCollapsed` from savedState.
 */
function buildPanelState (
  config: ResizablePanelConfig,
  containerSize: number,
  layoutResult: LayoutResult,
  saved: SavedPanelData | undefined,
): ResizablePanelState {
  const position = layoutResult.panels.get(config.id);
  const constraints = position?.constraints ?? calculateConstraintHierarchy(config, containerSize);

  const pixelSize = position?.width ?? 0;
  // With no layout (container hidden) the saved state still knows a collapse made at
  // runtime; the prop only gives the starting state.
  const collapsed = position?.collapsed ?? saved?.collapsed ?? Boolean(config.collapsed);

  return {
    ...config,
    pixelSize,
    collapsed,
    userMinSizePixels: constraints.userMinSizePixels,
    userMaxSizePixels: constraints.userMaxSizePixels,
    systemMinSizePixels: constraints.systemMinSizePixels,
    systemMaxSizePixels: constraints.systemMaxSizePixels,
    collapseSizePixels: constraints.collapseSizePixels,
    manualTargetRatio: saved?.manualTargetRatio,
    autoCollapsed: saved?.autoCollapsed,
  };
}

/** What the group's derived values are computed from. A new object whenever any of them changes. */
interface GroupSource {
  registered: ResizablePanelConfig[];
  containerSize: number;
  savedState: SavedPanelData[] | null;
  /**
   * Shares the hand-sized panels hold while a late panel is open. The layout reads them on top of savedState; storage
   * never sees them, so closing the late panel brings back the user's shares.
   */
  lateShares: Map<string, number>;
}

interface GroupDerived {
  layout: LayoutResult;
  syncedPanels: ResizablePanelState[];
  panelMap: Map<string, ResizablePanelState>;
  /** savedState with the late shares on top. */
  layoutState: SavedPanelData[] | null;
}

function derive (source: GroupSource): GroupDerived {
  const { registered, containerSize } = source;
  const layoutState = layoutStateOf(source);
  const layout: LayoutResult = registered.length === 0 || containerSize <= 0
    ? { panels: new Map(), handles: [] }
    : computeLayout({ panels: registered, containerSize, savedState: layoutState ?? undefined });

  const savedMap = new Map(layoutState?.map(s => [s.id, s]) ?? []);
  const syncedPanels = registered.map(config =>
    buildPanelState(config, containerSize, layout, savedMap.get(config.id)));

  const panelMap = new Map<string, ResizablePanelState>();
  for (const p of syncedPanels) panelMap.set(p.id, p);

  return { layout, syncedPanels, panelMap, layoutState };
}

// ============================================================================
// HOOK
// ============================================================================

export function useResizableGroup (options: UseResizableGroupOptions) {
  const { direction, containerElement } = options;

  // ── Storage (captured when the group is created, as Vue's setup does) ──────
  const [initial] = useState(() => ({ storageKey: options.storageKey, storageAdapter: options.storageAdapter }));
  const storage = useResizableStorage(initial.storageKey, initial.storageAdapter);

  // ── Source state, and its synchronous copy for operations ─────────────────
  const [source, setSourceState] = useState<GroupSource>(() => ({
    registered: [],
    containerSize: 0,
    savedState: storage.loadFromStorage(),
    lateShares: new Map<string, number>(),
  }));
  const live = useRef(source);
  const persisted = Boolean(initial.storageAdapter ?? initial.storageKey);
  // The layout loaded from storage. A save holds only the panels a resize wrote (the pair beside a handle), so a
  // panel missing from it may have been on screen.
  const [loadedLayout] = useState(() => new Map((source.savedState ?? []).map(entry => [entry.id, entry])));

  // The collapse rules as of the latest render, as Vue's getter reads the props.
  const collapseRulesRef = useRef(options.collapseRules);
  collapseRulesRef.current = options.collapseRules;

  // Late panels (see makeRoomForLatePanel). `open` are the ones still mounted, `pending` the ones that mounted in the
  // current tick: panels that mount together make room together, so each opens at its initial size. While the
  // container is hidden (no size) they wait for the measurement. `donors` are the panels that gave room to the late
  // panels open now, kept while one is open even if the panel closes, so it is known when it comes back. A late panel
  // that got a saved entry later is not one of them.
  const late = useRef({
    open: new Set<string>(),
    pending: new Set<string>(),
    donors: new Set<string>(),
    edit: null as LateEdit | null,
  });

  const update = useCallback((changes: Partial<GroupSource>) => {
    live.current = { ...live.current, ...changes };
    setSourceState(live.current);
  }, []);

  // One derivation per source object, shared by rendering and operations (Vue's computed cache).
  const cache = useRef<{ source: GroupSource; derived: GroupDerived } | null>(null);
  const derived = useCallback((from: GroupSource): GroupDerived => {
    if (cache.current?.source !== from) cache.current = { source: from, derived: derive(from) };
    return cache.current.derived;
  }, []);

  const { layout, syncedPanels, panelMap } = derived(source);
  /** savedState with the late shares on top, as of the latest operation. */
  const getLayoutState = useCallback(() => derived(live.current).layoutState, [derived]);
  const containerSize = source.containerSize;

  /** The panels as of the latest operation. */
  const getPanels = useCallback(() => derived(live.current).syncedPanels, [derived]);
  /** The container size as of the latest measurement. */
  const getContainerSize = useCallback(() => live.current.containerSize, []);

  // ── isInitializing: true until the first layout with panels ───────────────
  const [isInitializing, setIsInitializing] = useState(true);
  if (isInitializing && layout.panels.size > 0) setIsInitializing(false);

  // ── Panel registration ──────────────────────────────────────────────────────

  const sortPending = useRef(false);

  // Vue's `!isInitializing` as the latest commit saw it; the late-panel operations are filled in below.
  const initialized = useRef(false);
  useLayoutEffect(() => {
    initialized.current = !isInitializing;
  }, [isInitializing]);
  const impl = useRef<LateOperations>(null as unknown as LateOperations);

  const registerPanel = useCallback((config: ResizablePanelConfig): void => {
    if (config.id.includes(':')) {
      console.warn(
        `[resizable] Panel id "${config.id}" contains ':' which is reserved as the handle separator. Use kebab-case.`,
      );
    }

    const registered = live.current.registered;
    const index = registered.findIndex(p => p.id === config.id);
    if (index !== -1) {
      update({ registered: registered.map((p, i) => (i === index ? config : p)) });
    } else {
      update({ registered: [...registered, config] });
      if (initialized.current) impl.current.makeRoomForLatePanel(config.id);
      // Sorted once the container has its panels in the DOM (Vue's nextTick), in the layout effect below.
      sortPending.current = true;
    }
  }, [update]);

  const unregisterPanel = useCallback((id: string): void => {
    update({ registered: live.current.registered.filter(p => p.id !== id) });
    impl.current.closePanel(id);
  }, [update]);

  // Panels register in their own layout effects, which run before this one, so the container holds them by now. On
  // mount the container element arrives a render later (it's state), so the sort waits for it.
  useLayoutEffect(() => {
    if (!sortPending.current || !containerElement) return;
    sortPending.current = false;
    update({ registered: sortByDOMOrder(live.current.registered, containerElement) });
  });

  // ── Late panels ─────────────────────────────────────────────────────────────
  //
  // Vue keeps these in the composable's closure. They read the synchronous copy (`live`) and the `late` bookkeeping,
  // never a render's values, so one set of them is shared through `impl`, which holds the latest render's closures.

  /** Run after the current tick (Vue's nextTick): once every panel that mounted together has registered. */
  const afterTick = (fn: () => void): void => queueMicrotask(fn);

  /** Sizes a collapse rule would collapse its panel at, plus 1 px: the late pass stops above them. */
  function collapseRuleFloors (size: number): Map<string, number> {
    const floors = new Map<string, number>();
    for (const rule of collapseRulesRef.current ?? []) {
      const config = live.current.registered.find(p => p.id === rule.panelId);
      if (!config?.collapsible) continue;
      const threshold = collapseRuleThreshold(rule, calculateConstraintHierarchy(config, size).userMinSizePixels, size);
      if (threshold !== undefined) floors.set(rule.panelId, Math.max(floors.get(rule.panelId) ?? 0, threshold + 1));
    }
    return floors;
  }

  function sharesForLatePanels (state: SavedPanelData[], ids: Set<string>): Map<string, number> {
    const size = live.current.containerSize;
    return ratiosForLatePanels(
      { panels: live.current.registered, containerSize: size, savedState: state },
      ids,
      collapseRuleFloors(size),
    );
  }

  /** Make room for the panels that mounted together, on top of the late shares already held. */
  function applyLatePanelRatios (): void {
    const layoutState = getLayoutState();
    if (!layoutState || live.current.containerSize <= 0 || late.current.pending.size === 0) return;
    const changes = sharesForLatePanels(layoutState, late.current.pending);
    changes.forEach((_, id) => { if (!late.current.open.has(id)) late.current.donors.add(id); });
    if (changes.size > 0) update({ lateShares: new Map([...live.current.lateShares, ...changes]) });
  }

  /**
   * A panel that mounts after a hand resize opens at its initial size: the hand-sized panels make room through
   * lateShares. Not saved by itself, so a reload keeps the split the user set (a reload with the panel shown settles
   * the same way on the first layout). A drag or keyboard step between the panels that made room goes onto the user's
   * shares when they give the same screen (see resizeUserShares); otherwise, and for any other change while the
   * panel is open, the sizes on screen are saved (see adoptLateShares).
   */
  function makeRoomForLatePanel (panelId: string): void {
    const { savedState, containerSize } = live.current;
    if (!savedState) return;
    // A panel that made room comes back while a late panel is still open: the room is worked out again from the
    // user's shares, as when it closed.
    if (late.current.open.size > 0 && late.current.donors.has(panelId)
      && savedState.some(s => s.id === panelId && s.manualTargetRatio !== undefined && !s.collapsed)) {
      refreshLateShares();
      return;
    }
    if (containerSize > 0 && late.current.pending.size === 0) afterTick(() => { late.current.pending = new Set(); });
    late.current.pending.add(panelId);
    late.current.open.add(panelId);
    applyLatePanelRatios();
  }

  /**
   * A late panel that unmounts takes the room made for it along, and a panel that made room for one hands its share
   * back: either way the late shares are worked out again, from the user's shares, for the late panels still open.
   * With none open the user's split comes back exactly, and the panels that stay end up as if the closed one had
   * never been there. When no room was made (no late panel open, or one shares with a panel nobody sized), a panel
   * closes as before: the open panels fill the group.
   */
  function closePanel (panelId: string): void {
    if (!releaseLatePanel(panelId) && (live.current.lateShares.size > 0 || late.current.pending.size > 0)) {
      refreshLateShares();
    }
  }

  /** Drop the room made for a late panel that closes or collapses. False when it was not late. */
  function releaseLatePanel (panelId: string): boolean {
    late.current.pending.delete(panelId);
    if (!late.current.open.delete(panelId)) return false;
    refreshLateShares();
    return true;
  }

  function refreshLateShares (): void {
    late.current.edit = null;
    if (late.current.open.size === 0) late.current.donors.clear();
    let shares = new Map<string, number>();
    if (live.current.containerSize > 0) {
      if (live.current.savedState) {
        shares = sharesForLatePanels(live.current.savedState, late.current.open);
        shares.forEach((_, id) => { if (!late.current.open.has(id)) late.current.donors.add(id); });
      }
    } else {
      // Hidden: the late panels still open make room again together on measure.
      late.current.open.forEach(id => late.current.pending.add(id));
    }
    update({ lateShares: shares });
  }

  /**
   * First layout of a group that loaded a saved layout. A shown panel the saved layout does not know is late, like a
   * panel that mounts later, when the saved panels on screen already fill the group: the panel was not on screen
   * when the layout was saved (it had closed), so it opens at its initial size. When they leave room, it was on
   * screen and the layout restores as saved.
   */
  function settleLoadedLayout (): void {
    const lateOnLoad = panelsLateOnLoad(live.current.registered, live.current.containerSize, loadedLayout);
    if (!lateOnLoad) return;
    lateOnLoad.forEach(id => {
      late.current.pending.add(id);
      late.current.open.add(id);
    });
    applyLatePanelRatios();
    late.current.pending = new Set();
  }

  /** Whether a load of this saved layout opens the same late panels as are open now. True with no storage: nothing loads. */
  function loadRestoresLatePanels (saved: SavedPanelData[]): boolean {
    if (!persisted) return true;
    const savedMap = new Map(saved.map(entry => [entry.id, entry]));
    const lateOnLoad = panelsLateOnLoad(live.current.registered, live.current.containerSize, savedMap) ?? [];
    // A panel that starts collapsed with no saved entry loads collapsed, not late.
    const open = live.current.registered
      .filter(p => late.current.open.has(p.id) && !(p.collapsed && !savedMap.has(p.id)))
      .map(p => p.id);
    return lateOnLoad.length === open.length && lateOnLoad.every(id => open.includes(id));
  }

  function startLateEdit (): LateEdit | null {
    const { savedState, containerSize: size } = live.current;
    const layoutState = getLayoutState();
    if (!savedState || !layoutState || size <= 0) return null;
    const scale = lateRoomScale(
      { panels: live.current.registered, containerSize: size, savedState },
      late.current.open,
      collapseRuleFloors(size),
    );
    // At 0 the panels that made room are at their floors, and no share of the user's gives a change on screen.
    if (scale <= 0) return null;
    const donors = new Map([...live.current.lateShares].filter(([id]) => !late.current.open.has(id)));
    const edit = { user: savedState, screen: layoutState, donors, scale };
    afterTick(() => { if (late.current.edit === edit) late.current.edit = null; });
    return edit;
  }

  function sameLayout (a: SavedPanelData[], b: SavedPanelData[]): boolean {
    const { registered: panels, containerSize: size } = live.current;
    const first = computeLayout({ panels, containerSize: size, savedState: a }).panels;
    const second = computeLayout({ panels, containerSize: size, savedState: b }).panels;
    return panels.every(p => Math.abs((first.get(p.id)?.width ?? 0) - (second.get(p.id)?.width ?? 0)) <= 1);
  }

  function resizeUserShares (panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource): boolean {
    // Only a drag or keyboard step; resizePanel() and resets save the sizes on screen.
    const isResize = (source === 'drag' || source === 'keyboard') && updates.manualTargetRatio !== undefined
      && Object.keys(updates).every(key => key === 'pixelSize' || key === 'manualTargetRatio');
    const size = live.current.containerSize;
    if (!isResize || size <= 0) return false;
    if (!late.current.edit && live.current.lateShares.size > 0) late.current.edit = startLateEdit();
    const edit = late.current.edit;
    if (!edit?.donors.has(panelId)) return false;

    edit.screen = edit.screen.map(s => (s.id === panelId ? { ...s, ...updates } : s));
    const onScreen = new Map(edit.screen.map(s => [s.id, s.manualTargetRatio]));
    const user = edit.user.map(s => {
      const before = edit.donors.get(s.id);
      const after = onScreen.get(s.id);
      if (before === undefined || after === undefined || after === before || s.manualTargetRatio === undefined) {
        return s;
      }
      const ratio = s.manualTargetRatio + (after - before) / edit.scale;
      return { ...s, manualTargetRatio: ratio, pixelSize: Math.round(ratio * size) };
    });
    const shares = sharesForLatePanels(user, late.current.open);

    // The user's shares stand only when the late pass on them gives the screen the resize made, so nothing is saved
    // that a reload or a close would not give back. They do not after the first commit of a handle (its pair still
    // has to move), when a share would pass a maximum, or when the late shares came from another pass (late panels
    // that opened in different ticks). A share the storage reader would reject (a rounded step reversed through a
    // small scale can go negative, which the layout clamps) would clear the whole saved layout on load, and a load
    // that would not open the same late panels (one has a saved entry, or a panel that made room has closed) would
    // not give the screen back. Then the screen is the user's layout, as for any other change.
    if (user.every(isSavedPanelData) && loadRestoresLatePanels(user)
      && sameLayout(withLateShares(user, shares, size), edit.screen)) {
      update({ savedState: user, lateShares: shares });
    } else {
      update({ savedState: edit.screen, lateShares: new Map() });
    }
    storage.saveToStorage(live.current.savedState ?? []);
    return true;
  }

  /**
   * Any other change to the layout while a late panel is open (a resize of the late panel, a collapse or an expand)
   * starts from the sizes on screen, so they become the user's layout: the late shares are written into savedState.
   * Saving only the panels the change touches would mix the late sizes with the shares from before the open, which
   * together overshoot the group. While the container is hidden there are no sizes on screen; the change is adopted
   * once it is measured (queued operations then write the saved state again).
   */
  function adoptLateShares (): void {
    // A resize earlier in the tick left savedState with its screen, or with user shares that give it.
    late.current.edit = null;
    if (live.current.lateShares.size === 0 || live.current.containerSize <= 0) return;
    update({ savedState: getLayoutState(), lateShares: new Map() });
  }

  function saveCurrentLayoutOp (panels: ResizablePanelState[]): void {
    adoptLateShares();
    storage.saveToStorage(panels);
    update({
      savedState: panels.map(p => ({
        id: p.id,
        pixelSize: p.pixelSize,
        collapsed: p.collapsed,
        autoCollapsed: p.autoCollapsed,
        manualTargetRatio: p.manualTargetRatio,
      })),
    });
  }

  function updateSavedPanelOp (panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource): void {
    // Collapsing a late panel takes the room made for it along, as closing it does.
    if (updates.collapsed) releaseLatePanel(panelId);
    if (resizeUserShares(panelId, updates, source)) return;
    adoptLateShares();
    const savedState = [...(live.current.savedState ?? [])];
    const idx = savedState.findIndex(s => s.id === panelId);
    if (idx >= 0) {
      savedState[idx] = { ...savedState[idx], ...updates };
    } else {
      // Use current computed size as default, not 0
      const currentPanel = getPanels().find(p => p.id === panelId);
      const currentSize = currentPanel?.pixelSize ?? 0;
      savedState.push({ id: panelId, pixelSize: currentSize, ...updates });
    }
    update({ savedState });

    // Persist to external storage
    storage.saveToStorage(savedState);
  }

  impl.current = {
    makeRoomForLatePanel,
    closePanel,
    applyLatePanelRatios,
    settleLoadedLayout,
    saveCurrentLayout: saveCurrentLayoutOp,
    updateSavedPanel: updateSavedPanelOp,
  };

  // Late panels that mounted or closed while the container was hidden are settled once it has a size.
  const previousSize = useRef(0);
  useLayoutEffect(() => {
    const previous = previousSize.current;
    previousSize.current = containerSize;
    if (containerSize <= 0 || previous > 0) return;
    impl.current.applyLatePanelRatios();
    late.current.pending = new Set();
  }, [containerSize]);

  // The first layout of a group that loaded a saved layout (Vue watches isInitializing leave true).
  const settled = useRef(false);
  useLayoutEffect(() => {
    if (isInitializing || settled.current) return;
    settled.current = true;
    impl.current.settleLoadedLayout();
  }, [isInitializing]);

  const saveCurrentLayout = useCallback(
    (panels: ResizablePanelState[]): void => impl.current.saveCurrentLayout(panels),
    [],
  );

  const updateSavedPanel = useCallback(
    (panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource): void =>
      impl.current.updateSavedPanel(panelId, updates, source),
    [],
  );

  const hasSavedPanel = useCallback((panelId: string): boolean => {
    return !!live.current.savedState?.some(s => s.id === panelId);
  }, []);

  const reloadFromStorage = useCallback((): void => {
    late.current.edit = null;
    update({ savedState: storage.loadFromStorage(), lateShares: new Map() });
  }, [storage, update]);

  const clearSavedState = useCallback((): void => {
    storage.clearStorage();
    late.current.edit = null;
    update({ savedState: null, lateShares: new Map() });
  }, [storage, update]);

  // ── ResizeObserver ─────────────────────────────────────────────────────────

  const observer = useRef<ResizeObserver | null>(null);

  const measure = useEffectEvent((el: HTMLElement) => (direction === 'row' ? el.clientWidth : el.clientHeight));
  const onResize = useEffectEvent((entries: ResizeObserverEntry[]) => {
    for (const entry of entries) {
      const dim = direction === 'row' ? entry.contentRect.width : entry.contentRect.height;
      update({ containerSize: clampContainerSize(Math.round(dim)) });
    }
  });

  // Vue measures when the container element changes, then follows the ResizeObserver; a change of direction alone
  // doesn't re-measure there either.
  useLayoutEffect(() => {
    if (!containerElement) return;
    update({ containerSize: clampContainerSize(measure(containerElement)) });
    // Guard against SSR, where ResizeObserver is not defined.
    if (typeof ResizeObserver === 'undefined') return;
    const resizeObserver = new ResizeObserver(entries => onResize(entries));
    resizeObserver.observe(containerElement);
    observer.current = resizeObserver;
    return () => {
      resizeObserver.disconnect();
      if (observer.current === resizeObserver) observer.current = null;
    };
  }, [containerElement, update]);

  const disconnectObserver = useCallback((): void => {
    observer.current?.disconnect();
  }, []);

  // ── Expose ─────────────────────────────────────────────────────────────────

  return {
    layout,
    syncedPanels,
    panelMap,
    containerSize,
    isInitializing,

    getPanels,
    getContainerSize,

    registerPanel,
    unregisterPanel,

    saveCurrentLayout,
    updateSavedPanel,
    hasSavedPanel,
    reloadFromStorage,
    clearSavedState,

    disconnectObserver,
  };
}

/**
 * Sort panel configs to match DOM order inside the container element.
 */
function sortByDOMOrder (panels: ResizablePanelConfig[], container: HTMLElement | null): ResizablePanelConfig[] {
  if (!container) return panels;

  const panelElements = Array.from(container.querySelectorAll<HTMLElement>('.d-resizable-panel[data-panel-id]'));
  if (panelElements.length === 0) return panels;

  const domOrder = new Map<string, number>();
  panelElements.forEach((el, i) => {
    const id = el.getAttribute('data-panel-id');
    if (id) domOrder.set(id, i);
  });

  return [...panels].sort((a, b) => {
    const aPos = domOrder.get(a.id) ?? Infinity;
    const bPos = domOrder.get(b.id) ?? Infinity;
    return aPos - bPos;
  });
}
