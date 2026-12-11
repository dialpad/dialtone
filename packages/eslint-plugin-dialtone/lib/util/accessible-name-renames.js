/**
 * @fileoverview Deprecated accessible-name props on Dialtone Vue components, and their replacements.
 * Mirrors the `@deprecated` aliases in packages/dialtone-vue/components; scripts/tests/vue-accessible-name-props.test.mjs
 * checks that the two agree.
 */
"use strict";

/**
 * Component tag → { deprecated prop (kebab-case): replacement (kebab-case) }.
 */
module.exports = {
  "dt-collapsible": { "aria-labelled-by": "aria-labelledby" },
  "dt-segmented-control-item": { label: "aria-label" },
  "dt-tab": { label: "aria-label" },
  "dt-tab-group": { label: "aria-label" },
  "dt-tab-overflow": { label: "aria-label" },
};
