/**
 * @fileoverview Detects the deprecated accessible-name props on Dialtone Vue components.
 */
"use strict";

const { declaredPackages, packageForImport } = require("../util/consumer-component-data");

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

// Vue's camelize, capitalize and hyphenate: props and tag names resolve
// through these, so `aria-labelled-by` is `ariaLabelledBy` but `Label` is not `label`.
const camelize = name => name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const pascalize = name => {
  const camel = camelize(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
};
const hyphenate = name => name.replace(/\B([A-Z])/g, "-$1").toLowerCase();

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

// Top-level names the script declares. A binding is `{ packageName, component }`
// for a Dialtone import, `{ packageName, namespace: true }` for a Dialtone
// namespace import, or null for anything else. Type-only imports don't render.
function scriptBindings (program) {
  const bindings = new Map();
  for (const node of program?.body ?? []) {
    if (node.type === "ImportDeclaration") {
      if (node.importKind === "type") continue;
      const packageName = packageForImport(node.source.value);
      for (const specifier of node.specifiers) {
        if (specifier.importKind === "type") continue;
        let binding = null;
        if (packageName && specifier.type === "ImportNamespaceSpecifier") {
          binding = { packageName, namespace: true };
        } else if (packageName) {
          const component = specifier.type === "ImportSpecifier"
            ? specifier.imported.name ?? specifier.imported.value
            : specifier.local.name;
          binding = { packageName, component };
        }
        bindings.set(specifier.local.name, binding);
      }
    } else if (node.type === "VariableDeclaration") {
      for (const declarator of node.declarations) {
        if (declarator.id.type === "Identifier") bindings.set(declarator.id.name, null);
      }
    } else if ((node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") && node.id) {
      bindings.set(node.id.name, null);
    }
  }
  return bindings;
}

// Options API `components` from `export default`, `defineComponent()` or
// `defineOptions()`. `unknown` means a registration the rule can't read (a
// spread, a variable, mixins or extends) could supply any tag.
function componentRegistry (program, bindings) {
  const registry = new Map();
  let unknown = false;
  const read = (options) => {
    if (options?.type === "CallExpression") options = options.arguments[0];
    if (options?.type !== "ObjectExpression") {
      unknown = true;
      return;
    }
    for (const property of options.properties) {
      const name = property.type === "Property" ? keyName(property) : null;
      if (!name || name === "mixins" || name === "extends") unknown = true;
      if (name !== "components") continue;
      if (property.value.type !== "ObjectExpression") {
        unknown = true;
        continue;
      }
      for (const entry of property.value.properties) {
        const key = entry.type === "Property" ? keyName(entry) : null;
        if (!key) {
          // A spread can replace any registration before it.
          registry.clear();
          unknown = true;
          continue;
        }
        registry.set(key, entry.value.type === "Identifier" ? bindings.get(entry.value.name) ?? null : null);
      }
    }
  };
  for (const node of program?.body ?? []) {
    if (node.type === "ExportDefaultDeclaration") read(node.declaration);
    const call = node.type === "ExpressionStatement" ? node.expression : null;
    if (call?.type === "CallExpression" && call.callee.name === "defineOptions") read(call.arguments[0]);
  }
  return { registry, unknown };
}

function hasScriptSetup (parserServices) {
  const fragment = parserServices.getDocumentFragment?.();
  // Without the SFC blocks, assume <script setup> as the earlier parsers' Vue 3 default.
  if (!fragment) return true;
  return fragment.children.some(node => node.type === "VElement" && node.name === "script" &&
    node.startTag.attributes.some(a => !a.directive && a.key.name === "setup"));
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
  const directive = attribute.key.name.name;
  if (directive !== "bind" && directive !== "model") return null;
  const argument = attribute.key.argument;
  if (argument?.type !== "VIdentifier") return null;
  if (directive === "bind" && attribute.key.modifiers.some(m => m.name === "attr" || m.name === "prop")) return null;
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
    // apart from a local component. Follows Vue's order: <script setup>
    // bindings, then the `components` option, then global registration.
    function resolveComponent (rawName) {
      if (!scope) {
        const bindings = scriptBindings(sourceCode.ast);
        scope = {
          setupBindings: hasScriptSetup(sourceCode.parserServices) ? bindings : new Map(),
          ...componentRegistry(sourceCode.ast, bindings),
        };
      }
      const dot = rawName.indexOf(".");
      if (dot > 0) {
        const namespace = scope.setupBindings.get(rawName.slice(0, dot));
        return namespace?.namespace
          ? { component: rawName.slice(dot + 1), packageName: namespace.packageName }
          : null;
      }
      for (const map of [scope.setupBindings, scope.registry]) {
        const bound = lookup(map, rawName);
        if (bound.found) return bound.value?.namespace ? null : bound.value;
      }
      if (scope.unknown) return null;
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
