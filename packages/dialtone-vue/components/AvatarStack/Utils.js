import { Comment, Fragment, Text, camelize, isVNode } from 'vue';
import {
  AVATAR_STACK_COMPACT_FROM,
  AVATAR_STACK_DEFAULT_MAX,
} from './AvatarStackConstants';

// Vue exports camelize but not hyphenate; this matches @vue/shared's.
const HYPHENATE_RE = /\B([A-Z])/g;
export const hyphenate = (key) => key.replace(HYPHENATE_RE, '-$1').toLowerCase();

/**
 * Reads a prop from a vnode's raw props. Raw props keep the casing they were
 * written in (`full-name` or `fullName`), so both are checked.
 */
export function readVNodeProp (props, key) {
  if (!props) return undefined;
  const camel = camelize(key);
  if (props[camel] !== undefined) return props[camel];
  return props[hyphenate(key)];
}

/**
 * Reads a Boolean prop the way Vue casts it: a bare attribute arrives as ''
 * and `interactive="interactive"` as its own name; both mean true.
 */
export function readBooleanVNodeProp (props, key) {
  const value = readVNodeProp(props, key);
  if (value === '' || value === hyphenate(key)) return true;
  return value;
}

export function isAvatarVNode (vnode, avatarComponent) {
  return vnode.type === avatarComponent || vnode.type?.name === 'DtAvatar';
}

/**
 * Collects DtAvatar vnodes from a default slot, in order. Fragments (v-for,
 * forwarded slots) are flattened; comments and text are skipped. Keys are
 * prefixed with the fragment path so keys from two v-for lists can't collide.
 */
export function collectAvatarChildren (nodes, avatarComponent) {
  const result = { avatars: [], dropped: 0, unkeyed: false };

  const nestedChildren = (node) => {
    if (Array.isArray(node)) return node;
    if (isVNode(node) && node.type === Fragment) return Array.isArray(node.children) ? node.children : [];
    return null;
  };

  const collect = (node, path, index) => {
    if (!isAvatarVNode(node, avatarComponent)) {
      result.dropped += 1;
      return;
    }
    if (node.key == null) result.unkeyed = true;
    result.avatars.push({
      vnode: node,
      key: `${path}${node.key == null ? `#${index}` : String(node.key)}`,
    });
  };

  const walk = (children, path) => {
    children.forEach((node, index) => {
      const nested = nestedChildren(node);
      if (nested) {
        walk(nested, `${path}${index}/`);
      } else if (isVNode(node) && node.type !== Comment && node.type !== Text) {
        collect(node, path, index);
      }
    });
  };

  walk(Array.isArray(nodes) ? nodes : [nodes], '');
  return result;
}

export const isCount = (value) => Number.isInteger(value) && value >= 0;

/**
 * The counting rules: how many avatars show, and how many the tile counts.
 * Invalid max/total fall back to their defaults so they never reach a formatter.
 */
export function resolveAvatarStackCounts ({ childCount, max, total }) {
  const safeMax = isCount(max) ? max : AVATAR_STACK_DEFAULT_MAX;
  const safeTotal = isCount(total) ? total : undefined;
  const totalBelowChildren = safeTotal !== undefined && safeTotal < childCount;
  const resolvedTotal = safeTotal === undefined || totalBelowChildren ? childCount : safeTotal;

  let shown = Math.min(childCount, safeMax);
  // A "+1" tile takes the same room as the avatar it hides, so show that avatar instead.
  if (resolvedTotal - shown === 1 && shown < childCount) shown += 1;

  return {
    total: resolvedTotal,
    shown,
    hiddenCount: resolvedTotal - shown,
    totalBelowChildren,
  };
}

const compactCount = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 2 });

/**
 * Formats the visible count. From 1,000 it uses fixed English compact notation,
 * rounded down so it never claims more people than there are: 1250 → "1.2K".
 */
export function formatOverflowCount (count) {
  if (count < AVATAR_STACK_COMPACT_FROM) return String(count);
  const step = 10 ** (String(count).length - 2);
  return compactCount.format(Math.floor(count / step) * step);
}

const nonEmpty = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : '');

/**
 * A child's name for screen readers: its own aria-label, else fullName,
 * else a non-empty imageAlt, else iconAriaLabel. Empty when it has none.
 */
export function resolveAvatarName (props) {
  return nonEmpty(readVNodeProp(props, 'aria-label')) ||
    nonEmpty(readVNodeProp(props, 'fullName')) ||
    nonEmpty(readVNodeProp(props, 'imageAlt')) ||
    nonEmpty(readVNodeProp(props, 'iconAriaLabel'));
}

// Matches DtAvatar's own `clickable ?? interactive`.
export function isInteractiveAvatar (props) {
  return Boolean(readBooleanVNodeProp(props, 'clickable') ?? readBooleanVNodeProp(props, 'interactive'));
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
