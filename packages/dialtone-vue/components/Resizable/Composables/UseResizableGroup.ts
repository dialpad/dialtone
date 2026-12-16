/**
 * useResizableGroup — Reactive Layout Controller
 *
 * Replaces the timer-based initialization flow with a Vue `computed` that
 * re-runs synchronously whenever panels or the container size change.
 *
 * Responsibilities:
 * - Maintain the `registeredPanels` ref (panels call registerPanel/unregisterPanel)
 * - Track `containerSize` via a ResizeObserver (set up here, not in the component)
 * - Load saved state ONCE synchronously at creation time
 * - Expose `layout` computed that calls `computeLayout()`
 * - Expose `syncedPanels` computed that converts `LayoutResult` to `ResizablePanelState[]`
 *
 * @see computeLayout.ts — the pure layout engine
 */

import { ref, computed, watch, nextTick, type ComputedRef, type Ref } from 'vue';
import type { CollapseRule, ResizablePanelConfig, ResizablePanelState, ResizableDirection, ResizeSource } from '../ResizableConstants';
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
  storageKey: string | null;
  direction: ComputedRef<ResizableDirection>;
  containerRef: Ref<HTMLElement | null>;
  /** Custom storage adapter. Overrides storageKey when provided. */
  storageAdapter?: import('../ResizableConstants').ResizableStorageAdapter;
  /** The group's collapse rules. A panel that makes room for a late panel stays above its rule. */
  collapseRules?: () => CollapseRule[] | undefined;
}

// ============================================================================
// HELPERS
// ============================================================================

/** Clamp a container dimension to a valid range. Delegates to the shared utility. */
const clampContainerSize = validateContainerSize;

/** The layout a set of shares gives with the late shares on top. */
function withLateShares(state: SavedPanelData[], shares: Map<string, number>, size: number): SavedPanelData[] {
  return state.map(s => {
    const ratio = shares.get(s.id);
    return ratio === undefined ? s : { ...s, manualTargetRatio: ratio, pixelSize: Math.round(ratio * size) };
  });
}

/**
 * Build a `ResizablePanelState` from a panel config + the layout result.
 * Reads `manualTargetRatio` and `autoCollapsed` from savedState.
 */
function buildPanelState(
  config: ResizablePanelConfig,
  containerSize: number,
  layoutResult: LayoutResult,
  saved: SavedPanelData | undefined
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

// ============================================================================
// COMPOSABLE
// ============================================================================

export function useResizableGroup(options: UseResizableGroupOptions) {
  const { storageKey, direction, containerRef } = options;

  // ── Panel registry ──────────────────────────────────────────────────────────
  const registeredPanels = ref<ResizablePanelConfig[]>([]);

  // ── Container size ──────────────────────────────────────────────────────────
  const containerSize = ref(0);

  // ── Storage ─────────────────────────────────────────────────────────────────
  const storage = useResizableStorage(storageKey, options.storageAdapter);
  const persisted = Boolean(options.storageAdapter ?? storageKey);
  const savedState = ref<SavedPanelData[] | null>(storage.loadFromStorage());
  // The layout loaded from storage. A save holds only the panels a resize wrote
  // (the pair beside a handle), so a panel missing from it may have been on screen.
  const loadedLayout = new Map((savedState.value ?? []).map(entry => [entry.id, entry]));

  // Shares the hand-sized panels hold while a late panel is open (see
  // makeRoomForLatePanel). The layout reads them on top of savedState; storage
  // never sees them, so closing the late panel brings back the user's shares.
  const lateShares = ref(new Map<string, number>());
  const layoutState = computed((): SavedPanelData[] | null => {
    if (!savedState.value || lateShares.value.size === 0) return savedState.value;
    return withLateShares(savedState.value, lateShares.value, containerSize.value);
  });

  // ── isInitializing ─────────────────────────────────────────────────────────
  const isInitializing = ref(true);

  // ── Layout computed ─────────────────────────────────────────────────────────
  const layout = computed((): LayoutResult => {
    const panels = registeredPanels.value;
    const size = containerSize.value;

    if (panels.length === 0 || size <= 0) {
      return { panels: new Map(), handles: [] };
    }

    return computeLayout({
      panels,
      containerSize: size,
      savedState: layoutState.value ?? undefined,
    });
  });

  // ── syncedPanels computed ───────────────────────────────────────────────────
  const syncedPanels = computed((): ResizablePanelState[] => {
    const result = layout.value;
    const size = containerSize.value;
    const savedMap = new Map(layoutState.value?.map(s => [s.id, s]) ?? []);

    return registeredPanels.value.map(config => {
      const saved = savedMap.get(config.id);
      return buildPanelState(config, size, result, saved);
    });
  });

  // Flip isInitializing to false after first successful layout
  watch(
    layout,
    result => {
      if (result.panels.size > 0 && isInitializing.value) {
        isInitializing.value = false;
      }
    },
    { immediate: true }
  );

  // ── Panel index (O(1) lookup by id) ────────────────────────────────────────
  const panelMap = computed((): Map<string, ResizablePanelState> => {
    const map = new Map<string, ResizablePanelState>();
    for (const p of syncedPanels.value) map.set(p.id, p);
    return map;
  });

  // ── Panel registration ──────────────────────────────────────────────────────

  let sortScheduled = false;

  function registerPanel(config: ResizablePanelConfig): void {
    if (config.id.includes(':')) {
      console.warn(
        `[resizable] Panel id "${config.id}" contains ':' which is reserved as the handle separator. Use kebab-case.`
      );
    }

    const index = registeredPanels.value.findIndex(p => p.id === config.id);
    if (index !== -1) {
      registeredPanels.value = registeredPanels.value.map((p, i) => (i === index ? config : p));
    } else {
      registeredPanels.value = [...registeredPanels.value, config];
      if (!isInitializing.value) makeRoomForLatePanel(config.id);

      if (!sortScheduled) {
        sortScheduled = true;
        nextTick(() => {
          registeredPanels.value = sortByDOMOrder(registeredPanels.value);
          sortScheduled = false;
        });
      }
    }
  }

  // Late panels that are still mounted, and the ones that mounted in the
  // current tick. Panels that mount together make room together, so each opens
  // at its initial size. While the container is hidden (no size) they wait for
  // the measurement.
  const openLatePanelIds = new Set<string>();
  let latePanelIds = new Set<string>();
  // The panels that gave room to the late panels open now, kept while one is
  // open even if the panel closes, so it is known when it comes back. A late
  // panel that got a saved entry later is not one of them.
  const donorPanelIds = new Set<string>();

  /** Sizes a collapse rule would collapse its panel at, plus 1 px: the late pass stops above them. */
  function collapseRuleFloors(size: number): Map<string, number> {
    const floors = new Map<string, number>();
    for (const rule of options.collapseRules?.() ?? []) {
      const config = registeredPanels.value.find(p => p.id === rule.panelId);
      if (!config?.collapsible) continue;
      const threshold = collapseRuleThreshold(rule, calculateConstraintHierarchy(config, size).userMinSizePixels, size);
      if (threshold !== undefined) floors.set(rule.panelId, Math.max(floors.get(rule.panelId) ?? 0, threshold + 1));
    }
    return floors;
  }

  function sharesForLatePanels(state: SavedPanelData[], ids: Set<string>): Map<string, number> {
    const size = containerSize.value;
    return ratiosForLatePanels(
      { panels: registeredPanels.value, containerSize: size, savedState: state },
      ids,
      collapseRuleFloors(size),
    );
  }

  /** Make room for the panels that mounted together, on top of the late shares already held. */
  function applyLatePanelRatios(): void {
    if (!layoutState.value || containerSize.value <= 0 || latePanelIds.size === 0) return;
    const changes = sharesForLatePanels(layoutState.value, latePanelIds);
    changes.forEach((_, id) => { if (!openLatePanelIds.has(id)) donorPanelIds.add(id); });
    if (changes.size > 0) lateShares.value = new Map([...lateShares.value, ...changes]);
  }

  /**
   * A panel that mounts after a hand resize opens at its initial size: the
   * hand-sized panels make room through lateShares. Not saved by itself, so a
   * reload keeps the split the user set (a reload with the panel shown settles
   * the same way on the first layout). A drag or keyboard step between the
   * panels that made room goes onto the user's shares when they give the same
   * screen (see resizeUserShares); otherwise, and for any other change while
   * the panel is open, the sizes on screen are saved (see adoptLateShares).
   */
  function makeRoomForLatePanel(panelId: string): void {
    if (!savedState.value) return;
    // A panel that made room comes back while a late panel is still open: the
    // room is worked out again from the user's shares, as when it closed.
    if (openLatePanelIds.size > 0 && donorPanelIds.has(panelId)
      && savedState.value.some(s => s.id === panelId && s.manualTargetRatio !== undefined && !s.collapsed)) {
      refreshLateShares();
      return;
    }
    if (containerSize.value > 0 && latePanelIds.size === 0) nextTick(() => { latePanelIds = new Set(); });
    latePanelIds.add(panelId);
    openLatePanelIds.add(panelId);
    applyLatePanelRatios();
  }

  /**
   * A late panel that unmounts takes the room made for it along, and a panel
   * that made room for one hands its share back: either way the late shares
   * are worked out again, from the user's shares, for the late panels still
   * open. With none open the user's split comes back exactly, and the panels
   * that stay end up as if the closed one had never been there. When no room
   * was made (no late panel open, or one shares with a panel nobody sized), a
   * panel closes as before: the open panels fill the group.
   */
  function closePanel(panelId: string): void {
    if (!releaseLatePanel(panelId) && (lateShares.value.size > 0 || latePanelIds.size > 0)) refreshLateShares();
  }

  /** Drop the room made for a late panel that closes or collapses. False when it was not late. */
  function releaseLatePanel(panelId: string): boolean {
    latePanelIds.delete(panelId);
    if (!openLatePanelIds.delete(panelId)) return false;
    refreshLateShares();
    return true;
  }

  function refreshLateShares(): void {
    lateEdit = null;
    lateShares.value = new Map();
    if (openLatePanelIds.size === 0) donorPanelIds.clear();
    if (containerSize.value > 0) {
      if (savedState.value) {
        lateShares.value = sharesForLatePanels(savedState.value, openLatePanelIds);
        lateShares.value.forEach((_, id) => { if (!openLatePanelIds.has(id)) donorPanelIds.add(id); });
      }
    } else {
      // Hidden: the late panels still open make room again together on measure.
      openLatePanelIds.forEach(id => latePanelIds.add(id));
    }
  }

  // Late panels that mounted or closed while the container was hidden are
  // settled once it has a size.
  watch(containerSize, (size, previous) => {
    if (size <= 0 || previous > 0) return;
    applyLatePanelRatios();
    latePanelIds = new Set();
  });

  /**
   * First layout of a group that loaded a saved layout. A shown panel the saved
   * layout does not know is late, like a panel that mounts later, when the
   * saved panels on screen already fill the group: the panel was not on screen
   * when the layout was saved (it had closed), so it opens at its initial size.
   * When they leave room, it was on screen and the layout restores as saved.
   */
  function settleLoadedLayout(): void {
    const late = panelsLateOnLoad(loadedLayout);
    if (!late) return;
    late.forEach(id => {
      latePanelIds.add(id);
      openLatePanelIds.add(id);
    });
    applyLatePanelRatios();
    latePanelIds = new Set();
  }

  /** The shown panels a load of this saved layout opens late (see settleLoadedLayout); null when it leaves room. */
  function panelsLateOnLoad(saved: Map<string, SavedPanelData>): string[] | null {
    const size = containerSize.value;
    let used = 0;
    registeredPanels.value.forEach(p => {
      const entry = saved.get(p.id);
      if (!entry || entry.collapsed) return;
      used += entry.manualTargetRatio !== undefined ? entry.manualTargetRatio * size : entry.pixelSize;
    });
    if (used < size - 1) return null;
    // A panel that starts collapsed with no saved entry loads collapsed, not late.
    return registeredPanels.value.filter(p => !saved.has(p.id) && !p.collapsed).map(p => p.id);
  }

  /** Whether a load of this saved layout opens the same late panels as are open now. True with no storage: nothing loads. */
  function loadRestoresLatePanels(saved: SavedPanelData[]): boolean {
    if (!persisted) return true;
    const savedMap = new Map(saved.map(entry => [entry.id, entry]));
    const late = panelsLateOnLoad(savedMap) ?? [];
    // A panel that starts collapsed with no saved entry loads collapsed, not late.
    const open = registeredPanels.value
      .filter(p => openLatePanelIds.has(p.id) && !(p.collapsed && !savedMap.has(p.id)))
      .map(p => p.id);
    return late.length === open.length && late.every(id => open.includes(id));
  }

  watch(isInitializing, initializing => { if (!initializing) settleLoadedLayout(); });

  /**
   * Sort panel configs to match DOM order inside the container element.
   */
  function sortByDOMOrder(panels: ResizablePanelConfig[]): ResizablePanelConfig[] {
    const container = containerRef.value;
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

  function unregisterPanel(id: string): void {
    registeredPanels.value = registeredPanels.value.filter(p => p.id !== id);
    closePanel(id);
  }

  // ── Storage operations ──────────────────────────────────────────────────────

  /**
   * A resize while a late panel is open that only moves panels which made room
   * for it goes onto the user's shares, and the late pass runs again on top.
   * Those panels keep the same share of their room above their floors, so a
   * change on screen divided by that share is the change to the user's share,
   * and the screen stays where the user put it. A handle commits each of its
   * panels on its own in one tick, so every commit of the tick is worked out
   * from the state at the first one.
   */
  interface LateEdit {
    /** The user's shares and the screen at the first commit of the tick. */
    user: SavedPanelData[];
    screen: SavedPanelData[];
    /** The late shares of the panels that made room, at the first commit. */
    donors: Map<string, number>;
    scale: number;
  }
  let lateEdit: LateEdit | null = null;

  function startLateEdit(): LateEdit | null {
    const size = containerSize.value;
    if (!savedState.value || !layoutState.value || size <= 0) return null;
    const scale = lateRoomScale(
      { panels: registeredPanels.value, containerSize: size, savedState: savedState.value },
      openLatePanelIds,
      collapseRuleFloors(size),
    );
    // At 0 the panels that made room are at their floors, and no share of the user's gives a change on screen.
    if (scale <= 0) return null;
    const donors = new Map([...lateShares.value].filter(([id]) => !openLatePanelIds.has(id)));
    const edit = { user: savedState.value, screen: layoutState.value, donors, scale };
    nextTick(() => { if (lateEdit === edit) lateEdit = null; });
    return edit;
  }

  function resizeUserShares(panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource): boolean {
    // Only a drag or keyboard step; resizePanel() and resets save the sizes on screen.
    const isResize = (source === 'drag' || source === 'keyboard') && updates.manualTargetRatio !== undefined
      && Object.keys(updates).every(key => key === 'pixelSize' || key === 'manualTargetRatio');
    if (!isResize || containerSize.value <= 0) return false;
    if (!lateEdit && lateShares.value.size > 0) lateEdit = startLateEdit();
    const edit = lateEdit;
    if (!edit?.donors.has(panelId)) return false;

    edit.screen = edit.screen.map(s => (s.id === panelId ? { ...s, ...updates } : s));
    const size = containerSize.value;
    const onScreen = new Map(edit.screen.map(s => [s.id, s.manualTargetRatio]));
    const user = edit.user.map(s => {
      const before = edit.donors.get(s.id);
      const after = onScreen.get(s.id);
      if (before === undefined || after === undefined || after === before || s.manualTargetRatio === undefined) return s;
      const ratio = s.manualTargetRatio + (after - before) / edit.scale;
      return { ...s, manualTargetRatio: ratio, pixelSize: Math.round(ratio * size) };
    });
    const shares = sharesForLatePanels(user, openLatePanelIds);

    // The user's shares stand only when the late pass on them gives the screen
    // the resize made, so nothing is saved that a reload or a close would not
    // give back. They do not after the first commit of a handle (its pair still
    // has to move), when a share would pass a maximum, or when the late shares
    // came from another pass (late panels that opened in different ticks).
    // A share the storage reader would reject (a rounded step reversed through
    // a small scale can go negative, which the layout clamps) would clear the
    // whole saved layout on load, and a load that would not open the same late
    // panels (one has a saved entry, or a panel that made room has closed)
    // would not give the screen back. Then the screen is the user's layout, as
    // for any other change.
    if (user.every(isSavedPanelData) && loadRestoresLatePanels(user)
      && sameLayout(withLateShares(user, shares, size), edit.screen)) {
      savedState.value = user;
      lateShares.value = shares;
    } else {
      savedState.value = edit.screen;
      lateShares.value = new Map();
    }
    storage.saveToStorage(savedState.value);
    return true;
  }

  function sameLayout(a: SavedPanelData[], b: SavedPanelData[]): boolean {
    const panels = registeredPanels.value;
    const size = containerSize.value;
    const first = computeLayout({ panels, containerSize: size, savedState: a }).panels;
    const second = computeLayout({ panels, containerSize: size, savedState: b }).panels;
    return panels.every(p => Math.abs((first.get(p.id)?.width ?? 0) - (second.get(p.id)?.width ?? 0)) <= 1);
  }

  /**
   * Any other change to the layout while a late panel is open (a resize of the
   * late panel, a collapse or an expand) starts from the sizes on screen, so
   * they become the user's layout: the late shares are written into
   * savedState. Saving only the panels the change touches would mix the late
   * sizes with the shares from before the open, which together overshoot the
   * group. While the container is hidden there are no sizes on screen; the
   * change is adopted once it is measured (queued operations then write the
   * saved state again).
   */
  function adoptLateShares(): void {
    // A resize earlier in the tick left savedState with its screen, or with user shares that give it.
    lateEdit = null;
    if (lateShares.value.size === 0 || containerSize.value <= 0) return;
    savedState.value = layoutState.value;
    lateShares.value = new Map();
  }

  function saveCurrentLayout(panels: ResizablePanelState[]): void {
    adoptLateShares();
    storage.saveToStorage(panels);
    savedState.value = panels.map(p => ({
      id: p.id,
      pixelSize: p.pixelSize,
      collapsed: p.collapsed,
      autoCollapsed: p.autoCollapsed,
      manualTargetRatio: p.manualTargetRatio,
    }));
  }

  function updateSavedPanel(panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource): void {
    // Collapsing a late panel takes the room made for it along, as closing it does.
    if (updates.collapsed) releaseLatePanel(panelId);
    if (resizeUserShares(panelId, updates, source)) return;
    adoptLateShares();
    if (!savedState.value) savedState.value = [];
    const idx = savedState.value.findIndex(s => s.id === panelId);
    if (idx >= 0) {
      savedState.value[idx] = { ...savedState.value[idx], ...updates };
    } else {
      // Use current computed size as default, not 0
      const currentPanel = syncedPanels.value.find(p => p.id === panelId);
      const currentSize = currentPanel?.pixelSize ?? 0;
      savedState.value.push({ id: panelId, pixelSize: currentSize, ...updates });
    }
    savedState.value = [...savedState.value]; // trigger reactivity

    // Persist to external storage
    storage.saveToStorage(savedState.value);
  }

  function hasSavedPanel(panelId: string): boolean {
    return !!savedState.value?.some(s => s.id === panelId);
  }

  function reloadFromStorage(): void {
    savedState.value = storage.loadFromStorage();
    lateShares.value = new Map();
    lateEdit = null;
  }

  function clearSavedState(): void {
    storage.clearStorage();
    savedState.value = null;
    lateShares.value = new Map();
    lateEdit = null;
  }

  // ── ResizeObserver ─────────────────────────────────────────────────────────

  // Guard against SSR (Node.js) where ResizeObserver is not defined.
  // The no-op stub keeps the observe/unobserve/disconnect call-sites valid so
  // the composable can be imported and set up server-side without throwing.
  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(entries => {
      for (const entry of entries) {
        const dim = direction.value === 'row' ? entry.contentRect.width : entry.contentRect.height;
        containerSize.value = clampContainerSize(Math.round(dim));
      }
    })
    : { observe: () => {}, unobserve: () => {}, disconnect: () => {} } as ResizeObserver;

  function disconnectObserver(): void {
    resizeObserver.disconnect();
  }

  watch(
    containerRef,
    (el, prev) => {
      if (prev) resizeObserver.unobserve(prev);
      if (el) {
        const initial = direction.value === 'row' ? el.clientWidth : el.clientHeight;
        containerSize.value = clampContainerSize(initial);
        resizeObserver.observe(el);
      }
    },
    { immediate: true }
  );

  // ── Expose ─────────────────────────────────────────────────────────────────

  return {
    layout,
    syncedPanels,
    panelMap,
    containerSize,
    isInitializing,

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
