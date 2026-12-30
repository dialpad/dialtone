/**
 * How dialtone-migrate applies a migration-helper config to one file's contents.
 *
 * Kept apart from index.mjs, which runs the CLI as soon as it is imported, so the
 * helper tests and the token deprecation checks can run the same file filter and
 * apply loop that consumers get.
 */

// A file with three line breaks or fewer is likely minified.
export const isLikelyMinified = data => (data.match(/[\n\r]/g) || []).length <= 3;

/** What a function `to` gets as `this`: the file's path, and a set for what to change by hand. */
export const replacerContext = filePath => ({ filePath, warnings: new Set() });

/**
 * Applies every expression to the whole contents, repeating until nothing changes
 * unless the config sets singlePass. Each expression replaces the whole contents
 * directly, so replacers get the real offset and lookaheads see the following text.
 * The CLI sets no pass limit; tests set one so a config that never settles fails
 * instead of hanging the run.
 * @param {{ expressions: { from: RegExp, to: string | Function }[], singlePass?: boolean }} config
 * @param {string} data
 * @param {{ maxPasses?: number, filePath?: string }} [options]
 * @returns {{ data: string, matches: number, warnings: string[] }} the new contents,
 *   how many expression applications changed them, and what to change by hand
 */
export function applyConfigUntilStable (config, data, { maxPasses = Infinity, filePath = '' } = {}) {
  const context = replacerContext(filePath);
  let matches = 0;
  let passes = 0;
  let changed;
  do {
    if (++passes > maxPasses) throw new Error(`config did not settle after ${maxPasses} passes`);
    changed = false;
    for (const expr of config.expressions) {
      const before = data;
      const { to } = expr;
      data = data.replace(expr.from, typeof to === 'function' ? (...args) => to.apply(context, args) : to);
      if (data !== before) {
        matches++;
        changed = true;
      }
    }
  } while (changed && !config.singlePass);
  return { data, matches, warnings: [...context.warnings] };
}

/**
 * Both steps, as dialtone-migrate runs them on one file.
 * @returns {string} the migrated contents, or the input unchanged when the file is skipped
 */
export function migrateFileContents (config, data, options) {
  return isLikelyMinified(data) ? data : applyConfigUntilStable(config, data, options).data;
}
