/**
 * Focusable element discovery utilities for the v-dt-focustrap directive.
 *
 * Extracted from common/mixins/modal.js — the selectors and filtering logic
 * are battle-tested across DtModal, DtBanner, DtPopover, and DtImageViewer.
 */

const FOCUSABLE_ATTRS = ':not(:disabled):not([aria-disabled="true"]):not([role="presentation"])';
const TABBABLE_ATTRS = `${FOCUSABLE_ATTRS}:not([tabindex="-1"])`;
const FOCUSABLE_ELEMENTS = 'button,[href],input,select,textarea,details,[tabindex]';

/**
 * Returns all tabbable elements within a container, filtered by visibility and state.
 *
 * "Tabbable" means the element is focusable AND reachable via sequential Tab navigation
 * (excludes tabindex="-1"). Elements hidden via display:none or visibility:hidden are excluded.
 *
 * @param {HTMLElement} container - DOM element to search within
 * @param {object} [options]
 * @param {boolean} [options.includeNegativeTabIndex=false] - Include tabindex="-1" elements
 * @returns {HTMLElement[]}
 */
export function getTabbableElements (container, { includeNegativeTabIndex = false } = {}) {
  if (!container) return [];
  const candidates = [...container.querySelectorAll(FOCUSABLE_ELEMENTS)];
  const attrs = includeNegativeTabIndex ? FOCUSABLE_ATTRS : TABBABLE_ATTRS;
  return candidates.filter((el) => {
    const style = window.getComputedStyle(el);
    return style.getPropertyValue('display') !== 'none' &&
      style.getPropertyValue('visibility') !== 'hidden' &&
      el.matches(attrs);
  });
}

/**
 * Returns the best candidate for initial focus within a list of focusable elements.
 *
 * For radio buttons: if the first element is an unchecked radio, prefers
 * the checked radio with the same name (if one exists).
 *
 * @param {HTMLElement[]} elements - List of focusable elements
 * @returns {HTMLElement|undefined}
 */
export function getFirstFocusCandidate (elements) {
  if (!elements.length) return undefined;
  return getGroupTabStop(elements, elements[0]);
}

/**
 * Returns the last tabbable element, or the checked radio of its group when the
 * last element is an unchecked radio and the group has a checked radio.
 * Mirrors getFirstFocusCandidate for the end of the list.
 *
 * @param {HTMLElement[]} elements - List of focusable elements
 * @returns {HTMLElement|undefined}
 */
export function getLastFocusCandidate (elements) {
  if (!elements.length) return undefined;
  return getGroupTabStop(elements, elements[elements.length - 1]);
}

/**
 * Whether `a` and `b` are the same element (radio or not), or both radios in
 * the same group, following the browser's rule: same non-empty name, same form
 * owner. An unnamed radio is its own group.
 *
 * @param {HTMLElement|null} a
 * @param {HTMLElement|null} b
 * @returns {boolean}
 */
export function isSameRadioGroup (a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (!isRadio(a) || !isRadio(b)) return false;
  return Boolean(a.name) && a.name === b.name && a.form === b.form;
}

/**
 * Finds the first and last tab stops of a list of tabbable elements, in the
 * order the browser tabs through them, and where to land when wrapping to them.
 *
 * Each named radio group counts as ONE stop: its checked radio at that radio's
 * position, or, when no radio is checked, its first member in DOM order.
 * Unchecked members of a checked group are not stops. Unnamed radios are their
 * own group.
 *
 * `first` / `last` are the boundary stops, to be compared with
 * `isSameRadioGroup`. `firstTarget` / `lastTarget` are where focus lands on
 * wrap: the stop itself, except that an unchecked group at the end lands on its
 * last member in DOM order (where Shift+Tab enters a group with no checked radio).
 *
 * @param {HTMLElement[]} elements - Tabbable elements in DOM order (non-empty)
 * @returns {{first: HTMLElement, last: HTMLElement, firstTarget: HTMLElement, lastTarget: HTMLElement}}
 */
export function getBoundaryStops (elements) {
  const stops = elements.filter((el) => {
    if (!isRadio(el) || !el.name) return true;
    const group = elements.filter(other => isSameRadioGroup(other, el));
    return el === (group.find(other => other.checked) || group[0]);
  });
  const first = stops[0];
  const last = stops[stops.length - 1];
  const lastGroup = elements.filter(other => isSameRadioGroup(other, last));
  return {
    first,
    last,
    firstTarget: first,
    lastTarget: lastGroup.find(other => other.checked) || lastGroup[lastGroup.length - 1],
  };
}

function isRadio (el) {
  return el.matches('input[type="radio"]');
}

function getGroupTabStop (elements, boundary) {
  if (boundary.matches('[type="radio"]:not(:checked)') && boundary.name) {
    return elements.find(el => el.checked && isSameRadioGroup(el, boundary)) || boundary;
  }
  return boundary;
}
