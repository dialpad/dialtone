/**
 * @fileoverview Which component a template tag renders, and which prop an attribute sets.
 */
"use strict";

const { packageForImport } = require("./consumer-component-data");

// Vue's camelize, capitalize and hyphenate: props and tag names resolve
// through these, so `aria-labelled-by` is `ariaLabelledBy` but `Label` is not `label`.
const camelize = name => name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const pascalize = name => {
  const camel = camelize(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
};
const hyphenate = name => name.replace(/\B([A-Z])/g, "-$1").toLowerCase();

function keyName (property) {
  if (property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  return typeof property.key.value === "string" ? property.key.value : null;
}

// A rule reports a tag only when the script provably makes it Dialtone's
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

// `Dialtone.DtText` from a Dialtone namespace import.
function namespaceMember (node, bindings) {
  if (node.type !== "MemberExpression" || node.computed || node.object.type !== "Identifier") return null;
  const namespace = bindings.get(node.object.name);
  return namespace?.namespace ? { component: node.property.name, packageName: namespace.packageName } : null;
}

// The Options API `components` registry, readable only from one plain
// `export default {}` or `export default defineComponent({})`: no spread,
// computed or repeated keys, no mixins or extends, a literal `name` the caller
// doesn't reject (Vue resolves a component's own name first), and a
// literal `components` object. Anything else, or `defineOptions()` with
// options, makes the registry unknown.
function componentRegistry (program, bindings, rejectsOwnName, namespaceMembers) {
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
  let ownName;
  for (const property of options.properties) {
    const name = property.type === "Property" ? keyName(property) : null;
    if (!name || keys.has(name) || name === "mixins" || name === "extends") return unknown;
    keys.add(name);
    if (name === "name") {
      const value = property.value.value;
      if (typeof value !== "string" || rejectsOwnName(pascalize(value))) return unknown;
      ownName = value;
    }
    if (name === "components") components = property.value;
  }
  if (!components) return { registry, unknown: false, ownName };
  if (components.type !== "ObjectExpression") return unknown;
  for (const entry of components.properties) {
    const key = entry.type === "Property" ? keyName(entry) : null;
    if (!key || registry.has(key)) return unknown;
    const member = namespaceMembers ? namespaceMember(entry.value, bindings) : null;
    registry.set(key, member ?? (entry.value.type === "Identifier" ? bindings.get(entry.value.name) ?? null : null));
  }
  return { registry, unknown: false, ownName };
}

// Whether the SFC has a <script setup> block, or null when the parser doesn't
// expose the blocks.
function hasScriptSetup (parserServices, skipEmpty) {
  const blocks = scriptBlocks(parserServices);
  return blocks && blocks.some(node => hasAttribute(node, "setup") && !(skipEmpty && isEmpty(node)));
}

function scriptBlocks (parserServices) {
  const fragment = parserServices.getDocumentFragment?.();
  return fragment
    ? fragment.children.filter(node => node.type === "VElement" && node.name === "script")
    : null;
}

const hasAttribute = (node, name) => node.startTag.attributes.some(a => !a.directive && a.key.name === name);
const isEmpty = node => node.children.every(child => child.type === "VText" && !child.value.trim());

const TS_WRAPPERS = new Set([
  "TSAsExpression", "TSInstantiationExpression", "TSNonNullExpression", "TSSatisfiesExpression", "TSTypeAssertion",
]);
const unwrap = node => (TS_WRAPPERS.has(node?.type) ? unwrap(node.expression) : node);

// The prop names a `defineProps` call declares inline. A component passed as a prop can be a tag.
function definedProps (node) {
  let call = unwrap(node);
  if (isCall(call, "withDefaults")) call = unwrap(call.arguments[0]);
  if (!isCall(call, "defineProps")) return [];
  const [declared] = call.arguments;
  if (declared?.type === "ObjectExpression") return declared.properties.map(p => p.type === "Property" && keyName(p));
  if (declared?.type === "ArrayExpression") return declared.elements.map(element => element?.value);
  const type = (call.typeArguments ?? call.typeParameters)?.params[0];
  return (type?.members ?? []).map(member => member.key?.name);
}

// Returns a test for whether a tag could be bound by something `createResolver` can't see: an
// external or unparsed script, a prop, or `defineOptions()` behind a TypeScript wrapper.
function hiddenBindings (sourceCode) {
  const blocks = scriptBlocks(sourceCode.parserServices);
  const { body } = sourceCode.ast;
  const expressions = body.flatMap(node => node.declarations?.map(d => d.init) ?? node.expression ?? []);
  const unreadable = !blocks || blocks.some(node => hasAttribute(node, "src")) ||
    (!body.length && blocks.some(node => !isEmpty(node))) ||
    expressions.some(node => unwrap(node) !== node && isCall(unwrap(node), "defineOptions"));
  const props = new Map(expressions.flatMap(definedProps).filter(Boolean).map(name => [name, true]));
  return rawName => unreadable || lookup(props, rawName).found;
}

// `is` makes Vue render something other than the written tag.
function hasIsAttribute (element) {
  return element.startTag.attributes.some(a => a.directive
    ? a.key.name.name === "bind" && a.key.argument?.type === "VIdentifier" && a.key.argument.name === "is"
    : a.key.name === "is");
}

// Vue looks a tag up as written, camelized, then capitalized.
const nameForms = rawName => [rawName, camelize(rawName), pascalize(rawName)];

function lookup (map, rawName) {
  for (const name of nameForms(rawName)) {
    if (map.has(name)) return { found: true, value: map.get(name) };
  }
  return { found: false };
}

// The component a tag renders and the package it's imported from (none when
// registered globally), or null when it isn't Dialtone's or can't be told
// apart from a local component. Follows Vue's order: <script setup>
// bindings, then the `components` option, then global registration.
// `followCompiler` also reads namespace members in `components`, and ignores an empty
// `<script setup>` as Vue does.
function createResolver (sourceCode, { rejectsOwnName = () => false, followCompiler = false } = {}) {
  let scope;
  // What the script binds and names, or null when the parser hides the blocks.
  function getScope () {
    if (scope === undefined) {
      const setup = hasScriptSetup(sourceCode.parserServices, followCompiler);
      const bindings = scriptBindings(sourceCode.ast);
      // With <script setup>, both blocks' top-level names reach the template.
      scope = setup === null ? null : {
        templateBindings: setup ? bindings : new Map(),
        ...componentRegistry(sourceCode.ast, bindings, rejectsOwnName, followCompiler),
      };
    }
    return scope;
  }
  function resolveComponent (rawName) {
    if (!getScope()) return null;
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
  resolveComponent.scope = getScope;
  return resolveComponent;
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

module.exports = {
  camelize,
  createResolver,
  hasIsAttribute,
  hyphenate,
  hiddenBindings,
  lookup,
  nameForms,
  pascalize,
  writtenPropName,
};
