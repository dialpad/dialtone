/**
 * @fileoverview Tests for deprecated-accessible-name-props rule.
 */
"use strict";

const assert = require("assert").strict;
const RuleTester = require("eslint").RuleTester;
// Stub only the metadata loading; consumer package selection has its own
// filesystem suite (deprecated-class-props-consumer.js).
const proxyquire = require("proxyquire").noCallThru().noPreserveCache();

const UMBRELLA = "@dialpad/dialtone";
const STANDALONE = "@dialpad/dialtone-vue";

const renamed = (displayName, ...names) => ({ displayName, props: names.map(name => ({ name })) });

// Metadata from a release that has the new names next to the deprecated ones.
const CURRENT = [
  renamed("DtSegmentedControlItem", "ariaLabel", "label", "labelClass"),
  renamed("DtTab", "ariaLabel", "label", "labelClass"),
  renamed("DtTabGroup", "ariaLabel", "label"),
  renamed("DtTabOverflow", "ariaLabel", "label", "labelClass"),
  renamed("DtCollapsible", "ariaLabel", "ariaLabelledby", "ariaLabelledBy"),
  renamed("DtInput", "label", "showLabel"),
  // Both names, yet label is the visible text: only the five components' renames count.
  renamed("DtCheckbox", "ariaLabel", "label", "value"),
];

// An older release: the old names are the only ones, so there's nothing to rename to yet.
const OLDER = [
  renamed("DtSegmentedControlItem", "label"),
  renamed("DtTab", "label"),
  renamed("DtTabGroup", "label"),
  renamed("DtTabOverflow", "label"),
  renamed("DtCollapsible", "ariaLabel", "ariaLabelledBy"),
];

// The next major: the old names are gone.
const NEXT = [
  renamed("DtTab", "ariaLabel", "labelClass"),
  renamed("DtCollapsible", "ariaLabel", "ariaLabelledby"),
];

function ruleFor (packages) {
  return proxyquire("../../../lib/rules/deprecated-accessible-name-props", {
    "../util/consumer-component-data": { declaredPackages: () => new Map(packages), "@noCallThru": false },
  });
}

const ruleTester = new RuleTester({
  languageOptions: {
    parser: require("vue-eslint-parser"),
    parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  },
});

// A parser that doesn't expose the SFC's blocks.
const withoutDocumentFragment = {
  parseForESLint (code, options) {
    const result = require("vue-eslint-parser").parseForESLint(code, options);
    delete result.services.getDocumentFragment;
    return result;
  },
};

// `<script setup lang="ts">`, for type-only imports.
const typescript = {
  // The workspace root declares the TypeScript parser.
  // eslint-disable-next-line n/no-extraneous-require
  parserOptions: { ecmaVersion: "latest", sourceType: "module", parser: require("@typescript-eslint/parser") },
};

const URL = "https://dialtone.dialpad.com/guides/migration/accessible-name-props/";
const msg = (written, component, attribute, prop) =>
  `'${written}' on ${component} is deprecated and is removed in the next major version. ` +
  `Use '${attribute}' (${prop}) instead. See: ${URL}`;
const label = (component, written = "label") => msg(written, component, "aria-label", "ariaLabel");
const labelledBy = written => msg(written, "DtCollapsible", "aria-labelledby", "ariaLabelledby");
const removed = (written, component, attribute, prop) =>
  `'${written}' on ${component} was removed in a major version. Use '${attribute}' (${prop}) instead. See: ${URL}`;

const template = markup => `<template>${markup}</template>`;
const setup = (script, markup) => `<script setup>${script}</script>${template(markup)}`;

describe("deprecated-accessible-name-props", () => {
  it("reports without offering a fix", () => {
    const rule = ruleFor([]);
    assert.equal(rule.meta.fixable, undefined);
    assert.equal(rule.meta.hasSuggestions, undefined);
  });
});

ruleTester.run("deprecated-accessible-name-props (umbrella, no import)", ruleFor([[UMBRELLA, CURRENT]]), {
  valid: [
    // The new names.
    { code: template('<dt-tab aria-label="Inbox" />') },
    { code: template('<dt-collapsible aria-labelledby="heading" />') },
    // Other components' label is a real prop.
    { code: template('<dt-input label="Email" />') },
    { code: template('<dt-checkbox :label="name" />') },
    { code: template('<dt-select-menu label="Choose" />') },
    // Vue camelizes but doesn't lowercase: these aren't the deprecated props.
    { code: template('<dt-tab Label="Inbox" />') },
    { code: template('<dt-tab :Label="name" />') },
    { code: template('<dt-collapsible arialabelledby="heading" />') },
    // Spreads and dynamic arguments can't be checked; the runtime warning covers them.
    { code: template('<dt-tab v-bind="tabProps" />') },
    { code: template('<dt-tab :[key]="name" />') },
    // .attr and .prop bind an attribute or DOM property, not the component prop.
    { code: template('<dt-tab :label.attr="name" /><dt-tab :label.prop="name" />') },
    // Inherited object keys never match.
    {
      code: setup('import * as Dialtone from "@dialpad/dialtone/vue3";',
        '<Dialtone.constructor label="x" /><Dialtone.__proto__ label="y" />'),
    },
    // Markup under v-pre is not compiled.
    { code: template('<div v-pre><dt-tab label="Inbox" /></div>') },
    { code: template('<dt-tab v-pre label="Inbox" />') },
    // A local component with a Dialtone name is not Dialtone's.
    { code: setup('import DtTab from "./DtTab.vue";', '<dt-tab label="Inbox" />') },
    { code: setup('const DtTab = defineAsyncComponent(() => import("./Tab.vue"));', '<dt-tab label="Inbox" />') },
    {
      code: '<script>import LocalTab from "./LocalTab.vue";\n' +
        'export default { components: { DtTab: LocalTab } };</script>' + template('<dt-tab label="Inbox" />'),
    },
    // Dialtone's Vue 2 build isn't the metadata this rule reads.
    { code: setup('import { DtTab } from "@dialpad/dialtone/vue2";', '<dt-tab label="Inbox" />') },
    // A <script setup> binding wins over an Options API registration.
    {
      code: '<script>import { DtTab as DialtoneTab } from "@dialpad/dialtone/vue3";\n' +
        "export default { components: { DtTab: DialtoneTab } };</script>" +
        setup('import DtTab from "./DtTab.vue";', '<dt-tab label="Inbox" />'),
    },
    // Registrations the rule can't read: a variable, mixins, extends, defineOptions.
    {
      code: '<script>import components from "./registry";\nexport default { components };</script>' +
        template('<dt-tab label="Inbox" />'),
    },
    {
      code: '<script>import options from "./options";\nexport default options;</script>' + template('<dt-tab label="Inbox" />'),
    },
    {
      code: '<script>import tabs from "./tabs-mixin";\nexport default { mixins: [tabs] };</script>' +
        template('<dt-tab label="Inbox" />'),
    },
    {
      code: '<script>import Base from "./Base.vue";\nexport default { extends: Base };</script>' +
        template('<dt-tab label="Inbox" />'),
    },
    {
      code: setup('import LocalTab from "./LocalTab.vue";\ndefineOptions({ components: { DtTab: LocalTab } });',
        '<dt-tab label="Inbox" />'),
    },
    // A namespace member in `components` isn't followed.
    {
      code: '<script>import * as D from "@dialpad/dialtone/vue3"; export default { components: { Heading: D.DtTab } };</script>' +
        template('<heading label="Inbox" />'),
    },
    // A local namespace.
    { code: setup('import * as Local from "./components";', '<Local.DtTab label="Inbox" />') },
    // Options the rule can't fully read skip every tag that isn't a <script setup> binding.
    ...[
      "{ components: { DtTab }, ...localOptions }",
      "{ components: { DtTab }, components: { DtTab: LocalTab } }",
      "{ components: { [key]: LocalTab, DtTab } }",
      '{ name: "DtTab", components: { DtTab } }',
      "wrap({ components: { DtTab } })",
    ].map(options => ({
      code: '<script>import { DtTab } from "@dialpad/dialtone/vue3"; import LocalTab from "./LocalTab.vue";\n' +
        `export default ${options};</script>` + template('<dt-tab label="Inbox" />'),
    })),
    { code: '<script>const options = {};\nexport { options as default };</script>' + template('<dt-tab label="Inbox" />') },
    {
      code: '<script>import { DtTab as DialtoneTab } from "@dialpad/dialtone/vue3";\n' +
        "export default { components: { DtTab: DialtoneTab } };</script>" +
        setup("defineOptions({ components: localComponents });", '<dt-tab label="Inbox" />'),
    },
    {
      code: '<script>import { DtTab } from "@dialpad/dialtone/vue3";\n' +
        "export default { components: { ...others, DtTab } };</script>" + template('<dt-tab label="Inbox" />'),
    },
    // A name declared in both script blocks: Vue uses the <script setup> one.
    {
      code: '<script setup>import LocalTab from "./LocalTab.vue"; const DtTab = LocalTab;</script>' +
        '<script>import { DtTab } from "@dialpad/dialtone/vue3";\nexport default {};</script>' +
        template('<dt-tab label="Inbox" />'),
    },
    { code: setup("const { DtTab } = localComponents;", '<dt-tab label="Inbox" />') },
    // `is="vue:…"` renders another component.
    { code: template('<dt-tab is="vue:LocalTab" label="Inbox" />') },
    // Without the SFC blocks, the rule can't tell which script the template sees.
    {
      code: template('<dt-tab label="Inbox" />'),
      languageOptions: { parser: withoutDocumentFragment },
    },
  ],
  invalid: [
    { code: template('<dt-tab label="Inbox" />'), output: null, errors: [{ message: label("DtTab") }] },
    { code: template('<DtTab label="Inbox" />'), errors: [{ message: label("DtTab") }] },
    { code: template('<dt-tab :label="name" />'), errors: [{ message: label("DtTab") }] },
    {
      code: template('<dt-tab label="A" :label.camel="b" />'),
      output: null,
      errors: [{ message: label("DtTab") }, { message: label("DtTab") }],
    },
    { code: template('<dt-tab aria-label="New" label="Old" />'), errors: [{ message: label("DtTab") }] },
    { code: template('<dt-segmented-control-item label="Grid" />'), errors: [{ message: label("DtSegmentedControlItem") }] },
    { code: template('<dt-tab-group label="Inbox" />'), errors: [{ message: label("DtTabGroup") }] },
    { code: template('<dt-tab-overflow label="More" />'), errors: [{ message: label("DtTabOverflow") }] },
    { code: template('<dt-collapsible aria-labelled-by="heading" />'), errors: [{ message: labelledBy("aria-labelled-by") }] },
    { code: template('<dt-collapsible ariaLabelledBy="heading" />'), errors: [{ message: labelledBy("ariaLabelledBy") }] },
    {
      code: template("<dt-collapsible :aria-labelled-by />"),
      output: null,
      errors: [{ message: labelledBy("aria-labelled-by") }],
    },
    // Imported from Dialtone: an alias, a subpath and an Options API registration.
    {
      code: setup('import { DtTab as Tab } from "@dialpad/dialtone/vue3";', '<Tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    {
      code: setup('import { DtTabGroup } from "@dialpad/dialtone/vue/lib/tab";', '<dt-tab-group label="Inbox" />'),
      errors: [{ message: label("DtTabGroup") }],
    },
    {
      code: '<script>import { DtTab } from "@dialpad/dialtone/vue3";\n' +
        "export default defineComponent({ components: { DtTab } });</script>" + template('<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    // A plain <script> import the template can't see: the tag is the global DtTab.
    {
      code: '<script>import DtTab from "./DtTab.vue";\nexport default {};</script>' + template('<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    // A <script setup> import of Dialtone's DtTab wins over a local registration.
    {
      code: '<script>import LocalTab from "./LocalTab.vue";\nexport default { components: { DtTab: LocalTab } };</script>' +
        setup('import { DtTab } from "@dialpad/dialtone/vue3";', '<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    { code: template('<dt-tab v-model:label="name" />'), errors: [{ message: label("DtTab") }] },
    // Plain options are still read.
    {
      code: '<script>import { DtTab } from "@dialpad/dialtone/vue3";\n' +
        'export default { name: "InboxView", components: { DtTab } };</script>' + template('<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    // `defineOptions()` with nothing to register changes nothing.
    { code: setup("defineOptions();", '<dt-tab label="Inbox" />'), errors: [{ message: label("DtTab") }] },
    // Vue normalizes a namespace prefix like a tag name.
    {
      code: setup('import * as dtUi from "@dialpad/dialtone/vue3";', '<dt-ui.DtTab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
  ],
});

ruleTester.run("deprecated-accessible-name-props (umbrella and an older standalone)", ruleFor([
  [UMBRELLA, CURRENT],
  [STANDALONE, OLDER],
]), {
  valid: [
    // Imported from the older standalone, which has no aria-label prop to rename to.
    { code: setup('import { DtTab } from "@dialpad/dialtone-vue";', '<dt-tab label="Inbox" />') },
    // No import: either package could supply the component, so don't guess.
    { code: template('<dt-tab label="Inbox" />') },
    // Imports that don't reach the template leave it global, so still ambiguous.
    {
      code: '<script>import { DtTab } from "@dialpad/dialtone/vue3";\nexport default {};</script>' +
        template('<dt-tab label="Inbox" />'),
    },
    {
      code: '<script setup lang="ts">import type { DtTab } from "@dialpad/dialtone/vue3";</script>' +
        template('<dt-tab label="Inbox" />'),
      languageOptions: typescript,
    },
    {
      code: '<script setup lang="ts">import { type DtTab } from "@dialpad/dialtone/vue3";</script>' +
        template('<dt-tab label="Inbox" />'),
      languageOptions: typescript,
    },
    { code: setup('import * as Dialtone from "@dialpad/dialtone-vue";', '<Dialtone.DtTab label="Inbox" />') },
  ],
  invalid: [
    {
      code: setup('import { DtTab } from "@dialpad/dialtone/vue3";', '<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
    {
      code: setup('import * as Dialtone from "@dialpad/dialtone/vue3";', '<Dialtone.DtTab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
  ],
});

ruleTester.run("deprecated-accessible-name-props (standalone current, umbrella older)", ruleFor([
  [UMBRELLA, OLDER],
  [STANDALONE, CURRENT],
]), {
  valid: [
    { code: setup('import { DtTab } from "@dialpad/dialtone/vue3";', '<dt-tab label="Inbox" />') },
  ],
  invalid: [
    // The import decides, not the umbrella's precedence.
    {
      code: setup('import { DtTab } from "@dialpad/dialtone-vue/lib/tab";', '<dt-tab label="Inbox" />'),
      errors: [{ message: label("DtTab") }],
    },
  ],
});

ruleTester.run("deprecated-accessible-name-props (metadata gates)", ruleFor([[STANDALONE, OLDER]]), {
  valid: [
    // Only an older release is declared: no new name exists to point at.
    { code: template('<dt-tab label="Inbox" />') },
    { code: template('<dt-collapsible aria-labelled-by="h" />') },
    // Imported from a package the consumer doesn't declare.
    { code: setup('import { DtTab } from "@dialpad/dialtone/vue3";', '<dt-tab label="Inbox" />') },
  ],
  invalid: [],
});

ruleTester.run("deprecated-accessible-name-props (next major)", ruleFor([[UMBRELLA, NEXT]]), {
  valid: [],
  invalid: [
    // The old name no longer exists, so it no longer does anything.
    { code: template('<dt-tab label="Inbox" />'), errors: [{ message: removed("label", "DtTab", "aria-label", "ariaLabel") }] },
  ],
});

ruleTester.run("deprecated-accessible-name-props (current standalone, next major umbrella)", ruleFor([
  [STANDALONE, CURRENT],
  [UMBRELLA, NEXT],
]), {
  valid: [],
  invalid: [
    // A global tag could still be the standalone release, where the old name works.
    { code: template('<dt-collapsible aria-labelled-by="h" />'), errors: [{ message: labelledBy("aria-labelled-by") }] },
  ],
});

ruleTester.run("deprecated-accessible-name-props (no metadata)", ruleFor([[UMBRELLA, null]]), {
  valid: [
    { code: template('<dt-tab label="Inbox" />') },
  ],
  invalid: [],
});

ruleTester.run("deprecated-accessible-name-props (no Dialtone package declared)", ruleFor([]), {
  valid: [
    { code: template('<dt-tab label="Inbox" />') },
  ],
  invalid: [],
});
