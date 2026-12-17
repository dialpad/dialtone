import { flushPromises, mount } from '@vue/test-utils';
import { markRaw } from 'vue';
import { DtChoiceCardGroup } from '@dialpad/dialtone-vue';
import docs from '@dialpad/dialtone-vue/component-documentation.json';
import Combinator from '../components/combinator.vue';
import bank from './variants_choice_card_group';

describe('DtChoiceCardGroup variants', () => {
  it('keeps the first selected card editable when switching from RAW back to radios', async () => {
    const wrapper = mount(Combinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtChoiceCardGroup),
        documentation: docs.find(doc => doc.displayName === 'DtChoiceCardGroup'),
        variants: bank,
      },
      global: {
        directives: { 'dt-focustrap': {}, 'dt-scrollbar': {} },
        stubs: { DtcCodePanel: true },
      },
    });
    const control = label => wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
      .find(item => item.props('label') === label);
    const toggleMode = async () => {
      await control('multiple').get('[role="switch"]').trigger('click');
      await flushPromises();
    };
    const selected = type => wrapper.findAll(`.dialtone-playground__component input[type="${type}"]:checked`)
      .map(input => input.element.value);
    try {
      await flushPromises();
      await toggleMode();
      expect(selected('checkbox')).toEqual(['team']);
      await wrapper.get('.dialtone-playground__component input[value="starter"]').setValue(true);
      expect(selected('checkbox')).toEqual(['starter', 'team']);
      await control('model-value').findAll('button').find(button => button.text() === 'RAW').trigger('click');
      expect(control('model-value').find('textarea').exists()).toBe(true);
      await toggleMode();
      expect(selected('radio')).toEqual(['starter']);
      const input = control('model-value').get('input[type="text"]');
      expect(input.element.value).toBe('starter');
      await input.setValue('business');
      await flushPromises();
      expect(selected('radio')).toEqual(['business']);
    } finally {
      wrapper.unmount();
    }
  });
});
