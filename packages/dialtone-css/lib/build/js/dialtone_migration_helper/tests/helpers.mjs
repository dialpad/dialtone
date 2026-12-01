/**
 * Simulate modifyFileContents behavior from helpers.mjs.
 * For each expression, apply the regex replace with function replacer.
 * Pass filepath to support transform expressions that check file extension.
 */
export function applyConfig (config, input, filepath = 'test.txt') {
  let result = input;
  for (const expr of config.expressions) {
    if (typeof expr.transform === 'function') {
      result = expr.transform(result, filepath);
    } else {
      result = result.replace(expr.from, (match) => {
        return match.replace(expr.from, expr.to);
      });
    }
  }
  return result;
}

/**
 * Simulate runConfigMigration in dialtone_migrate/index.mjs: each expression
 * replaces the whole file directly (so replacers get the real offset and
 * lookaheads see the following text), repeated until nothing changes unless
 * the config sets singlePass.
 */
export function applyConfigUntilStable (config, input) {
  let result = input;
  let changed;
  let passes = 0;
  do {
    // The real loop has no cap; fail instead of hanging when a config never settles.
    if (++passes > 20) throw new Error('config did not converge after 20 passes');
    changed = false;
    for (const expr of config.expressions) {
      const before = result;
      result = result.replace(expr.from, expr.to);
      if (result !== before) changed = true;
    }
  } while (changed && !config.singlePass);
  return result;
}
