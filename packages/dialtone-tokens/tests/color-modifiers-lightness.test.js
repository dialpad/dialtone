import { describe, expect, it } from 'vitest';
import { transformColorModifiers } from '@tokens-studio/sd-transforms';
import { registerRelativeColorWrap } from '../dialtone-transforms.js';

// The real sd-transforms modifier, registered the way sd-transforms registers it,
// so the wrap is exercised against the same colorjs.io maths the build uses.
function wrappedColorModifiers () {
  const registered = {};
  const fakeStyleDictionary = {
    hooks: {
      transforms: {
        'ts/color/modifiers': { type: 'value', transitive: true, transform: (token) => transformColorModifiers(token) },
      },
    },
    registerTransform: (transform) => { registered[transform.name] = transform; },
  };
  registerRelativeColorWrap(fakeStyleDictionary);
  return {
    wrapped: registered['ts/color/modifiers'].transform,
    original: fakeStyleDictionary.hooks.transforms['ts/color/modifiers'].transform,
  };
}

// `shell.color.foreground.strong` in dp dark: lighten .8 in oklch on L = 0.9244.
const lightenToken = (amount) => ({
  value: 'oklch(0.9244 0.0029 84.56)',
  type: 'color',
  $extensions: { 'studio.tokens': { modify: { type: 'lighten', value: amount, space: 'oklch' } } },
});

const oklchParts = (value) => value.match(/^oklch\((\S+) (\S+) (\S+)\)$/).slice(1);

describe('ts/color/modifiers wrap', () => {
  it('clamps an oklch lightness above 1 to 1 and keeps chroma and hue', () => {
    const { wrapped, original } = wrappedColorModifiers();
    const [, chroma, hue] = oklchParts(original(lightenToken(0.8)));
    expect(wrapped(lightenToken(0.8))).toBe(`oklch(1 ${chroma} ${hue})`);
  });

  it('leaves an oklch lightness inside [0, 1] untouched', () => {
    const { wrapped, original } = wrappedColorModifiers();
    const expected = original(lightenToken(0.05));
    expect(Number(oklchParts(expected)[0])).toBeLessThanOrEqual(1);
    expect(wrapped(lightenToken(0.05))).toBe(expected);
  });

  it('clamps an oklch lightness below 0 to 0', () => {
    const { wrapped, original } = wrappedColorModifiers();
    const darkenToken = () => ({
      ...lightenToken(0),
      $extensions: { 'studio.tokens': { modify: { type: 'darken', value: 1.5, space: 'oklch' } } },
    });
    const [lightness, chroma, hue] = oklchParts(original(darkenToken()));
    expect(Number(lightness)).toBeLessThan(0);
    expect(wrapped(darkenToken())).toBe(`oklch(0 ${chroma} ${hue})`);
  });
});
