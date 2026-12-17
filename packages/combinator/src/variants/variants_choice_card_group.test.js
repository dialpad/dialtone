import { flushPromises, mount } from '@vue/test-utils';
import { markRaw } from 'vue';
import { DtChoiceCardGroup } from '@dialpad/dialtone-vue';
import docs from '@dialpad/dialtone-vue/component-documentation.json';
import Combinator from '../components/combinator.vue';
import bank from './variants_choice_card_group';

describe('DtChoiceCardGroup variants', () => {
  it('switches modes in place and keeps the first selected card when returning to radios', async () => {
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
    const toggleMode = async () => {
      const multiple = wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
        .find(control => control.props('label') === 'multiple');
      await multiple.get('[role="switch"]').trigger('click');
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
      await toggleMode();
      expect(selected('radio')).toEqual(['starter']);
    } finally {
      wrapper.unmount();
    }
  });
});
