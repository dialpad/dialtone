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

/**
 * Where an item is laid out in the group: what pinLeavingItem pins it by.
 * @param {HTMLElement} el An item.
 * @returns {{ offsetLeft: number, offsetTop: number, offsetWidth: number, parentWidth: number }}
 */
export function measureItem (el) {
  return {
    offsetLeft: el.offsetLeft,
    offsetTop: el.offsetTop,
    offsetWidth: el.offsetWidth,
    parentWidth: el.offsetParent?.clientWidth ?? 0,
  };
}

/**
 * Pins a leaving item where it is, so it fades out in place instead of jumping
 * to the row's start when --leave-active takes it out of the flow. Its position is its
 * border box, past any margin of its own (the first avatar's item has one), so that margin
 * is set to 0. The overlap margin is on the avatar inside, which keeps its offset from the
 * item, so it stays.
 * @param {HTMLElement} el The leaving item.
 * @param {boolean} last Whether it is the last one out: the root is left with no role or name,
 *   so nothing of it is read as it fades.
 * @param {object} [before] Where the item was before the update (measureItem). When several
 *   items leave in one update, each is pinned after the ones before it have left the flow,
 *   which moves the rest, so reading the layout then would pin them out of place. Without
 *   it, the layout is read now.
 */
export function pinLeavingItem (el, last, before = measureItem(el)) {
  const rtl = getComputedStyle(el).direction === 'rtl';
  const { offsetLeft, offsetTop, offsetWidth, parentWidth } = before;
  const inlineStart = rtl ? parentWidth - offsetLeft - offsetWidth : offsetLeft;
  el.style.setProperty('inset-inline-start', `${inlineStart}px`);
  el.style.setProperty('inset-block-start', `${offsetTop}px`);
  el.style.setProperty('margin', '0');
  if (last) el.setAttribute('aria-hidden', 'true');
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
