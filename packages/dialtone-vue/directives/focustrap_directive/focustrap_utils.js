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
 * Whether Tab skips an element and everything in it.
 *
 * @param {Element} el
 * @returns {boolean}
 */
function isSubtreeSkippedByTab (el) {
  if (el.hasAttribute('inert') || window.getComputedStyle(el).display === 'none') return true;
  // On a shadow host or a slot, a negative tabindex also applies to the controls inside.
  return (!!el.shadowRoot || el.localName === 'slot') && Number(el.getAttribute('tabindex')) < 0;
}

/**
 * Whether an element is only a wrapper around the controls in its shadow root, and never has focus itself.
 *
 * @param {Element} el
 * @returns {boolean}
 */
function isShadowHostWithoutFocus (el) {
  return !!el.shadowRoot && (!el.hasAttribute('tabindex') || el.shadowRoot.delegatesFocus);
}

/**
 * The children of an element as rendered: a shadow root replaces the children of its host, and the content
 * assigned to a slot, even if it is only text, replaces the fallback of the slot.
 *
 * @param {Element} el
 * @returns {Element[]}
 */
function getRenderedChildren (el) {
  if (el.localName === 'slot' && el.assignedNodes?.().length) return el.assignedElements();
  return [...(el.shadowRoot ?? el).children];
}

/**
 * Lists the elements inside an element that Tab can go through, in order, including those in the shadow roots
 * of web components.
 *
 * @param {Element} el
 * @returns {Element[]}
 */
function getDescendantsAcrossShadowRoots (el) {
  return getRenderedChildren(el)
    .filter(child => !isSubtreeSkippedByTab(child))
    .flatMap(child => [
      ...(isShadowHostWithoutFocus(child) ? [] : [child]),
      ...getDescendantsAcrossShadowRoots(child),
    ]);
}

/**
 * Returns all tabbable elements within a container, filtered by visibility and state.
 *
 * "Tabbable" means the element is focusable AND reachable via sequential Tab navigation
 * (excludes tabindex="-1"). Elements hidden via display:none or visibility:hidden are excluded.
 *
 * @param {HTMLElement} container - DOM element to search within
 * @param {object} [options]
 * @param {boolean} [options.includeNegativeTabIndex=false] - Include tabindex="-1" elements
 * @param {boolean} [options.includeShadowRoots=false] - Include elements in the shadow roots of web components
 * @returns {HTMLElement[]}
 */
export function getTabbableElements (container, { includeNegativeTabIndex = false, includeShadowRoots = false } = {}) {
  if (!container) return [];
  const candidates = includeShadowRoots
    ? getDescendantsAcrossShadowRoots(container).filter(el => el.matches(FOCUSABLE_ELEMENTS))
    : [...container.querySelectorAll(FOCUSABLE_ELEMENTS)];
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
  const first = elements[0];
  if (first.matches('[type="radio"]:not(:checked)') && first.name) {
    return elements.find(el => el.checked && el.name === first.name) || first;
  }
  return first;
}
