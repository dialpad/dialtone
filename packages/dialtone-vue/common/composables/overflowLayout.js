// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): decides which items the row
// shows and which go to the More menu. The selected item is pinned into the row when it doesn't fit in written order.
// Pure arithmetic over cached sizes, on one axis (inline sizes in a row, block sizes in a column).

// Sub-pixel tolerance, so a size that fits exactly isn't pushed out by rounding.
const EPSILON = 0.01;

/**
 * Validates a group's maxVisible (DtTabGroup, DtSegmentedControl): a whole number of items, at least 1. The groups
 * treat a value that fails it as unset.
 */
export function maxVisibleValidator (value) {
  return Number.isInteger(value) && value >= 1;
}

/** A group's maxVisible, or undefined (no cap) when the validator rejects it. */
export const validMaxVisible = value => (maxVisibleValidator(value) ? value : undefined);

/**
 * @param {object} input
 * @param {string[]} input.order The item ids, in written order.
 * @param {Map<string, number>} input.sizes Each item's natural size on the axis.
 * @param {number} input.available The row's (or column's) size on the axis.
 * @param {number} input.gap The gap between items.
 * @param {number} input.reserve The More trigger's reserved size.
 * @param {number} input.band Room a hidden item needs to spare before it's shown again, so the row can't flap.
 * @param {number} input.floor The least room worth giving the selected item; with less, only More shows. Read only
 *   with canCollapse and canTruncate: for no floor, pass canCollapse false (or -Infinity).
 * @param {string|null} [input.selected] The selected item's id.
 * @param {'none'|'grow'|'equal'} [input.spread] With 'equal', every visible item is as wide as the widest.
 * @param {boolean} [input.canTruncate] Whether the selected item may be shortened to fit beside More.
 * @param {boolean} [input.idsMayBeEmpty] Whether '' is an id, so a selection of '' is a selection. Default false.
 * @param {boolean} [input.canCollapse] Whether only More may show when there's too little room. Without it, the
 *   selected item (else the first) stays beside More, whole unless it can truncate, and the row may overflow.
 * @param {{ overflow: boolean, count: number, collapsed?: boolean, context: string }|null} [input.previous] The last
 *   result's memo.
 * @param {number} [input.max] The most items the row shows, not counting More; the selected item counts inside it.
 *   Default Infinity (no cap). With room for fewer, fewer show.
 * @param {string} [input.context] Everything but the available size; the band only applies while it's unchanged.
 * @returns {{ visible: string[], menu: string[], overflow: boolean, pinned: string|null, collapsed: boolean,
 *   truncate: number, memo: { overflow: boolean, count: number, context: string } }}
 */
export function layoutOverflow ({
  order, sizes, available, gap, reserve, band, floor,
  selected = null, spread = 'none', canTruncate = true, canCollapse = true, idsMayBeEmpty = false, previous = null,
  max = Infinity, context = '',
}) {
  const sizeOf = id => sizes.get(id) || 0;
  // '' is a selection only with idsMayBeEmpty; otherwise, as nothing selected.
  const isSelection = idsMayBeEmpty ? selected !== null && selected !== undefined : Boolean(selected);
  const selectedId = isSelection && order.includes(selected) ? selected : null;
  const hasSelected = selectedId !== null;
  const memory = previous?.context === context ? previous : null;
  const equal = spread === 'equal';

  const total = equal
    ? Math.max(0, ...order.map(sizeOf)) * order.length + gap * Math.max(0, order.length - 1)
    : order.reduce((sum, id, i) => sum + sizeOf(id) + (i ? gap : 0), 0);
  // Coming from overflow, everything has to fit with the band to spare.
  const overflow = order.length > max || total > available - (memory?.overflow ? band : 0) + EPSILON;
  if (!overflow) {
    return {
      visible: order.slice(), menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
      memo: { overflow: false, count: order.length, context },
    };
  }

  const budget = available - reserve - gap;
  const others = order.filter(id => id !== selectedId);
  const selectedSize = hasSelected ? sizeOf(selectedId) : 0;

  // A lone item: More would have nothing in it, so the item takes the whole row, shortened if it can be.
  if (!others.length) {
    return {
      visible: order.slice(), menu: [], overflow: false, pinned: null, collapsed: false,
      truncate: hasSelected && canTruncate ? available : 0,
      memo: { overflow: false, count: order.length, context },
    };
  }

  // How many items, in written order, fit beside the selected one, up to the cap. Stops at the first that doesn't fit,
  // so a long item is never skipped for a later short one.
  const countFitting = room => {
    let used = selectedSize;
    let widest = selectedSize;
    let count = 0;
    for (const id of others) {
      const items = count + 1 + (hasSelected ? 1 : 0);
      if (items > max) break;
      const nextWidest = Math.max(widest, sizeOf(id));
      const need = equal
        ? nextWidest * items + gap * (items - 1)
        : used + sizeOf(id) + (hasSelected || count ? gap : 0);
      if (need > room + EPSILON) break;
      used = need;
      widest = nextWidest;
      count++;
    }
    return count;
  };

  // Showing more items than last time needs the band to spare; showing fewer happens at once.
  const fresh = countFitting(budget);
  const count = memory?.overflow && fresh > memory.count ? Math.max(memory.count, countFitting(budget - band)) : fresh;

  // Coming back from More alone, the selected item needs the band to spare too.
  const room = memory?.collapsed ? budget - band : budget;
  const selectedFits = selectedSize <= room + EPSILON;
  const tooLittleRoom = hasSelected
    ? count === 0 && !selectedFits && (!canTruncate || room < floor)
    : count === 0;
  if (tooLittleRoom && canCollapse) {
    return {
      visible: [], menu: order.slice(), overflow: true, pinned: null, collapsed: true, truncate: 0,
      memo: { overflow: true, count: 0, collapsed: true, context },
    };
  }

  const shown = new Set(others.slice(0, count));
  if (hasSelected) shown.add(selectedId);
  // Never More alone: with too little room even for one item, the first stands in for a missing selection. The row
  // then overflows its container.
  if (!shown.size) shown.add(order[0]);
  const visible = order.filter(id => shown.has(id));
  // A lone item that stands in: no More that would have nothing in it.
  if (!canCollapse && visible.length === order.length) {
    return {
      visible, menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
      memo: { overflow: false, count: order.length, context },
    };
  }
  const lastOther = count ? order.indexOf(others[count - 1]) : -1;
  return {
    visible,
    menu: order.filter(id => !shown.has(id)),
    overflow: true,
    pinned: hasSelected && order.indexOf(selectedId) > lastOther + 1 ? selectedId : null,
    collapsed: false,
    truncate: canTruncate && hasSelected && count === 0 && selectedSize > budget + EPSILON ? budget : 0,
    memo: { overflow: true, count, context },
  };
}
