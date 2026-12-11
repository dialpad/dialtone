/**
 * @fileoverview The rule only flags a deprecated name when the consumer's installed Dialtone Vue has the replacement,
 * so its advice and autofix never move a name onto a prop an older version doesn't have.
 */
"use strict";

const assert = require("assert").strict;
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { Linter } = require("eslint");
const parser = require("vue-eslint-parser");
const rule = require("../../../lib/rules/deprecated-accessible-name-props");

const code = '<template><dt-tab-group label="Views">x</dt-tab-group></template>';
const roots = [];

function write (file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

// A consumer declaring @dialpad/dialtone-vue, with the given component metadata installed.
function consumer (components) {
  const root = mkdtempSync(join(tmpdir(), "dialtone-eslint-accessible-name-"));
  roots.push(root);
  mkdirSync(join(root, ".git"));
  write(join(root, "package.json"), { name: "fixture-consumer", dependencies: { "@dialpad/dialtone-vue": "^4" } });
  const packageDir = join(root, "node_modules", "@dialpad", "dialtone-vue");
  write(join(packageDir, "package.json"), {
    name: "@dialpad/dialtone-vue",
    exports: { "./component-documentation.json": "./dist/component-documentation.json" },
  });
  write(join(packageDir, "dist", "component-documentation.json"), components);
  return root;
}

function lint (root) {
  const linter = new Linter({ cwd: root });
  const config = [{
    files: ["**/*.vue"],
    languageOptions: { parser },
    plugins: { dialtone: { rules: { "deprecated-accessible-name-props": rule } } },
    rules: { "dialtone/deprecated-accessible-name-props": "warn" },
  }];
  return linter.verify(code, config, join(root, "src", "consumer.vue"));
}

describe("deprecated-accessible-name-props consumer metadata", () => {
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  it("flags label when the installed DtTabGroup has ariaLabel", () => {
    const root = consumer([{ displayName: "DtTabGroup", props: [{ name: "ariaLabel" }, { name: "label" }] }]);

    assert.deepEqual(lint(root).map(message => message.messageId), ["deprecatedProp"]);
  });

  it("leaves label alone when the installed DtTabGroup predates ariaLabel", () => {
    const root = consumer([{ displayName: "DtTabGroup", props: [{ name: "label" }] }]);

    assert.deepEqual(lint(root), []);
  });
});
