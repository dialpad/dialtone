/**
 * Panel Controls Controller
 *
 * Operations for manipulating panel state: resize, collapse, reset.
 * Receives resizeHandler from Integration layer (single instance pattern).
 */

import type { Ref } from 'vue';
import type {
  ResizablePanelState,
  CollapseRule,
  ResizeSource,
} from '../ResizableConstants';
import { MIN_PANEL_SIZE_PX } from '../ResizableConstants';
import { parseSizeToPixels } from '../ResizableUtils';
import { parseInitialPanelSize } from '../ResizableSizeParse';
import { applyPanelPixelConstraints, canResetPanelPair } from './UseResizablePanelState';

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
}

export interface CollapseRequestResult {
  success: boolean;
  reason?: string;
  panelId: string;
  newState: 'collapsed' | 'expanded' | 'unchanged';
}

export interface CollapseOptions {
  isAutoCollapse?: boolean;
}

export interface ResizablePanelControlsOptions {
  panels: Ref<ResizablePanelState[]>;
  containerSize: Ref<number>;
  containerRef: Ref<HTMLElement | null>;
  onPanelResize: (panelId: string, pixelSize: number, source: ResizeSource) => void;
  onPanelCollapse: (panelId: string, collapsed: boolean) => void;
  updateSavedPanel: (panelId: string, updates: Partial<import('./UseResizableStorage').SavedPanelData>) => void;
}

// ============================================================================
// MAIN COMPOSABLE
// ============================================================================

export function useResizablePanelControls(options: ResizablePanelControlsOptions) {
  const {
    panels,
    containerSize,
    containerRef,
    onPanelResize,
    onPanelCollapse,
    updateSavedPanel,
  } = options;

  const preCollapseStates = new Map<string, PreCollapseState>();

  // ============================================================================
  // CENTRALIZED COLLAPSE LOGIC
  // ============================================================================

  function processCollapseRequest(request: CollapseRequest): CollapseRequestResult {
    const { panelId, action, source } = request;
    const panel = panels.value.find(p => p.id === panelId);
    const isCollapse = action === 'collapse';

    const validationResult = validateCollapseRequest(panelId, panel, isCollapse);
    if (validationResult) return validationResult;

    if (isCollapse) {
      executeCollapse(panel!, source);
    } else {
      executeExpand(panel!);
    }

    onPanelCollapse(panelId, isCollapse);
    if (containerRef.value) {
      containerRef.value.dispatchEvent(new CustomEvent('panels-updated'));
    }

    const newState = isCollapse ? 'collapsed' : 'expanded';

    return { success: true, panelId, newState };
  }

  function validateCollapseRequest(
    panelId: string,
    panel: ResizablePanelState | undefined,
    isCollapse: boolean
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

  function executeCollapse(panel: ResizablePanelState, source: CollapseRequestSource): void {
    const state: PreCollapseState = {
      sizes: new Map(),
      manualTargets: new Map(),
      containerSize: containerSize.value,
    };
    panels.value.forEach(p => {
      state.sizes.set(p.id, p.pixelSize);
      state.manualTargets.set(p.id, p.manualTargetSize);
    });
    preCollapseStates.set(panel.id, state);

    updateSavedPanel(panel.id, { collapsed: true, autoCollapsed: source === 'system' });

    // Clear manual ratios so remaining panels fill the freed space
    panels.value.forEach(p => {
      if (p.id !== panel.id && !p.collapsed) {
        updateSavedPanel(p.id, { manualTargetRatio: undefined });
      }
    });
  }

  function executeExpand(panel: ResizablePanelState): void {
    const wasAutoCollapsed = panel.autoCollapsed ?? false;

    const preCollapse = preCollapseStates.get(panel.id);

    if (preCollapse) {
      const viewportChangeRatio = Math.abs(containerSize.value - preCollapse.containerSize)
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

        panels.value.forEach(p => {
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
      const initialSize = parseInitialPanelSize(panel, containerSize.value);
      const constrainedSize = applyPanelPixelConstraints(panel, initialSize, containerSize.value, 'system');
      updateSavedPanel(panel.id, { pixelSize: constrainedSize, collapsed: false, autoCollapsed: undefined });
    }
  }

  // ---- Panel Operations ----

  /** The one place a user or API size is committed; it reports the change as panel-resize. */
  function commitPanelSize(panelId: string, pixels: number, source: ResizeSource = 'api'): void {
    const rounded = Math.round(pixels);
    const cSize = containerSize.value;
    const ratio = cSize > 0 ? rounded / cSize : undefined;
    updateSavedPanel(panelId, { pixelSize: rounded, manualTargetRatio: ratio });
    onPanelResize(panelId, rounded, source);
  }

  function resizePanel(panelId: string, newPixelSize: number) {
    const panel = panels.value.find(p => p.id === panelId);
    if (!panel || panel.collapsed) return;

    const constrainedSize = applyPanelPixelConstraints(panel, newPixelSize, containerSize.value);
    commitPanelSize(panelId, constrainedSize, 'api');
  }

  /**
   */
  function collapsePanel(panelId: string, collapsed: boolean, options?: CollapseOptions) {
    const source: CollapseRequestSource = options?.isAutoCollapse ? 'system' : 'prop';

    processCollapseRequest({
      panelId,
      action: collapsed ? 'collapse' : 'expand',
      source,
    });
  }

  // ---- Panel Reset Operations ----

  function resetAdjacentPanels(beforePanel: ResizablePanelState, afterPanel: ResizablePanelState) {
    const combinedSpace = beforePanel.pixelSize + afterPanel.pixelSize;
    const beforeInitial = parseInitialPanelSize(beforePanel, containerSize.value);
    const afterInitial = parseInitialPanelSize(afterPanel, containerSize.value);
    const totalInitial = beforeInitial + afterInitial;

    const beforeSize = totalInitial > 0
      ? Math.round(combinedSpace * (beforeInitial / totalInitial))
      : Math.round(combinedSpace / 2);
    const afterSize = combinedSpace - beforeSize;

    const beforeOld = beforePanel.pixelSize;
    const afterOld = afterPanel.pixelSize;
    updateSavedPanel(beforePanel.id, {
      pixelSize: beforeSize, manualTargetRatio: undefined,
    });
    updateSavedPanel(afterPanel.id, {
      pixelSize: afterSize, manualTargetRatio: undefined,
    });

    // panel-resize reports committed changes only, so a reset that moves nothing stays silent.
    if (Math.round(beforeOld) !== Math.round(beforeSize)) onPanelResize(beforePanel.id, beforeSize, 'reset');
    if (Math.round(afterOld) !== Math.round(afterSize)) onPanelResize(afterPanel.id, afterSize, 'reset');
  }

  function resetAllPanelPairs() {
    for (let i = 0; i < panels.value.length - 1; i++) {
      const currentPanel = panels.value[i];
      const nextPanel = panels.value[i + 1];

      if (canResetPanelPair(currentPanel, nextPanel)) {
        resetAdjacentPanels(currentPanel, nextPanel);
      }
    }
  }

  function resetSpecificPanelPair(beforePanelId?: string, afterPanelId?: string) {
    const beforePanel = beforePanelId ? panels.value.find(p => p.id === beforePanelId) : undefined;
    const afterPanel = afterPanelId ? panels.value.find(p => p.id === afterPanelId) : undefined;

    if (beforePanel && afterPanel && canResetPanelPair(beforePanel, afterPanel)) {
      resetAdjacentPanels(beforePanel, afterPanel);
    }
  }

  function resetSinglePanel(panelId?: string) {
    if (!panelId) return;
    const panel = panels.value.find(p => p.id === panelId);
    if (!panel || panel.collapsed || panel.resizable === false) return;

    const initialSize = parseInitialPanelSize(panel, containerSize.value);

    const panelIndex = panels.value.indexOf(panel);
    const adjacentPanel = panels.value.find((p, i) =>
      i !== panelIndex && !p.collapsed && p.resizable !== false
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

    updateSavedPanel(panel.id, {
      pixelSize: targetSize, manualTargetRatio: undefined,
    });
    updateSavedPanel(adjacentPanel.id, { pixelSize: newAdjacentSize });

    if (Math.round(panelOld) !== Math.round(targetSize)) onPanelResize(panel.id, targetSize, 'reset');
    if (Math.round(adjacentOld) !== Math.round(newAdjacentSize)) onPanelResize(adjacentPanel.id, newAdjacentSize, 'reset');
  }

  function resetPanels(
    beforePanelId?: string,
    afterPanelId?: string,
    behavior: 'both' | 'before' | 'after' | 'all' = 'all'
  ) {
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
  function findOpenPanel(index: number, step: 1 | -1): ResizablePanelState | undefined {
    const list = panels.value;
    for (let i = index + step; i >= 0 && i < list.length; i += step) {
      const candidate = list[i];
      if (candidate.collapsed || candidate.resizable === false) continue;
      return candidate;
    }
    return undefined;
  }

  /** A panel's user min and max in px, the limits a drag stops at. */
  function userLimits(panel: ResizablePanelState): [number, number] {
    const size = containerSize.value;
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
  function sizeAgainst(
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
  function resizePanelAgainstNeighbor(panelId: string, newPixelSize: number) {
    const index = panels.value.findIndex(p => p.id === panelId);
    const panel = panels.value[index];
    // Unknown and collapsed panels go through resizePanel so its checks stay in one place.
    if (!panel || panel.collapsed) {
      resizePanel(panelId, newPixelSize);
      return;
    }

    for (const neighbor of [findOpenPanel(index, 1), findOpenPanel(index, -1)]) {
      if (!neighbor) continue;
      const size = sizeAgainst(panel, neighbor, newPixelSize);
      if (size === undefined) continue;

      const neighborSize = panel.pixelSize + neighbor.pixelSize - size;
      // Read before anything is saved: each save changes the layout these sizes come from.
      const others = panels.value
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

  function checkAutoCollapse(): string[] {
    const collapsedPanels: string[] = [];
    const currentContainerSize = containerSize.value;

    for (const panel of panels.value) {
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

  function checkAutoExpand(): string[] {
    const expandedPanels: string[] = [];
    const currentContainerSize = containerSize.value;

    for (const panel of panels.value) {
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

  function processAutoCollapseExpand(): { collapsed: string[]; expanded: string[] } {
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
export function sortCollapseRules(rules: CollapseRule[]): CollapseRule[] {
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

function getCollapseThreshold(
  panel: ResizablePanelState,
  rule: CollapseRule,
  containerSize: number
): number | undefined {
  if (rule.minSizeBeforeCollapse !== undefined) {
    return parseSizeToPixels(rule.minSizeBeforeCollapse, containerSize);
  }
  return panel.userMinSizePixels;
}

function shouldPanelCollapse(
  panels: ResizablePanelState[],
  rule: CollapseRule,
  containerSize: number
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
export function checkAutoCollapseRules(
  panels: ResizablePanelState[],
  collapseRules: CollapseRule[],
  containerSize: number
): string[] {
  if (!panels || panels.length === 0 || !collapseRules || collapseRules.length === 0) {
    return [];
  }

  const sortedRules = sortCollapseRules(collapseRules);

  return sortedRules
    .map(rule => shouldPanelCollapse(panels, rule, containerSize))
    .filter((id): id is string => id !== undefined);
}
