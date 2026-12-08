// Only one tooltip the user opened (by hover or keyboard focus) is open at a time: opening one
// closes the last one, so a tooltip opened by focus and one opened by the pointer never overlap.
// Tooltips controlled by the `open` prop stay out. The state is kept on globalThis, like the
// tooltip directive's app, so two copies of the library on one page share it.
const registry = (globalThis.__DtTooltipRegistry ??= { close: null, openings: 0 });

// Takes a tooltip's close function and closes the tooltip that was open before it.
export function claimTooltip (close) {
  registry.openings += 1;
  const previous = registry.close;
  registry.close = close;
  if (previous && previous !== close) previous();
}

// Claims the slot only when no other tooltip holds it. Returns whether this tooltip holds it now.
export function claimTooltipIfFree (close) {
  if (registry.close && registry.close !== close) return false;
  claimTooltip(close);
  return true;
}

export function releaseTooltip (close) {
  if (registry.close === close) registry.close = null;
}

// Call when a tooltip starts waiting out its delay. The returned check is false once another
// tooltip has opened since, so the newer tooltip is not replaced when the wait ends.
export function startTooltipWait () {
  const seen = registry.openings;
  return () => registry.openings === seen;
}
