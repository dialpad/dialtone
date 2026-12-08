import DtcNode from './node.vue';

import { expect } from 'vitest';
import { compile } from 'vue';
import { mount } from '@vue/test-utils';

vi.mock('vue', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, compile: vi.fn(actual.compile) };
});

describe('node.vue test', function () {
  describe('When the slot template changes while it is being typed', function () {
    // DtcNode caches compiled templates for the whole module, so each test types its own strings.
    let testNumber = 0;
    let VALID;
    let INVALID;
    let NEXT_VALID;

    let wrapper;
    let warn;

    beforeEach(function () {
      testNumber += 1;
      VALID = `<span data-qa="node-output">First ${testNumber}</span>`;
      INVALID = `<span data-qa="node-output">First ${testNumber}</sp`;
      NEXT_VALID = `<span data-qa="node-output">Second ${testNumber}</span>`;
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      compile.mockClear();
      wrapper = mount(DtcNode, { props: { template: VALID } });
    });

    afterEach(function () {
      wrapper.unmount();
      warn.mockRestore();
    });

    it('Should keep the last valid output while the template does not compile', async function () {
      await wrapper.setProps({ template: INVALID });

      expect(wrapper.get('[data-qa="node-output"]').text()).toBe(`First ${testNumber}`);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('Unexpected EOF in tag');
    });

    it('Should render a valid template that follows an invalid one', async function () {
      await wrapper.setProps({ template: INVALID });
      await wrapper.setProps({ template: NEXT_VALID });

      expect(wrapper.get('[data-qa="node-output"]').text()).toBe(`Second ${testNumber}`);
    });

    it('Should warn once per invalid template', async function () {
      await wrapper.setProps({ template: INVALID });
      await wrapper.setProps({ template: VALID });
      await wrapper.setProps({ template: INVALID });

      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('Should keep the last valid output when another preview already saw the invalid template', async function () {
      await wrapper.setProps({ template: INVALID });
      const other = mount(DtcNode, { props: { template: VALID } });
      try {
        await other.setProps({ template: INVALID });

        expect(other.get('[data-qa="node-output"]').text()).toBe(`First ${testNumber}`);
      } finally {
        other.unmount();
      }
    });

    it('Should compile each template once', async function () {
      await wrapper.setProps({ template: INVALID });
      await wrapper.setProps({ template: VALID });
      await wrapper.setProps({ template: INVALID });
      await wrapper.setProps({ template: VALID });

      expect(compile.mock.calls.map(([template]) => template)).toEqual([VALID, INVALID]);
    });
  });

  describe('When the scope changes but the template does not', function () {
    let wrapper;

    beforeEach(function () {
      wrapper = mount(DtcNode, {
        props: {
          template: '<button data-qa="node-output">{{ count }} {{ slotProps.count }} {{ label }}</button>',
          scope: { count: 1 },
          scopeName: 'slotProps',
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
    });

    // A target that re-renders a scoped slot passes a new scope object each time. Remounting the
    // slot would drop focus from whatever the user was interacting with inside it.
    it('Should keep the rendered element and show the new scope', async function () {
      const button = wrapper.get('[data-qa="node-output"]').element;

      await wrapper.setProps({ scope: { count: 2 } });

      expect(wrapper.get('[data-qa="node-output"]').element).toBe(button);
      expect(button.textContent.trim()).toBe('2 2');
    });

    it('Should show a key the scope did not have before', async function () {
      await wrapper.setProps({ scope: { count: 2, label: 'New' } });

      expect(wrapper.get('[data-qa="node-output"]').text()).toBe('2 2 New');
    });
  });

  describe('When the first template does not compile', function () {
    let wrapper;
    let warn;

    beforeEach(function () {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      wrapper = mount(DtcNode, { props: { template: '<span data-qa="node-output">Hel' } });
    });

    afterEach(function () {
      wrapper.unmount();
      warn.mockRestore();
    });

    it('Should render nothing', function () {
      expect(wrapper.find('[data-qa="node-output"]').exists()).toBe(false);
      expect(wrapper.text()).toBe('');
    });
  });

  describe('When a globally registered directive is used in the slot template', function () {
    let wrapper;
    let mountedSpy;

    beforeEach(function () {
      mountedSpy = { called: false };

      wrapper = mount(DtcNode, {
        props: {
          template: '<div v-x-test></div>',
        },
        global: {
          directives: {
            'x-test': {
              mounted () { mountedSpy.called = true; },
            },
          },
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
    });

    it('Should fire the directive mounted hook', function () {
      expect(mountedSpy.called).toBe(true);
    });
  });

  describe('When a component is passed via the library prop', function () {
    let wrapper;

    beforeEach(function () {
      const StubComponent = {
        name: 'StubComponent',
        template: '<span class="stub-rendered">stub</span>',
      };

      wrapper = mount(DtcNode, {
        props: {
          template: '<stub-component />',
          library: { StubComponent },
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
    });

    it('Should render the library component', function () {
      expect(wrapper.find('.stub-rendered').exists()).toBe(true);
    });
  });
});
