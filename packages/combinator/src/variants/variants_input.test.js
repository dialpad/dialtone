import { DtInput } from '@dialpad/dialtone-vue';
import docs from '@dialpad/dialtone-vue/component-documentation.json';
import { buildVariantState, computeDisabledMembers } from '../lib/variant_state';
import bank from './variants_input';

describe('DtInput variants', () => {
  it.each([
    [{ type: 'number' }, false],
    [{ type: 'text' }, true],
    [{}, true],
  ])('with %o, rules out stepButtons: %s', (props, expected) => {
    const doc = docs.find(doc => doc.displayName === 'DtInput');
    const { info, options } = buildVariantState(DtInput, doc, bank, 'default');
    const disabled = computeDisabledMembers(info, { ...options.props, ...props }, options.slots);

    expect(disabled.has('stepButtons')).toBe(expected);
  });

  it.each([
    [{ type: 'textarea' }, false],
    [{ type: 'textarea', autoGrow: true }, true],
    [{ type: 'text' }, true],
  ])('with %o, rules out resizable: %s', (props, expected) => {
    const doc = docs.find(doc => doc.displayName === 'DtInput');
    const { info, options } = buildVariantState(DtInput, doc, bank, 'default');
    const disabled = computeDisabledMembers(info, { ...options.props, ...props }, options.slots);

    expect(disabled.has('resizable')).toBe(expected);
  });
});
