import { describe, expect, test } from 'vitest';
import { formatTokenResults, searchTokens } from '../../src/tools/tokens.js';
import type { TokensData } from '../../src/types.js';

// Listed parts first, as in the built data, so ranking has to move the composite up.
const tokens: TokensData = {
  '--dt-shadow-card-1-blur': { light: { value: '0.2rem' } },
  '--dt-shadow-card': { light: { value: '0 0.1rem 0.2rem black' } },
  '--dt-shadow-focus-inset-blur': { light: { value: '0' } },
  '--dt-shadow-focus-inset': { light: { value: '0 0 0 0.2rem blue inset' } },
  '--dt-shadow-focus': { light: { value: '0 0 0 0.2rem blue' } },
  '--dt-spacing-100': { light: { value: '8px' } },
  '--dt-spacing-100-negative': { light: { value: '-0.8rem' } },
  '--dt-checkbox-size-width': { light: { value: '1.6rem' } },
  '--dt-layout-1450': { light: { value: '11.6rem' } },
  '--dt-typography-body-md-font-size': { light: { value: '16px', description: 'Base default medium text style.' } },
  '--dt-text-body-md-font-size': { light: { value: '16px', description: 'Medium body style.' } },
  '--dt-link-color': { light: { value: '#00f' } },
  '--dt-link': { light: { value: 'underline' } },
  '--dt-font-size-200': { light: { value: '16px' } },
  '--dt-checkbox-size-height': { light: { value: '3.2rem' } },
  '--dt-spacing-200': { light: { value: '16px' } },
  '--dt-spacing-200-negative': { light: { value: '-1.6rem' } },
  '--dt-layout-25': { light: { value: '16px' } },
  '--dt-layout-50': { light: { value: '32px' } },
  '--dt-layout-75': { light: { value: '48px' } },
  '--dt-layout-8px': { light: { value: '0.8rem', description: '8px' } },
  '--dt-color-foreground-muted': { light: { value: '#777' } },
  '--dt-color-foreground-muted-inverted': { light: { value: '#999', description: 'Muted text on inverted surfaces.' } },
};
const names = (query: string) => searchTokens(query, tokens).results.map(result => result.name);

describe('natural phrasing', () => {
  test('a CSS property word selects its token family', () => {
    expect(names('padding 16px')).toEqual(['--dt-spacing-200']);
    expect(names('margin 16px')).toEqual(['--dt-spacing-200', '--dt-spacing-200-negative']);
    expect(names('width 32px')).toEqual(['--dt-layout-50']);
    expect(names('muted text')).toEqual(['--dt-color-foreground-muted', '--dt-color-foreground-muted-inverted']);
  });
  test('the property family ranks before a literal word match', () => {
    expect(names('32px height')).toEqual(['--dt-layout-50', '--dt-checkbox-size-height']);
    expect(names('md text')).toEqual(['--dt-text-body-md-font-size', '--dt-typography-body-md-font-size']);
  });
  test('a property word on its own matches only its literal text', () => {
    expect(names('width')).toEqual(['--dt-checkbox-size-width']);
    expect(names('height')).toEqual(['--dt-checkbox-size-height']);
  });
  test.each(['8px height', '.8rem height'])('%s matches whole numbers, not the end of a larger one', query => {
    expect(names(query)).toEqual(['--dt-layout-8px']);
  });
  test('a rem value matches whole numbers too', () => {
    expect(names('1.6rem')).not.toContain('--dt-layout-1450');
  });
  test('a minus sign selects the negative token', () => {
    expect(names('margin -8px')).toEqual(['--dt-spacing-100-negative']);
    expect(names('margin 8px')).toEqual(['--dt-spacing-100', '--dt-spacing-100-negative']);
  });
  test('a composite token ranks before its parts', () => {
    expect(names('card shadow')).toEqual(['--dt-shadow-card', '--dt-shadow-card-1-blur']);
  });
  test('a whole shadow whose name extends another shadow is not a part', () => {
    expect(names('focus shadow')).toEqual(['--dt-shadow-focus-inset', '--dt-shadow-focus', '--dt-shadow-focus-inset-blur']);
  });
  test('only shadows have parts', () => {
    expect(names('link')).toEqual(['--dt-link-color', '--dt-link']);
  });
  test('a query word that names an object property is an ordinary word', () => {
    expect(names('constructor')).toEqual([]);
  });
  test('property words can be turned off, as the mixed CLI search does', () => {
    expect(searchTokens('padding 16px', tokens, { propertyWords: false }).results).toEqual([]);
  });
});

describe('closest matches (opt-in)', () => {
  const closest = (query: string, data = tokens) => searchTokens(query, data, { closestMatches: true });

  test('when no token matches every word, the closest matches return with a note', () => {
    const { results, notes } = closest('card shadow elevation');
    expect(results.map(result => result.name)).toEqual(['--dt-shadow-card', '--dt-shadow-card-1-blur']);
    expect(notes).toContain('No token matched every word of "card shadow elevation"; the closest tokens match 2 of 3 words.');
    expect(closest('card shadow').notes).toEqual([]);
  });
  test('without the option, a partial match still returns nothing', () => {
    expect(searchTokens('card shadow elevation', tokens)).toEqual({ results: [], notes: [] });
  });
  test('a token name that does not exist returns nothing', () => {
    expect(closest('--dt-shadow-bogus').results).toEqual([]);
  });
  test('the closest matches come from the token text, not from a property family', () => {
    const withBorder = { ...tokens, '--dt-size-border-100': { light: { value: '0.1rem' } } };
    expect(closest('border width', withBorder).results.map(result => result.name)).toEqual(['--dt-checkbox-size-width', '--dt-size-border-100']);
  });
  test('no note when every closest match is deprecated', () => {
    const deprecated = { '--dt-shadow-card': { light: { value: 'none' }, metadata: { deprecated: true } } };
    expect(closest('card shadow elevation', deprecated).notes).not.toContainEqual(expect.stringContaining('No token matched'));
  });
});

test.each([
  ['--dt-spacing-400', 'padding: var(--dt-spacing-400)', '0.8rem'],
  ['--dt-color-foreground-primary', 'color: var(--dt-color-foreground-primary)', '#111'],
  ['--dt-color-surface-primary', 'background-color: var(--dt-color-surface-primary)', '#fff'],
  ['--dt-color-border-default', 'border-color: var(--dt-color-border-default)', '#aaa'],
  ['--dt-color-border-ai', 'var(--dt-color-border-ai) — choose a property', 'linear-gradient(red, blue)'],
  ['--dt-font-family-body', 'var(--dt-font-family-body) — choose a property'],
])('formats valid token-property guidance for %s', (name, usage, value = 'example') => {
  const output = formatTokenResults([{
    type: 'design-token', name, metadata: null,
    details: { allThemes: { light: { value } } },
  }], name);
  expect(output).toContain(usage);
  if (!name.startsWith('--dt-color-foreground-'))
    expect(output).not.toContain(`Usage: style="color: var(${name})"`);
});
