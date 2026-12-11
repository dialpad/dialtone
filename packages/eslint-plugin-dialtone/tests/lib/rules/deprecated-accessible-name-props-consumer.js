/**
 * @fileoverview deprecated-accessible-name-props against real installed
 * packages: the import, not the umbrella's precedence, picks the metadata.
 */
"use strict";

const assert = require("assert").strict;
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { Linter } = require("eslint");
const parser = require("vue-eslint-parser");
const rule = require("../../../lib/rules/deprecated-accessible-name-props");

const UMBRELLA = "@dialpad/dialtone";
const STANDALONE = "@dialpad/dialtone-vue";
const CURRENT = [{ displayName: "DtTab", props: [{ name: "ariaLabel" }, { name: "label" }] }];
const OLDER = [{ displayName: "DtTab", props: [{ name: "label" }] }];
const roots = [];

function write (file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

function project (dependencies) {
  const root = mkdtempSync(join(tmpdir(), "dialtone-eslint-accessible-name-"));
  roots.push(root);
  mkdirSync(join(root, ".git"));
  write(join(root, "package.json"), { name: "fixture-consumer", dependencies });
  return root;
}

function install (root, name, components) {
  const umbrella = name === UMBRELLA;
  const packageDir = join(root, "node_modules", name);
  write(join(packageDir, "package.json"), { name, exports: { "./*": "./dist/*" } });
  if (components) {
    write(join(packageDir, "dist", umbrella ? "vue3/component-documentation.json" : "component-documentation.json"), components);
  }
}

function lint (root, source, file = "consumer.vue") {
  const code = `${source ? `<script setup>import { DtTab } from "${source}";</script>` : ""}<template><dt-tab label="Inbox" /></template>`;
  return new Linter({ cwd: root }).verify(code, [{
    files: ["**/*.vue"],
    languageOptions: { parser, parserOptions: { ecmaVersion: "latest", sourceType: "module" } },
    plugins: { dialtone: { rules: { "deprecated-accessible-name-props": rule } } },
    rules: { "dialtone/deprecated-accessible-name-props": "warn" },
  }], join(root, "src", file));
}

const reported = messages => messages.map(m => `${m.ruleId}:${m.messageId}`);
const REPORT = "dialtone/deprecated-accessible-name-props:deprecatedProp";

describe("deprecated-accessible-name-props installed packages", () => {
  let warnings;
  let originalWarn;

  beforeEach(() => {
    warnings = [];
    originalWarn = console.warn;
    console.warn = warning => warnings.push(warning);
  });

  afterEach(() => {
    console.warn = originalWarn;
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  it("follows the import when the umbrella and an older standalone are both installed", () => {
    const root = project({ [UMBRELLA]: "^10", [STANDALONE]: "^3" });
    install(root, UMBRELLA, CURRENT);
    install(root, STANDALONE, OLDER);
    assert.deepEqual(reported(lint(root, "@dialpad/dialtone/vue3")), [REPORT]);
    assert.deepEqual(lint(root, "@dialpad/dialtone-vue"), []);
    assert.deepEqual(lint(root), [], "a global registration could be either package");
    assert.deepEqual(warnings, []);
  });

  it("warns once and skips only what the package with missing metadata could supply", () => {
    const root = project({ [UMBRELLA]: "^10", [STANDALONE]: "^3" });
    install(root, UMBRELLA, CURRENT);
    install(root, STANDALONE);
    assert.deepEqual(lint(root), []);
    assert.deepEqual(lint(root, "@dialpad/dialtone-vue", "second.vue"), []);
    assert.deepEqual(reported(lint(root, "@dialpad/dialtone/vue3")), [REPORT]);
    assert.equal(warnings.length, 1, "one warning across files");
    assert.ok(warnings[0].includes(`won't check components that could come from ${STANDALONE}`));
  });
});
