import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { useAccessibleNameWarning } from './useAccessibleNameWarning';

const MISSING_NAME_WARNING = '[Dialtone] DtTestHost: provide aria-label or aria-labelledby for accessibility.';

// aria-label is a prop and aria-labelledby a fallthrough attr, the same split the progress components use.
const TestHost = defineComponent({
  name: 'DtTestHost',
  inheritAttrs: false,
  props: { ariaLabel: { type: null, default: undefined } },
  setup (props, { attrs }) {
    useAccessibleNameWarning('DtTestHost', () => props.ariaLabel, attrs);
    return () => h('div', { 'data-qa': 'test-host' });
  },
});

let mockProps = {};
let mockAttrs = {};

describe('useAccessibleNameWarning Tests', () => {
  let wrapper;
  let info;

  const updateWrapper = () => {
    wrapper = mount(TestHost, {
      props: { ...mockProps },
      attrs: { ...mockAttrs },
    });
  };

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    vi.restoreAllMocks();
  });

  describe('Validation Tests', () => {
    describe('When there is no usable accessible name', () => {
      it.each([
        ['neither aria-label nor aria-labelledby is given', {}, {}],
        ['aria-label is only whitespace', { ariaLabel: '  ' }, {}],
        ['aria-labelledby is only whitespace', {}, { 'aria-labelledby': ' ' }],
      ])('warns with the component name when %s', (_, props, attrs) => {
        mockProps = props;
        mockAttrs = attrs;
        updateWrapper();

        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is given', () => {
      it('does not warn', () => {
        mockProps = { ariaLabel: 'Upload progress' };
        updateWrapper();

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is given', () => {
      it('does not warn', () => {
        mockAttrs = { 'aria-labelledby': 'upload-label' };
        updateWrapper();

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is removed after mount', () => {
      it('warns', async () => {
        mockAttrs = { 'aria-labelledby': 'upload-label' };
        updateWrapper();
        expect(info).not.toHaveBeenCalled();

        await wrapper.setProps({ 'aria-labelledby': undefined });

        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is not a string', () => {
      it('still mounts', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockProps = { ariaLabel: false };

        expect(updateWrapper).not.toThrow();
        expect(wrapper.find('[data-qa="test-host"]').exists()).toBe(true);
        expect(error).not.toHaveBeenCalled();
      });
    });
  });
});
