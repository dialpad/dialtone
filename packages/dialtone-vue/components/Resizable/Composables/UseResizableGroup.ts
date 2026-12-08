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
import type { ResizablePanelConfig, ResizablePanelState, ResizableDirection } from '../ResizableConstants';
import type { LayoutResult } from './ComputeLayout';
import type { SavedPanelData } from './UseResizableStorage';
import { computeLayout, ratiosAfterPanelClose, ratiosForLatePanels } from './ComputeLayout';
import { useResizableStorage } from './UseResizableStorage';
import { calculateConstraintHierarchy } from './ConstraintResolver';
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
}

// ============================================================================
// HELPERS
// ============================================================================

/** Clamp a container dimension to a valid range. Delegates to the shared utility. */
const clampContainerSize = validateContainerSize;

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
  const savedState = ref<SavedPanelData[] | null>(storage.loadFromStorage());
  // The layout loaded from storage. A save holds only the panels a resize wrote
  // (the pair beside a handle), so a panel missing from it may have been on screen.
  const loadedLayout = new Map((savedState.value ?? []).map(entry => [entry.id, entry]));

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
      savedState: savedState.value ?? undefined,
    });
  });

  // ── syncedPanels computed ───────────────────────────────────────────────────
  const syncedPanels = computed((): ResizablePanelState[] => {
    const result = layout.value;
    const size = containerSize.value;
    const savedMap = new Map(savedState.value?.map(s => [s.id, s]) ?? []);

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

  // Panels that mounted after the first layout in the current tick. Panels that
  // mount together make room together, so each opens at its initial size. While
  // the container is hidden (no size) they wait here for the measurement.
  let latePanelIds = new Set<string>();
  // A panel closed while the container was hidden; its space is given back on measure.
  let giveBackPending = false;

  function applyRatios(ratios: Map<string, number>, size: number, persist: boolean): void {
    if (!savedState.value || ratios.size === 0) return;
    savedState.value = savedState.value.map(s => {
      const ratio = ratios.get(s.id);
      return ratio === undefined ? s : { ...s, manualTargetRatio: ratio, pixelSize: Math.round(ratio * size) };
    });
    if (persist) storage.saveToStorage(savedState.value);
  }

  function applyLatePanelRatios(): void {
    const size = containerSize.value;
    if (!savedState.value || size <= 0 || latePanelIds.size === 0) return;
    applyRatios(ratiosForLatePanels(
      { panels: registeredPanels.value, containerSize: size, savedState: savedState.value },
      latePanelIds,
    ), size, false);
  }

  /**
   * A panel that mounts after a hand resize opens at its initial size. Not
   * saved by itself: opening the panel writes nothing, so a reload keeps the
   * split the user set (a reload with the panel shown settles the same way on
   * the first layout). A resize while the panel is open saves every share,
   * including the shrunk ones.
   */
  function makeRoomForLatePanel(panelId: string): void {
    if (!savedState.value) return;
    if (containerSize.value > 0 && latePanelIds.size === 0) nextTick(() => { latePanelIds = new Set(); });
    latePanelIds.add(panelId);
    applyLatePanelRatios();
  }

  /**
   * A panel that unmounts gives its space back to the hand-sized panels. Not
   * saved: the stored layout keeps the sizes from while the panel was open, so
   * a group that mounts later with the panel shown still fits.
   */
  function giveBackClosedPanelSpace(): void {
    const size = containerSize.value;
    if (isInitializing.value || !savedState.value) return;
    if (size <= 0) {
      giveBackPending = true;
      return;
    }
    giveBackPending = false;
    // Late panels are left out: they are not part of the space being given back
    // (with one counted, the others would not all hold a share and nothing would
    // grow back), and the late pass that follows makes their room.
    const remaining = registeredPanels.value.filter(p => !latePanelIds.has(p.id));
    applyRatios(ratiosAfterPanelClose(
      { panels: remaining, containerSize: size, savedState: savedState.value },
    ), size, false);
    applyLatePanelRatios();
  }

  // Late panels and closes that happened while the container was hidden are
  // settled once it has a size.
  watch(containerSize, (size, previous) => {
    if (size <= 0 || previous > 0) return;
    if (giveBackPending) giveBackClosedPanelSpace();
    else applyLatePanelRatios();
    latePanelIds = new Set();
  });

  /**
   * First layout of a group that loaded a saved layout. A shown panel the saved
   * layout does not know is late, like a panel that mounts later, when the
   * saved panels already fill the group: the panel was not on screen when the
   * layout was saved (it had closed), so it opens at its initial size. When
   * they leave room, it was on screen and the layout restores as saved.
   */
  function settleLoadedLayout(): void {
    const size = containerSize.value;
    let used = 0;
    loadedLayout.forEach(entry => {
      if (!entry.collapsed) used += entry.manualTargetRatio !== undefined ? entry.manualTargetRatio * size : entry.pixelSize;
    });
    if (used < size - 1) return;
    registeredPanels.value.forEach(p => { if (!loadedLayout.has(p.id)) latePanelIds.add(p.id); });
    applyLatePanelRatios();
    latePanelIds = new Set();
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
    giveBackClosedPanelSpace();
  }

  // ── Storage operations ──────────────────────────────────────────────────────

  function saveCurrentLayout(panels: ResizablePanelState[]): void {
    storage.saveToStorage(panels);
    savedState.value = panels.map(p => ({
      id: p.id,
      pixelSize: p.pixelSize,
      collapsed: p.collapsed,
      autoCollapsed: p.autoCollapsed,
      manualTargetRatio: p.manualTargetRatio,
    }));
  }

  function updateSavedPanel(panelId: string, updates: Partial<SavedPanelData>): void {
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
  }

  function clearSavedState(): void {
    storage.clearStorage();
    savedState.value = null;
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
