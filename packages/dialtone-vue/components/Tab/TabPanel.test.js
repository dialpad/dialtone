import { mount, flushPromises } from '@vue/test-utils';
import DtTabPanel from './TabPanel.vue';

const MOCK_DEFAULT_SLOT = 'Panel Slot';
const MOCK_GROUP_CONTEXT = {
  disabled: false,
  selected: '',
};

const baseProps = {
  id: '1',
  tabId: '2',
};
const baseSlots = { default: MOCK_DEFAULT_SLOT };
const baseProvide = { groupContext: MOCK_GROUP_CONTEXT };

let mockProps = {};
let mockSlots = {};
let mockProvide = {};

describe('DtTabPanel Tests', () => {
  let wrapper;
  let tabPanel;

  const updateWrapper = () => {
    wrapper = mount(DtTabPanel, {
      props: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        provide: { ...baseProvide, ...mockProvide },
      },
    });

    tabPanel = wrapper.find('[data-qa="dt-tab-panel"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
    mockProvide = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('should render the default slot', () => {
      expect(tabPanel.text()).toBe(MOCK_DEFAULT_SLOT);
    });

    describe('Attributes', () => {
      it('id attribute should be content the prop id', () => {
        expect(tabPanel.attributes('id')).toBe(`dt-panel-${baseProps.id}`);
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('Selected state', () => {
      it('default slot should be shown', () => {
        mockProvide = { groupContext: { ...MOCK_GROUP_CONTEXT, selected: baseProps.id } };

        updateWrapper();

        expect(tabPanel.text()).toBe(MOCK_DEFAULT_SLOT);
      });
    });

    describe('Hidden state', () => {
      describe('Hidden by prop', () => {
        it('aria-hidden should be "true"', () => {
          mockProvide = { groupContext: { ...MOCK_GROUP_CONTEXT, selected: baseProps.id } };
          mockProps = { hidden: true };

          updateWrapper();

          expect(tabPanel.attributes('aria-hidden')).toBe('true');
        });
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('Unselected aria-hidden', () => {
      it('aria-hidden should be "false"', () => {
        mockProvide = { groupContext: { ...MOCK_GROUP_CONTEXT, selected: baseProps.id } };

        updateWrapper();

        expect(tabPanel.attributes('aria-hidden')).toBe('false');
      });
    });

    describe('Default A11y Attrs', () => {
      beforeEach(() => {
        mockProvide = { groupContext: { ...MOCK_GROUP_CONTEXT, selected: '' } };

        updateWrapper();
      });

      it('aria-hidden should be "true"', () => {
        expect(tabPanel.attributes('aria-hidden')).toBe('true');
      });

      it('aria-labelledby should be match the tab id', () => {
        expect(tabPanel.attributes('aria-labelledby')).toBe(`dt-tab-${baseProps.tabId}`);
      });

      it('role should be "tabpanel"', () => {
        expect(tabPanel.attributes('role')).toBe('tabpanel');
      });

      it('tabindex should be "0" if the first element is not focusable', () => {
        expect(tabPanel.attributes('tabindex')).toBe('0');
      });
    });

    describe('Panel tabindex from the first focusable element', () => {
      const mountWithContent = async (html) => {
        mockProvide = { groupContext: { ...MOCK_GROUP_CONTEXT, selected: baseProps.id } };
        mockSlots = { default: html };
        updateWrapper();
        await flushPromises();
      };

      it('tabindex should be "-1" when the first element of the panel is focusable', async () => {
        await mountWithContent('<button data-qa="first">One</button><p>text</p>');
        expect(tabPanel.attributes('tabindex')).toBe('-1');
      });

      it('tabindex should be "0" when text comes before the first focusable element', async () => {
        await mountWithContent('<p>text</p><button>One</button>');
        expect(tabPanel.attributes('tabindex')).toBe('0');
      });

      it('skips disabled elements when looking for the first focusable element', async () => {
        await mountWithContent('<button disabled>Off</button><button>On</button>');
        expect(tabPanel.attributes('tabindex')).toBe('0');
      });

      it('counts an element with tabindex="-1" as the first focusable element', async () => {
        await mountWithContent('<div tabindex="-1">Programmatic</div><button>One</button>');
        expect(tabPanel.attributes('tabindex')).toBe('-1');
      });

      it('prefers the checked radio of the group over an unchecked first radio', async () => {
        await mountWithContent(
          '<input type="radio" name="g" value="a"><input type="radio" name="g" value="b" checked>',
        );
        // the candidate is the checked radio, which is not the first element of the panel
        expect(tabPanel.attributes('tabindex')).toBe('0');
      });

      it('treats an unchecked first radio without a name as the first element (known difference)', async () => {
        // The mixin looked up a checked sibling here too; the focustrap utils only do so for named radios.
        await mountWithContent('<input type="radio" value="a"><input type="radio" value="b" checked>');
        expect(tabPanel.attributes('tabindex')).toBe('-1');
      });
    });
  });
});
