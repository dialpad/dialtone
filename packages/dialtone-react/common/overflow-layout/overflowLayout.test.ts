import { describe, expect, it } from 'vitest';
import { layoutOverflow as layoutTabs, type LayoutOverflowInput } from './overflowLayout';

const GAP = 4;
const RESERVE = 70;
const BAND = 16;
const FLOOR = 64;

// Ten tabs of 80px, t0 to t9; t9 is long (200px).
const order = Array.from({ length: 10 }, (_, i) => `t${i}`);
const sizes = new Map(order.map(id => [id, id === 't9' ? 200 : 80]));
const total = 9 * 80 + 200 + 9 * GAP;

const run = (available: number, selected: string | null = 't0', extra: Partial<LayoutOverflowInput> = {}) =>
  layoutTabs({
    order, sizes, available, gap: GAP, reserve: RESERVE, band: BAND, floor: FLOOR, selected, ...extra,
  });

// What a person sees: the row, the menu, and the selected tab's state.
const arrangement = ({ visible, menu, overflow, pinned, collapsed, truncate }: ReturnType<typeof run>) => ({
  visible, menu, overflow, pinned, collapsed, truncate,
});

describe('layoutTabs Tests', () => {
  describe('Presentation Tests', () => {
    it('shortens a lone tab that doesn\'t fit, without a More that would have nothing in it', () => {
      const lone = run(180, 't0', { order: ['t0'], sizes: new Map([['t0', 300]]) });

      expect(arrangement(lone)).toEqual({
        visible: ['t0'], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 180,
      });
    });

    it('shows every tab and no More when everything fits', () => {
      expect(arrangement(run(total))).toEqual({
        visible: order, menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
      });
    });

    it('keeps the longest written-order prefix that fits beside More, and puts the rest in the menu', () => {
      // Budget: 500 - 70 - 4 = 426 fits five 80px tabs (416).
      expect(arrangement(run(500))).toEqual({
        visible: ['t0', 't1', 't2', 't3', 't4'],
        menu: ['t5', 't6', 't7', 't8', 't9'],
        overflow: true,
        pinned: null,
        collapsed: false,
        truncate: 0,
      });
    });

    it('pins a selected tab beyond the prefix last in the row, and keeps written order in the row and the menu', () => {
      expect(arrangement(run(500, 't7'))).toEqual({
        visible: ['t0', 't1', 't2', 't3', 't7'],
        menu: ['t4', 't5', 't6', 't8', 't9'],
        overflow: true,
        pinned: 't7',
        collapsed: false,
        truncate: 0,
      });
    });

    it('never skips a long tab to fit a later short one', () => {
      const result = run(300, 'a', {
        order: ['a', 'long', 'b', 'c'],
        sizes: new Map([['a', 80], ['long', 300], ['b', 20], ['c', 20]]),
        gap: 0,
        reserve: 50,
      });

      expect([result.visible, result.menu]).toEqual([['a'], ['long', 'b', 'c']]);
    });

    it('shows a prefix with no pin when nothing is selected', () => {
      expect([run(500, null).visible, run(500, null).pinned]).toEqual([['t0', 't1', 't2', 't3', 't4'], null]);
    });

    it('fits spread="equal" by the widest natural size among the tabs that fit', () => {
      // Budget 370 - 70 - 4 = 296. At their own widths a, b and c fit (288); at b's 120 each, only a and b do (244).
      const sizesWithWideB = new Map([['a', 80], ['b', 120], ['c', 80], ['d', 80]]);

      expect(run(370, 'a', { order: ['a', 'b', 'c', 'd'], sizes: sizesWithWideB, spread: 'equal' }).visible)
        .toEqual(['a', 'b']);
    });
  });

  describe('the cap (max)', () => {
    // A column with no set height has no limit of its own: only the cap decides.
    it('shows at most max items beside More, when every item would fit', () => {
      expect(arrangement(run(Infinity, 't0', { max: 4 }))).toEqual({
        visible: ['t0', 't1', 't2', 't3'],
        menu: ['t4', 't5', 't6', 't7', 't8', 't9'],
        overflow: true,
        pinned: null,
        collapsed: false,
        truncate: 0,
      });
    });

    it('counts a selected item beyond the cap inside it: it takes the last place, never max + 1', () => {
      expect(arrangement(run(Infinity, 't7', { max: 4 }))).toEqual({
        visible: ['t0', 't1', 't2', 't7'],
        menu: ['t3', 't4', 't5', 't6', 't8', 't9'],
        overflow: true,
        pinned: 't7',
        collapsed: false,
        truncate: 0,
      });
    });

    it('shows the smaller of the cap and what fits', () => {
      // 500 fits five 80px tabs beside More.
      expect([run(500, 't0', { max: 7 }).visible.length, run(500, 't0', { max: 3 }).visible.length]).toEqual([5, 3]);
    });

    it('shows every item and no More when the cap is the item count or more', () => {
      expect([run(Infinity, 't0', { max: 10 }).overflow, run(Infinity, 't0', { max: 12 }).overflow])
        .toEqual([false, false]);
    });

    it('keeps More beside the one item a cap of 1 shows: the selected one, else the first', () => {
      expect([run(Infinity, 't5', { max: 1 }), run(Infinity, null, { max: 1 })].map(r => [r.visible, r.menu.length]))
        .toEqual([[['t5'], 9], [['t0'], 9]]);
    });

    it('still collapses to More alone when too little room is left, whatever the cap', () => {
      expect(run(RESERVE + GAP + FLOOR - 1, 't9', { max: 3 }).collapsed).toBe(true);
    });
  });

  describe('the band', () => {
    it('reveals another tab only with the band to spare', () => {
      const narrow = run(500, 't0', { context: 'same' });
      const oneMore = 500 + 84;

      expect([
        run(oneMore, 't0', { context: 'same', previous: narrow.memo }).visible.length,
        run(oneMore + BAND, 't0', { context: 'same', previous: narrow.memo }).visible.length,
      ]).toEqual([5, 6]);
    });

    it('hides a tab as soon as it doesn\'t fit', () => {
      const wide = run(500 + 84 + BAND, 't0', { context: 'same' });

      expect(run(500, 't0', { context: 'same', previous: wide.memo }).visible.length).toBe(5);
    });

    it('needs the band to spare before going from overflowing to all fitting', () => {
      const over = run(total - 1, 't0', { context: 'same' });

      expect([
        run(total, 't0', { context: 'same', previous: over.memo }).overflow,
        run(total + BAND, 't0', { context: 'same', previous: over.memo }).overflow,
      ]).toEqual([true, false]);
    });

    it('forgets the band when the context changes', () => {
      const narrow = run(500, 't0', { context: 'a' });

      expect(run(500 + 84, 't0', { context: 'b', previous: narrow.memo }).visible.length).toBe(6);
    });
  });

  describe('the floor', () => {
    it('truncates the selected tab beside More when it alone is too long', () => {
      expect(arrangement(run(RESERVE + GAP + 100, 't9'))).toEqual({
        visible: ['t9'], menu: order.slice(0, 9), overflow: true, pinned: 't9', collapsed: false, truncate: 100,
      });
    });

    it('collapses to More alone when less than the floor is left for the selected tab', () => {
      expect(arrangement(run(RESERVE + GAP + FLOOR - 1, 't9'))).toEqual({
        visible: [], menu: order, overflow: true, pinned: null, collapsed: true, truncate: 0,
      });
    });

    it('collapses to More alone when no tab fits and nothing is selected', () => {
      expect(run(RESERVE + GAP + 40, null).collapsed).toBe(true);
    });

    it('keeps the selected item whole beside More, never More alone, when it can\'t collapse or truncate', () => {
      expect(arrangement(run(RESERVE + GAP + 40, 't3', { canCollapse: false, canTruncate: false }))).toEqual({
        visible: ['t3'],
        menu: order.filter(id => id !== 't3'),
        overflow: true,
        pinned: 't3',
        collapsed: false,
        truncate: 0,
      });
    });

    it('shows a lone item that can\'t collapse without a More that would have nothing in it', () => {
      const lone = run(60, null, { order: ['t0'], canCollapse: false });

      expect([lone.visible, lone.menu, lone.overflow]).toEqual([['t0'], [], false]);
    });

    it('keeps the first item beside More when it can\'t collapse and nothing is selected', () => {
      expect(arrangement(run(RESERVE + GAP + 40, null, { canCollapse: false }))).toEqual({
        visible: ['t0'], menu: order.slice(1), overflow: true, pinned: null, collapsed: false, truncate: 0,
      });
    });

    it('needs the band to spare before coming back from More alone', () => {
      const collapsed = run(RESERVE + GAP + FLOOR - 1, 't9', { context: 'same' });
      const atFloor = RESERVE + GAP + FLOOR;

      expect([
        run(atFloor, 't9', { context: 'same', previous: collapsed.memo }).collapsed,
        run(atFloor + BAND, 't9', { context: 'same', previous: collapsed.memo }).collapsed,
      ]).toEqual([true, false]);
    });

    // A vertical tab can't be shortened, so the column collapses as soon as the selected tab doesn't fit.
    it('collapses instead of truncating when truncation is off', () => {
      expect(run(RESERVE + GAP + 100, 't9', { canTruncate: false }).collapsed).toBe(true);
    });
  });
});
