/**
 * @fileoverview Resolve component metadata from the linted consumer's declaration.
 */
"use strict";

const { existsSync, readFileSync, realpathSync } = require("fs");
const { createRequire } = require("module");
const { dirname, isAbsolute, join, sep } = require("path");

// Insertion order is precedence: the umbrella wins when both are declared.
const METADATA = {
  "@dialpad/dialtone": "vue3/component-documentation.json",
  "@dialpad/dialtone-vue": "component-documentation.json",
};
const PACKAGES = Object.keys(METADATA);
// The Vue 3 entry points whose components METADATA describes; the umbrella's
// vue2 build is not among them.
const ENTRY_POINTS = {
  "@dialpad/dialtone": /^@dialpad\/dialtone\/vue3?(\/lib\/.+)?$/,
  "@dialpad/dialtone-vue": /^@dialpad\/dialtone-vue(\/lib\/.+)?$/,
};
const DEPENDENCIES = ["dependencies", "devDependencies", "peerDependencies"];
const consumers = new Map();
const cache = new Map();
const warned = new Set();

function* ancestors (dir) {
  for (;;) {
    yield dir;
    if (dirname(dir) === dir || existsSync(join(dir, ".git"))) return;
    dir = dirname(dir);
  }
}

function findConsumer (fromDir) {
  let nearestManifest;
  for (const dir of ancestors(fromDir)) {
    try {
      const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      if (!nearestManifest) nearestManifest = dir;
      // Match the CLI's declared umbrella precedence (DLT-3639,
      // packages/dialtone-cli/src/data-resolver.ts). Standalone consumers must
      // also declare their package; a plugin peer/transitive is not proof.
      const packageNames = PACKAGES.filter(name =>
        DEPENDENCIES.some(key => typeof pkg?.[key]?.[name] === "string")
      );
      if (packageNames.length) return { dir, packageName: packageNames[0], packageNames };
      // Named packages own their declarations; unnamed source stubs may inherit.
      if (typeof pkg?.name === "string" && pkg.name) return { dir, packageNames: [] };
    } catch {
      // A source-directory stub or unreadable manifest does not hide its parent.
    }
  }
  return { dir: nearestManifest ?? fromDir, packageNames: [] };
}

function readComponents (consumer, packageName) {
  if (!packageName) return null;
  // Search node_modules explicitly so NODE_PATH cannot supply another app's
  // package. Stop at the repository boundary, but allow hoisted workspace deps.
  for (const dir of ancestors(consumer.dir)) {
    const manifest = join(dir, "node_modules", packageName, "package.json");
    if (!existsSync(manifest)) continue;
    try {
      const file = realpathSync(createRequire(manifest).resolve(`${packageName}/${METADATA[packageName]}`));
      // Packages without exports can fall through to Node's global lookup.
      // Accept only a file belonging to the selected installed package.
      if (!file.startsWith(realpathSync(dirname(manifest)) + sep)) return null;
      const components = JSON.parse(readFileSync(file, "utf8"));
      return Array.isArray(components) ? components : null;
    } catch {
      // A broken selected installation is not replaced by another version.
      return null;
    }
  }
  return null;
}

function resolveConsumer (context) {
  // getPhysicalFilename arrived in ESLint 7.28; older 7.x only has getFilename.
  const filename = context.physicalFilename ?? context.getPhysicalFilename?.() ?? context.getFilename();
  const fromDir = isAbsolute(filename) ? dirname(filename) : (context.cwd ?? context.getCwd());
  if (!consumers.has(fromDir)) consumers.set(fromDir, findConsumer(fromDir));
  return consumers.get(fromDir);
}

// Cache each consumer and package separately; never reuse one project's
// metadata in another. Restart ESLint after changing declarations or data.
function loadComponents (consumer, packageName) {
  const key = `${consumer.dir}\0${packageName}`;
  if (!cache.has(key)) cache.set(key, readComponents(consumer, packageName));
  return cache.get(key);
}

function warnOnce (consumer, ruleName, problem, consequence) {
  const key = `${consumer.dir}\0${ruleName}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(
    `[eslint-plugin-dialtone] ${problem} The ${ruleName} rule ${consequence}. ` +
    "Check its dependencies and reinstall if needed."
  );
}

function missingProblem (consumer, packageName) {
  return packageName
    ? `Could not load valid component-documentation.json from declared ${packageName} in ${consumer.dir}.`
    : `No @dialpad/dialtone or @dialpad/dialtone-vue dependency is declared in ${consumer.dir}.`;
}

const FLAGS_NOTHING = "will not flag anything for this consumer";

// The declared package with the highest precedence supplies the metadata.
module.exports = function consumerComponents (context) {
  const consumer = resolveConsumer(context);
  const components = loadComponents(consumer, consumer.packageName);
  if (components === null) {
    warnOnce(consumer, "deprecated-class-props", missingProblem(consumer, consumer.packageName), FLAGS_NOTHING);
  }
  return components ?? [];
};

// Every Dialtone package the consumer declares, in precedence order, mapped to
// its installed metadata (null when it could not be loaded), so a rule can use
// the package a component is actually imported from.
module.exports.declaredPackages = function declaredPackages (context, ruleName) {
  const consumer = resolveConsumer(context);
  const packages = new Map(consumer.packageNames.map(name => [name, loadComponents(consumer, name)]));
  const missing = consumer.packageNames.find(name => packages.get(name) === null);
  if (!packages.size) warnOnce(consumer, ruleName, missingProblem(consumer), FLAGS_NOTHING);
  else if (missing) {
    warnOnce(consumer, ruleName, missingProblem(consumer, missing),
      `won't check components that could come from ${missing}`);
  }
  return packages;
};

// The package an import specifier's components come from, or null when it
// isn't one of the Vue 3 entry points the metadata describes.
module.exports.packageForImport = function packageForImport (source) {
  return PACKAGES.find(name => ENTRY_POINTS[name].test(source)) ?? null;
};
