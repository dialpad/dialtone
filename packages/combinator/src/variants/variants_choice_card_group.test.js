import { computeDisabledMembers, mergeVariantData } from '../lib/variant_state';
import bank from './variants_choice_card_group';

// multiple changes the shape of modelValue, so the presets own it: the control is locked, never disabled.
// A disabled member is left out of the preview's bindings and the copied code.
describe('DtChoiceCardGroup variants', () => {
  const infoFor = presetName => {
    const info = { props: [{ name: 'multiple' }, { name: 'layout' }, { name: 'columns' }], slots: [] };
    mergeVariantData(info, bank.defaults);
    mergeVariantData(info, bank[presetName]);
    info.exclusions = bank.exclusions;
    return info;
  };

  const multiplePresets = ['multiple', 'custom slots', 'at most two'];

  it.each(multiplePresets)('keeps multiple bound and locked in the %s preset', presetName => {
    const info = infoFor(presetName);

    expect(computeDisabledMembers(info, { multiple: true }, {}).has('multiple')).toBe(false);
    expect(info.props.find(prop => prop.name === 'multiple').lockControl).toBe(true);
  });
});
