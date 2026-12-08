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

// Takes the slot for a tooltip that already shows, only when no other tooltip holds it. It is not a
// new opening, so it closes nothing and leaves pending shows alone. Returns whether it holds it now.
export function claimTooltipIfFree (close) {
  if (registry.close && registry.close !== close) return false;
  registry.close = close;
  return true;
}

export function releaseTooltip (close) {
  if (registry.close === close) registry.close = null;
}

// Returns a check that stays true until another tooltip opens. A tooltip waiting out its delay
// uses it so it does not replace a newer one, and so does a tooltip the app hands back.
export function noneOpenedSinceNow () {
  const seen = registry.openings;
  return () => registry.openings === seen;
}
