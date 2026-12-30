import { applyConfigUntilStable } from '../../dialtone_migrate/config_migration.mjs';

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
      result = result.replace(expr.from, (...args) => {
        return typeof expr.to === 'function' ? expr.to(...args) : args[0].replace(expr.from, expr.to);
      });
    }
  }
  return result;
}

// A config that never settles fails the test instead of hanging it.
export const SETTLE = { maxPasses: 20 };

// Both shipped entry points run the configs: dialtone-migration-helper replaces
// once per expression, dialtone-migrate replaces directly and repeats until stable.
export const runners = {
  'dialtone-migration-helper': applyConfig,
  'dialtone-migrate': (migration, input) => applyConfigUntilStable(migration, input, SETTLE).data,
};
