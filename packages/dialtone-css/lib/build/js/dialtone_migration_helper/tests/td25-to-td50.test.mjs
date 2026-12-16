import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import config from '../configs/td25-to-td50.mjs';
import { runners } from './helpers.mjs';

for (const [runner, run] of Object.entries(runners)) {
  describe(`td25-to-td50 config (${runner})`, () => {
    const apply = (input) => run(config, input);

    it('rewrites the --td25 token in var() and declarations', () => {
      assert.equal(
        apply('.a { transition-delay: var(--td25); transition: opacity var(--tdur) var(--td25); }'),
        '.a { transition-delay: var(--td50); transition: opacity var(--tdur) var(--td50); }',
      );
    });

    it('rewrites the d-t-delay25 class in markup', () => {
      assert.equal(
        apply('<div class="d-t-delay25 d-p8"></div><dt-box class="d-t-opacity d-t-delay25" />'),
        '<div class="d-t-delay50 d-p8"></div><dt-box class="d-t-opacity d-t-delay50" />',
      );
    });

    it('rewrites a responsive-prefixed class and a Less mixin use', () => {
      assert.equal(apply('<div class="lg:d-t-delay25"></div>'), '<div class="lg:d-t-delay50"></div>');
      assert.equal(apply('.a { transition-delay: ~"var(--td25)"; }'), '.a { transition-delay: ~"var(--td50)"; }');
    });

    it('leaves other delay stops and longer names alone', () => {
      const untouched = [
        'var(--td50)', 'var(--td100)', 'var(--td250)', 'var(--td25-custom)', 'var(--my-td25)',
        'd-t-delay50', 'd-t-delay250', 'd-t-delay25x', 'my-d-t-delay25', 'td25',
      ].join(' ');
      assert.equal(apply(untouched), untouched);
    });

    it('is idempotent: applying it to its own output changes nothing', () => {
      const once = apply('var(--td25) d-t-delay25');
      assert.equal(once, 'var(--td50) d-t-delay50');
      assert.equal(apply(once), once);
    });

    it('says in its first description line that the delay changes from 25 ms to 50 ms', () => {
      assert.match(config.description.split('\n')[0], /25 ms.*50 ms/);
    });
  });
}
