/**
 * @fileoverview Tests for deprecated-props rule.
 */
"use strict";

const assert = require("assert").strict;
const { Linter, RuleTester } = require("eslint");
const parser = require("vue-eslint-parser");
const proxyquire = require("proxyquire").noCallThru().noPreserveCache();

const UMBRELLA = "@dialpad/dialtone";
const STANDALONE = "@dialpad/dialtone-vue";

const deprecated = (name, description, propDescription) => ({
  name,
  description: propDescription,
  tags: { deprecated: [{ title: "deprecated", description }] },
});
const component = (displayName, ...props) => ({ displayName, props });

const CURRENT = [
  component("DtText", deprecated("kind", "Use variant instead"), { name: "variant" }, { name: "size" }),
  component("DtLink", deprecated("kind", "Use tone")),
  component("DtAvatar", deprecated("clickable", "Use interactive instead.")),
  component("DtBreadcrumbs", {
    name: "inverted",
    tags: {
      deprecated: [
        { title: "deprecated", description: "Use v-dt-mode instead.\nPassed through to link." },
        { title: "deprecated", description: "Use v-dt-mode directive instead." },
      ],
    },
  }),
  component("DtResizable", deprecated("strategy", "Has no effect and will be removed.\nPanels keep\ntheir size.")),
  component("DtRootLayout",
    deprecated("headerHeight", true, "Set the height of the inner element instead."),
    deprecated("sidebarWidth", true, "The width of the sidebar."),
    { name: "footerHeight", tags: { deprecated: true } }),
  component("DtTooltip", deprecated("inverted", "Use contentMode=\"invert\"")),
  component("DtFuture", deprecated("modelValue", "Use value"), deprecated("open", "Use show")),
  // Some generated records name the model prop after the directive.
  component("DtCheckbox", deprecated("v-model", "Use checked")),
];

// A release from before any of these were deprecated.
const OLDER = [component("DtText", { name: "kind" }), component("DtLink", { name: "kind" })];

function ruleFor (packages) {
  return proxyquire("../../../lib/rules/deprecated-props", {
    "../util/consumer-component-data": { declaredPackages: () => new Map(packages), "@noCallThru": false },
  });
}

const languageOptions = { parser, parserOptions: { ecmaVersion: "latest", sourceType: "module" } };
const ruleTester = new RuleTester({ languageOptions });

const template = markup => `<template>${markup}</template>`;
const setup = (script, markup) => `<script setup>${script}</script>${template(markup)}`;
const options = (script, markup) => `<script>${script}</script>${template(markup)}`;
const imported = "import { DtText } from \"@dialpad/dialtone/vue3\";";

const error = (written, name, advice) => ({
  message: `'${written}' on ${name} is deprecated. ${advice}`,
});
const kind = (written = "kind") => error(written, "DtText", "Use variant instead.");

ruleTester.run("deprecated-props", ruleFor([[UMBRELLA, CURRENT]]), {
  valid: [
    { code: template("<dt-text variant=\"body-md\">x</dt-text>") },
    { code: template("<dt-button kind=\"muted\" />") },
    // Not Dialtone's.
    { code: template("<my-text kind=\"body\" />") },
    { code: setup("import DtText from \"./Text.vue\";", "<dt-text kind=\"body\" />") },
    { code: options("import Mine from \"./Text.vue\"; export default { components: { DtText: Mine } };", "<dt-text kind=\"x\" />") },
    // Vue renders the native element or built-in, not the alias.
    { code: setup("import { DtText as button } from \"@dialpad/dialtone/vue3\";", "<button kind=\"x\" />") },
    { code: setup("import { DtText as Transition } from \"@dialpad/dialtone/vue3\";", "<Transition kind=\"x\" />") },
    // Two bindings could be the tag; Vue picks the local one.
    {
      code: setup("import { DtText as dtText } from \"@dialpad/dialtone/vue3\"; import DtText from \"./Text.vue\";",
        "<dt-text kind=\"x\" />"),
    },
    // The component's own name wins over its registrations.
    {
      code: options(`${imported} export default { name: "MarketingText", components: { MarketingText: DtText } };`,
        "<MarketingText kind=\"x\" />"),
    },
    { code: template("<dt-text kind=\"x\" />"), filename: "DtText.vue" },
    // Not the prop.
    { code: template("<dt-text Kind=\"x\" data-kind=\"x\" />") },
    { code: template("<dt-text v-bind=\"attrs\" :[key]=\"x\" />") },
    { code: template("<dt-text :kind.prop=\"x\" /><dt-text .kind=\"x\" /><dt-text :kind.attr=\"x\" />") },
    // `v-BIND` is a custom directive to Vue.
    { code: template("<dt-text v-BIND:kind=\"x\" />") },
    { code: template("<div v-pre><dt-text kind=\"x\" /></div>") },
    { code: template("<component :is=\"tag\" kind=\"x\" />") },
    { code: template("<dt-text is=\"vue:MyText\" kind=\"x\" />") },
    // The tag may be a component the file can't show: a prop, an unread or external script,
    // a registration behind a TypeScript wrapper or an empty setup block.
    { code: setup("defineProps({ DtText: Object })", "<DtText kind=\"x\" />") },
    { code: setup("defineProps([\"dtText\"])", "<dt-text kind=\"x\" />") },
    { code: "<script src=\"./options.js\"></script>" + template("<dt-text kind=\"x\" />") },
    {
      code: options(`${imported} import Mine from "./Text.vue"; export default { components: { DtText: Mine } };`, "")
        .replace("<template></template>", "<script setup></script>" + template("<dt-text kind=\"x\" />")),
    },
    { code: setup("import { DtText as BaseTransition } from \"@dialpad/dialtone/vue3\";", "<BaseTransition kind=\"x\" />") },
    { code: setup("import { DtText as param } from \"@dialpad/dialtone/vue3\";", "<param kind=\"x\" />") },
    { code: setup("import { DtText as mrow } from \"@dialpad/dialtone/vue3\";", "<mrow kind=\"x\" />") },
    // The script names the tag, so it may be something else.
    { code: setup("defineProps({ [\"dtText\"]: Object })", "<dt-text kind=\"x\" />") },
    { code: setup("defineModel(\"dtText\")", "<dt-text kind=\"x\" />") },
    {
      code: options("import Mine from \"./Text.vue\"; " +
        "const defineComponent = o => ({ ...o, components: { DtText: Mine } }); export default defineComponent({});",
      "<DtText kind=\"x\" />"),
    },
    { code: options("import Mine from \"./Text.vue\"; export default { components: { __proto__: { DtText: Mine } } };", "<DtText kind=\"x\" />") },
    // `Component` is Vue's dynamic component too.
    {
      code: setup("import { DtText as Component } from \"@dialpad/dialtone/vue3\"; import Mine from \"./Mine.vue\";",
        "<Component :is=\"Mine\" kind=\"body\" />"),
    },
    {
      code: `<script>${imported} export default { components: { Heading: DtText } };</script>` +
        setup("defineProps({ Heading: Object })", "<Heading kind=\"x\" />"),
    },
    {
      code: "<script>import { DtText as Text } from \"@dialpad/dialtone/vue3\"; export default { components: { DtText: Text } };</script>" +
        setup("defineProps({ DtText: Object })", "<dt-text kind=\"x\" />"),
    },
    { code: options(`${imported} module.exports = { components: { DtText: Mine } };`, "<dt-text kind=\"x\" />") },
    { code: setup("defineModel(`dtText`)", "<dt-text kind=\"x\" />") },
    // Computed access can name anything, unlike `a.dtText`.
    { code: options("window.registry[dtText] = Mine;", "<dt-text kind=\"x\" />") },
    // A prop of the same name, even one typed by the Dialtone import.
    { code: options(`${imported} export default { props: { DtText } };`, "<DtText kind=\"x\" />") },
    { code: setup("import Mine from \"./Mine.vue\"; defineOptions({ components: { DtText: Mine } });", "<dt-text kind=\"x\" />") },
    { code: setup("defineOptions({ ...shared });", "<dt-text kind=\"x\" />") },
  ],
  invalid: [
    // A readable defineOptions() doesn't hide anything it doesn't name.
    { code: setup("defineOptions({ name: \"Inbox\" })", "<dt-text kind=\"x\" />"), errors: [kind()] },
    { code: setup("defineOptions({ inheritAttrs: false })", "<dt-text kind=\"x\" />"), errors: [kind()] },
    { code: setup("import Mine from \"./Mine.vue\"; defineOptions({ components: { Mine } })", "<dt-text kind=\"x\" />"), errors: [kind()] },
    // Neither a use of the Dialtone import nor a member name puts anything else behind a tag.
    {
      code: options(`${imported} export default { components: { DtText }, computed: { tag () { return DtText; } } };`,
        "<dt-text kind=\"x\" />"),
      errors: [kind()],
    },
    {
      code: options(`${imported} export default { components: { DtText }, mounted () { this.$refs.dtText.focus(); } };`,
        "<dt-text kind=\"x\" />"),
      errors: [kind()],
    },
    // The registration that proves a tag doesn't count against it.
    { code: options(`${imported} export default { components: { DtText } };`, "<dt-text kind=\"x\" />"), errors: [kind()] },
    // Comments don't bind anything, and don't name a tag.
    { code: setup("// DtText is registered globally.", "<dt-text kind=\"x\" />"), errors: [kind()] },
    { code: options("/* <dt-text> comes from the app. */", "<DtText kind=\"x\" />"), errors: [kind()] },
    { code: template("<dt-text kind=\"body\">x</dt-text>"), errors: [{ ...kind(), line: 1, column: 20 }] },
    { code: template("<DtText kind=\"body\">x</DtText>"), errors: [kind()] },
    { code: template("<dt-text :kind=\"k\">x</dt-text>"), errors: [kind()] },
    { code: template("<DtText v-bind:kind=\"k\" />"), errors: [kind()] },
    { code: template("<DtText :kind />"), errors: [kind()] },
    { code: template("<DtText :kind.Prop=\"k\" />"), errors: [kind()] },
    { code: template("<DtText v-model:kind.prop=\"k\" />"), errors: [kind()] },
    { code: template("<dt-checkbox v-model=\"x\" />"), errors: [error("v-model", "DtCheckbox", "Use checked.")] },
    { code: template("<dt-checkbox :model-value=\"x\" />"), errors: [error("model-value", "DtCheckbox", "Use checked.")] },
    {
      code: options("import * as D from \"@dialpad/dialtone/vue3\"; export default { components: { Heading: D.DtText } };",
        "<heading kind=\"x\" />"),
      errors: [kind()],
    },
    { code: setup("defineProps({ title: String })", "<dt-text kind=\"x\" />"), errors: [kind()] },
    { code: template("<DtText v-model:kind=\"k\" />"), errors: [kind()] },
    { code: template("<DtText is=\"span\" :is=\"tag\" kind=\"body\" />"), errors: [kind()] },
    { code: setup(imported, "<DtText kind=\"x\" />"), errors: [kind()] },
    { code: setup("import { DtText as Copy } from \"@dialpad/dialtone/vue\";", "<copy kind=\"x\" />"), errors: [kind()] },
    { code: setup("import * as D from \"@dialpad/dialtone/vue3\";", "<D.DtText kind=\"x\" />"), errors: [kind()] },
    { code: options(`${imported} export default { components: { Heading: DtText } };`, "<heading kind=\"x\" />"), errors: [kind()] },
    // An explicit own name only hides its own tag.
    { code: options(`${imported} export default { name: "Other", components: { DtText } };`, "<dt-text kind=\"x\" />"), errors: [kind()] },
    { code: template("<div><template v-if=\"a\"><dt-text kind=\"x\" /></template></div>"), errors: [kind()] },
    {
      code: template("<dt-avatar clickable /><dt-link kind=\"muted\" />"),
      errors: [
        error("clickable", "DtAvatar", "Use interactive instead."),
        error("kind", "DtLink", "Use tone."),
      ],
    },
    // Advice: run-on and wrapped text, `true` with and without advice in the prop description, quotes.
    { code: template("<dt-breadcrumbs inverted />"), errors: [error("inverted", "DtBreadcrumbs", "Use v-dt-mode instead.")] },
    { code: template("<dt-resizable strategy=\"a\" />"), errors: [error("strategy", "DtResizable", "Has no effect and will be removed.")] },
    { code: template("<dt-tooltip inverted />"), errors: [error("inverted", "DtTooltip", "Use contentMode=\"invert\".")] },
    {
      code: template("<dt-root-layout header-height=\"1\" :sidebarWidth=\"w\" footer-height=\"1\" />"),
      errors: [
        error("header-height", "DtRootLayout", "Set the height of the inner element instead."),
        error("sidebarWidth", "DtRootLayout", "See the DtRootLayout documentation for migration guidance."),
        error("footer-height", "DtRootLayout", "See the DtRootLayout documentation for migration guidance."),
      ],
    },
    { code: template("<dt-future v-model=\"x\" />"), errors: [error("v-model", "DtFuture", "Use value.")] },
    { code: template("<dt-future v-model:open=\"x\" />"), errors: [error("open", "DtFuture", "Use show.")] },
  ],
});

ruleTester.run("deprecated-props (older release)", ruleFor([[UMBRELLA, OLDER]]), {
  valid: [{ code: template("<dt-text kind=\"body\" /><dt-link kind=\"muted\" />") }],
  invalid: [],
});

ruleTester.run("deprecated-props (two declared packages)", ruleFor([[UMBRELLA, CURRENT], [STANDALONE, OLDER]]), {
  // A global registration could come from either.
  valid: [{ code: template("<dt-text kind=\"body\" />") }],
  invalid: [{ code: setup(imported, "<DtText kind=\"x\" />"), errors: [kind()] }],
});

ruleTester.run("deprecated-props (unloadable metadata)", ruleFor([[UMBRELLA, CURRENT], [STANDALONE, null]]), {
  valid: [{ code: template("<dt-text kind=\"body\" />") }],
  invalid: [{ code: setup(imported, "<DtText kind=\"x\" />"), errors: [kind()] }],
});

ruleTester.run("deprecated-props (malformed records)", ruleFor([[UMBRELLA, [
  null,
  { displayName: "DtLink" },
  { displayName: "DtAvatar", props: [null, {}, { name: "clickable", tags: null }] },
  { displayName: "DtText", props: [{ name: "kind", tags: { deprecated: [null] } }] },
]]]), {
  valid: [{ code: template("<dt-link kind=\"x\" /><dt-avatar clickable />") }],
  invalid: [{
    code: template("<dt-text kind=\"x\" />"),
    errors: [error("kind", "DtText", "See the DtText documentation for migration guidance.")],
  }],
});

const typescript = {
  // The workspace root declares the TypeScript parser.
  // eslint-disable-next-line n/no-extraneous-require
  parserOptions: { ecmaVersion: "latest", sourceType: "module", parser: require("@typescript-eslint/parser") },
};
const typed = script => `<script setup lang="ts">${script}</script>${template("<dt-text kind=\"x\" />")}`;

ruleTester.run("deprecated-props (TypeScript)", ruleFor([[UMBRELLA, CURRENT]]), {
  valid: [
    { code: typed("defineOptions({ ...shared }) as void"), languageOptions: typescript },
    // Keys inside a type name props.
    { code: typed("interface Props { DtText: object } defineProps<Props>()"), languageOptions: typescript },
    { code: typed("defineProps<{ dtText: object }>()"), languageOptions: typescript },
    { code: typed("defineProps<{ 'dtText': object }>()"), languageOptions: typescript },
  ],
  invalid: [
    { code: typed("defineProps<{ title: string }>()"), languageOptions: typescript, errors: [kind()] },
    // Type names, and references to them as types, aren't components.
    { code: typed(`${imported} type dtText = string;`), languageOptions: typescript, errors: [kind()] },
    { code: typed("type DtText = string; const a: DtText = \"\";"), languageOptions: typescript, errors: [kind()] },
    { code: typed("interface DtText { a: string } interface B extends DtText {}"), languageOptions: typescript, errors: [kind()] },
    { code: typed("import type { DtText } from \"./types\";"), languageOptions: typescript, errors: [kind()] },
    { code: typed("const a: InstanceType<typeof DtText.props> = b;"), languageOptions: typescript, errors: [kind()] },
  ],
});

describe("deprecated-props with a parser that reads no script", () => {
  it("skips a tag the unread script could have bound", () => {
    const code = "<script setup>import DtText from \"./Mine.vue\";</script>" + template("<dt-text kind=\"x\" />");
    const messages = new Linter().verify(code, [{
      files: ["**/*.vue"],
      languageOptions: { parser, parserOptions: { parser: false } },
      plugins: { dialtone: { rules: { "deprecated-props": ruleFor([[UMBRELLA, CURRENT]]) } } },
      rules: { "dialtone/deprecated-props": "warn" },
    }], "a.vue");
    assert.deepEqual(messages, []);
  });
});

describe("deprecated-props with the rules that cover the same attribute", () => {
  const stub = {
    "../util/consumer-component-data": {
      declaredPackages: () => new Map([[UMBRELLA, [
        component("DtTab", deprecated("label", "Use ariaLabel."), { name: "ariaLabel" }),
        component("DtItemLayout", deprecated("leftClass", "Use startClass"), deprecated("rightClass", "Use endClass")),
        component("DtButton", deprecated("iconPosition", "Use the icon slots instead.")),
        component("DtRootLayout", deprecated("sidebarPosition", "Use something else")),
      ]]]),
      "@noCallThru": false,
    },
  };
  const load = name => proxyquire(`../../../lib/rules/${name}`, name === "deprecated-physical-naming" ? {} : stub);
  const names = ["deprecated-accessible-name-props", "deprecated-physical-naming", "deprecated-props"];
  const plugin = { rules: Object.fromEntries(names.map(name => [name, load(name)])) };

  const config = enabled => [{
    files: ["**/*.vue"],
    languageOptions,
    plugins: { dialtone: plugin },
    rules: Object.fromEntries(enabled.map(name => [`dialtone/${name}`, "warn"])),
  }];
  const ids = (messages) => messages.map(m => `${m.column}:${m.ruleId.split("/")[1]}`);
  const source = template("<dt-tab label=\"a\" /><dt-item-layout left-class=\"b\" leftClass=\"c\" />" +
    "<dt-button icon-position=\"left\" /><dt-item-layout :right-class=\"d\" />");
  const verify = (enabled, code = source) => new Linter().verify(code, config(enabled), "a.vue");
  const covering = names.slice(0, 2);

  // What the two older rules report today, which must not move while deprecated-props is off.
  const TODAY = [
    "19:deprecated-accessible-name-props:'label' on DtTab is deprecated and is removed in the next major version. " +
      "Use 'aria-label' (ariaLabel) instead. See: https://dialtone.dialpad.com/guides/migration/accessible-name-props/",
    "47:deprecated-physical-naming:left-class on <dt-item-layout> is deprecated. Use start-class instead.",
    "89:deprecated-physical-naming:icon-position=\"left\" on <dt-button> is deprecated. Use icon-position=\"start\" instead.",
    "128:deprecated-physical-naming:right-class on <dt-item-layout> is deprecated. Use end-class instead.",
  ];
  const full = messages => messages.map(m => `${m.column}:${m.ruleId.split("/")[1]}:${m.message}`);

  it("leaves the covering rules' reports as they are while deprecated-props is off", () => {
    assert.deepEqual(full(verify(covering)), TODAY);
  });

  it("leaves them alone after a pass with deprecated-props on the same SourceCode", () => {
    const linter = new Linter();
    linter.verify(source, config(names), "a.vue");
    assert.deepEqual(full(linter.verify(linter.getSourceCode(), config(covering), "a.vue")), TODAY);
  });

  it("reports each attribute once, in either rule order", () => {
    for (const enabled of [names, [...names].reverse()]) {
      assert.deepEqual(ids(verify(enabled)), [
        "19:deprecated-accessible-name-props",
        "47:deprecated-physical-naming",
        // The physical rule reads kebab-case only.
        "62:deprecated-props",
        "89:deprecated-physical-naming",
        "128:deprecated-physical-naming",
      ]);
    }
  });

  it("leaves every other value report to the physical rule", () => {
    assert.deepEqual(ids(verify(names, template("<dt-root-layout sidebar-position=\"left\" />"))),
      ["27:deprecated-physical-naming"]);
  });

  it("reports everything itself when the covering rules are off", () => {
    assert.equal(verify(["deprecated-props"]).length, 5);
  });

  it("forgets the previous pass when the same SourceCode is linted again", () => {
    const linter = new Linter();
    linter.verify(source, config(names), "a.vue");
    assert.equal(linter.verify(linter.getSourceCode(), config(["deprecated-props"]), "a.vue").length, 5);
  });
});
