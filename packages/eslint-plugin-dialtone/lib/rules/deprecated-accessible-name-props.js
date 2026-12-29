/**
 * @fileoverview Detects the deprecated accessible-name props on Dialtone Vue components.
 */
"use strict";

const { declaredPackages } = require("../util/consumer-component-data");
const { camelize, createResolver, hasIsAttribute, hyphenate, writtenPropName } = require("../util/component-resolution");
const { markReported } = require("../util/reported-attributes");
const { isUnderVPre } = require("../util/vue-attribute-helpers");

const RULE_NAME = "deprecated-accessible-name-props";
const MIGRATION_URL = "https://dialtone.dialpad.com/guides/migration/accessible-name-props/";

// Component → deprecated prop → replacement prop. Maps, so inherited object
// keys such as `constructor` never match.
const RENAMES = new Map([
  ["DtSegmentedControlItem", new Map([["label", "ariaLabel"]])],
  ["DtTab", new Map([["label", "ariaLabel"]])],
  ["DtTabGroup", new Map([["label", "ariaLabel"]])],
  ["DtTabOverflow", new Map([["label", "ariaLabel"]])],
  ["DtCollapsible", new Map([["ariaLabelledBy", "ariaLabelledby"]])],
]);
const DEPRECATED_PROPS = new Set([...RENAMES.values()].flatMap(renames => [...renames.keys()]));

const propsCache = new WeakMap();

// displayName → Set of declared prop names, built once per metadata array.
function propsByComponent (components) {
  let map = propsCache.get(components);
  if (map) return map;
  map = new Map();
  for (const component of components) {
    if (typeof component?.displayName !== "string" || !Array.isArray(component.props)) continue;
    map.set(component.displayName, new Set(component.props.map(p => p?.name)));
  }
  propsCache.set(components, map);
  return map;
}

function declaredProps (components, component) {
  return Array.isArray(components) ? propsByComponent(components).get(component) : undefined;
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Detects deprecated accessible-name props that have ARIA-named replacements.",
      recommended: false,
      url: "https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-accessible-name-props.md",
    },
    schema: [],
    messages: {
      deprecatedProp: "'{{written}}' on {{component}} is deprecated and is removed in the next major version. " +
        "Use '{{attribute}}' ({{prop}}) instead. See: " + MIGRATION_URL,
      removedProp: "'{{written}}' on {{component}} was removed in a major version. " +
        "Use '{{attribute}}' ({{prop}}) instead. See: " + MIGRATION_URL,
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    if (!sourceCode.parserServices?.defineTemplateBodyVisitor) return {};

    const resolveComponent = createResolver(sourceCode, { rejectsOwnName: name => RENAMES.has(name) });
    let packages;

    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        const found = [];
        for (const attribute of node.startTag.attributes) {
          const written = writtenPropName(attribute);
          const camel = written && camelize(written);
          if (DEPRECATED_PROPS.has(camel)) found.push({ attribute, written, camel });
        }
        if (!found.length || hasIsAttribute(node) || isUnderVPre(node)) return;

        const resolved = resolveComponent(node.rawName);
        const renames = resolved && RENAMES.get(resolved.component);
        if (!renames) return;

        if (!packages) packages = declaredPackages(context, RULE_NAME);
        // A global registration could come from any declared package, so every
        // one of them has to offer the rename.
        const packageNames = resolved.packageName ? [resolved.packageName] : [...packages.keys()];
        if (!packageNames.length) return;

        for (const { attribute, written, camel } of found) {
          const replacement = renames.get(camel);
          if (!replacement) continue;
          // A release without the new name has nothing to rename to. One that
          // also lacks the old name has removed it.
          const declared = packageNames.map(name => declaredProps(packages.get(name), resolved.component));
          if (!declared.every(props => props?.has(replacement))) continue;
          markReported(sourceCode, attribute);
          context.report({
            node: attribute,
            messageId: declared.some(props => props.has(camel)) ? "deprecatedProp" : "removedProp",
            data: {
              written,
              component: resolved.component,
              attribute: hyphenate(replacement),
              prop: replacement,
            },
          });
        }
      },
    });
  },
};
