/**
 * Panel Controls Controller
 *
 * Operations for manipulating panel state: resize, collapse, reset.
 * Receives resizeHandler from Integration layer (single instance pattern).
 */

import { watch } from 'vue';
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
import { isProduction } from '../ResizableEnv';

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
    const { panelId, action, source, size } = request;
    const panel = panels.value.find(p => p.id === panelId);
    const isCollapse = action === 'collapse';

    const validationResult = validateCollapseRequest(panelId, panel, isCollapse);
    if (validationResult) return validationResult;

    if (isCollapse) {
      executeCollapse(panel!, source);
    } else {
      executeExpand(panel!, size);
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
    dropPendingSizes(panel.id);
    // The collapse clears the siblings' shares below. While hidden, an older
    // request still waiting for the container would restore one of them, so the
    // clearing is replayed after it.
    if (containerSize.value <= 0 && pendingSizes.length > 0) {
      pendingSizes.push({ id: panel.id, size: 0, kind: 'collapse' });
    }

    updateSavedPanel(panel.id, { collapsed: true, autoCollapsed: source === 'system' });

    // Clear manual ratios so remaining panels fill the freed space
    clearSiblingShares(panel.id);
  }

  // Sizes requested while the container measured 0 (hidden), in call order. A
  // ratio cannot be stored without a container size, so each request waits here
  // and is turned into a ratio when the container is measured. An expansion or a
  // collapse also clears the siblings' shares; a resize only sets its own
  // panel's share.
  interface PendingSize { id: string; size: number; kind: 'expand' | 'resize' | 'collapse' }
  let pendingSizes: PendingSize[] = [];

  function dropPendingSizes(panelId: string): void {
    pendingSizes = pendingSizes.filter(p => p.id !== panelId || p.kind === 'collapse');
  }

  // The siblings' hand-sized shares would add up to more than the room left
  // beside a panel expanded at a size. Clear them so the siblings share the rest by
  // their current sizes, the same as when a panel collapses. A sibling with no
  // share has nothing to clear, and writing to it would save a zero size while
  // the container is hidden.
  function clearSiblingShares(panelId: string): void {
    panels.value.forEach(p => {
      if (p.id !== panelId && !p.collapsed && p.manualTargetRatio !== undefined) {
        updateSavedPanel(p.id, { manualTargetRatio: undefined });
      }
    });
  }

  // Replay the waiting sizes in the order they were requested, an expansion or
  // a collapse clearing the siblings' shares as it would have in a visible
  // container, so the total never passes the container and the result matches
  // the visible one.
  watch(containerSize, size => {
    if (size <= 0 || pendingSizes.length === 0) return;
    const pending = pendingSizes;
    pendingSizes = [];
    pending.forEach(({ id, size: requested, kind }) => {
      if (kind === 'collapse') {
        clearSiblingShares(id);
        return;
      }
      const target = panels.value.find(p => p.id === id);
      if (!target || target.collapsed) return;
      const pixels = Math.round(applyPanelPixelConstraints(target, requested, size));
      updateSavedPanel(id, { pixelSize: pixels, manualTargetRatio: pixels / size });
      if (kind === 'expand') clearSiblingShares(id);
    });
  });

  function executeExpandAtSize(panel: ResizablePanelState, size: number): void {
    const constrainedSize = Math.round(applyPanelPixelConstraints(panel, size, containerSize.value));
    const cSize = containerSize.value;
    dropPendingSizes(panel.id);
    if (cSize <= 0) pendingSizes.push({ id: panel.id, size, kind: 'expand' });
    updateSavedPanel(panel.id, {
      pixelSize: constrainedSize,
      manualTargetRatio: cSize > 0 ? constrainedSize / cSize : undefined,
      collapsed: false,
      autoCollapsed: undefined,
    });
    clearSiblingShares(panel.id);
    // An explicit size replaces the snapshot taken at collapse.
    preCollapseStates.delete(panel.id);
  }

  function executeExpand(panel: ResizablePanelState, size?: number): void {
    if (size !== undefined && Number.isFinite(size) && size >= 0) {
      executeExpandAtSize(panel, size);
      return;
    }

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
    // A size committed now is newer than one still waiting for the container, so
    // it is replayed after it, and after any later request, instead of being
    // overwritten by it.
    if (cSize > 0) dropPendingSizes(panelId);
    else if (pendingSizes.some(p => p.id === panelId && p.kind !== 'collapse')) {
      pendingSizes.push({ id: panelId, size: rounded, kind: 'resize' });
    }
    const ratio = cSize > 0 ? rounded / cSize : undefined;
    updateSavedPanel(panelId, { pixelSize: rounded, manualTargetRatio: ratio });
    onPanelResize(panelId, rounded, source);
  }

  const warnedCollapsedResize = new Set<string>();

  function resizePanel(panelId: string, newPixelSize: number) {
    const panel = panels.value.find(p => p.id === panelId);
    if (!panel) return;
    if (panel.collapsed) {
      // Sizing a collapsed panel to 0 is a valid no-op that apps do when they close a panel.
      if (newPixelSize > 0 && !isProduction() && !warnedCollapsedResize.has(panelId)) {
        warnedCollapsedResize.add(panelId);
        console.warn(
          `[resizable] resizePanel('${panelId}') is ignored while the panel is collapsed. `
          + `Use collapsePanel('${panelId}', false, { size }) to expand it at a size.`,
        );
      }
      return;
    }

    const constrainedSize = applyPanelPixelConstraints(panel, newPixelSize, containerSize.value);
    commitPanelSize(panelId, constrainedSize, 'api');
  }

  /**
   * Collapse or expand a panel. Expanding with `options.size` opens the panel
   * at that pixel size (clamped to its limits); `size` is ignored on collapse.
   */
  function collapsePanel(panelId: string, collapsed: boolean, options?: CollapseOptions) {
    const source: CollapseRequestSource = options?.isAutoCollapse ? 'system' : 'prop';

    processCollapseRequest({
      panelId,
      action: collapsed ? 'collapse' : 'expand',
      source,
      size: collapsed ? undefined : options?.size,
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
    // A size still waiting for the container must not come back over the reset layout.
    if (behavior === 'all') {
      pendingSizes = [];
    } else {
      const reset = [behavior !== 'after' ? beforePanelId : undefined, behavior !== 'before' ? afterPanelId : undefined];
      pendingSizes = pendingSizes.filter(p => !reset.includes(p.id));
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
    resizePanel,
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
