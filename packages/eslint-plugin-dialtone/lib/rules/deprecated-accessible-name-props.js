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

function declaredProps (components, component) {
  return Array.isArray(components) ? propsByComponent(components).get(component) : undefined;
}

function keyName (property) {
  if (property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  return typeof property.key.value === "string" ? property.key.value : null;
}

// The rule reports a tag only when the script provably makes it Dialtone's
// component. Anything it can't read resolves to "unknown" and is skipped.

function patternNames (pattern, names = []) {
  if (!pattern) return names;
  if (pattern.type === "Identifier") names.push(pattern.name);
  else if (pattern.type === "ObjectPattern") pattern.properties.forEach(p => patternNames(p.value ?? p.argument, names));
  else if (pattern.type === "ArrayPattern") pattern.elements.forEach(e => patternNames(e, names));
  else if (pattern.type === "AssignmentPattern") patternNames(pattern.left, names);
  else if (pattern.type === "RestElement") patternNames(pattern.argument, names);
  return names;
}

// Top-level names both script blocks declare. A binding is `{ packageName, component }`
// for a Dialtone import, `{ packageName, namespace: true }` for a Dialtone
// namespace import, or null for anything else, including a name declared twice
// (Vue's choice between the blocks isn't worth guessing). Type-only imports don't render.
function scriptBindings (program) {
  const bindings = new Map();
  const declare = (name, binding) => bindings.set(name, bindings.has(name) ? null : binding);
  for (const statement of program?.body ?? []) {
    const node = statement.type === "ExportNamedDeclaration" && statement.declaration ? statement.declaration : statement;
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
        declare(specifier.local.name, binding);
      }
    } else if (node.type === "VariableDeclaration") {
      for (const declarator of node.declarations) patternNames(declarator.id).forEach(name => declare(name, null));
    } else if (node.id?.type === "Identifier") {
      // Functions, classes, enums.
      declare(node.id.name, null);
    }
  }
  return bindings;
}

const isCall = (node, name) => node?.type === "CallExpression" && node.callee.type === "Identifier" && node.callee.name === name;

// The Options API `components` registry, readable only from one plain
// `export default {}` or `export default defineComponent({})`: no spread,
// computed or repeated keys, no mixins or extends, a literal `name` that isn't
// one of these components (Vue resolves a component's own name first), and a
// literal `components` object. Anything else, or `defineOptions()` with
// options, makes the registry unknown.
function componentRegistry (program, bindings) {
  const registry = new Map();
  const unknown = { registry, unknown: true };
  let options;
  for (const node of program?.body ?? []) {
    if (node.type === "ExportDefaultDeclaration") {
      if (options) return unknown;
      options = node.declaration;
    } else if (node.type === "ExportNamedDeclaration" &&
      node.specifiers.some(s => (s.exported.name ?? s.exported.value) === "default")) {
      return unknown;
    } else if (node.type === "ExpressionStatement" && isCall(node.expression, "defineOptions") &&
      node.expression.arguments.length) {
      return unknown;
    }
  }
  if (!options) return { registry, unknown: false };
  if (isCall(options, "defineComponent")) options = options.arguments[0];
  if (options?.type !== "ObjectExpression") return unknown;

  const keys = new Set();
  let components;
  for (const property of options.properties) {
    const name = property.type === "Property" ? keyName(property) : null;
    if (!name || keys.has(name) || name === "mixins" || name === "extends") return unknown;
    keys.add(name);
    if (name === "name") {
      const value = property.value.value;
      if (typeof value !== "string" || RENAMES.has(pascalize(value))) return unknown;
    }
    if (name === "components") components = property.value;
  }
  if (!components) return { registry, unknown: false };
  if (components.type !== "ObjectExpression") return unknown;
  for (const entry of components.properties) {
    const key = entry.type === "Property" ? keyName(entry) : null;
    if (!key || registry.has(key)) return unknown;
    registry.set(key, entry.value.type === "Identifier" ? bindings.get(entry.value.name) ?? null : null);
  }
  return { registry, unknown: false };
}

// Whether the SFC has a <script setup> block, or null when the parser doesn't
// expose the blocks.
function hasScriptSetup (parserServices) {
  const fragment = parserServices.getDocumentFragment?.();
  if (!fragment) return null;
  return fragment.children.some(node => node.type === "VElement" && node.name === "script" &&
    node.startTag?.attributes.some(a => !a.directive && a.key.name === "setup"));
}

// `is` makes Vue render something other than the written tag.
function hasIsAttribute (element) {
  return element.startTag.attributes.some(a => a.directive
    ? a.key.name.name === "bind" && a.key.argument?.type === "VIdentifier" && a.key.argument.name === "is"
    : a.key.name === "is");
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
      removedProp: "'{{written}}' on {{component}} was removed in a major version. " +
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
      if (scope === undefined) {
        const setup = hasScriptSetup(sourceCode.parserServices);
        const bindings = scriptBindings(sourceCode.ast);
        // With <script setup>, both blocks' top-level names reach the template.
        scope = setup === null ? null : {
          templateBindings: setup ? bindings : new Map(),
          ...componentRegistry(sourceCode.ast, bindings),
        };
      }
      if (!scope) return null;
      const dot = rawName.indexOf(".");
      if (dot > 0) {
        const namespace = lookup(scope.templateBindings, rawName.slice(0, dot)).value;
        return namespace?.namespace
          ? { component: rawName.slice(dot + 1), packageName: namespace.packageName }
          : null;
      }
      const bound = lookup(scope.templateBindings, rawName);
      if (bound.found) return bound.value?.namespace ? null : bound.value;
      if (scope.unknown) return null;
      const registered = lookup(scope.registry, rawName);
      if (registered.found) return registered.value?.namespace ? null : registered.value;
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
