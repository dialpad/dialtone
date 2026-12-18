'use strict';

/**
 * Writes the per-icon entry points of @dialpad/dialtone/icons/vue/*.
 *
 * Each entry re-exports the matching module of @dialpad/dialtone-icons instead of copying it, so an
 * app that imports icons through the umbrella shares the one icons package that the umbrella's Vue
 * components import.
 */
const fs = require('fs');
const path = require('path');

const ICONS_PACKAGE = '@dialpad/dialtone-icons';
// Same order as the icons package's ./vue/* export, so a name in both folders resolves the same way.
const COMPONENT_FOLDERS = ['icons', 'illustrations'];

/**
 * Lists the icon and illustration names the icons package exposes under ./vue/*.
 * @param {string} iconsDir root folder of the built @dialpad/dialtone-icons package
 * @returns {string[]} sorted names without extension
 */
function listIconNames (iconsDir) {
  const names = new Set();
  for (const folder of COMPONENT_FOLDERS) {
    const dir = path.join(iconsDir, 'vue', 'dist', 'components', folder);
    if (!fs.existsSync(dir)) {
      throw new Error(`${dir} is missing: build @dialpad/dialtone-icons first`);
    }
    for (const file of fs.readdirSync(dir)) {
      if (file.endsWith('.js')) names.add(file.slice(0, -'.js'.length));
    }
  }
  return [...names].sort();
}

/**
 * Writes an ESM, CJS and type entry for each icon into outDir.
 * @param {string} iconsDir root folder of the built @dialpad/dialtone-icons package
 * @param {string} outDir folder that ./icons/vue/* points at
 * @returns {number} how many icons got an entry
 */
function writeIconEntries (iconsDir, outDir) {
  const names = listIconNames(iconsDir);
  fs.mkdirSync(outDir, { recursive: true });
  for (const name of names) {
    const target = `${ICONS_PACKAGE}/vue/${name}`;
    fs.writeFileSync(path.join(outDir, `${name}.mjs`), `export { default } from '${target}';\n`);
    fs.writeFileSync(path.join(outDir, `${name}.cjs`), `module.exports = require('${target}');\n`);
    fs.writeFileSync(path.join(outDir, `${name}.d.ts`), `export { default } from '${target}';\n`);
  }
  return names.length;
}

module.exports = { listIconNames, writeIconEntries };
