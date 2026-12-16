import { TOOLTIP_WARM_WINDOW_MS } from './TooltipConstants.js';

// Only one tooltip the user opened (by hover or keyboard focus) is open at a time: opening one
// closes the last one, so a tooltip opened by focus and one opened by the pointer never overlap.
// Tooltips controlled by the `open` prop stay out. The state is kept on globalThis, like the
// tooltip directive's app, so two copies of the library on one page share it.
const registry = (globalThis.__DtTooltipRegistry ??= { close: null, openings: 0 });
// While the open tooltip waits out its leave delay, `leaving` holds its close function, so the
// pointer can cross a neighbor on the way to its bubble. A neighbor reached meanwhile waits in
// `waiting` instead of closing it. `leaving` names its owner, so it counts only while that tooltip
// holds the slot, even if another copy of the library changed the slot.
registry.leaving ??= null;
registry.waiting ??= null;
// Runs for the warm window after the pointer moves off the open tooltip and it closes. `warmBy`
// names the tooltip that started it. `warmUntil` ends it on time even if the timer never fires (a
// test that switches to real timers throws the timer away).
registry.warmTimer ??= null;
registry.warmBy ??= null;
registry.warmUntil ??= 0;
// The close function of the leaving tooltip when the pointer opened it. Only then may a neighbor skip
// its hover delay. It names its owner like `leaving`, so an older copy of the library that never sets
// it can't leave a stale value that counts for its own leaving tooltip.
registry.leavingByPointer ??= null;

// Closes the waiting neighbor, which also cancels its own fallback timer. A neighbor that opens
// some other way (keyboard focus) only stops waiting.
function dropWaiting (opening) {
  const waiting = registry.waiting;
  registry.waiting = null;
  if (waiting && waiting.close !== opening) waiting.close();
}

// Takes a tooltip's close function and closes the tooltip that was open before it.
export function claimTooltip (close) {
  registry.openings += 1;
  const previous = registry.close;
  registry.close = close;
  registry.leaving = null;
  dropWaiting(close);
  if (previous && previous !== close) previous();
}

// Takes the slot for a tooltip that already shows, only when no other tooltip holds it. It is not a
// new opening, so it closes nothing and leaves pending shows alone. Returns whether it holds it now.
export function claimTooltipIfFree (close) {
  if (registry.close && registry.close !== close) return false;
  registry.close = close;
  return true;
}

export function releaseTooltip (close) {
  // Drop the reference to a closed tooltip, even one whose slot another took, so it can be freed.
  // A tooltip still in its leave delay hasn't closed, so it keeps it.
  if (registry.leavingByPointer === close) registry.leavingByPointer = null;
  if (registry.close !== close) return;
  const next = registry.waiting;
  registry.close = null;
  registry.leaving = null;
  // The waiter stays registered until it claims the slot, so a tooltip that opens first in the
  // same update can still cancel it.
  next?.show();
}

// A tooltip closed because the pointer moved on: the next one the pointer reaches soon shows at once.
export function startWarmWindow (close) {
  clearTimeout(registry.warmTimer);
  registry.warmBy = close;
  registry.warmUntil = Date.now() + TOOLTIP_WARM_WINDOW_MS;
  registry.warmTimer = setTimeout(() => { registry.warmTimer = null; }, TOOLTIP_WARM_WINDOW_MS);
}

// Escape ends the window. Given a tooltip's close function, it ends only the window that tooltip
// started: the tooltip is gone, so the window ends with it.
export function endWarmWindow (close) {
  if (close && registry.warmBy !== close) return;
  clearTimeout(registry.warmTimer);
  registry.warmTimer = null;
  registry.warmBy = null;
}

// Whether the pointer moved off a tooltip that closed less than the warm window ago. It counts only
// while no tooltip holds the slot, so a pointer passing a button can't close one opened by focus.
export function closedRecently () {
  return registry.warmTimer !== null && Date.now() < registry.warmUntil && registry.close === null;
}

// The open tooltip started its leave delay: the pointer left its anchor or its bubble. `byPointer`
// says whether the pointer opened it.
export function markLeaving (close, byPointer) {
  if (registry.close !== close) return;
  registry.leaving = close;
  registry.leavingByPointer = byPointer ? close : null;
}

// The pointer or keyboard focus came back to the open tooltip, so it stays and the neighbor
// waiting on it does not open.
export function markStaying (close) {
  if (registry.leaving !== close) return;
  registry.leaving = null;
  dropWaiting();
}

// Whether another tooltip holds the slot and is waiting out its leave delay.
export function anotherIsLeaving (close) {
  return registry.leaving !== null && registry.leaving === registry.close && registry.close !== close;
}

// Whether another tooltip the pointer opened is waiting out its leave delay: the pointer is moving
// along the toolbar. A tooltip opened by keyboard focus still makes a neighbor wait, but not skip.
export function anotherPointerTooltipIsLeaving (close) {
  return anotherIsLeaving(close) && registry.leavingByPointer === registry.leaving;
}

// A tooltip the pointer reaches while another is leaving waits for that one to close, then `show`
// runs. Returns whether it waits; it does not when no other tooltip is leaving.
export function waitForSlot (close, show) {
  if (!anotherIsLeaving(close)) return false;
  // a neighbor the pointer reached earlier and has not left (its anchor holds this one) stops waiting
  if (registry.waiting && registry.waiting.close !== close) registry.waiting.close();
  registry.waiting = { close, show };
  return true;
}

export function stopWaiting (close) {
  if (registry.waiting?.close === close) registry.waiting = null;
}

// Escape closes the open tooltip without opening the neighbor waiting on it.
export function cancelHandOff (close) {
  if (registry.close === close) dropWaiting();
}

// Returns a check that stays true until another tooltip opens. A tooltip waiting out its delay
// uses it so it does not replace a newer one, and so does a tooltip the app hands back.
export function noneOpenedSinceNow () {
  const seen = registry.openings;
  return () => registry.openings === seen;
}
