/**
 * @fileoverview deprecated-props against the component metadata built from this checkout's source,
 * installed the way a consumer has it.
 */
"use strict";

const assert = require("assert").strict;
const { execFileSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { Linter } = require("eslint");
const parser = require("vue-eslint-parser");
const plugin = require("../../../lib");

const REPO = resolve(__dirname, "../../../../..");
const UMBRELLA = "@dialpad/dialtone";

function write (file, contents) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

function project (metadata) {
  const root = mkdtempSync(join(tmpdir(), "dialtone-eslint-deprecated-props-"));
  mkdirSync(join(root, ".git"));
  write(join(root, "package.json"), JSON.stringify({ name: "consumer", dependencies: { [UMBRELLA]: "^10" } }));
  const packageDir = join(root, "node_modules", UMBRELLA);
  write(join(packageDir, "package.json"), JSON.stringify({ name: UMBRELLA, exports: { "./*": "./dist/*" } }));
  if (metadata !== undefined) write(join(packageDir, "dist/vue3/component-documentation.json"), metadata);
  return root;
}

function lint (root, source, rules = ["deprecated-props"]) {
  return new Linter({ cwd: root }).verify(source, [{
    files: ["**/*.vue"],
    languageOptions: { parser, parserOptions: { ecmaVersion: "latest", sourceType: "module" } },
    plugins: { dialtone: plugin },
    rules: Object.fromEntries(rules.map(name => [`dialtone/${name}`, "warn"])),
  }], join(root, "src/consumer.vue"));
}

const hyphenate = name => name.replace(/\B([A-Z])/g, "-$1").toLowerCase();

describe("deprecated-props against this checkout's component metadata", () => {
  const roots = [];
  let metadata;
  let deprecatedProps;
  let warnings;
  let originalWarn;

  before(function () {
    this.timeout(60000);
    // Generated every run, since a stale build would agree with a stale rule, and into a
    // scratch file so the Vue package's own output is left alone.
    const scratch = mkdtempSync(join(tmpdir(), "dialtone-eslint-metadata-"));
    roots.push(scratch);
    const output = join(scratch, "component-documentation.json");
    execFileSync(process.execPath, [join(REPO, "scripts/build-dialtone-vue-docs.mjs")],
      { stdio: "pipe", env: { ...process.env, DIALTONE_VUE_DOCS_OUTPUT: output } });
    metadata = readFileSync(output, "utf8");
    deprecatedProps = JSON.parse(metadata).flatMap(component => (component.props ?? [])
      .filter(prop => prop.tags?.deprecated)
      .map(prop => ({ component: component.displayName, prop: prop.name })));
  });

  beforeEach(() => {
    warnings = [];
    originalWarn = console.warn;
    console.warn = warning => warnings.push(warning);
  });

  afterEach(() => {
    console.warn = originalWarn;
  });

  after(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  const fixture = (contents) => {
    const root = project(contents);
    roots.push(root);
    return root;
  };

  it("reports every deprecated prop, once, alone and with every rule in the plugin on", () => {
    const root = fixture(metadata);
    assert.ok(deprecatedProps.some(p => p.component === "DtText" && p.prop === "kind"));
    const missed = [];
    for (const { component, prop } of deprecatedProps) {
      const attribute = hyphenate(prop);
      const source = `<script setup>import { ${component} } from "${UMBRELLA}/vue3";</script>\n` +
        `<template><${component}\n${attribute}="x" /></template>`;
      const alone = lint(root, source);
      const onTheAttribute = lint(root, source, Object.keys(plugin.rules)).filter(m => m.line === 3);
      if (alone.length !== 1 || !alone[0].message.startsWith(`'${attribute}' on ${component} `) ||
        alone[0].fix || onTheAttribute.length !== 1) {
        missed.push({ component, prop, alone: alone.length, all: onTheAttribute.map(m => m.ruleId) });
      }
    }
    assert.deepEqual(missed, []);
  });

  for (const [state, contents] of [["missing", undefined], ["invalid JSON", "{"], ["not a list", "{}"]]) {
    it(`reports nothing and warns once when the metadata is ${state}`, () => {
      const root = fixture(contents);
      assert.deepEqual(lint(root, "<template><dt-text kind=\"body\" /></template>"), []);
      assert.deepEqual(lint(root, "<template><dt-link kind=\"muted\" /></template>"), []);
      assert.equal(warnings.length, 1);
      assert.ok(warnings[0].includes("The deprecated-props rule won't check components"), warnings[0]);
    });
  }
});
