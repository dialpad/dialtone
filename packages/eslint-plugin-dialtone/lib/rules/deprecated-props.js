/**
 * @fileoverview Reports every prop the installed Dialtone metadata marks as deprecated.
 */
"use strict";

const { basename } = require("path");
const { declaredPackages } = require("../util/consumer-component-data");
const {
  camelize, createResolver, lookup, pascalize,
} = require("../util/component-resolution");
const { openRecord, closeRecord } = require("../util/reported-attributes");
const { isUnderVPre } = require("../util/vue-attribute-helpers");

const RULE_NAME = "deprecated-props";

// Vue renders these itself, whatever a binding of the same name holds.
const BUILT_INS = new Set([
  "component", "slot", "template", "Transition", "transition", "TransitionGroup", "transition-group",
  "KeepAlive", "keep-alive", "Teleport", "teleport", "Suspense", "suspense",
]);
// HTML and SVG element names: Vue renders these natively.
const NATIVE_TAGS = new Set((
  "a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite " +
  "code col colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption " +
  "figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label " +
  "legend li link main map mark menu meta meter nav noscript object ol optgroup option output p picture " +
  "pre progress q rp rt ruby s samp script search section select slot small source span strong style " +
  "sub summary sup table tbody td template textarea tfoot th thead time title tr track u ul var video " +
  "wbr svg animate animateMotion animateTransform circle clipPath defs desc ellipse filter " +
  "foreignObject g image line linearGradient marker mask math metadata path pattern polygon polyline " +
  "radialGradient rect set stop switch symbol text textPath tspan use view "
).split(" "));
// Vue reads the raw spelling: `v-BIND` is a custom directive, not a binding.
const PROP_DIRECTIVES = new Set([":", ".", "bind", "model"]);

const indexes = new WeakMap();

// displayName → prop name → the prop, for the deprecated props only, built once per metadata array.
function deprecatedByComponent (components) {
  let index = indexes.get(components);
  if (index) return index;
  index = { components: new Map(), props: new Set() };
  for (const component of components) {
    if (typeof component?.displayName !== "string" || !Array.isArray(component.props)) continue;
    const props = new Map(component.props
      .filter(prop => typeof prop?.name === "string" && prop.tags?.deprecated)
      .map(prop => [prop.name, prop]));
    if (!props.size) continue;
    index.components.set(component.displayName, props);
    for (const name of props.keys()) index.props.add(name);
  }
  indexes.set(components, index);
  return index;
}

const sentence = text => (/[.!?]$/.test(text) ? text : `${text}.`);
// Some descriptions run on into unrelated text on the next line; others are only wrapped.
const firstSentence = text => sentence(text.split(/\.[ \t]*\n/)[0].replace(/\s+/g, " ").trim());

function advice (prop, component) {
  const tags = Array.isArray(prop.tags.deprecated) ? prop.tags.deprecated : [];
  const reason = tags.map(tag => tag?.description).find(text => typeof text === "string" && text.trim());
  if (reason) return firstSentence(reason);
  // A bare `@deprecated` leaves the advice, if any, in the prop's own description.
  if (typeof prop.description === "string" && /\binstead\b/i.test(prop.description)) {
    return firstSentence(prop.description);
  }
  return `See the ${component} documentation for migration guidance.`;
}

// The prop an attribute passes to a component, or null when it passes none that can be read.
function passedProp (attribute) {
  let written = attribute.key.rawName;
  if (attribute.directive) {
    const { name, argument, modifiers } = attribute.key;
    if (!PROP_DIRECTIVES.has(name.rawName)) return null;
    if (name.name === "model" && !argument) return { written: "v-model", name: "modelValue" };
    if (name.name !== "bind" && name.name !== "model") return null;
    if (argument?.type !== "VIdentifier") return null;
    if (modifiers.some(m => m.rawName === "attr" || m.rawName === "prop" || name.rawName === ".")) return null;
    written = argument.rawName;
  }
  return { written, name: camelize(written) };
}

// `is="vue:Other"` swaps the component; any other `is` is just passed along.
const isReplaced = element => element.startTag.attributes.some(a =>
  !a.directive && a.key.name === "is" && a.value?.value.startsWith("vue:"));

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Detects any prop that the installed Dialtone release marks as deprecated.",
      recommended: false,
      url: "https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-props.md",
    },
    schema: [],
    messages: {
      deprecatedProp: "'{{written}}' on {{component}} is deprecated. {{advice}}",
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    if (!sourceCode.parserServices?.defineTemplateBodyVisitor) return {};

    const resolveComponent = createResolver(sourceCode);
    const ownFile = pascalize(basename(context.filename ?? context.getFilename(), ".vue"));
    const found = new Map();
    let packages;

    // Whether the tag may render something other than the component it resolves to.
    function isAmbiguous (rawName) {
      // Native elements and built-ins win over any binding of the same name.
      if (NATIVE_TAGS.has(rawName) || BUILT_INS.has(rawName)) return true;
      const scope = resolveComponent.scope();
      if (!scope) return true;
      const names = new Set([rawName, camelize(rawName), pascalize(rawName)]);
      const bound = [...names].filter(name => scope.templateBindings.has(name));
      // Two bindings could be this tag, and which one Vue takes depends on how each was declared.
      if (bound.length) return bound.length > 1;
      // A component's own name, written or taken from its file, wins over registrations.
      if (scope.ownName && lookup(new Map([[scope.ownName, true]]), rawName).found) return true;
      return !lookup(scope.registry, rawName).found && pascalize(rawName) === ownFile;
    }

    function deprecatedAttributes (element) {
      if (found.has(element)) return found.get(element);
      const reports = [];
      found.set(element, reports);
      const { rawName, startTag } = element;
      if (!startTag.attributes.length || NATIVE_TAGS.has(rawName)) return reports;

      if (!packages) packages = declaredPackages(context, RULE_NAME);
      const indexed = new Map([...packages].map(([name, components]) =>
        [name, components && deprecatedByComponent(components)]));
      const passed = startTag.attributes
        .map(attribute => ({ attribute, prop: passedProp(attribute) }))
        .filter(({ prop }) => prop && [...indexed.values()].some(index => index?.props.has(prop.name)));
      if (!passed.length || isReplaced(element) || isUnderVPre(element) || isAmbiguous(rawName)) return reports;

      const resolved = resolveComponent(rawName);
      if (!resolved) return reports;
      // A global registration could come from any declared package, so every one has to agree.
      const packageNames = resolved.packageName ? [resolved.packageName] : [...indexed.keys()];
      if (!packageNames.length) return reports;

      for (const { attribute, prop } of passed) {
        const declared = packageNames.map(name => indexed.get(name)?.components.get(resolved.component)?.get(prop.name));
        if (!declared.every(Boolean)) continue;
        reports.push({
          node: attribute,
          messageId: "deprecatedProp",
          data: {
            written: prop.written,
            component: resolved.component,
            advice: advice(declared[0], resolved.component),
          },
        });
      }
      return reports;
    }

    // The older rule's advice for a DtButton `icon-position` value is another use of the deprecated
    // prop, so its report gives way to this one.
    const record = openRecord(sourceCode, attribute =>
      deprecatedAttributes(attribute.parent.parent).some(report => report.node === attribute));
    const candidates = [];

    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        candidates.push(...deprecatedAttributes(node));
      },
      "VElement:exit" (node) {
        if (node !== sourceCode.ast.templateBody) return;
        // Every rule has seen every element by now.
        for (const report of candidates) {
          if (!record.reported.has(report.node)) context.report(report);
        }
        closeRecord(sourceCode);
      },
    });
  },
};
