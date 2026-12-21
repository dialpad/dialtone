import {
  AVATAR_GROUP_COMPACT_FROM,
  AVATAR_GROUP_DEFAULT_MAX,
} from './AvatarGroupConstants';

export const isCount = (value) => Number.isInteger(value) && value >= 0;

const indexKeys = [];

/**
 * The key of an item that has none: a symbol per index, so no item id can equal
 * it, and the same one on every render.
 */
export function indexKey (index) {
  indexKeys[index] ??= Symbol(`item-${index}`);
  return indexKeys[index];
}

/**
 * The counting rules: how many avatars show, and how many the tile counts.
 * Invalid max/total fall back to their defaults so they never reach a formatter.
 */
export function resolveAvatarGroupCounts ({ itemCount, max, total }) {
  const safeMax = isCount(max) ? max : AVATAR_GROUP_DEFAULT_MAX;
  const safeTotal = isCount(total) ? total : undefined;
  const totalBelowItems = safeTotal !== undefined && safeTotal < itemCount;
  const resolvedTotal = safeTotal === undefined || totalBelowItems ? itemCount : safeTotal;

  let shown = Math.min(itemCount, safeMax);
  // A "+1" tile takes the same room as the avatar it hides, so show that avatar instead.
  if (resolvedTotal - shown === 1 && shown < itemCount) shown += 1;

  return {
    total: resolvedTotal,
    shown,
    hiddenCount: resolvedTotal - shown,
    totalBelowItems,
  };
}

const compactCount = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 2 });

/**
 * Formats the visible count. From 1,000 it uses fixed English compact notation,
 * rounded down so it never claims more people than there are: 1250 → "1.2K".
 */
export function formatOverflowCount (count) {
  if (count < AVATAR_GROUP_COMPACT_FROM) return String(count);
  const step = 10 ** (String(count).length - 2);
  return compactCount.format(Math.floor(count / step) * step);
}

// A person's name, trimmed; empty when itemName gave no usable string.
export const resolveItemName = (value) => (typeof value === 'string' ? value.trim() : '');

// What an avatar's spread offset (its translate) is computed from, besides its size and the
// group's overlap, which don't change while it fades: how far the group has spread, which the item
// inherits from the root, and its index, which transitions. A leaving item keeps both as they were.
export const AVATAR_GROUP_SPREAD_INPUTS = ['--avatar-group-spread', '--avatar-group-item-index'];

/**
 * Where an item is laid out in the group and on screen, its direction, and its spread inputs:
 * what pinLeavingItem pins it by and correctPin holds it to. It only reads (layout and computed
 * style), so measuring every item in a row lays the page out once.
 * @param {HTMLElement} el An item.
 * @returns {{ offsetLeft: number, offsetTop: number, offsetWidth: number, parentWidth: number,
 *   left: number, top: number, rtl: boolean, spreadInputs: Object<string, string> }}
 */
export function measureItem (el) {
  const { left, top } = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  return {
    offsetLeft: el.offsetLeft,
    offsetTop: el.offsetTop,
    offsetWidth: el.offsetWidth,
    parentWidth: el.offsetParent?.clientWidth ?? 0,
    left,
    top,
    rtl: style.direction === 'rtl',
    spreadInputs: Object.fromEntries(
      AVATAR_GROUP_SPREAD_INPUTS.map((name) => [name, style.getPropertyValue(name).trim()]),
    ),
  };
}

/**
 * Sets a leaving item's pin: its inline-start and block-start in the group.
 * @param {HTMLElement} el The leaving item.
 * @param {{ inlineStart: number, blockStart: number }} pin
 */
export function setPin (el, { inlineStart, blockStart }) {
  el.style.setProperty('inset-inline-start', `${inlineStart}px`);
  el.style.setProperty('inset-block-start', `${blockStart}px`);
}

/**
 * Pins a leaving item where it is, so it fades out in place instead of jumping
 * to the row's start when --leave-active takes it out of the flow. Its position is its
 * border box, past any margin of its own (the first avatar's item has one), so that margin
 * is set to 0. The overlap margin is on the avatar inside, which keeps its offset from the
 * item, so it stays. Its spread inputs are set on it as they were, so its avatar's translate
 * stays as it was too, even if the group collapses or spreads while it fades. Every value comes
 * from before: nothing is read here.
 * The pin is relative to the group, whose box can move once the item is out of the flow (a
 * centred group re-centres as it narrows): correctPin, once the update is done, holds the item
 * where it was on screen.
 * @param {HTMLElement} el The leaving item.
 * @param {boolean} last Whether it is the last one out: the root is left with no role or name,
 *   so nothing of it is read as it fades.
 * @param {object} [before] Where the item was before the update (measureItem). When several
 *   items leave in one update, each is pinned after the ones before it have left the flow,
 *   which moves the rest, so reading the layout then would pin them out of place. Without
 *   it, the layout is read now.
 * @returns {{ inlineStart: number, blockStart: number, rtl: boolean }} The pin.
 */
export function pinLeavingItem (el, last, before = measureItem(el)) {
  const { offsetLeft, offsetTop, offsetWidth, parentWidth, rtl, spreadInputs = {} } = before;
  const pin = { inlineStart: rtl ? parentWidth - offsetLeft - offsetWidth : offsetLeft, blockStart: offsetTop, rtl };
  setPin(el, pin);
  el.style.setProperty('margin', '0');
  // Unset (no stylesheet, say), there is nothing to hold, and setting '' would remove nothing.
  Object.entries(spreadInputs).forEach(([name, value]) => value && el.style.setProperty(name, value));
  if (last) el.setAttribute('aria-hidden', 'true');
  return pin;
}

/**
 * The pin that puts a pinned item back where it was on screen before the update. The pin is
 * relative to the group's box, and the group can move when items leave the flow or join it: a
 * group that is centred, or aligned to the end, moves by part of the width it gained or lost.
 * The others don't jump, because Vue's move compares their positions on screen; this does the
 * same for the item that leaves. In RTL the inline start is the right edge, so the inline
 * correction flips.
 * @param {{ inlineStart: number, blockStart: number, rtl: boolean }} pin The item's pin.
 * @param {{ left: number, top: number }} before Where it was on screen before the update (measureItem).
 * @param {{ left: number, top: number }} now Where it is on screen with that pin, after the update.
 * @returns {{ inlineStart: number, blockStart: number, rtl: boolean }} The pin itself, the same
 *   object, when the item hasn't moved; otherwise a new one.
 */
export function correctPin (pin, before, now) {
  const dx = now.left - before.left;
  const dy = now.top - before.top;
  if (!dx && !dy) return pin;
  return {
    ...pin,
    inlineStart: pin.inlineStart + (pin.rtl ? dx : -dx),
    blockStart: pin.blockStart - dy,
  };
}

/**
 * Calls end once, when the item's own CSS transitions have finished. They run on the document's
 * timeline, so a slowed timeline (DevTools' Animations panel) delays them, unlike a timer.
 * A transition that is cancelled ends the wait too. With none running (a 0ms duration, as under
 * reduced motion), it calls end at once. Each path calls end once.
 * Where there's no Web Animations API (jsdom), it does what Vue does: the item's own transitionend
 * for each transitioned property, or its longest duration plus delay, plus 1ms, whichever is first.
 * @param {HTMLElement} el The item, with its transition classes on.
 * @param {() => void} end Called once.
 */
export function whenOwnTransitionsEnd (el, end) {
  if (typeof el.getAnimations === 'function') {
    // Element.getAnimations() without subtree has the item's own, not its descendants'.
    const own = el.getAnimations().filter((animation) => 'transitionProperty' in animation);
    if (!own.length) return end();
    Promise.allSettled(own.map((animation) => animation.finished)).then(() => end());
    return;
  }
  const style = getComputedStyle(el);
  const ms = (name) => style.getPropertyValue(name).split(',').map((value) => parseFloat(value) * 1000 || 0);
  const durations = ms('transition-duration');
  const delays = ms('transition-delay');
  const timeout = Math.max(...durations.map((duration, index) => duration + delays[index % delays.length]));
  if (!(timeout > 0)) return end();
  let count = 0;
  let timer;
  const once = () => {
    el.removeEventListener('transitionend', onEnd);
    clearTimeout(timer);
    end();
  };
  const onEnd = (event) => {
    if (event.target === el && ++count >= durations.length) once();
  };
  el.addEventListener('transitionend', onEnd);
  timer = setTimeout(once, timeout + 1);
}

// Dialtone's Spanish bundle is es-LA, but in Intl "LA" is Laos; es-419 is Latin American Spanish.
const INTL_LOCALE_ALIASES = { 'es-LA': 'es-419' };
const listFormats = new Map();

export function getListFormat (locale) {
  const intlLocale = INTL_LOCALE_ALIASES[locale] ?? locale ?? 'en-US';
  if (!listFormats.has(intlLocale)) {
    listFormats.set(intlLocale, new Intl.ListFormat(intlLocale, { type: 'conjunction' }));
  }
  return listFormats.get(intlLocale);
}
