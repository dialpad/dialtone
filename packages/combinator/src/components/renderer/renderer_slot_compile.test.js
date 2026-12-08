import DtcRendererTarget from './renderer_target.vue';
import DtcNode from '@/src/components/tools/node.vue';

import { expect } from 'vitest';
import { defineComponent, h, markRaw, nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { DtNotice, DtText, DtToast } from '@dialpad/dialtone-vue';

const library = { DtText };

// Mirrors renderer.vue: the target's default slot is rendered by DtcNode from a template string
// that changes as the user types into the slot editor.
function mountPreview (component, bindings) {
  const template = ref('<dt-text>Hello</dt-text>');
  const Host = defineComponent({
    setup () {
      return () => {
        // Read the template in the host's render, as renderer.vue's v-for over renderedSlots does,
        // so a change re-renders the host and reaches the target through renderTarget().
        const slotTemplate = template.value;
        return h(DtcRendererTarget, {
          component: markRaw(component),
          bindings,
          events: [],
        }, {
          default: () => h(DtcNode, { template: slotTemplate, library }),
        });
      };
    },
  });
  const wrapper = mount(Host, {
    attachTo: document.body,
    global: {
      config: {
        // Vue's runtime compiler only warns about template errors in development builds; production
        // builds (the published Combinator) throw them. Throw here too so tests see what the page sees.
        compilerOptions: { onError: compileError => { throw compileError; } },
        // Production Vue logs errors from scheduled renders instead of rethrowing them.
        errorHandler: (err, _instance, info) => { console.error('Vue error', info, err); },
      },
    },
  });
  return { wrapper, template };
}

describe('renderer slot compile errors', function () {
  let warn;
  let error;

  beforeEach(function () {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    error = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(function () {
    warn.mockRestore();
    error.mockRestore();
  });

  it.each([
    { name: 'DtToast', component: DtToast, bindings: { open: true, headerText: 'Title' }, qa: 'dt-toast' },
    { name: 'DtNotice', component: DtNotice, bindings: { headerText: 'Title' }, qa: 'notice' },
  ])('$name recovers after slot markup is invalid mid-typing', async ({ component, bindings, qa }) => {
    const { wrapper, template } = mountPreview(component, bindings);
    try {
      await flushPromises();
      expect(wrapper.get(`[data-qa="${qa}"]`).text()).toContain('Hello');

      template.value = '<dt-text>Hello</dt-t';
      await nextTick();
      await flushPromises();
      const renderingWarnings = () => warn.mock.calls
        .filter(([message]) => String(message).startsWith('Rendering warning'));
      const vueErrors = () => error.mock.calls.filter(([message]) => message === 'Vue error');
      const warningsAfterInvalid = renderingWarnings().length;
      const errorsAfterInvalid = vueErrors().length;

      template.value = '<dt-text>Hello</dt-text>';
      await nextTick();
      await flushPromises();

      expect(renderingWarnings().length).toBe(warningsAfterInvalid);
      expect(vueErrors().length).toBe(errorsAfterInvalid);
      expect(wrapper.text()).not.toContain('Invalid combination');
      expect(wrapper.get(`[data-qa="${qa}"]`).text()).toContain('Hello');
    } finally {
      wrapper.unmount();
    }
  });
});
