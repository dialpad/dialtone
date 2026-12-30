/**
 * @fileoverview Reports every prop the installed Dialtone metadata marks as deprecated.
 */
"use strict";

const { basename } = require("path");
const { declaredPackages } = require("../util/consumer-component-data");
const {
  camelize, createResolver, hasUnreadScript, lookup, nameForms, pascalize,
} = require("../util/component-resolution");
const { openRecord, closeRecord } = require("../util/reported-attributes");
const { isUnderVPre } = require("../util/vue-attribute-helpers");

const RULE_NAME = "deprecated-props";

// Vue renders these itself, whatever a binding of the same name holds.
const BUILT_INS = new Set([
  "component", "Component", "slot", "template", "Transition", "transition", "TransitionGroup", "transition-group",
  "KeepAlive", "keep-alive", "Teleport", "teleport", "Suspense", "suspense", "BaseTransition", "base-transition",
]);
// Vue's HTML, SVG and MathML element names (@vue/shared), which it renders natively.
const NATIVE_TAGS = new Set((
  "html,body,base,head,link,meta,style,title,address,article,aside,footer,header,hgroup,h1,h2,h3,h4,h5,h6," +
  "nav,section,div,dd,dl,dt,figcaption,figure,picture,hr,img,li,main,ol,p,pre,ul,a,b,abbr,bdi,bdo,br,cite," +
  "code,data,dfn,em,i,kbd,mark,q,rp,rt,ruby,s,samp,small,span,strong,sub,sup,time,u,var,wbr,area,audio,map," +
  "track,video,embed,object,param,source,canvas,script,noscript,del,ins,caption,col,colgroup,table,thead," +
  "tbody,td,th,tr,button,datalist,fieldset,form,input,label,legend,meter,optgroup,option,output,progress," +
  "select,textarea,details,dialog,menu,summary,template,blockquote,iframe,tfoot,svg,animate,animateMotion," +
  "animateTransform,circle,clipPath,color-profile,defs,desc,discard,ellipse,feBlend,feColorMatrix," +
  "feComponentTransfer,feComposite,feConvolveMatrix,feDiffuseLighting,feDisplacementMap,feDistantLight," +
  "feDropShadow,feFlood,feFuncA,feFuncB,feFuncG,feFuncR,feGaussianBlur,feImage,feMerge,feMergeNode," +
  "feMorphology,feOffset,fePointLight,feSpecularLighting,feSpotLight,feTile,feTurbulence,filter," +
  "foreignObject,g,hatch,hatchpath,image,line,linearGradient,marker,mask,mesh,meshgradient,meshpatch,meshrow," +
  "metadata,mpath,path,pattern,polygon,polyline,radialGradient,rect,set,solidcolor,stop,switch,symbol,text," +
  "textPath,tspan,unknown,use,view,annotation,annotation-xml,maction,maligngroup,malignmark,math,menclose," +
  "merror,mfenced,mfrac,mfraction,mglyph,mi,mlabeledtr,mlongdiv,mmultiscripts,mn,mo,mover,mpadded,mphantom," +
  "mprescripts,mroot,mrow,ms,mscarries,mscarry,msgroup,msline,mspace,msqrt,msrow,mstack,mstyle,msub,msubsup," +
  "msup,mtable,mtd,mtext,mtr,munder,munderover,none,semantics"
).split(","));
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
      // Some records name the model prop after the directive.
      .map(prop => [prop.name === "v-model" ? "modelValue" : prop.name, prop]));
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
    // `.prop` and `.attr` target the DOM; on `v-model` they are only modifiers.
    if (name.name === "bind" && (name.rawName === "." || modifiers.some(m => m.rawName === "attr" || m.rawName === "prop"))) {
      return null;
    }
    written = argument.rawName;
  }
  return { written, name: camelize(written) };
}

// The name a `type` or `interface` declares, a type-only import, or a name a type refers to,
// `typeof` included. None of them can stand behind a tag.
function isTypeName (node) {
  const { parent } = node;
  switch (parent.type) {
    case "TSTypeQuery": return parent.exprName === node;
    case "TSQualifiedName": return parent.left === node && isTypeName(parent);
    case "TSTypeAliasDeclaration":
    case "TSInterfaceDeclaration": return parent.id === node;
    case "TSTypeReference": return parent.typeName === node;
    case "TSInterfaceHeritage":
    case "TSExpressionWithTypeArguments":
    case "TSClassImplements": return parent.expression === node;
    case "ImportSpecifier":
    case "ImportDefaultSpecifier": return parent.importKind === "type" || parent.parent.importKind === "type";
    default: return false;
  }
}

// The `b` of `a.b`: it names a member, not anything a tag can resolve to.
const isMemberName = node =>
  node.parent.type === "MemberExpression" && node.parent.property === node && !node.parent.computed;

const isWithin = ({ range }, outer) => range[0] >= outer.range[0] && range[1] <= outer.range[1];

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
    fixable: null,
    schema: [],
    messages: {
      deprecatedProp: "'{{written}}' on {{component}} is deprecated. {{advice}}",
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    if (!sourceCode.parserServices?.defineTemplateBodyVisitor) return {};

    const resolveComponent = createResolver(sourceCode, { followCompiler: true });
    const ownFile = pascalize(basename(context.filename ?? context.getFilename(), ".vue"));
    const found = new Map();
    // Every name the script's code holds, as an identifier, key or string.
    const named = [];
    let mentions;
    let unread;
    let metadata;

    // Each declared package's deprecated props, and every name among them.
    function loadMetadata () {
      const indexed = new Map([...declaredPackages(context, RULE_NAME)].map(([name, components]) =>
        [name, components && deprecatedByComponent(components)]));
      const props = new Set([...indexed.values()].flatMap(index => [...index?.props ?? []]));
      return { indexed, props };
    }

    // The names the script could be putting something else behind: all it holds, apart from the
    // Dialtone imports and registrations and the places that only use those imports.
    function scriptMentions (proofs) {
      const getVariables = node => sourceCode.getDeclaredVariables?.(node) ?? context.getDeclaredVariables(node);
      const uses = new Set(proofs
        .filter(proof => proof.type === "ImportDeclaration")
        .flatMap(getVariables)
        .flatMap(variable => variable.references.map(reference => reference.identifier)));
      // A shorthand property's key is a node of its own, so it still counts.
      return new Set(named
        .filter(([, node]) => !uses.has(node) && !proofs.some(proof => isWithin(node, proof)))
        .map(([value]) => value));
    }

    // Whether the tag may render something other than the component it resolves to.
    function isAmbiguous (rawName) {
      // Built-ins win over any binding of the same name.
      if (BUILT_INS.has(rawName)) return true;
      const scope = resolveComponent.scope();
      if (!scope) return true;
      const bound = [...new Set(nameForms(rawName))].filter(name => scope.templateBindings.has(name));
      // Two bindings could be this tag, and which one Vue takes depends on how each was declared.
      if (bound.length) return bound.length > 1;
      // Registered or assumed global: anything else the script calls by this name, such as a prop
      // or the component's own name, could be what Vue renders.
      if (!mentions) mentions = scriptMentions(scope.proofs);
      if (nameForms(rawName).some(name => mentions.has(name))) return true;
      if (lookup(scope.registry, rawName).found) return false;
      if (unread === undefined) unread = hasUnreadScript(sourceCode);
      // A component's own file name wins over global registration.
      return unread || pascalize(rawName) === ownFile;
    }

    function deprecatedAttributes (element) {
      if (found.has(element)) return found.get(element);
      const reports = [];
      found.set(element, reports);
      const { rawName, startTag } = element;
      if (!startTag.attributes.length || NATIVE_TAGS.has(rawName)) return reports;

      if (!metadata) metadata = loadMetadata();
      const passed = startTag.attributes
        .map(attribute => ({ attribute, prop: passedProp(attribute) }))
        .filter(({ prop }) => prop && metadata.props.has(prop.name));
      if (!passed.length || isReplaced(element) || isUnderVPre(element) || isAmbiguous(rawName)) return reports;

      const resolved = resolveComponent(rawName);
      if (!resolved) return reports;
      // A global registration could come from any declared package, so every one has to agree.
      const packageNames = resolved.packageName ? [resolved.packageName] : [...metadata.indexed.keys()];
      if (!packageNames.length) return reports;

      for (const { attribute, prop } of passed) {
        const declared = packageNames.map(name => metadata.indexed.get(name)?.components.get(resolved.component)?.get(prop.name));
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

    const reported = openRecord(sourceCode);
    const name = (value, node) => {
      if (typeof value === "string") named.push([value, node]);
    };

    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        deprecatedAttributes(node);
      },
      "VElement:exit" (node) {
        if (node !== sourceCode.ast.templateBody) return;
        // Every rule has seen every element by now.
        for (const report of [...found.values()].flat()) {
          if (!reported.has(report.node)) context.report(report);
        }
        closeRecord(sourceCode);
      },
    }, {
      Identifier (node) {
        if (!isTypeName(node) && !isMemberName(node)) name(node.name, node);
      },
      Literal: node => name(node.value, node),
      TemplateElement: node => name(node.value.cooked, node),
    });
  },
};
