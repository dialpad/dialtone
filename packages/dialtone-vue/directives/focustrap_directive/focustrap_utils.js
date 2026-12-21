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
 * (excludes tabindex="-1"). Elements hidden via display:none or visibility:hidden are excluded,
 * as are elements focus can't reach: those inside an [inert] subtree (or inert themselves) and
 * those with an ancestor whose computed display is none (display isn't inherited, so the
 * element's own style doesn't show it).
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
      el.matches(attrs) &&
      !el.closest('[inert]') &&
      !hasDisplayNoneAncestor(el);
  });
}

/**
 * Whether an ancestor of `el` has a computed display of none.
 *
 * @param {HTMLElement} el
 * @returns {boolean}
 */
function hasDisplayNoneAncestor (el) {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (window.getComputedStyle(node).getPropertyValue('display') === 'none') return true;
  }
  return false;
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
 * Whether `a` and `b` are the same element (radio or not), or both radios in
 * the same group, following the browser's rule: same non-empty name, same form
 * owner. An unnamed radio is its own group.
 *
 * @param {HTMLElement|null} a
 * @param {HTMLElement|null} b
 * @returns {boolean}
 */
function isSameRadioGroup (a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (!isRadio(a) || !isRadio(b)) return false;
  return Boolean(a.name) && a.name === b.name && a.form === b.form;
}

/**
 * Returns the element that sequential focus navigation (Tab or Shift+Tab) reaches
 * next among `elements`, walking in DOM order from `active` in `direction`, or
 * `undefined` when no tab stop is left in that direction.
 *
 * Follows the browser's radio group rules (a group is the radios with the same
 * non-empty name and form owner, see `isSameRadioGroup`; an unnamed radio is
 * its own group). An element met on the walk is a tab stop unless it is a named
 * radio and either:
 * - it is in `active`'s own group: Tab leaves a radio group, arrow keys move
 *   within it; or
 * - its group has a checked radio among `elements` and it is not that radio.
 * The members of a group with nothing checked are all stops; the walk stops at
 * the first one it meets.
 *
 * With `active` null the walk starts from the edge of the list (its start going
 * forward, its end going backward) and no group is skipped as "own". That is
 * where focus lands when it re-enters the list from outside, which is how the
 * focus trap wraps: when Tab leaves the page and comes back, focus is no longer
 * on a radio, so no group is the focused one. A trap with one radio group lands
 * on its checked radio, or on its first (forward) or last (backward) member
 * when nothing is checked.
 *
 * `active` need not be one of `elements` (for example the container itself):
 * the walk starts from its position in the document.
 *
 * @param {HTMLElement[]} elements - Tabbable elements in DOM order
 * @param {HTMLElement|null} active - Element to start from, or null to start from the edge
 * @param {'forward'|'backward'} [direction='forward'] - 'forward' for Tab, 'backward' for Shift+Tab
 * @returns {HTMLElement|undefined}
 */
export function getNextTabStop (elements, active, direction = 'forward') {
  const backward = direction === 'backward';
  const ordered = backward ? [...elements].reverse() : elements;
  const ahead = backward ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  const isAhead = el => !active || (el !== active && Boolean(active.compareDocumentPosition(el) & ahead));
  return ordered.find(el => isAhead(el) && isTabStop(elements, el, active));
}

function isTabStop (elements, el, active) {
  if (!isRadio(el) || !el.name) return true;
  if (isSameRadioGroup(el, active)) return false;
  const checked = elements.find(other => other.checked && isSameRadioGroup(other, el));
  return !checked || el === checked;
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
