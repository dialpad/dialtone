import { describe, expect, it } from 'vitest';
import { resolvePropDeclarations, resolveProps, validateCandidate } from './vue_props';

describe('vue_props.js', () => {
  it('lets own props beat mixins, a later mixin beat an earlier one, and mixins beat extends', () => {
    const declarations = resolvePropDeclarations({
      extends: { props: { a: { default: 'extends' }, b: { default: 'extends' }, c: { default: 'extends' } } },
      mixins: [
        { props: { b: { default: 'first' }, c: { default: 'first' } } },
        { props: { c: { default: 'second' } } },
      ],
      props: { a: { default: 'own' }, 'data-qa': String },
    });

    expect(resolveProps(declarations, {})).toEqual({ a: 'own', b: 'first', c: 'second', dataQa: undefined });
  });

  it('casts an absent or empty Boolean prop the way Vue does', () => {
    const declarations = resolvePropDeclarations({ props: { open: Boolean, label: [String, Boolean] } });

    expect(resolveProps(declarations, {})).toEqual({ open: false, label: false });
    expect(resolveProps(declarations, { open: '', label: '' })).toEqual({ open: true, label: '' });
  });

  it('calls a default factory unless the type is exactly Function, as Vue does', () => {
    const handler = () => 'handler';
    const declarations = resolvePropDeclarations({
      props: {
        label: { type: [Function, String], default: () => 'fallback' },
        onSave: { type: Function, default: handler },
      },
    });

    expect(resolveProps(declarations, {})).toEqual({ label: 'fallback', onSave: handler });
  });

  it('accepts null on an optional prop, checks the type, and counts a throwing validator as a rejection', () => {
    const declarations = resolvePropDeclarations({
      props: {
        size: { type: Number, validator: value => value.toFixed(0) === '1' },
        shape: { type: Object, validator: value => value.kind.length > 0 },
      },
    });

    expect(validateCandidate(declarations, {}, 'size', null)).toBe(null);
    expect(validateCandidate(declarations, {}, 'size', '1')).toBe('its type is not declared');
    expect(validateCandidate(declarations, {}, 'size', 2)).toBe('the validator rejects it');
    expect(validateCandidate(declarations, {}, 'shape', {})).toMatch(/^the validator throws/);
  });

  it('keeps a bound undefined bound, so a Boolean prop isn\'t cast to false', () => {
    const declarations = resolvePropDeclarations({
      props: { compact: { type: Boolean, validator: value => value !== false } },
    });

    expect(validateCandidate(declarations, {}, 'compact', undefined)).toBe(null);
    expect(validateCandidate(declarations, {}, 'compact', false)).toBe('the validator rejects it');
  });
});
