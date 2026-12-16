/**
 * DtResizable V2 tests — constraints, collapse, and programmatic control.
 *
 * Tests constraint enforcement (userMin/Max, systemMin/Max),
 * auto-collapse on container resize, and programmatic methods via component ref.
 */

import { act, render, renderHook, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance, type DtResizableSlotScope } from './Resizable';
import type { ResizablePanelConfig, ResizablePanelState } from './ResizableConstants';
import {
  applyPanelPixelConstraints,
  createPanelState,
} from './Composables/UseResizablePanelState';
import {
  checkAutoCollapseRules,
  sortCollapseRules,
} from './Composables/UseResizablePanelControls';
import { useResizeHandling } from './Composables/UseResizableCalculations';

// ─── Helper: create a minimal panel state for unit tests ─────────────────────
function makePanelState (overrides: Partial<ResizablePanelState> = {}): ResizablePanelState {
  return {
    id: 'test',
    pixelSize: 500,
    collapsed: false,
    resizable: true,
    collapsible: false,
    ...overrides,
  };
}

// ─── Helper: create a panel config for integration tests ─────────────────────
function makePanelConfig (overrides: Partial<ResizablePanelConfig> = {}): ResizablePanelConfig {
  return {
    id: 'test',
    initialSize: '50p',
    ...overrides,
  };
}

// useResizeHandling holds no state, as in Vue; renderHook runs it the way a component would.
const resizeHandler = (containerSize: () => number) =>
  renderHook(() => useResizeHandling(containerSize)).result.current;

let wrapper: RenderResult | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

// =============================================================================
// CONSTRAINT ENFORCEMENT — Unit Tests
// =============================================================================

describe('V2 — Constraint enforcement', () => {
  describe('applyPanelPixelConstraints', () => {
    describe('When panel has userMinSize', () => {
      it('should clamp size up to userMinSize', () => {
        // 20p on 1000px container = 200px min
        const panel = makePanelState({ userMinSize: '20p', pixelSize: 100 });
        const result = applyPanelPixelConstraints(panel, 100, 1000);
        expect(result).toBeGreaterThanOrEqual(200);
      });
    });

    describe('When panel has userMaxSize', () => {
      it('should clamp size down to userMaxSize', () => {
        // 40p on 1000px container = 400px max
        const panel = makePanelState({ userMaxSize: '40p', pixelSize: 600 });
        const result = applyPanelPixelConstraints(panel, 600, 1000);
        expect(result).toBeLessThanOrEqual(400);
      });
    });

    describe('When panel has both userMinSize and userMaxSize', () => {
      it('should keep size within the range', () => {
        const panel = makePanelState({ userMinSize: '20p', userMaxSize: '40p', pixelSize: 300 });
        const result = applyPanelPixelConstraints(panel, 300, 1000);
        expect(result).toBeGreaterThanOrEqual(200);
        expect(result).toBeLessThanOrEqual(400);
      });
    });

    describe('When constraintType is system', () => {
      it('should use systemMinSize when specified', () => {
        // userMin=10p=100px, systemMin=20p=200px
        const panel = makePanelState({
          userMinSize: '10p',
          systemMinSize: '20p',
          pixelSize: 150,
        });
        const result = applyPanelPixelConstraints(panel, 150, 1000, 'system');
        expect(result).toBeGreaterThanOrEqual(200);
      });

      it('should use systemMaxSize when specified', () => {
        // userMax=60p=600px, systemMax=40p=400px
        const panel = makePanelState({
          userMaxSize: '60p',
          systemMaxSize: '40p',
          pixelSize: 500,
        });
        const result = applyPanelPixelConstraints(panel, 500, 1000, 'system');
        expect(result).toBeLessThanOrEqual(400);
      });

      it('should fall back to userMinSize when no systemMinSize', () => {
        // userMin=20p=200px, no systemMin
        const panel = makePanelState({
          userMinSize: '20p',
          pixelSize: 100,
        });
        const result = applyPanelPixelConstraints(panel, 100, 1000, 'system');
        expect(result).toBeGreaterThanOrEqual(200);
      });
    });
  });

  describe('createPanelState', () => {
    it('should compute constraint pixel values from config', () => {
      // Use percentage tokens: 20p=200px, 60p=600px, 25p=250px, 50p=500px on 1000px container
      const config = makePanelConfig({
        userMinSize: '20p',
        userMaxSize: '60p',
        systemMinSize: '25p',
        systemMaxSize: '50p',
      });
      const state = createPanelState(config, 1000);
      expect(state.userMinSizePixels).toBe(200);
      expect(state.userMaxSizePixels).toBe(600);
      expect(state.systemMinSizePixels).toBe(250);
      expect(state.systemMaxSizePixels).toBe(500);
    });

    it('should clamp initial size to userMin/Max', () => {
      // 10p = 100px on 1000px container, userMinSize 30p = 300px
      const config = makePanelConfig({
        initialSize: '10p',
        userMinSize: '30p',
      });
      const state = createPanelState(config, 1000);
      expect(state.pixelSize).toBeGreaterThanOrEqual(300);
    });
  });

  describe('useResizeHandling processResizeMove', () => {
    it('should enforce userMinSize during drag', () => {
      const handler = resizeHandler(() => 1000);
      const before = makePanelState({ id: 'a', pixelSize: 500, userMinSizePixels: 200 });
      const after = makePanelState({ id: 'b', pixelSize: 500, userMinSizePixels: 200 });

      // Try to drag cursor to position 100 (before panel = 100px, below its 200px min)
      const result = handler.processResizeMove(100, before, after, 1000, undefined, [before, after], 0);
      expect(result.beforePanelSize).toBeGreaterThanOrEqual(200);
    });

    it('should enforce userMaxSize during drag', () => {
      const handler = resizeHandler(() => 1000);
      const before = makePanelState({ id: 'a', pixelSize: 500, userMaxSizePixels: 600 });
      const after = makePanelState({ id: 'b', pixelSize: 500, userMinSizePixels: 200 });

      // Try to drag cursor to position 800 (before panel = 800px, above its 600px max)
      const result = handler.processResizeMove(800, before, after, 1000, undefined, [before, after], 0);
      expect(result.beforePanelSize).toBeLessThanOrEqual(600);
    });

    it('stops the handle at the after panel max', () => {
      const handler = resizeHandler(() => 1000);
      const before = makePanelState({ id: 'a', pixelSize: 500 });
      const after = makePanelState({ id: 'b', pixelSize: 500, userMaxSizePixels: 500 });

      // One step left past the after panel's max: nothing may move.
      const result = handler.processResizeMove(492, before, after, 1000, undefined, [before, after], 0);
      expect(result.constrainedCursorPosition).toBe(500);
      expect(result.beforePanelSize).toBe(500);
      expect(result.afterPanelSize).toBe(500);
    });

    it('lets the after panel grow up to its max and no further', () => {
      const handler = resizeHandler(() => 1000);
      const before = makePanelState({ id: 'a', pixelSize: 540 });
      const after = makePanelState({ id: 'b', pixelSize: 460, userMaxSizePixels: 500 });

      const result = handler.processResizeMove(400, before, after, 1000, undefined, [before, after], 0);
      expect(result.beforePanelSize).toBe(500);
      expect(result.afterPanelSize).toBe(500);
    });

    it('does not move or commit when the two panels limits cannot both hold', () => {
      const handler = resizeHandler(() => 1000);
      // Minimums of 600 and 600 cannot fit in 1000.
      const before = makePanelState({ id: 'a', pixelSize: 600, userMinSizePixels: 600 });
      const after = makePanelState({ id: 'b', pixelSize: 600, userMinSizePixels: 600 });

      const result = handler.processResizeMove(550, before, after, 1000, undefined, [before, after], 0);
      expect(result.isValidResize).toBe(false);
      expect(result.beforePanelSize).toBe(600);
      expect(result.afterPanelSize).toBe(600);
    });

    it('should prevent drag when panel is not resizable', () => {
      const handler = resizeHandler(() => 1000);
      const before = makePanelState({ id: 'a', pixelSize: 300, resizable: false });
      const after = makePanelState({ id: 'b', pixelSize: 700 });

      const result = handler.processResizeMove(500, before, after, 1000);
      expect(result.isValidResize).toBe(false);
    });
  });
});

// =============================================================================
// AUTO-COLLAPSE — Unit Tests
// =============================================================================

describe('V2 — Auto-collapse', () => {
  describe('checkAutoCollapseRules', () => {
    it('should return panel IDs below their threshold', () => {
      const panels = [
        makePanelState({ id: 'sidebar', pixelSize: 150, userMinSizePixels: 200 }),
        makePanelState({ id: 'content', pixelSize: 850 }),
      ];
      const rules = [{ panelId: 'sidebar', priority: 1 }];
      const result = checkAutoCollapseRules(panels, rules, 1000);
      expect(result).toContain('sidebar');
    });

    it('should return empty array when all panels above threshold', () => {
      const panels = [
        makePanelState({ id: 'sidebar', pixelSize: 300, userMinSizePixels: 200 }),
        makePanelState({ id: 'content', pixelSize: 700 }),
      ];
      const rules = [{ panelId: 'sidebar', priority: 1 }];
      const result = checkAutoCollapseRules(panels, rules, 1000);
      expect(result).toHaveLength(0);
    });

    it('should skip already-collapsed panels', () => {
      const panels = [
        makePanelState({ id: 'sidebar', pixelSize: 0, collapsed: true, userMinSizePixels: 200 }),
        makePanelState({ id: 'content', pixelSize: 1000 }),
      ];
      const rules = [{ panelId: 'sidebar', priority: 1 }];
      const result = checkAutoCollapseRules(panels, rules, 1000);
      expect(result).toHaveLength(0);
    });

    it('should use custom minSizeBeforeCollapse from rule', () => {
      // Panel at 250px, rule threshold is 30p=300px on 1000px container -> should collapse
      const panels = [
        makePanelState({ id: 'sidebar', pixelSize: 250, userMinSizePixels: 200 }),
      ];
      const rules = [{ panelId: 'sidebar', priority: 1, minSizeBeforeCollapse: '30p' }];
      const result = checkAutoCollapseRules(panels, rules, 1000);
      expect(result).toContain('sidebar');
    });
  });

  describe('sortCollapseRules', () => {
    it('should sort by priority ascending', () => {
      const rules = [
        { panelId: 'b', priority: 3 },
        { panelId: 'a', priority: 1 },
        { panelId: 'c', priority: 2 },
      ];
      const sorted = sortCollapseRules(rules);
      expect(sorted.map(r => r.panelId)).toEqual(['a', 'c', 'b']);
    });

    it('should maintain stable sort for equal priorities', () => {
      const rules = [
        { panelId: 'first', priority: 1 },
        { panelId: 'second', priority: 1 },
      ];
      const sorted = sortCollapseRules(rules);
      expect(sorted[0].panelId).toBe('first');
      expect(sorted[1].panelId).toBe('second');
    });

    it('should return empty array for empty input', () => {
      expect(sortCollapseRules([])).toEqual([]);
    });
  });
});

// =============================================================================
// PROGRAMMATIC CONTROL — Integration Tests (via component ref)
// =============================================================================

describe('V2 — Programmatic control via exposed methods', () => {
  describe('Exposed API surface', () => {
    const ref = createRef<DtResizableInstance>();

    beforeEach(() => {
      wrapper = render(<DtResizable ref={ref} />);
    });

    it('should expose resizePanel method', () => {
      expect(typeof ref.current!.resizePanel).toBe('function');
    });

    it('should expose collapsePanel method', () => {
      expect(typeof ref.current!.collapsePanel).toBe('function');
    });

    it('should expose resetPanels method', () => {
      expect(typeof ref.current!.resetPanels).toBe('function');
    });

    it('should expose readonly state', () => {
      expect(ref.current!.state).toBeDefined();
      expect(Array.isArray(ref.current!.state.panels)).toBe(true);
    });

    it('should expose panelConfigs from panels prop', () => {
      expect(ref.current!.panelConfigs).toBeDefined();
    });

    it('should expose allocationStrategy from spaceAllocationStrategy prop', () => {
      expect(ref.current!.allocationStrategy).toBe('proportional');
    });
  });

  describe('When spaceAllocationStrategy is set', () => {
    it('should default to proportional', () => {
      const ref = createRef<DtResizableInstance>();
      wrapper = render(<DtResizable ref={ref} />);
      expect(ref.current!.allocationStrategy).toBe('proportional');
    });

    it('should accept preserve-manual', () => {
      const ref = createRef<DtResizableInstance>();
      wrapper = render(<DtResizable ref={ref} spaceAllocationStrategy="preserve-manual" />);
      expect(ref.current!.allocationStrategy).toBe('preserve-manual');
    });
  });

  describe('Scoped slot props', () => {
    it('should expose spaceAllocationStrategy in scoped slot', () => {
      let slotProps: DtResizableSlotScope | undefined;
      wrapper = render(
        <DtResizable spaceAllocationStrategy="preserve-manual">
          {(props) => {
            slotProps = props;
            return <div />;
          }}
        </DtResizable>,
      );
      expect(slotProps!.spaceAllocationStrategy).toBe('preserve-manual');
    });
  });

  describe('When panels prop is provided', () => {
    it('should expose panelConfigs matching the panels prop', () => {
      const panelConfigs = [
        { id: 'sidebar', initialSize: '20p' },
        { id: 'content', initialSize: '80p' },
      ];
      const ref = createRef<DtResizableInstance>();
      wrapper = render(<DtResizable ref={ref} panels={panelConfigs} />);
      expect(ref.current!.panelConfigs).toHaveLength(2);
      expect(ref.current!.panelConfigs[0].id).toBe('sidebar');
    });
  });
});

// =============================================================================
// COLLAPSE PANEL — Integration Tests
// =============================================================================

describe('V2 — Collapse panel integration', () => {
  describe('When collapseRules prop is provided', () => {
    it('should accept collapseRules as an array prop', () => {
      const rules = [{ panelId: 'sidebar', priority: 1 }];
      wrapper = render(<DtResizable collapseRules={rules} />);
      expect(wrapper.container.querySelector('.d-resizable')).toBeInTheDocument();
    });
  });

  describe('When collapsePanel is called programmatically', () => {
    it('should not throw when called with unknown panelId', () => {
      const ref = createRef<DtResizableInstance>();
      wrapper = render(<DtResizable ref={ref} />);
      expect(() => act(() => ref.current!.collapsePanel('nonexistent', true))).not.toThrow();
    });
  });
});
