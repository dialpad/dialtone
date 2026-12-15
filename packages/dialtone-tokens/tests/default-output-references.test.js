import { describe, expect, it } from 'vitest';
import { defaultOutputReferences } from '../dialtone-transforms.js';

describe('defaultOutputReferences', () => {
  it('returns false for avatar.anchor.hue so it is emitted as a numeric hue', () => {
    const token = { path: ['avatar', 'anchor', 'hue'], original: { value: '{shell.base.color.accent}' } };
    expect(defaultOutputReferences(token)).toBe(false);
  });

  it('returns false for tokens modified via studio tokens', () => {
    const token = {
      path: ['color', 'foo'],
      original: { value: '{color.bar}' },
      $extensions: { 'studio.tokens': { modify: { type: 'alpha', value: '0.5' } } },
    };
    expect(defaultOutputReferences(token)).toBe(false);
  });

  it('returns false for boxShadow colors', () => {
    const token = {
      path: ['shadow', 'color'],
      type: 'color',
      original: { value: '{color.bar}' },
      $extensions: { 'studio.tokens': { originalType: 'boxShadow' } },
    };
    expect(defaultOutputReferences(token)).toBe(false);
  });

  it('returns false for {material.*} references', () => {
    const token = { path: ['color', 'foo'], original: { value: '{material.color.bar}' } };
    expect(defaultOutputReferences(token)).toBe(false);
  });

  it('returns true for an ordinary reference', () => {
    const token = { path: ['color', 'foo'], type: 'color', original: { value: '{color.bar}' } };
    expect(defaultOutputReferences(token)).toBe(true);
  });
});
