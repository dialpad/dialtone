/**
 * How dialtone-migrate applies a migration-helper config to one file's contents.
 *
 * Kept apart from index.mjs, which runs the CLI as soon as it is imported, so the
 * helper tests and the token deprecation checks can run the same file filter and
 * apply loop that consumers get.
 */

/**
 * Whether dialtone-migrate would queue this file for the config: it is not likely
 * minified (more than three line breaks) and at least one expression matches.
 * @param {{ expressions: { from: RegExp }[] }} config
 * @param {string} data
 * @returns {boolean}
 */
export function fileNeedsMigration (config, data) {
  if ((data.match(/[\n\r]/g) || []).length <= 3) return false;
  return config.expressions.some(expr => new RegExp(expr.from.source, expr.from.flags.replace('g', '')).test(data));
}

/**
 * Applies every expression to the whole contents, repeating until nothing changes
 * unless the config sets singlePass. Each expression replaces the whole contents
 * directly, so replacers get the real offset and lookaheads see the following text.
 * The CLI sets no pass limit; tests set one so a config that never settles fails
 * instead of hanging the run.
 * @param {{ expressions: { from: RegExp, to: string | Function }[], singlePass?: boolean }} config
 * @param {string} data
 * @param {{ maxPasses?: number }} [options]
 * @returns {{ data: string, matches: number }} the new contents, and how many
 *   expression applications changed them
 */
export function applyConfigUntilStable (config, data, { maxPasses = Infinity } = {}) {
  let matches = 0;
  let passes = 0;
  let changed;
  do {
    if (++passes > maxPasses) throw new Error(`config did not settle after ${maxPasses} passes`);
    changed = false;
    for (const expr of config.expressions) {
      const before = data;
      data = data.replace(expr.from, expr.to);
      if (data !== before) {
        matches++;
        changed = true;
      }
    }
  } while (changed && !config.singlePass);
  return { data, matches };
}

/**
 * Both steps, as dialtone-migrate runs them on one file.
 * @returns {string} the migrated contents, or the input unchanged when the file is skipped
 */
export function migrateFileContents (config, data, options) {
  return fileNeedsMigration(config, data) ? applyConfigUntilStable(config, data, options).data : data;
}
