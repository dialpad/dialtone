import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import config from '../configs/size-to-layout.mjs';
import { applyConfig, applyConfigUntilStable } from './helpers.mjs';

// Both shipped entry points run this config: dialtone-migration-helper replaces
// once per expression, dialtone-migrate replaces directly and repeats until stable.
const runners = {
  'dialtone-migration-helper': applyConfig,
  'dialtone-migrate': applyConfigUntilStable,
};

for (const [runner, run] of Object.entries(runners)) {
  describe(`size-to-layout config (${runner})`, () => {
    const apply = (input) => run(config, input);

    // ─── Off-scale pixel-indexed exceptions (DLT-3330) ────────────────────
    //
    // Layout-property context only: old --dt-size-N stop at these pixel values
    // maps to the off-scale --dt-layout-Npx token.
    // 100 → 1px, 200 → 2px, 400 → 8px, 525 → 20px, 550 → 24px

    describe('off-scale exceptions — layout context routes to --dt-layout-Npx', () => {
      const offScaleCases = [
        ['width',           '--dt-size-100', '--dt-layout-1px'],
        ['height',          '--dt-size-200', '--dt-layout-2px'],
        ['min-inline-size', '--dt-size-400', '--dt-layout-8px'],
        ['max-width',       '--dt-size-525', '--dt-layout-20px'],
        ['block-size',      '--dt-size-550', '--dt-layout-24px'],
        ['inline-size',     '--dt-size-100', '--dt-layout-1px'],
        ['min-height',      '--dt-size-400', '--dt-layout-8px'],
        ['flex-basis',      '--dt-size-400', '--dt-layout-8px'],
      ];

      for (const [prop, from, to] of offScaleCases) {
        it(`${prop}: var(${from}) → var(${to})`, () => {
          const result = apply(`.x { ${prop}: var(${from}); }`);
          assert.equal(result, `.x { ${prop}: var(${to}); }`);
        });
      }
    });

    describe('off-scale exceptions — spacing context STILL routes to --dt-spacing-* (regression guard)', () => {
      // These are the same stops, but used in spacing-property context.
      // The LAYOUT_MAP additions must NOT leak into spacing routing.
      const spacingRegressionCases = [
        ['padding',        '--dt-size-100', '--dt-spacing-1'],
        ['margin',         '--dt-size-200', '--dt-spacing-25'],
        ['gap',            '--dt-size-400', '--dt-spacing-100'],
        ['padding-block',  '--dt-size-525', '--dt-spacing-250'],
        ['margin-inline',  '--dt-size-550', '--dt-spacing-300'],
        ['inset',          '--dt-size-400', '--dt-spacing-100'],
      ];

      for (const [prop, from, to] of spacingRegressionCases) {
        it(`${prop}: var(${from}) → var(${to})`, () => {
          const result = apply(`.x { ${prop}: var(${from}); }`);
          assert.equal(result, `.x { ${prop}: var(${to}); }`);
        });
      }
    });

    // ─── Existing scale-indexed behavior unchanged (smoke tests) ──────────

    describe('scale-indexed stops — unchanged', () => {
      const scaleCases = [
        ['width',   '--dt-size-500',  '--dt-layout-25'],  // 16px
        ['width',   '--dt-size-700',  '--dt-layout-100'], // 64px
        ['width',   '--dt-size-1100', '--dt-layout-1600'], // 1024px
        ['padding', '--dt-size-700',  '--dt-spacing-800'], // 64px
        ['margin',  '--dt-size-500',  '--dt-spacing-200'], // 16px
      ];

      for (const [prop, from, to] of scaleCases) {
        it(`${prop}: var(${from}) → var(${to})`, () => {
          const result = apply(`.x { ${prop}: var(${from}); }`);
          assert.equal(result, `.x { ${prop}: var(${to}); }`);
        });
      }
    });

    // ─── Logical properties and custom property name heuristics ───────────

    describe('off-scale — custom property name heuristics', () => {
      it('--panel-width: var(--dt-size-400) → --dt-layout-8px', () => {
        const result = apply(`.x { --panel-width: var(--dt-size-400); }`);
        assert.equal(result, `.x { --panel-width: var(--dt-layout-8px); }`);
      });

      it('--badge-padding-x: var(--dt-size-400) → --dt-spacing-100 (stays spacing)', () => {
        const result = apply(`.x { --badge-padding-x: var(--dt-size-400); }`);
        assert.equal(result, `.x { --badge-padding-x: var(--dt-spacing-100); }`);
      });
    });

    // ─── Negative tokens (DLT-3932) ───────────────────────────────────────
    //
    // No --dt-layout-*-negative tokens exist, so outside spacing context a
    // negative size token is kept as is and flagged for manual review.

    describe('negative tokens', () => {
      const todo = (stop) =>
        `/* TODO: --dt-size-${stop}-negative left as is — no --dt-layout-* negative tokens exist, replace by hand */`;

      const passThroughCases = [
        // [context, declaration] — 700 has a layout equivalent, 1115 is above the layout scale
        ['layout context, layout stop',          '--panel-width: var(--dt-size-700-negative)'],
        ['layout context, above layout scale',   '--panel-width: var(--dt-size-1115-negative)'],
        ['unsupported property, layout stop',    'top: var(--dt-size-700-negative)'],
        ['unsupported property, above layout scale', 'top: var(--dt-size-1115-negative)'],
        ['spacing stop with no spacing equivalent', 'margin: var(--dt-size-750-negative)'],
      ];

      for (const [rule, declaration] of passThroughCases) {
        it(`${rule}: ${declaration} is kept with a TODO`, () => {
          const stop = declaration.match(/--dt-size-(\d+)-negative/)[1];
          const result = apply(`.x { ${declaration}; }`);
          assert.equal(result, `.x { ${declaration} ${todo(stop)}; }`);
        });
      }

      it('a second run does not add another TODO', () => {
        const once = apply(`.x { top: var(--dt-size-700-negative); }`);
        assert.equal(apply(once), once);
      });

      // The TODO's own */ would end an enclosing comment early and break the file.
      const insideComment = [
        '/* top: var(--dt-size-700-negative); */',
        '/* top: var(--dt-size-700-negative); a literal /* in the comment */',
      ];

      for (const input of insideComment) {
        it(`inside a block comment, left untouched: ${input}`, () => {
          assert.equal(apply(input), input);
        });
      }

      const token = 'var(--dt-size-700-negative)';
      const outsideComment = [
        `/* note */ .x { top: ${token}; }`,
        `.x { top: ${token}; content: "*/"; }`,
      ];

      for (const input of outsideComment) {
        it(`outside a block comment, still flagged: ${input}`, () => {
          assert.equal(apply(input), input.replace(token, `${token} ${todo(700)}`));
        });
      }

      it('spacing context still maps to --dt-spacing-*-negative', () => {
        const result = apply(`.x { margin-block-start: var(--dt-size-400-negative); }`);
        assert.equal(result, `.x { margin-block-start: var(--dt-spacing-100-negative); }`);
      });
    });

    // ─── Declaration routing (DLT-3932) ───────────────────────────────────
    //
    // Each token is routed by the property of its own declaration, which ends
    // at ; { } or the next property. A property with no route, or a token outside
    // any declaration, falls back to the layout map.

    describe('declaration routing', () => {
      const routedCases = [
        [
          'shorthand: each value is routed by the shorthand property',
          '.x { margin: var(--dt-size-500) var(--dt-size-825); }',
          '.x { margin: var(--dt-spacing-200) var(--dt-size-825); }',
        ],
        [
          'shorthand with two spacing stops',
          '.item { padding: var(--dt-size-300) var(--dt-size-400); }',
          '.item { padding: var(--dt-spacing-50) var(--dt-spacing-100); }',
        ],
        [
          'shorthand with a value and a negative',
          '.x { margin: var(--dt-size-400) var(--dt-size-400-negative); }',
          '.x { margin: var(--dt-spacing-100) var(--dt-spacing-100-negative); }',
        ],
        [
          'a declaration ends at the next property, with no semicolon between',
          `{ width: 'var(--dt-size-500)', padding: 'var(--dt-size-400)' }`,
          `{ width: 'var(--dt-layout-25)', padding: 'var(--dt-spacing-100)' }`,
        ],
        [
          'camelCase style-binding keys are routed like the CSS property',
          `:style="{ maxWidth: 'var(--dt-size-1000)', paddingTop: 'var(--dt-size-400)' }"`,
          `:style="{ maxWidth: 'var(--dt-layout-800)', paddingTop: 'var(--dt-spacing-100)' }"`,
        ],
        [
          'a declaration does not reach past a closing brace',
          '.a { padding: 0 }\n.b { top: var(--dt-size-500); }',
          '.a { padding: 0 }\n.b { top: var(--dt-layout-25); }',
        ],
        [
          'a property with no route falls back to the layout map',
          '.x { top: var(--dt-size-500); }',
          '.x { top: var(--dt-layout-25); }',
        ],
        [
          'a token outside any declaration falls back to the layout map',
          'const size = `var(--dt-size-500)`;',
          'const size = `var(--dt-layout-25)`;',
        ],
        [
          'a declaration does not reach past a closing brace into markup',
          '.a { margin: 0 } <p>var(--dt-size-500)</p>',
          '.a { margin: 0 } <p>var(--dt-layout-25)</p>',
        ],
        [
          'a declaration ends at the next attribute',
          '<div style="margin: 0" data-size="var(--dt-size-825)"></div>',
          '<div style="margin: 0" data-size="var(--dt-layout-250)"></div>',
        ],
        [
          'an inline style ends where its tag closes',
          '<code style="margin: 0">var(--dt-size-825)</code>',
          '<code style="margin: 0">var(--dt-layout-250)</code>',
        ],
        [
          'a declaration ends at the next assignment',
          `// margin: offsets the header\nconst size = 'var(--dt-size-900)';`,
          `// margin: offsets the header\nconst size = 'var(--dt-layout-400)';`,
        ],
        [
          'a comparison inside the value does not end the declaration',
          `{ margin: compact === true ? 'var(--dt-size-400-negative)' : '0' }`,
          `{ margin: compact === true ? 'var(--dt-spacing-100-negative)' : '0' }`,
        ],
        [
          'a ternary branch inside the value does not end the declaration',
          `{ margin: compact ? dense : wide ? 'var(--dt-size-400)' : 'var(--dt-size-400-negative)' }`,
          `{ margin: compact ? dense : wide ? 'var(--dt-spacing-100)' : 'var(--dt-spacing-100-negative)' }`,
        ],
        [
          'a member or variable name in a ternary branch does not end the declaration',
          `{ margin: compact ? theme.width : wide ? $width : 'var(--dt-size-400)' }`,
          `{ margin: compact ? theme.width : wide ? $width : 'var(--dt-spacing-100)' }`,
        ],
        [
          'a name after an operator in a ternary branch does not end the declaration',
          `{ margin: compact ? base + width : 'var(--dt-size-825)' }`,
          `{ margin: compact ? base + width : 'var(--dt-size-825)' }`,
        ],
        [
          'a shorthand may continue on the next line',
          '.x {\n  margin: 0\n    var(--dt-size-400-negative);\n}',
          '.x {\n  margin: 0\n    var(--dt-spacing-100-negative);\n}',
        ],
        [
          'a comment inside the value does not end the declaration',
          '.x { margin: /* note: compact */ var(--dt-size-300-negative); }',
          '.x { margin: /* note: compact */ var(--dt-spacing-50-negative); }',
        ],
        [
          'a preprocessor variable is routed by its name, like a custom property',
          '@badge-padding-x: var(--dt-size-400);',
          '@badge-padding-x: var(--dt-spacing-100);',
        ],
        [
          'a name with an underscore keeps its route',
          '$badge_padding: var(--dt-size-400);',
          '$badge_padding: var(--dt-spacing-100);',
        ],
      ];

      // Two ways to match a comment would backtrack exponentially: about 4s for 24
      // comments, against well under 1ms. (A test timeout can't interrupt a regex.)
      it('a run of comments inside a value does not backtrack exponentially', () => {
        const comments = '/* a */ '.repeat(24);
        const start = Date.now();
        const result = apply(`.x { margin: ${comments}var(--dt-size-400); }`);
        assert.ok(Date.now() - start < 1000, `took ${Date.now() - start}ms`);
        assert.equal(result, `.x { margin: ${comments}var(--dt-spacing-100); }`);
      });

      // A property whose name ends in a routed name keeps that route, as before.
      const prefixedCases = [
        ['scroll-padding-block', '--dt-size-450', '--dt-spacing-150'],
        ['grid-gap', '--dt-size-400', '--dt-spacing-100'],
        ['scroll-margin-top', '--dt-size-400-negative', '--dt-spacing-100-negative'],
        ['-webkit-border-radius', '--dt-size-400', '--dt-size-radius-400'],
      ];

      for (const [prop, from, to] of prefixedCases) {
        it(`${prop}: var(${from}) → var(${to})`, () => {
          assert.equal(apply(`.x { ${prop}: var(${from}); }`), `.x { ${prop}: var(${to}); }`);
        });
      }

      for (const [label, input, expected] of routedCases) {
        it(label, () => {
          assert.equal(apply(input), expected);
        });
      }

      // A routed property keeps a stop it has no token for, rather than falling back to layout.
      const unchangedCases = [
        ['a border-width custom property with no border stop', '.x { --badge-border-width: var(--dt-size-500); }'],
        ['a radius custom property with no radius stop', '.x { --badge-radius: var(--dt-size-700); }'],
      ];

      for (const [label, input] of unchangedCases) {
        it(`left as is: ${label}`, () => {
          assert.equal(apply(input), input);
        });
      }
    });

    // ─── Stylus is skipped (DLT-3932) ─────────────────────────────────────
    //
    // Stylus declarations may omit the colon and the line break ends them, so routing
    // can claim a token for the wrong property. Its size tokens are left for review.

    describe('stylus', () => {
      it('is not in the file patterns', () => {
        assert.ok(config.patterns.every((pattern) => !/styl/.test(pattern)), config.patterns.join(', '));
      });

      for (const lang of ['stylus', 'styl']) {
        it(`a <style lang="${lang}"> block is left as is, and a later CSS block still migrates`, () => {
          const stylus = `<style lang="${lang}">\n.a\n  width: 0\n  margin var(--dt-size-825)\n  top var(--dt-size-500)\n</style>`;
          assert.equal(
            apply(`${stylus}\n<style>\n.b { top: var(--dt-size-500); }\n</style>`),
            `${stylus}\n<style>\n.b { top: var(--dt-layout-25); }\n</style>`,
          );
        });
      }
    });

    // ─── Tokens above the layout scale (DLT-3932) ─────────────────────────
    //
    // No --dt-layout-* token is larger than 1024px, so these are kept and flagged.

    describe('tokens above the layout scale', () => {
      const todo = (stop, px) =>
        `/* TODO: --dt-size-${stop} left as is — ${px} is above the largest --dt-layout-* token (1024px), replace by hand */`;

      const cases = [
        ['layout property', 'max-inline-size: var(--dt-size-1115)', 1115, '1140px'],
        ['property with no route', 'top: var(--dt-size-1200)', 1200, '2048px'],
      ];

      for (const [label, declaration, stop, px] of cases) {
        it(`${label}: ${declaration} is kept with a TODO`, () => {
          assert.equal(apply(`.x { ${declaration}; }`), `.x { ${declaration} ${todo(stop, px)}; }`);
        });
      }

      it('a second run does not add another TODO', () => {
        const once = apply(`.x { max-width: var(--dt-size-1115); }`);
        assert.equal(apply(once), once);
      });
    });
  });
}
