/**
 * Panel Controls Controller
 *
 * Operations for manipulating panel state: resize, collapse, reset.
 */

import { useEffectEvent, useLayoutEffect, useState, type RefObject } from 'react';
import { isDevelopment } from '../../../common/dev';
import type {
  ResizablePanelState,
  CollapseRule,
  ResizeSource,
} from '../ResizableConstants';
import { MIN_PANEL_SIZE_PX } from '../ResizableConstants';
import { parseSizeToPixels } from '../ResizableUtils';
import { parseInitialPanelSize } from '../ResizableSizeParse';
import { applyPanelPixelConstraints, canResetPanelPair } from './UseResizablePanelState';
import type { SavedPanelData } from './UseResizableStorage';

// ============================================================================
// TYPES
// ============================================================================

/**
 * State snapshot captured before a panel is collapsed.
 */
export interface PreCollapseState {
  sizes: Map<string, number>;
  manualTargets: Map<string, number | undefined>;
  containerSize: number;
}

export type CollapseRequestSource =
  | 'user'
  | 'system'
  | 'prop'
  | 'storage';

export interface CollapseRequest {
  panelId: string;
  action: 'collapse' | 'expand';
  source: CollapseRequestSource;
  /** Pixel size to expand at. Only used by an expand request. */
  size?: number;
}

export interface CollapseRequestResult {
  success: boolean;
  reason?: string;
  panelId: string;
  newState: 'collapsed' | 'expanded' | 'unchanged';
}

export interface CollapseOptions {
  isAutoCollapse?: boolean;
  /**
   * Expand the panel at this pixel size, clamped to its limits like
   * resizePanel, instead of its pre-collapse or initial size. Ignored when
   * collapsing.
   */
  size?: number;
}

type PendingOp =
  | { kind: 'expand'; id: string; size?: number }
  | { kind: 'collapse'; id: string; source: CollapseRequestSource }
  | { kind: 'resize'; id: string; size: number };

interface PendingFlags { collapsed: boolean; autoCollapsed: boolean }

/**
 * Vue passes refs; these are getters that return the current value, so operations called one after another (an
 * update, then a read) see each other's changes, as Vue's computed refs do.
 */
export interface ResizablePanelControlsOptions {
  panels: () => ResizablePanelState[];
  containerSize: () => number;
  containerRef: RefObject<HTMLElement | null>;
  onPanelResize: (panelId: string, pixelSize: number, source: ResizeSource) => void;
  onPanelCollapse: (panelId: string, collapsed: boolean) => void;
  /** `source` is set for a committed size, so a drag or keyboard step can be told from an API resize. */
  updateSavedPanel: (panelId: string, updates: Partial<SavedPanelData>, source?: ResizeSource) => void;
  /** Whether the panel already has a saved entry. Without it, every panel is taken to have one. */
  hasSavedPanel?: (panelId: string) => boolean;
}

// ============================================================================
// MAIN HOOK
// ============================================================================

export function useResizablePanelControls (options: ResizablePanelControlsOptions) {
  const {
    panels,
    containerSize,
    containerRef,
    onPanelResize,
    onPanelCollapse,
    updateSavedPanel,
    hasSavedPanel = () => true,
  } = options;

  const [preCollapseStates] = useState(() => new Map<string, PreCollapseState>());

  // Requests made while the container measures 0 (hidden), in call order. No size
  // can be worked out then, so a request only changes the collapsed flag and waits
  // here. When the container is measured, each one runs through the same code as
  // in a visible container, one after another, so the result is the same.
  const [pending] = useState(() => ({
    ops: [] as PendingOp[],
    // The collapsed flags of each panel with a waiting request, from before its
    // first request, which the replay starts from. A panel that mounts after the
    // first request is added when its own first request is made.
    baseline: new Map<string, PendingFlags>(),
    // Panels with no saved entry before a flag change. Saving the flag creates one
    // at the panel's size, which is 0 while hidden and would then stand as its
    // weight, so the replay gives it back the weight it had without an entry.
    noEntry: new Set<string>(),
    warnedCollapsedResize: new Set<string>(),
  }));

  // ============================================================================
  // CENTRALIZED COLLAPSE LOGIC
  // ============================================================================

  function processCollapseRequest (request: CollapseRequest): CollapseRequestResult {
    const { panelId, action, source, size } = request;
    flushPendingOps();
    const panel = panels().find(p => p.id === panelId);
    const isCollapse = action === 'collapse';

    const validationResult = validateCollapseRequest(panelId, panel, isCollapse);
    if (validationResult || !panel) {
      return validationResult ?? { success: false, reason: 'Panel not found', panelId, newState: 'unchanged' };
    }

    if (containerSize() <= 0) {
      // Nothing can be measured yet: record the request and only flip the flag.
      // The sizes are worked out when the container is measured.
      recordPendingOp(isCollapse
        ? { kind: 'collapse', id: panelId, source }
        : { kind: 'expand', id: panelId, size });
      updateSavedPanel(panelId, isCollapse
        ? { collapsed: true, autoCollapsed: source === 'system' }
        : { collapsed: false, autoCollapsed: undefined });
    } else if (isCollapse) {
      executeCollapse(panel, source);
    } else {
      executeExpand(panel, size);
    }

    onPanelCollapse(panelId, isCollapse);
    if (containerRef.current) {
      containerRef.current.dispatchEvent(new CustomEvent('panels-updated'));
    }

    const newState = isCollapse ? 'collapsed' : 'expanded';

    return { success: true, panelId, newState };
  }

  function validateCollapseRequest (
    panelId: string,
    panel: ResizablePanelState | undefined,
    isCollapse: boolean,
  ): CollapseRequestResult | undefined {
    if (!panel) {
      return { success: false, reason: 'Panel not found', panelId, newState: 'unchanged' };
    }

    const currentlyCollapsed = panel.collapsed;
    if (isCollapse && currentlyCollapsed) {
      return { success: true, reason: 'Already collapsed', panelId, newState: 'unchanged' };
    }
    if (!isCollapse && !currentlyCollapsed) {
      return { success: true, reason: 'Already expanded', panelId, newState: 'unchanged' };
    }
    if (isCollapse && !panel.collapsible) {
      return { success: false, reason: 'Panel is not collapsible', panelId, newState: 'unchanged' };
    }

    return undefined;
  }

  function executeCollapse (panel: ResizablePanelState, source: CollapseRequestSource): void {
    const state: PreCollapseState = {
      sizes: new Map(),
      manualTargets: new Map(),
      containerSize: containerSize(),
    };
    panels().forEach(p => {
      state.sizes.set(p.id, p.pixelSize);
      state.manualTargets.set(p.id, p.manualTargetSize);
    });
    preCollapseStates.set(panel.id, state);

    updateSavedPanel(panel.id, { collapsed: true, autoCollapsed: source === 'system' });

    // Clear manual ratios so remaining panels fill the freed space
    clearSiblingShares(panel.id);
  }

  function recordPendingOp (op: PendingOp): void {
    const panel = panels().find(p => p.id === op.id);
    if (panel && !pending.baseline.has(op.id)) {
      pending.baseline.set(op.id, { collapsed: !!panel.collapsed, autoCollapsed: !!panel.autoCollapsed });
    }
    if (panel && op.kind !== 'resize' && !hasSavedPanel(op.id)) pending.noEntry.add(op.id);
    pending.ops.push(op);
  }

  // A reset replaces what the waiting requests of these panels would produce.
  function dropPendingOps (panelId: string): void {
    if (!pending.ops.some(op => op.id === panelId)) return;
    pending.ops = pending.ops.filter(op => op.id !== panelId);
    pending.noEntry.delete(panelId);
    const panel = panels().find(p => p.id === panelId);
    if (panel) {
      pending.baseline.set(panelId, { collapsed: !!panel.collapsed, autoCollapsed: !!panel.autoCollapsed });
    }
  }

  // The siblings' hand-sized shares would add up to more than the room left
  // beside a panel expanded at a size. Clear them so the siblings share the rest by
  // their current sizes, the same as when a panel collapses. A sibling with no
  // share has nothing to clear, so it is left without a saved entry.
  function clearSiblingShares (panelId: string): void {
    panels().forEach(p => {
      if (p.id !== panelId && !p.collapsed && p.manualTargetRatio !== undefined) {
        updateSavedPanel(p.id, { manualTargetRatio: undefined });
      }
    });
  }

  /**
   * Run the waiting requests once the container is measured. Every public
   * operation calls this first, so a change made the moment the container turns
   * positive is applied after the older requests, not before them.
   */
  function flushPendingOps (): void {
    if (containerSize() <= 0 || pending.ops.length === 0) return;
    const ops = pending.ops;
    const baseline = new Map(pending.baseline);
    const noEntry = new Set(pending.noEntry);
    pending.ops = [];
    pending.baseline.clear();
    pending.noEntry.clear();

    panels().forEach(p => {
      const flags = baseline.get(p.id);
      if (!flags) return;
      const updates: Partial<SavedPanelData> = {};
      if (!!p.collapsed !== flags.collapsed || !!p.autoCollapsed !== flags.autoCollapsed) {
        updates.collapsed = flags.collapsed;
        updates.autoCollapsed = flags.autoCollapsed || undefined;
      }
      if (noEntry.has(p.id)) updates.pixelSize = Math.round(parseInitialPanelSize(p, containerSize()));
      if (Object.keys(updates).length > 0) updateSavedPanel(p.id, updates);
    });

    ops.forEach(op => {
      if (op.kind === 'resize') {
        resizePanelAgainstNeighbor(op.id, op.size);
        return;
      }
      const panel = panels().find(p => p.id === op.id);
      const isCollapse = op.kind === 'collapse';
      if (!panel || validateCollapseRequest(op.id, panel, isCollapse)) return;
      if (op.kind === 'collapse') executeCollapse(panel, op.source);
      else executeExpand(panel, op.size);
    });
  }

  // Vue's `watch(containerSize, flushPendingOps)`: the container's size as of this render.
  const currentContainerSize = containerSize();
  const onContainerSizeChange = useEffectEvent(() => flushPendingOps());
  // A layout effect, so queued requests apply before the render where the size turned positive paints.
  useLayoutEffect(() => {
    onContainerSizeChange();
  }, [currentContainerSize]);

  function executeExpandAtSize (panel: ResizablePanelState, size: number): void {
    const constrainedSize = Math.round(applyPanelPixelConstraints(panel, size, containerSize()));
    updateSavedPanel(panel.id, {
      pixelSize: constrainedSize,
      manualTargetRatio: constrainedSize / containerSize(),
      collapsed: false,
      autoCollapsed: undefined,
    });
    clearSiblingShares(panel.id);
    // An explicit size replaces the snapshot taken at collapse.
    preCollapseStates.delete(panel.id);
  }

  function executeExpand (panel: ResizablePanelState, size?: number): void {
    if (size !== undefined && Number.isFinite(size) && size >= 0) {
      executeExpandAtSize(panel, size);
      return;
    }

    const wasAutoCollapsed = panel.autoCollapsed ?? false;

    const preCollapse = preCollapseStates.get(panel.id);

    if (preCollapse) {
      const viewportChangeRatio = Math.abs(containerSize() - preCollapse.containerSize)
        / preCollapse.containerSize;
      const viewportChanged = viewportChangeRatio > 0.1;
      const shouldRestoreSizes = !viewportChanged || !wasAutoCollapsed;

      if (shouldRestoreSizes) {
        const savedPanelSize = preCollapse.sizes.get(panel.id);
        if (savedPanelSize !== undefined) {
          updateSavedPanel(panel.id, { pixelSize: savedPanelSize, collapsed: false, autoCollapsed: undefined });
        } else {
          updateSavedPanel(panel.id, { collapsed: false, autoCollapsed: undefined });
        }

        panels().forEach(p => {
          if (p.id === panel.id) return;
          const savedSize = preCollapse.sizes.get(p.id);
          const hadManualTargetBefore = preCollapse.manualTargets.get(p.id) !== undefined;
          const hasManualTargetNow = p.manualTargetSize !== undefined;

          if (!hadManualTargetBefore && !hasManualTargetNow && savedSize !== undefined) {
            updateSavedPanel(p.id, { pixelSize: savedSize });
          }
        });
      } else {
        updateSavedPanel(panel.id, { collapsed: false, autoCollapsed: undefined });
      }

      preCollapseStates.delete(panel.id);
    } else {
      const initialSize = parseInitialPanelSize(panel, containerSize());
      const constrainedSize = applyPanelPixelConstraints(panel, initialSize, containerSize(), 'system');
      updateSavedPanel(panel.id, { pixelSize: constrainedSize, collapsed: false, autoCollapsed: undefined });
    }
  }

  // ---- Panel Operations ----

  /** The one place a user or API size is committed; it reports the change as a panel resize. */
  function commitPanelSize (panelId: string, pixels: number, source: ResizeSource = 'api'): void {
    flushPendingOps();
    const rounded = Math.round(pixels);
    const cSize = containerSize();
    const ratio = cSize > 0 ? rounded / cSize : undefined;
    updateSavedPanel(panelId, { pixelSize: rounded, manualTargetRatio: ratio }, source);
    onPanelResize(panelId, rounded, source);
  }

  function resizePanel (panelId: string, newPixelSize: number) {
    const panel = panels().find(p => p.id === panelId);
    if (!panel) return;
    if (panel.collapsed) {
      // Sizing a collapsed panel to 0 is a valid no-op that apps do when they close a panel.
      if (newPixelSize > 0 && isDevelopment() && !pending.warnedCollapsedResize.has(panelId)) {
        pending.warnedCollapsedResize.add(panelId);
        console.warn(
          `[resizable] resizePanel('${panelId}') is ignored while the panel is collapsed. `
          + `Use collapsePanel('${panelId}', false, { size }) to expand it at a size.`,
        );
      }
      return;
    }

    const constrainedSize = applyPanelPixelConstraints(panel, newPixelSize, containerSize());
    commitPanelSize(panelId, constrainedSize, 'api');
  }

  /**
   * Collapse or expand a panel. Expanding with `options.size` opens the panel
   * at that pixel size (clamped to its limits); `size` is ignored on collapse.
   */
  function collapsePanel (panelId: string, collapsed: boolean, collapseOptions?: CollapseOptions) {
    const source: CollapseRequestSource = collapseOptions?.isAutoCollapse ? 'system' : 'prop';

    processCollapseRequest({
      panelId,
      action: collapsed ? 'collapse' : 'expand',
      source,
      size: collapsed ? undefined : collapseOptions?.size,
    });
  }

  // ---- Panel Reset Operations ----

  function resetAdjacentPanels (beforePanel: ResizablePanelState, afterPanel: ResizablePanelState) {
    const combinedSpace = beforePanel.pixelSize + afterPanel.pixelSize;
    const beforeInitial = parseInitialPanelSize(beforePanel, containerSize());
    const afterInitial = parseInitialPanelSize(afterPanel, containerSize());
    const totalInitial = beforeInitial + afterInitial;

    const beforeSize = totalInitial > 0
      ? Math.round(combinedSpace * (beforeInitial / totalInitial))
      : Math.round(combinedSpace / 2);
    const afterSize = combinedSpace - beforeSize;

    const beforeOld = beforePanel.pixelSize;
    const afterOld = afterPanel.pixelSize;
    // A size still waiting for the container must not come back over this layout.
    dropPendingOps(beforePanel.id);
    dropPendingOps(afterPanel.id);
    updateSavedPanel(beforePanel.id, {
      pixelSize: beforeSize, manualTargetRatio: undefined,
    });
    updateSavedPanel(afterPanel.id, {
      pixelSize: afterSize, manualTargetRatio: undefined,
    });

    // A panel resize reports committed changes only, so a reset that moves nothing stays silent.
    if (Math.round(beforeOld) !== Math.round(beforeSize)) onPanelResize(beforePanel.id, beforeSize, 'reset');
    if (Math.round(afterOld) !== Math.round(afterSize)) onPanelResize(afterPanel.id, afterSize, 'reset');
  }

  function resetAllPanelPairs () {
    // Each pair reads the panels as the previous pair's reset left them, as Vue's computed does.
    for (let i = 0; i < panels().length - 1; i++) {
      const currentPanel = panels()[i];
      const nextPanel = panels()[i + 1];

      if (canResetPanelPair(currentPanel, nextPanel)) {
        resetAdjacentPanels(currentPanel, nextPanel);
      }
    }
  }

  function resetSpecificPanelPair (beforePanelId?: string, afterPanelId?: string) {
    const beforePanel = beforePanelId ? panels().find(p => p.id === beforePanelId) : undefined;
    const afterPanel = afterPanelId ? panels().find(p => p.id === afterPanelId) : undefined;

    if (beforePanel && afterPanel && canResetPanelPair(beforePanel, afterPanel)) {
      resetAdjacentPanels(beforePanel, afterPanel);
    }
  }

  function resetSinglePanel (panelId?: string) {
    if (!panelId) return;
    const list = panels();
    const panel = list.find(p => p.id === panelId);
    if (!panel || panel.collapsed || panel.resizable === false) return;

    const initialSize = parseInitialPanelSize(panel, containerSize());

    const panelIndex = list.indexOf(panel);
    const adjacentPanel = list.find((p, i) =>
      i !== panelIndex && !p.collapsed && p.resizable !== false,
    );

    if (!adjacentPanel) return;

    // The pair keeps its combined space: a target beyond it would save a
    // negative size for the neighbor, and storage drops a layout that has one.
    const panelOld = panel.pixelSize;
    const adjacentOld = adjacentPanel.pixelSize;
    const pairSpace = panelOld + adjacentOld;
    const adjacentFloor = Math.max(adjacentPanel.userMinSizePixels ?? 0, MIN_PANEL_SIZE_PX);
    const targetSize = Math.min(initialSize, Math.max(0, pairSpace - adjacentFloor));
    const newAdjacentSize = pairSpace - targetSize;

    dropPendingOps(panel.id);
    dropPendingOps(adjacentPanel.id);
    updateSavedPanel(panel.id, {
      pixelSize: targetSize, manualTargetRatio: undefined,
    });
    updateSavedPanel(adjacentPanel.id, { pixelSize: newAdjacentSize });

    if (Math.round(panelOld) !== Math.round(targetSize)) onPanelResize(panel.id, targetSize, 'reset');
    if (Math.round(adjacentOld) !== Math.round(newAdjacentSize)) {
      onPanelResize(adjacentPanel.id, newAdjacentSize, 'reset');
    }
  }

  function resetPanels (
    beforePanelId?: string,
    afterPanelId?: string,
    behavior: 'both' | 'before' | 'after' | 'all' = 'all',
  ) {
    flushPendingOps();
    // Resetting every panel wipes the saved layout, so no waiting size may come
    // back over it. A reset of named panels drops only the sizes of the panels it
    // changes, in the helpers below.
    if (behavior === 'all') {
      pending.ops = [];
      pending.baseline.clear();
      pending.noEntry.clear();
    }
    try {
      if (behavior === 'all') {
        resetAllPanelPairs();
      } else if (behavior === 'before') {
        resetSinglePanel(beforePanelId);
      } else if (behavior === 'after') {
        resetSinglePanel(afterPanelId);
      } else {
        resetSpecificPanelPair(beforePanelId, afterPanelId);
      }
    } catch (error) {
      console.error('[resizable] Error in resetPanels:', error);
    }
  }

  // ---- Programmatic Resize ----

  /**
   * The flexible open panel nearest the panel at `index`, searching in one
   * direction. Collapsed panels take no space and fixed panels keep their size,
   * so the search passes both; the end of the group ends it.
   */
  function findOpenPanel (index: number, step: 1 | -1): ResizablePanelState | undefined {
    const list = panels();
    for (let i = index + step; i >= 0 && i < list.length; i += step) {
      const candidate = list[i];
      if (candidate.collapsed || candidate.resizable === false) continue;
      return candidate;
    }
    return undefined;
  }

  /** A panel's user min and max in px, the limits a drag stops at. */
  function userLimits (panel: ResizablePanelState): [number, number] {
    const size = containerSize();
    return [
      applyPanelPixelConstraints(panel, 0, size),
      applyPanelPixelConstraints(panel, Infinity, size),
    ];
  }

  /**
   * The size `panel` can reach toward `wanted` by trading with `neighbor` alone:
   * the two keep their combined size and both end inside their limits.
   * Undefined when no such size moves the panel toward `wanted`, which also
   * covers a pair that cannot fit its limits at all, and a panel past a limit
   * asked to move less than the way back inside it.
   */
  function sizeAgainst (
    panel: ResizablePanelState,
    neighbor: ResizablePanelState,
    wanted: number,
  ): number | undefined {
    const current = panel.pixelSize;
    const total = current + neighbor.pixelSize;
    const [min, max] = userLimits(panel);
    const [neighborMin, neighborMax] = userLimits(neighbor);
    const low = Math.ceil(Math.max(min, total - neighborMax));
    const high = Math.floor(Math.min(max, total - neighborMin));
    if (low > high) return undefined;

    const asked = Math.round(wanted) - current;
    const moved = Math.min(Math.max(Math.round(wanted), low), high) - current;
    // A panel already past a limit may not be pushed the other way, or past what was asked.
    if (moved === 0 || Math.sign(moved) !== Math.sign(asked) || Math.abs(moved) > Math.abs(asked)) {
      return undefined;
    }
    return current + moved;
  }

  /**
   * Resize a panel the way a drag on one of its handles would: the space comes
   * from, or goes to, only the neighbor across that handle, and the move stops
   * where either panel reaches a limit. The other open flexible panels are
   * saved at the sizes they have now, so the layout has no reason to re-split
   * the remaining space by their initial sizes. That save writes storage but
   * raises no panel-resize event for them.
   *
   * The neighbor is the next flexible open panel; when that one cannot move at all (or
   * there is none, as for the last panel), the previous one. A partial move
   * never spills over to the other side. When neither can move, nothing
   * changes.
   */
  function resizePanelAgainstNeighbor (panelId: string, newPixelSize: number) {
    flushPendingOps();
    const index = panels().findIndex(p => p.id === panelId);
    const panel = panels()[index];
    // Unknown and collapsed panels go through resizePanel so its checks stay in one place.
    if (!panel || panel.collapsed) {
      resizePanel(panelId, newPixelSize);
      return;
    }
    // A hidden container has no sizes to trade, so the request waits for the
    // measurement and is applied then, with its panel-resize events.
    if (containerSize() <= 0) {
      recordPendingOp({ kind: 'resize', id: panelId, size: newPixelSize });
      return;
    }

    for (const neighbor of [findOpenPanel(index, 1), findOpenPanel(index, -1)]) {
      if (!neighbor) continue;
      const size = sizeAgainst(panel, neighbor, newPixelSize);
      if (size === undefined) continue;

      const neighborSize = panel.pixelSize + neighbor.pixelSize - size;
      // Read before anything is saved: each save changes the layout these sizes come from.
      const others = panels()
        .filter(p => p !== panel && p !== neighbor && !p.collapsed && p.resizable !== false
          && p.manualTargetRatio === undefined)
        .map(p => [p.id, p.pixelSize] as const);

      // Panels with no saved size are weighted by their initial size when the rest of the
      // space is shared out, which would move them. Saving their current size (no ratio,
      // no panel-resize event) makes that weight the size they already have.
      others.forEach(([id, pixelSize]) => updateSavedPanel(id, { pixelSize }));

      // The neighbor first, so the panel-resize event for the panel sees the final layout.
      commitPanelSize(neighbor.id, neighborSize);
      resizePanel(panelId, size);
      return;
    }
  }

  // ---- Auto-Collapse/Expand ----

  function checkAutoCollapse (): string[] {
    const collapsedPanels: string[] = [];
    const currentContainerSize = containerSize();

    for (const panel of panels()) {
      if (panel.collapsed || !panel.collapsible || !panel.collapseSizePixels) {
        continue;
      }

      if (currentContainerSize < panel.collapseSizePixels) {
        const result = processCollapseRequest({
          panelId: panel.id,
          action: 'collapse',
          source: 'system',
        });

        if (result.newState === 'collapsed') {
          collapsedPanels.push(panel.id);
        }
      }
    }

    return collapsedPanels;
  }

  function checkAutoExpand (): string[] {
    const expandedPanels: string[] = [];
    const currentContainerSize = containerSize();

    for (const panel of panels()) {
      if (!panel.collapsed || !panel.autoCollapsed || !panel.collapseSizePixels) {
        continue;
      }

      if (currentContainerSize >= panel.collapseSizePixels) {
        const result = processCollapseRequest({
          panelId: panel.id,
          action: 'expand',
          source: 'system',
        });

        if (result.newState === 'expanded') {
          expandedPanels.push(panel.id);
        }
      }
    }

    return expandedPanels;
  }

  function processAutoCollapseExpand (): { collapsed: string[]; expanded: string[] } {
    const expanded = checkAutoExpand();
    const collapsed = checkAutoCollapse();

    return { collapsed, expanded };
  }

  return {
    commitPanelSize,
    resizePanel: resizePanelAgainstNeighbor,
    collapsePanel,
    resetPanels,
    processCollapseRequest,
    checkAutoCollapse,
    checkAutoExpand,
    processAutoCollapseExpand,
  };
}

// ============================================================================
// COLLAPSE RULE UTILITIES
// ============================================================================

/**
 * Sorts collapse rules by priority (lower numbers collapse first).
 * Creates a new sorted array - does not mutate the original.
 * Maintains stable sort for rules with equal priority.
 */
export function sortCollapseRules (rules: CollapseRule[]): CollapseRule[] {
  if (!rules || rules.length === 0) {
    return [];
  }

  const indexed = rules.map((rule, index) => ({ rule, index }));

  indexed.sort((a, b) => {
    const priorityDiff = a.rule.priority - b.rule.priority;
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    return a.index - b.index;
  });

  return indexed.map(item => item.rule);
}

// ============================================================================
// AUTO-COLLAPSE UTILITIES
// ============================================================================

/**
 * The size at or below which a collapse rule collapses its panel: the rule's
 * own threshold, or the panel's user minimum.
 */
export function collapseRuleThreshold (
  rule: CollapseRule,
  userMinSizePixels: number | undefined,
  containerSize: number,
): number | undefined {
  if (rule.minSizeBeforeCollapse !== undefined) {
    return parseSizeToPixels(rule.minSizeBeforeCollapse, containerSize);
  }
  return userMinSizePixels;
}

function getCollapseThreshold (
  panel: ResizablePanelState,
  rule: CollapseRule,
  containerSize: number,
): number | undefined {
  return collapseRuleThreshold(rule, panel.userMinSizePixels, containerSize);
}

function shouldPanelCollapse (
  panels: ResizablePanelState[],
  rule: CollapseRule,
  containerSize: number,
): string | undefined {
  const panel = panels.find(p => p.id === rule.panelId);

  if (!panel || panel.collapsed) {
    return undefined;
  }

  const threshold = getCollapseThreshold(panel, rule, containerSize);

  if (threshold === undefined) {
    return undefined;
  }

  return panel.pixelSize <= threshold ? panel.id : undefined;
}

/**
 * Checks which panels should auto-collapse based on their current size and collapse rules.
 * Returns panel IDs in priority order (lowest priority first = first to collapse).
 */
export function checkAutoCollapseRules (
  panels: ResizablePanelState[],
  collapseRules: CollapseRule[],
  containerSize: number,
): string[] {
  if (!panels || panels.length === 0 || !collapseRules || collapseRules.length === 0) {
    return [];
  }

  const sortedRules = sortCollapseRules(collapseRules);

  return sortedRules
    .map(rule => shouldPanelCollapse(panels, rule, containerSize))
    .filter((id): id is string => id !== undefined);
}
