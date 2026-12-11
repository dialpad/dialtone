/**
 * @fileoverview Detects the deprecated accessible-name props on Dialtone Vue components.
 */
"use strict";

const { declaredPackages } = require("../util/consumer-component-data");

const RULE_NAME = "deprecated-accessible-name-props";
const MIGRATION_URL = "https://dialtone.dialpad.com/guides/migration/accessible-name-props/";
const UMBRELLA = "@dialpad/dialtone";
const STANDALONE = "@dialpad/dialtone-vue";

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

// Vue's camelize, capitalize and hyphenate: props and tag names resolve
// through these, so `aria-labelled-by` is `ariaLabelledBy` but `Label` is not `label`.
const camelize = name => name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const pascalize = name => {
  const camel = camelize(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
};
const hyphenate = name => name.replace(/\B([A-Z])/g, "-$1").toLowerCase();

// The Vue 3 entry points of each package; the umbrella's vue2 build is not covered.
function dialtonePackage (source) {
  if (/^@dialpad\/dialtone\/vue3?(\/lib\/.+)?$/.test(source)) return UMBRELLA;
  if (/^@dialpad\/dialtone-vue(\/lib\/.+)?$/.test(source)) return STANDALONE;
  return null;
}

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

// Only a release that declares both names has a replacement to point at.
function offersRename (components, component, oldProp, newProp) {
  if (!Array.isArray(components)) return false;
  const props = propsByComponent(components).get(component);
  return Boolean(props?.has(oldProp) && props.has(newProp));
}

function keyName (property) {
  if (property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  return typeof property.key.value === "string" ? property.key.value : null;
}

// What the script makes of each name the template can use. A binding is
// `{ packageName, component }` for a Dialtone import, or null for anything else.
function scriptScope (program) {
  const bindings = new Map();
  for (const node of program?.body ?? []) {
    if (node.type === "ImportDeclaration") {
      const packageName = dialtonePackage(node.source.value);
      for (const specifier of node.specifiers) {
        const imported = specifier.type === "ImportSpecifier"
          ? specifier.imported.name ?? specifier.imported.value
          : specifier.local.name;
        bindings.set(specifier.local.name, packageName && { packageName, component: imported });
      }
    } else if (node.type === "VariableDeclaration") {
      for (const declarator of node.declarations) {
        if (declarator.id.type === "Identifier") bindings.set(declarator.id.name, null);
      }
    } else if ((node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") && node.id) {
      bindings.set(node.id.name, null);
    }
  }

  // Options API `components`, from `export default {}` or `export default defineComponent({})`.
  const registry = new Map();
  let registrySpread = false;
  for (const node of program?.body ?? []) {
    if (node.type !== "ExportDefaultDeclaration") continue;
    let options = node.declaration;
    if (options.type === "CallExpression") options = options.arguments[0];
    if (options?.type !== "ObjectExpression") continue;
    const components = options.properties.find(p => p.type === "Property" && keyName(p) === "components");
    if (components?.value.type !== "ObjectExpression") continue;
    for (const property of components.value.properties) {
      const name = property.type === "Property" && keyName(property);
      if (!name) {
        registrySpread = true;
        continue;
      }
      const value = property.value.type === "Identifier" ? bindings.get(property.value.name) : null;
      registry.set(name, value ?? null);
    }
  }
  return { bindings, registry, registrySpread };
}

// Vue looks a tag up as written, camelized, then capitalized.
function lookup (map, rawName) {
  for (const name of [rawName, camelize(rawName), pascalize(rawName)]) {
    if (map.has(name)) return { found: true, value: map.get(name) };
  }
  return { found: false };
}

function isUnderVPre (element) {
  for (let node = element; node?.type === "VElement"; node = node.parent) {
    if (node.startTag.attributes.some(a => a.directive && a.key.name.name === "pre")) return true;
  }
  return false;
}

// The prop name an attribute sets, as written, or null when it can't be read
// statically (`v-bind="obj"`, `:[key]`) or doesn't set a prop (`.attr`, `.prop`).
function writtenPropName (attribute) {
  if (!attribute.directive) return attribute.key.rawName;
  if (attribute.key.name.name !== "bind") return null;
  const argument = attribute.key.argument;
  if (argument?.type !== "VIdentifier") return null;
  if (attribute.key.modifiers.some(m => m.name === "attr" || m.name === "prop")) return null;
  return argument.rawName;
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
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    if (!sourceCode.parserServices?.defineTemplateBodyVisitor) return {};

    let scope;
    let packages;

    // The component a tag renders and the package it's imported from (none when
    // registered globally), or null when it isn't Dialtone's or can't be told
    // apart from a local component.
    function resolveComponent (rawName) {
      if (!scope) scope = scriptScope(sourceCode.ast);
      const registered = lookup(scope.registry, rawName);
      const bound = registered.found ? registered : lookup(scope.bindings, rawName);
      if (bound.found) return bound.value;
      if (scope.registrySpread) return null;
      return { component: pascalize(rawName), packageName: null };
    }

    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        const found = [];
        for (const attribute of node.startTag.attributes) {
          const written = writtenPropName(attribute);
          const camel = written && camelize(written);
          if (DEPRECATED_PROPS.has(camel)) found.push({ attribute, written, camel });
        }
        if (!found.length || isUnderVPre(node)) return;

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
          const confirmed = packageNames.every(name =>
            offersRename(packages.get(name), resolved.component, camel, replacement)
          );
          if (!confirmed) continue;
          context.report({
            node: attribute,
            messageId: "deprecatedProp",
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
