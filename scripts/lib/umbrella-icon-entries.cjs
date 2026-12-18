'use strict';

/**
 * Writes the per-icon entry points of @dialpad/dialtone/icons/vue/*.
 *
 * Each entry re-exports the matching component of @dialpad/dialtone-icons instead of copying it,
 * so an app that imports icons through the umbrella shares the one icons package that the
 * umbrella's Vue components import.
 */
const fs = require('fs');
const path = require('path');

const ICONS_PACKAGE = '@dialpad/dialtone-icons';
// Same order as the icons package's ./vue/* export, so a name in both folders resolves the same way.
const COMPONENT_FOLDERS = ['icons', 'illustrations'];

/**
 * Lists each component the icons package builds, keeping the first folder a name appears in.
 * @param {string} iconsDir root folder of the built @dialpad/dialtone-icons package
 * @returns {{ name: string, folder: string, file: string }[]} sorted by name
 */
function listComponents (iconsDir) {
  const components = new Map();
  for (const folder of COMPONENT_FOLDERS) {
    const dir = path.join(iconsDir, 'vue', 'dist', 'components', folder);
    if (!fs.existsSync(dir)) {
      throw new Error(`${dir} is missing: build @dialpad/dialtone-icons first`);
    }
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.js')) continue;
      const name = file.slice(0, -'.js'.length);
      if (!components.has(name)) components.set(name, { name, folder, file: path.join(dir, file) });
    }
  }
  return [...components.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Lists the icon and illustration names the icons package exposes under ./vue/*.
 * @param {string} iconsDir root folder of the built @dialpad/dialtone-icons package
 * @returns {string[]} sorted names without extension
 */
function listIconNames (iconsDir) {
  return listComponents(iconsDir).map(component => component.name);
}

/**
 * Reads the exported component name, such as DtIllustrationBlankSpace, from a built component.
 * @param {string} file built ESM component module
 * @returns {string} the component's name option
 */
function componentName (file) {
  const match = /\bname:\s*["'`](Dt[A-Za-z0-9]+)["'`]/.exec(fs.readFileSync(file, 'utf8'));
  if (!match) throw new Error(`${file} has no Dt component name`);
  return match[1];
}

/**
 * Writes an ESM, CJS and type entry for each icon into outDir.
 *
 * The icons package's ./vue/* export lists the icons folder before the illustrations folder.
 * Bundlers fall back to the second target, but Node uses only the first, so an illustration
 * re-exports its named export from the package's ./vue entry instead.
 * @param {string} iconsDir root folder of the built @dialpad/dialtone-icons package
 * @param {string} outDir folder that ./icons/vue/* points at
 * @returns {number} how many icons got an entry
 */
function writeIconEntries (iconsDir, outDir) {
  const components = listComponents(iconsDir);
  fs.mkdirSync(outDir, { recursive: true });
  for (const { name, folder, file } of components) {
    let esm, cjs;
    if (folder === COMPONENT_FOLDERS[0]) {
      const target = `${ICONS_PACKAGE}/vue/${name}`;
      esm = `export { default } from '${target}';\n`;
      cjs = `module.exports = require('${target}');\n`;
    } else {
      const exported = componentName(file);
      esm = `export { ${exported} as default } from '${ICONS_PACKAGE}/vue';\n`;
      cjs = `module.exports = require('${ICONS_PACKAGE}/vue').${exported};\n`;
    }
    fs.writeFileSync(path.join(outDir, `${name}.mjs`), esm);
    fs.writeFileSync(path.join(outDir, `${name}.cjs`), cjs);
    fs.writeFileSync(path.join(outDir, `${name}.d.ts`), esm);
  }
  return components.length;
}

module.exports = { listIconNames, writeIconEntries };
