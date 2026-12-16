/**
 * SVG ids are global to the page, so every id defined by an icon or illustration
 * (and every reference to it) is prefixed with the component's `uniqueID`.
 */
const REFERENCE_PATTERN = /(clip-path|fill|stroke|filter|mask)="url\(#([^)]+)\)"/g;
// `id` may follow other attributes, but must sit inside the one opening tag (no `>` crossed).
const ELEMENT_PATTERN = /(<(?:clipPath|linearGradient|radialGradient|filter|mask)(?:\s[^>]*?)?)\sid="([^"]+)"/g;

function makeIdsUnique (content) {
  return content
    .replace(REFERENCE_PATTERN, ':$1="`url(#${uniqueID}$2)`"')
    .replace(ELEMENT_PATTERN, '$1 :id="`${uniqueID}$2`"');
}

module.exports = { makeIdsUnique, REFERENCE_PATTERN, ELEMENT_PATTERN };
