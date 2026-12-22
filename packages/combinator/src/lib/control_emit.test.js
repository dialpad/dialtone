import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import DtcControlSelection from '@/src/components/controls/control_selection.vue';
import DtcControlSegmented from '@/src/components/controls/control_segmented.vue';
import { isDocDeprecated } from './control_emit';

describe('control_emit.js', function () {
  it('reads @deprecated as a whole-member deprecation, but not a longer tag name', function () {
    expect(isDocDeprecated({ tags: { deprecated: [{ description: 'Use tone' }] } })).toBe(true);
    expect(isDocDeprecated({ description: '@deprecated Use tone' })).toBe(true);
    expect(isDocDeprecated({ description: '@deprecated-values inverted' })).toBe(false);
    expect(isDocDeprecated({ description: '@deprecatedValue inverted; Use v-dt-mode' })).toBe(false);
  });

  describe('editor emissions', function () {
    it('selection emits null for the \'null\' option and on clear', function () {
      const wrapper = shallowMount(DtcControlSelection, {
        props: { value: 'a', validValues: ['null', 'a'] },
      });

      // Typed, since Enter with nothing typed keeps the current value.
      wrapper.vm.query = 'null';
      wrapper.vm.selectFirst(() => {});
      wrapper.vm.clearValue();

      expect(wrapper.emitted('update:value')).toEqual([[null], [null]]);
    });

    it('segmented emits the original option type, and null on clear', function () {
      const wrapper = shallowMount(DtcControlSegmented, {
        props: { value: true, validValues: [true, false, 'reference'] },
      });

      wrapper.vm.onInput('true');
      wrapper.vm.clearValue();

      expect(wrapper.emitted('update:value')).toEqual([[true], [null]]);
    });
  });
});
