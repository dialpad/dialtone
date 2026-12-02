'use strict';

/**
 * Walk every Literal/TemplateElement string descendant of an expression node
 * (used for `:class` and `:style` bindings, arrays, objects and template literals).
 * Best-effort — fully dynamic class names (`d-bgc-' + variant`) cannot be
 * matched without runtime knowledge.
 */
function findStringLiterals (n, out) {
  if (!n || typeof n !== 'object') return;
  if (n.type === 'Literal' && typeof n.value === 'string') {
    out.push({ node: n, value: n.value });
  } else if (n.type === 'TemplateElement' && n.value && typeof (n.value.cooked ?? n.value.raw) === 'string') {
    // A quasi with an invalid escape (in a tagged template) has no cooked text; use its raw text.
    out.push({ node: n, value: n.value.cooked ?? n.value.raw });
  }
  for (const key of Object.keys(n)) {
    if (key === 'parent') continue;
    const child = n[key];
    if (child && typeof child === 'object') {
      if (Array.isArray(child)) {
        for (const c of child) findStringLiterals(c, out);
      } else {
        findStringLiterals(child, out);
      }
    }
  }
}

module.exports = { findStringLiterals };
