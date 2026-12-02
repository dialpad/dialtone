import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import DtcControlSelection from '@/src/components/controls/control_selection.vue';
import DtcControlSegmented from '@/src/components/controls/control_segmented.vue';
import {
  CLEARED_VALUE,
  isClearableMember,
  isDocDeprecated,
  segmentedValueMap,
  selectionEmitValue,
} from './control_emit';

describe('control_emit.js', function () {
  it('maps the selection option \'null\' to null and passes other options through', function () {
    expect(selectionEmitValue('null')).toBe(null);
    expect(selectionEmitValue(false)).toBe(false);
    expect(selectionEmitValue('200')).toBe('200');
  });

  it('maps segmented strings back to the original option types', function () {
    expect(segmentedValueMap([true, false, 'reference', 200])).toEqual({
      true: true, false: false, reference: 'reference', 200: 200,
    });
  });

  it('treats only optional members without a concrete default as clearable', function () {
    expect(isClearableMember({})).toBe(true);
    expect(isClearableMember({ defaultValue: '' })).toBe(true);
    expect(isClearableMember({ defaultValue: 'md' })).toBe(false);
    expect(isClearableMember({ defaultValue: 'md', clearable: true })).toBe(true);
    expect(isClearableMember({ required: true })).toBe(false);
  });

  it('reads @deprecated as a whole-member deprecation, but not a longer tag name', function () {
    expect(isDocDeprecated({ tags: { deprecated: [{ description: 'Use tone' }] } })).toBe(true);
    expect(isDocDeprecated({ description: '@deprecated Use tone' })).toBe(true);
    expect(isDocDeprecated({ description: '@deprecated-values inverted' })).toBe(false);
    expect(isDocDeprecated({ description: '@deprecatedValue inverted; Use v-dt-mode' })).toBe(false);
  });

  describe('editors emit the helper values', function () {
    it('selection emits the mapped option and the cleared value', function () {
      const wrapper = shallowMount(DtcControlSelection, {
        props: { value: 'a', validValues: ['null', 'a'] },
      });

      wrapper.vm.selectFirst(() => {});
      wrapper.vm.clearValue();

      expect(wrapper.emitted('update:value')).toEqual([[selectionEmitValue('null')], [CLEARED_VALUE]]);
    });

    it('segmented emits the original option type and the cleared value', function () {
      const wrapper = shallowMount(DtcControlSegmented, {
        props: { value: true, validValues: [true, false, 'reference'] },
      });

      wrapper.vm.onInput('true');
      wrapper.vm.clearValue();

      expect(wrapper.emitted('update:value')).toEqual([[true], [CLEARED_VALUE]]);
    });
  });
});
