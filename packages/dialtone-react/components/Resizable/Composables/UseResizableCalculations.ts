import { MIN_PANEL_SIZE_PX } from '../ResizableConstants';
import type { ResizablePanelState } from '../ResizableConstants';
import { clampSize } from './ConstraintResolver';

/**
 * Pointer travel (px) up to which a press-release still counts as a click, not a drag.
 * Kept here, not in ResizableConstants, so it does not join the package's public exports.
 */
export const CLICK_MOVE_TOLERANCE_PX = 3;

// ============================================================================
// RESIZE HANDLING
// ============================================================================

export interface ResizeHandler {
  processResizeMove: (
    rawCursorPosition: number,
    beforePanel: ResizablePanelState,
    afterPanel: ResizablePanelState,
    containerSizeValue: number,
    handleId?: string,
    allPanels?: ResizablePanelState[],
    beforePanelLeft?: number,
    pointerTravelPx?: number,
  ) => ResizeMoveResult;
}

export interface ResizeMoveResult {
  constrainedCursorPosition: number;
  beforePanelSize: number;
  afterPanelSize: number;
  isValidResize: boolean;
}

/**
 * Pure resize math for drag and keyboard moves. It holds no state and calls no React hooks, so it can run anywhere,
 * as Vue's composable of the same name does. `containerSize` is accepted for Vue's signature; callers pass the size
 * to each call.
 */
export function useResizeHandling (_containerSize?: () => number): ResizeHandler {
  function checkPanelsResizable (
    rawCursorPosition: number,
    beforePanel: ResizablePanelState,
    afterPanel: ResizablePanelState,
  ): ResizeMoveResult | null {
    if (beforePanel.resizable === false || afterPanel.resizable === false) {
      return {
        constrainedCursorPosition: rawCursorPosition,
        beforePanelSize: beforePanel.pixelSize || 0,
        afterPanelSize: afterPanel.pixelSize || 0,
        isValidResize: false,
      };
    }
    return null;
  }

  /** Space taken by the panels after the after panel; they do not move. */
  function spaceAfter (afterPanel: ResizablePanelState, allPanels?: ResizablePanelState[]): number {
    if (!allPanels) return 0;
    const afterPanelIndex = allPanels.findIndex(p => p.id === afterPanel.id);
    return allPanels.slice(afterPanelIndex + 1).reduce((sum, panel) => sum + (panel.pixelSize || 0), 0);
  }

  function processResizeMove (
    rawCursorPosition: number,
    beforePanel: ResizablePanelState,
    afterPanel: ResizablePanelState,
    containerSizeValue: number,
    _handleId?: string,
    allPanels?: ResizablePanelState[],
    beforePanelLeft?: number,
    pointerTravelPx?: number,
  ): ResizeMoveResult {
    const nonResizableResult = checkPanelsResizable(rawCursorPosition, beforePanel, afterPanel);
    if (nonResizableResult) return nonResizableResult;

    const beforeLeft = beforePanelLeft || 0;
    const afterEnd = containerSizeValue - spaceAfter(afterPanel, allPanels);

    // The handle may only move within the range that keeps both panels inside
    // their limits. Clamping only the before panel let the after panel pass its
    // max, and the layout then handed the overflow to an earlier panel.
    const beforeMin = Math.max(beforePanel.userMinSizePixels ?? 0, MIN_PANEL_SIZE_PX);
    const afterMin = Math.max(afterPanel.userMinSizePixels ?? 0, MIN_PANEL_SIZE_PX);
    const lowest = Math.max(
      beforeLeft + beforeMin,
      afterPanel.userMaxSizePixels !== undefined ? afterEnd - afterPanel.userMaxSizePixels : -Infinity,
    );
    const highest = Math.min(
      beforePanel.userMaxSizePixels !== undefined ? beforeLeft + beforePanel.userMaxSizePixels : Infinity,
      afterEnd - afterMin,
    );

    const currentPosition = beforeLeft + (beforePanel.pixelSize || 0);

    // No move, so nothing is committed, saved or announced. This covers limits
    // that cannot both hold (the group already overflows) and a handle that
    // already sits outside its range (for example beside an open 0 px panel):
    // a click's small wobble must not clamp the handle into the range.
    // A pointer drag (pointerTravelPx given) is held, in range or not, until
    // the pointer has traveled past the click tolerance, then clamps normally:
    // the handle treats that press as a click, so it must not also resize.
    // A key step (no pointerTravelPx) only commits when it moves back toward
    // the range.
    const isOutsideRange = currentPosition > highest || currentPosition < lowest;
    const holdMove =
      pointerTravelPx !== undefined
        ? pointerTravelPx <= CLICK_MOVE_TOLERANCE_PX
        : isOutsideRange &&
          ((currentPosition > highest && rawCursorPosition >= currentPosition) ||
            (currentPosition < lowest && rawCursorPosition <= currentPosition));
    if (lowest > highest || holdMove) {
      return {
        constrainedCursorPosition: currentPosition,
        beforePanelSize: beforePanel.pixelSize || 0,
        afterPanelSize: afterPanel.pixelSize || 0,
        isValidResize: false,
      };
    }

    const constrainedCursorPosition = clampSize(rawCursorPosition, lowest, highest);
    const beforePanelSize = constrainedCursorPosition - beforeLeft;
    const afterPanelSize = afterEnd - constrainedCursorPosition;

    return {
      constrainedCursorPosition,
      beforePanelSize,
      afterPanelSize,
      isValidResize: beforePanelSize >= MIN_PANEL_SIZE_PX && afterPanelSize >= MIN_PANEL_SIZE_PX,
    };
  }

  return {
    processResizeMove,
  };
}
