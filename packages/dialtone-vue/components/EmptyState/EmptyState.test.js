import DtEmptyState from './EmptyState.vue';
import { mount } from '@vue/test-utils';
import { DtIllustration } from '@/components/Illustration';
import { DtIcon } from '@/components/Icon';

const MOCK_HEADER_TEXT = 'Nothing to see here';
const MOCK_BODY_TEXT = 'Lorem ipsum dolor sit amet consectetur. Diam in aliquam arcu elit pulvinar morbi lorem ac neque.';
const MOCK_BODY_SLOT = '<h2 data-qa="empty-state-body">Custom body slot</h2>';
const MOCK_ICON_SLOT = '<dt-icon name="accessibility" />';
const MOCK_ILLUSTRATION_SLOT = '<dt-illustration name="mind" />';

const baseProps = {
  headerText: MOCK_HEADER_TEXT,
  bodyText: MOCK_BODY_TEXT,
};

const baseSlots = { body: MOCK_BODY_SLOT };

let mockProps = {};
let mockSlots = {};

describe('DtIllustration Tests', () => {
  let wrapper;
  let illustration;
  let icon;
  let headerText;
  let bodyText;
  let bodySlot;

  const updateWrapper = async () => {
    wrapper = mount(DtEmptyState, {
      props: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        components: {
          DtIllustration,
          DtIcon,
        },
      },
    });

    await vi.dynamicImportSettled();

    illustration = wrapper.find('[data-qa="dt-illustration"]');
    icon = wrapper.find('[data-qa="dt-icon"]');
    [headerText, bodyText] = wrapper.findAll('[data-qa="dt-text"]');
    bodySlot = wrapper.find('[data-qa="empty-state-body"]');
  };

  beforeEach(async () => {
    await updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
  });

  describe('Presentation Tests', () => {
    it('Should render the header text', () => {
      expect(headerText.text()).toBe(MOCK_HEADER_TEXT);
    });

    it('Should render the header text as a div by default', () => {
      expect(headerText.element.tagName).toBe('DIV');
    });

    it('Should render the body text', () => {
      expect(bodyText.text()).toBe(MOCK_BODY_TEXT);
    });

    it('Should render the custom body slot', () => {
      expect(bodySlot.html()).toBe(MOCK_BODY_SLOT);
    });

    it('Should render size classes in wrapper', () => {
      expect(wrapper.attributes('data-qa')).toBe('dt-stack');
      expect(wrapper.classes().includes('d-empty-state', 'd-empty-state--size-lg')).toBe(true);
    });

    it('Should render correct headline classes in header text', () => {
      expect(headerText.classes().includes('d-text-headline--2xl')).toBe(true);
    });

    it('Should render correct body classes in body text', () => {
      expect(bodyText.classes().includes('d-text-body--lg')).toBe(true);
    });
  });

  describe('Accessibility Tests', () => {
    it.each([1, 2, 3, 4, 5, 6])('Should render header text as heading level %i', async (level) => {
      mockProps = { headingLevel: level };

      await updateWrapper();

      expect(headerText.element.tagName).toBe(`H${level}`);
      expect(headerText.text()).toBe(MOCK_HEADER_TEXT);
      expect(headerText.classes()).toEqual(expect.arrayContaining([
        'd-text',
        'd-text-headline--2xl',
        'd-text--wrap-balance',
        'd-empty-state__header-text',
      ]));
    });

    it.each(['1', '2', '3', '4', '5', '6'])('Should render header text as heading when headingLevel is "%s"', async (level) => {
      mockProps = { headingLevel: level };

      await updateWrapper();

      expect(headerText.element.tagName).toBe(`H${level}`);
    });

    it('Should preserve size-specific headline classes when headingLevel is set', async () => {
      mockProps = { size: 200, headingLevel: 2 };

      await updateWrapper();

      expect(headerText.element.tagName).toBe('H2');
      expect(headerText.classes()).toEqual(expect.arrayContaining([
        'd-text',
        'd-text-headline--md',
        'd-text--lh-200',
        'd-text--wrap-balance',
        'd-empty-state__header-text',
      ]));
    });

    it('Should update rendered heading element when headingLevel changes and revert to div when unset', async () => {
      await wrapper.setProps({ headingLevel: 3 });
      [headerText, bodyText] = wrapper.findAll('[data-qa="dt-text"]');

      expect(headerText.element.tagName).toBe('H3');

      await wrapper.setProps({ headingLevel: undefined });
      [headerText, bodyText] = wrapper.findAll('[data-qa="dt-text"]');

      expect(headerText.element.tagName).toBe('DIV');
    });
  });

  describe('Numeric size', () => {
    it('Should render correct size class with numeric value', () => {
      mockProps = { size: 200 };

      updateWrapper();

      expect(wrapper.classes()).toContain('d-empty-state--size-sm');
    });
  });

  describe('Interactivity Tests', () => {
    describe('On size change', () => {
      it('Should update size classes in wrapper', () => {
        wrapper.setProps({ size: 'md' });

        expect(wrapper.classes().includes('d-empty-state', 'd-empty-state--size-md')).toBe(true);
      });

      it('Should update headline classes in header text', async () => {
        mockProps = { size: 'md' };

        await updateWrapper();

        expect(headerText.classes().includes('d-text-headline--xl')).toBe(true);
      });

      it('Should update body classes in body text', async () => {
        mockProps = { size: 'md' };

        await updateWrapper();

        expect(bodyText.classes().includes('d-text-body--md')).toBe(true);
      });
    });

    describe('With illustration and icon provided', () => {
      beforeEach(() => {
        mockSlots = {
          illustration: MOCK_ILLUSTRATION_SLOT,
          icon: MOCK_ICON_SLOT,
        };
      });

      it('Should render illustration component on `lg` size and not icon', () => {
        mockProps = { size: 'lg' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(true);
        expect(icon.exists()).toBe(false);
      });

      it('Should render illustration component on `md` size and not icon', () => {
        mockProps = { size: 'md' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(true);
        expect(icon.exists()).toBe(false);
      });

      it('Should render icon component on `sm` size and not illustration', () => {
        mockProps = { size: 'sm' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(false);
        expect(icon.exists()).toBe(true);
        expect(icon.attributes('data-name')).toBe('Accessibility');
      });
    });

    describe('With icon provided but not illustration', () => {
      beforeEach(() => {
        mockSlots = {
          icon: MOCK_ICON_SLOT,
        };
      });

      it('Should render icon component on `lg` size', () => {
        mockProps = { size: 'lg' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(false);
        expect(icon.exists()).toBe(true);
      });

      it('Should render icon component on `md` size', () => {
        mockProps = { size: 'md' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(false);
        expect(icon.exists()).toBe(true);
      });

      it('Should render icon component on `sm` size', () => {
        mockProps = { size: 'sm' };

        updateWrapper();

        illustration = wrapper.find('[data-qa="dt-illustration"]');
        icon = wrapper.find('[data-qa="dt-icon"]');

        expect(illustration.exists()).toBe(false);
        expect(icon.exists()).toBe(true);
      });
    });
  });

  describe('Pass-through class props', () => {
    it('Should apply illustrationClass to the illustration wrapper', async () => {
      mockSlots = { illustration: MOCK_ILLUSTRATION_SLOT };
      mockProps = { illustrationClass: 'my-illustration-class' };

      await updateWrapper();

      const illustrationWrapper = wrapper.find('[data-qa="dt-empty-state-illustration"]');

      expect(illustrationWrapper.classes()).toContain('my-illustration-class');
    });

    it('Should apply iconClass to the icon wrapper', async () => {
      mockSlots = { icon: MOCK_ICON_SLOT };
      mockProps = { size: 'sm', iconClass: 'my-icon-class' };

      await updateWrapper();

      const iconWrapper = wrapper.find('[data-qa="dt-empty-state-icon"]');

      expect(iconWrapper.classes()).toContain('my-icon-class');
    });

    it('Should apply bodyClass to the body slot wrapper', async () => {
      mockProps = { bodyClass: 'my-body-class' };
      mockSlots = { body: MOCK_BODY_SLOT };

      await updateWrapper();

      const bodyWrapper = wrapper.find('[data-qa="dt-empty-state-body-slot"]');

      expect(bodyWrapper.exists()).toBe(true);
      expect(bodyWrapper.classes()).toContain('my-body-class');
      expect(bodyWrapper.find('[data-qa="empty-state-body"]').exists()).toBe(true);
    });
  });

  describe('Validation Tests', () => {
    describe('headingLevel validator', () => {
      it.each([1, 2, 3, 4, 5, 6, '1', '2', '3', '4', '5', '6'])('Should accept valid headingLevel %j', (level) => {
        expect(DtEmptyState.props.headingLevel.validator(level)).toBe(true);
      });

      it.each([0, 7, -1, 1.5, NaN, '', '0', '7', 'h2', true, {}])('Should reject invalid headingLevel %j', (level) => {
        expect(DtEmptyState.props.headingLevel.validator(level)).toBe(false);
      });

      it('Should warn and fall back to rendering a div when given an out-of-range headingLevel', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
          mockProps = { headingLevel: 7 };

          await updateWrapper();

          expect(warnSpy.mock.calls.flat().join(' ')).toContain(
            'Invalid prop: custom validator check failed for prop "headingLevel"',
          );
          expect(headerText.element.tagName).toBe('DIV');
        } finally {
          warnSpy.mockRestore();
        }
      });
    });

    describe('With no bodyText or body slot provided', () => {
      it('Should console.error', () => {
        const message = `DtEmptyState: You should provide either bodyText or content on body slot.`;

        let consoleError = vi.spyOn(console, 'error').mockClear();

        mockProps = { bodyText: undefined };
        mockSlots = { body: '' };

        updateWrapper();

        expect(consoleError).toHaveBeenCalledWith(message);

        consoleError = null;
        console.error.mockRestore();
      });
    });
  });
});
