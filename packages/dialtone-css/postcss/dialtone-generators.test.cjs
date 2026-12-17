const postcss = require('postcss');
const dialtoneGenerators = require('./dialtone-generators.cjs');

describe('dialtone-generators', () => {
  describe('When generating utilities', () => {
    it('wraps output in @layer dialtone.utilities', async () => {
      const input = `
        :root {
          --dt-color-foreground-primary: #000;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).toContain('@layer dialtone.utilities');
    });

    it('places color utilities inside the layer', async () => {
      const input = `
        :root {
          --dt-color-foreground-primary: #000;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).toMatch(/@layer dialtone\.utilities\s*\{[\s\S]*\.d-fc-primary[\s\S]*\}/);
    });

    it('places spacing utilities inside the layer', async () => {
      const input = `
        :root {
          --dt-size-400: 8px;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).toMatch(/@layer dialtone\.utilities\s*\{[\s\S]*\.d-mt16[\s\S]*\}/);
    });

    it('does not create utilities before the layer declaration', async () => {
      const input = `
        :root {
          --dt-color-foreground-primary: #000;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      const beforeLayer = result.css.split('@layer dialtone.utilities')[0];
      expect(beforeLayer).not.toMatch(/\.(d-fc-|d-bgc-|d-mt|d-p\d)/);
    });

    it.each([
      ['d-blur', 'filter', 'd-filter-none'],
      ['d-bd-blur', 'backdrop-filter', 'd-bd-filter-none'],
    ])('composes %s utilities and scopes their resets', async (prefix, property, resetClass) => {
      const result = await postcss([dialtoneGenerators()])
        .process(':root { --dt-color-foreground-primary: #000; }', { from: undefined });
      const stops = [1, 25, 50, 75, 100, 200, 250, 400, 600, 800, 1200, 1600];
      const effectVariable = `--d-${property}-blur`;
      const filterValue = `var(${effectVariable},)`;
      const root = postcss.parse(result.css);
      const registrations = [];
      root.walkAtRules('property', registration => {
        if (registration.params === effectVariable) {
          registrations.push(registration.nodes.map(({ prop, value }) => [prop, value]));
        }
      });
      expect(registrations).toEqual([[['syntax', '"*"'], ['inherits', 'false']]]);

      const rules = [];
      root.walkRules(new RegExp(`^\\.(?:${prefix}-|${resetClass}$)`), rule => {
        expect(rule.parent.params).toBe('dialtone.utilities');
        rules.push([rule.selector, rule.nodes.map(({ prop, value, important }) => [prop, value, important])]);
      });
      const compose = [property, filterValue, true];
      expect(rules).toEqual([
        ...stops.map(stop => [`.${prefix}-${stop}`, [[effectVariable, `blur(var(--dt-blur-${stop}))`, true], compose]]),
        [`.${prefix}-none`, [[effectVariable, 'initial', true], compose]],
        [`.${resetClass}`, [[property, 'none', true]]],
      ]);
    });

    it('preserves !important in color utilities', async () => {
      const input = `
        :root {
          --dt-color-foreground-primary: #000;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).toMatch(/\.d-fc-primary\s*\{[^}]*!important[^}]*\}/);
    });

    it('preserves !important in spacing utilities', async () => {
      const input = `
        :root {
          --dt-size-400: 8px;
        }
      `;

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).toMatch(/\.d-mt16\s*\{[^}]*!important[^}]*\}/);
    });
  });

  describe('When processing empty input', () => {
    it('does not add a layer when no utilities are generated', async () => {
      const input = '';

      const result = await postcss([dialtoneGenerators()])
        .process(input, { from: undefined });

      expect(result.css).not.toContain('@layer dialtone.utilities');
    });
  });
});
