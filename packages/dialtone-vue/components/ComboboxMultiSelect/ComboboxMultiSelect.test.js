import { h, mergeProps } from 'vue';
import { mount } from '@vue/test-utils';
import DtChip from '@/components/Chip/Chip.vue';
import DtComboboxMultiSelect from './ComboboxMultiSelect.vue';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { flushPromises } from '@/common/utils';
import SrOnlyCloseButtonComponent from '@/common/sr_only_close_button.vue';

// Constants
const baseProps = {
  showList: true,
  label: 'Label Text',
};

describe('DtComboboxMultiSelect Tests', () => {
  // Wrappers
  let wrapper;
  let chips;
  let input;
  let inputLabel;
  let inputDescription;
  let validationMsg;
  let srOnlyCloseBtn;
  let popoverContainer;

  // Environment
  let props = baseProps;
  let attrs = {};
  let slots = {};
  let provide = {};

  // Helpers
  const _setChildWrappers = () => {
    chips = wrapper.findAll('[data-qa="dt-chip"]');
    input = wrapper.find('[data-qa="dt-input-input"]');
    inputLabel = wrapper.find('[data-qa="dt-input-label"]');
    inputDescription = wrapper.find('[data-qa="dt-input-description"]');
    validationMsg = wrapper.find('[data-qa="validation-message"]');
    srOnlyCloseBtn = wrapper.findComponent(SrOnlyCloseButtonComponent);
    popoverContainer = wrapper.find('[data-qa="dt-popover-container"]');
  };

  const _setWrappers = () => {
    wrapper = mount(DtComboboxMultiSelect, {
      props,
      slots,
      attrs,
      global: {
        stubs: {
          transition: false,
        },
      },
      provide,
      attachTo: document.body,
    });
    _setChildWrappers();
  };

  // Setup
  beforeAll(() => {
    // RequestAnimationFrame and cancelAnimationFrame are undefined in the scope
    // Need to mock them to avoid error
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  beforeEach(() => {
    _setWrappers();
  });

  // Teardown
  afterEach(() => {
    props = baseProps;
    attrs = {};
    slots = {};
    provide = {};
    wrapper.unmount();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });
    it('should render the input', () => {
      expect(input.exists()).toBe(true);
    });
    it('should render the input label', () => {
      expect(inputLabel.exists()).toBe(true);
    });
    it('should not render the chip if no selection', () => {
      expect(chips.length).toBe(0);
    });

    describe('When description is provided', () => {
      beforeEach(async () => {
        await wrapper.setProps({ description: 'Description Text' });
        _setChildWrappers();
      });
      it('should render description', async () => {
        expect(inputDescription.exists()).toBe(true);
      });
    });

    describe('When disabled prop is used', () => {
      it('should have input enabled by default', () => {
        expect(input.attributes('disabled')).toBeUndefined();
      });

      it('should disable the input when disabled is true', async () => {
        await wrapper.setProps({ disabled: true });
        _setChildWrappers();
        expect(input.attributes('disabled')).toBeDefined();
      });
    });

    describe('When showLabel prop is false', () => {
      beforeEach(async () => {
        await wrapper.setProps({ showLabel: false });
        _setChildWrappers();
      });
      it('should not render label', async () => {
        expect(inputLabel.exists()).toBe(false);
      });
      it(
        'should still set aria-label even if label visible is false',
        async () => {
          expect(input.attributes('aria-label')).toEqual(baseProps.label);
        },
      );
    });

    describe('Should render the chips if any selection', () => {
      // Test Setup
      beforeEach(async () => {
        await wrapper.setProps({ selectedItems: ['1', '2'] });
        _setChildWrappers();
      });

      it('should render the chip component', () => {
        expect(chips.length).toBeGreaterThan(0);
      });

      it('should be two chip components', () => {
        expect(chips.length).toBe(2);
      });

      it('should render a remove button for each chip', () => {
        expect(wrapper.findAll('[data-qa="dt-chip-close"]').length).toBe(2);
      });

      it('should name each remove button after its item', () => {
        const labels = wrapper.findAll('[data-qa="dt-chip-close"]').map(button => button.attributes('aria-label'));

        // Fluent wraps the item in bidi isolation marks.
        expect(labels).toEqual(['Remove \u20681\u2069', 'Remove \u20682\u2069']);
      });

      it('should name a numeric item as written, without number formatting', async () => {
        await wrapper.setProps({ selectedItems: [1234] });

        expect(wrapper.find('[data-qa="dt-chip-close"]').attributes('aria-label')).toBe('Remove \u20681234\u2069');
      });
    });
  });

  describe('Label target Tests', () => {
    const labelControl = () => wrapper.find('[data-qa="dt-input-label-wrapper"]').element.control;

    it('should keep the text box as the label\'s control after the first item is added', async () => {
      await wrapper.setProps({ selectedItems: ['1'] });
      await flushPromises();
      _setChildWrappers();

      expect(labelControl()).toBe(input.element);
    });

    it('should keep the text box as the label\'s control after the items are cleared and added again', async () => {
      await wrapper.setProps({ selectedItems: ['1'] });
      await wrapper.setProps({ selectedItems: [] });
      await wrapper.setProps({ selectedItems: ['2'] });
      await flushPromises();
      _setChildWrappers();

      expect(labelControl()).toBe(input.element);
    });
  });

  describe('Accessibility Tests', () => {
    let firstChip;
    let secondChip;
    beforeEach(async () => {
      await wrapper.setProps({ selectedItems: ['1', '2'] });
      _setChildWrappers();
      firstChip = chips.at(0);
      secondChip = chips.at(1);
    });

    describe('Should navigate between chips', () => {
      describe('When second chip is focused', () => {
        beforeEach(async () => {
          await secondChip.trigger('focus');
        });

        describe('When LEFT key is pressed', () => {
          beforeEach(async () => {
            await secondChip.trigger('keydown', { code: 'arrowleft' });
          });

          it('should focus the first chip', () => {
            expect(document.activeElement).toBe(firstChip.element);
          });
        });
      });

      describe('When first chip is focused', () => {
        beforeEach(async () => {
          await firstChip.trigger('focus');
        });

        describe('When RIGHT key is pressed', () => {
          beforeEach(async () => {
            await firstChip.trigger('keydown', { code: 'arrowright' });
          });

          it('should focus the second chip', () => {
            expect(document.activeElement).toBe(secondChip.element);
          });
        });
      });
    });

    describe('Should navigate between last chip and input', () => {
      let lastChip;
      beforeEach(async () => {
        await wrapper.setProps({ selectedItems: ['1'] });
        lastChip = chips.at(0);
      });

      describe('When input is focused', () => {
        beforeEach(async () => {
          await input.trigger('focus');
        });

        describe('When LEFT key is pressed', () => {
          beforeEach(async () => {
            input.trigger('keydown', { key: 'ArrowLeft' });
          });

          it('should focus the last chip', () => {
            expect(document.activeElement).toBe(lastChip.element);
          });
        });

        describe('When input contains text and LEFT key is pressed', () => {
          it('should not call moveFromInputToChip when input has text', async () => {
            const spy = vi.spyOn(wrapper.vm, 'moveFromInputToChip');
            await input.setValue('a');
            await input.trigger('keydown', { key: 'ArrowLeft' });
            expect(spy).not.toHaveBeenCalled();
          });
        });

        describe('When BACKSPACE key is pressed', () => {
          beforeEach(async () => {
            input.trigger('keydown', { key: 'Backspace' });
          });

          it('should focus the last chip', () => {
            expect(document.activeElement).toBe(lastChip.element);
          });
        });

        describe('When input contains text and BACKSPACE key is pressed', () => {
          it('should not call moveFromInputToChip when input has text', async () => {
            const spy = vi.spyOn(wrapper.vm, 'moveFromInputToChip');
            await input.setValue('a');
            await input.trigger('keydown', { key: 'Backspace' });
            expect(spy).not.toHaveBeenCalled();
          });
        });
      });

      describe('When the last chip is focused', () => {
        beforeEach(async () => {
          lastChip.trigger('focus');
        });

        describe('When RIGHT key is pressed', () => {
          beforeEach(async () => {
            lastChip.trigger('keydown', { code: 'arrowright' });
          });

          it('should focus the input', () => {
            expect(document.activeElement).toBe(input.element);
          });
        });
      });
    });

    describe('ARIA validation wiring', () => {
      describe('When a critical validation message is provided', () => {
        beforeEach(async () => {
          await wrapper.setProps({
            maxSelected: 1,
            maxSelectedMessage: [{ message: 'Too many selected', type: VALIDATION_MESSAGE_TYPES.CRITICAL }],
            selectedItems: ['item1', 'item2'],
          });
          await flushPromises();
          _setChildWrappers();
        });

        it('should set aria-invalid on the input', () => {
          expect(input.attributes('aria-invalid')).toBe('true');
        });

        it('should set aria-describedby on the input pointing to the messages container', () => {
          const messagesContainer = wrapper.find('[data-qa="validation-messages-container"]');
          expect(input.attributes('aria-describedby')).toBe(messagesContainer.attributes('id'));
        });
      });

      describe('When no validation messages are provided', () => {
        it('should not set aria-invalid on the input', () => {
          expect(input.attributes('aria-invalid')).toBeUndefined();
        });

        it('should not set aria-describedby on the input', () => {
          expect(input.attributes('aria-describedby')).toBeUndefined();
        });
      });
    });
  });

  describe('Interactivity Tests', () => {
    beforeEach(async () => {
      await wrapper.setProps({ selectedItems: ['1'] });
      _setChildWrappers();
    });

    it(
      'Should emit "remove" event when close the chip and focus back to input',
      () => {
        const chip = chips.at(0);
        chip.trigger('keydown', { code: 'delete' });
        expect(wrapper.emitted().remove[0][0]).toBe('1');
        expect(document.activeElement).toBe(input.element);
      },
    );

    describe('When list is open', () => {
      beforeEach(async () => {
        await input.trigger('focus');
        _setChildWrappers();
      });

      it('Should contain anchor-opened class', () => {
        expect(popoverContainer.classes('d-popover__anchor--opened')).toBe(true);
      });

      it('Should contain a visually hidden close button', async () => {
        expect(srOnlyCloseBtn.exists()).toBe(true);
      });

      describe('When visually hidden close button is clicked', () => {
        beforeEach(async () => {
          await srOnlyCloseBtn.trigger('click');
        });

        it('Should not contain anchor-opened class', () => {
          expect(popoverContainer.classes('d-popover__anchor--opened')).toBe(false);
        });
      });
    });
  });

  describe('Input Key Event Tests', () => {
    beforeEach(async () => {
      // Establish the "while input is focused" precondition the spec describes
      // before each keydown trigger. Nested describes that target chips manage
      // their own keydown source — triggering focus on the input is a no-op
      // for those code paths.
      await input.trigger('focus');
    });

    it('Should emit "escape" when Escape is pressed while input is focused', async () => {
      await input.trigger('keydown', { key: 'Escape' });
      expect(wrapper.emitted('escape').length).toBe(1);
    });

    it('Should emit "escape" with a KeyboardEvent payload', async () => {
      await input.trigger('keydown', { key: 'Escape' });
      expect(wrapper.emitted('escape')[0][0]).toBeInstanceOf(KeyboardEvent);
    });

    it('Should emit "enter" when Enter is pressed while input is focused', async () => {
      await input.trigger('keydown', { key: 'Enter', code: 'Enter' });
      expect(wrapper.emitted('enter').length).toBe(1);
    });

    it('Should emit "enter" with a KeyboardEvent payload', async () => {
      await input.trigger('keydown', { key: 'Enter', code: 'Enter' });
      expect(wrapper.emitted('enter')[0][0]).toBeInstanceOf(KeyboardEvent);
    });

    it('Should emit "enter" when NumpadEnter is pressed while input is focused', async () => {
      // event.key normalizes NumpadEnter to 'Enter'; using event.code would miss this.
      await input.trigger('keydown', { key: 'Enter', code: 'NumpadEnter' });
      expect(wrapper.emitted('enter').length).toBe(1);
    });

    describe('When a key is pressed in the input', () => {
      beforeEach(async () => {
        await input.trigger('keydown', { key: 'Tab', code: 'Tab' });
      });

      it('Should emit "keydown" once', () => {
        expect(wrapper.emitted('keydown').length).toBe(1);
      });

      it('Should emit "keydown" with a KeyboardEvent payload', () => {
        expect(wrapper.emitted('keydown')[0][0]).toBeInstanceOf(KeyboardEvent);
      });
    });

    it.each([
      { key: 'Escape', code: 'Escape' },
      { key: 'Enter', code: 'Enter' },
      { key: 'Enter', code: 'NumpadEnter' },
    ])('Should emit "keydown" for key=$key code=$code', async ({ key, code }) => {
      await input.trigger('keydown', { key, code });
      expect(wrapper.emitted('keydown').length).toBe(1);
    });

    describe('When chips are present', () => {
      beforeEach(async () => {
        await wrapper.setProps({ selectedItems: ['1'] });
        _setChildWrappers();
      });

      describe.each([
        { key: 'Escape', semanticEvent: 'escape' },
        { key: 'Enter', semanticEvent: 'enter' },
      ])('When $key is pressed while a chip is focused', ({ key, semanticEvent }) => {
        beforeEach(async () => {
          await chips.at(0).trigger('keydown', { key, code: key });
        });

        it('Should emit "chip-keydown" from the chip', () => {
          expect(wrapper.emitted('chip-keydown').length).toBe(1);
        });

        it('Should not emit unprefixed "keydown" from the chip', () => {
          expect(wrapper.emitted('keydown')).toBeUndefined();
        });

        it(`Should not emit "${semanticEvent}"`, () => {
          expect(wrapper.emitted(semanticEvent)).toBeUndefined();
        });
      });

      it('Should emit "chip-keydown" when a key is pressed on a chip', async () => {
        await chips.at(0).trigger('keydown', { key: 'ArrowLeft', code: 'ArrowLeft' });
        expect(wrapper.emitted('chip-keydown').length).toBe(1);
      });
    });

    describe('When the component is disabled', () => {
      // Suppressed by the explicit `if (this.disabled) return;` guard in
      // inputListeners.onKeydown — not by native DOM disabled semantics
      // (JSDOM's trigger() fires regardless of the HTML disabled attribute).
      beforeEach(async () => {
        await wrapper.setProps({ disabled: true });
      });

      it('Should not emit "keydown"', async () => {
        await input.trigger('keydown', { key: 'Tab', code: 'Tab' });
        expect(wrapper.emitted('keydown')).toBeUndefined();
      });

      it('Should not emit "escape"', async () => {
        await input.trigger('keydown', { key: 'Escape', code: 'Escape' });
        expect(wrapper.emitted('escape')).toBeUndefined();
      });

      it('Should not emit "enter"', async () => {
        await input.trigger('keydown', { key: 'Enter', code: 'Enter' });
        expect(wrapper.emitted('enter')).toBeUndefined();
      });

      it('Should not emit "chip-keydown" when a key is pressed on a chip', async () => {
        await wrapper.setProps({ selectedItems: ['1'] });
        _setChildWrappers();
        await chips.at(0).trigger('keydown', { key: 'ArrowLeft', code: 'ArrowLeft' });
        expect(wrapper.emitted('chip-keydown')).toBeUndefined();
      });
    });
  });

  describe('Chip Customization Tests', () => {
    const remount = async () => {
      wrapper.unmount();
      _setWrappers();
      await flushPromises();
      _setChildWrappers();
    };

    // Catches chipProps not reaching the chip: the people variant was impossible before.
    it('should apply chipProps to every chip', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo'], chipProps: { variant: 'people' } };
      await remount();
      expect(chips.length).toBe(2);
      chips.forEach(chip => expect(chip.classes()).toContain('d-chip__label--people'));
    });

    // Catches an id in chipProps repeating on every chip: ArrowRight compared ids and jumped to the input.
    it('should move to the next chip on ArrowRight when chipProps has an id', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo', 'Cy'], chipProps: { id: 'shared' } };
      await remount();
      await chips.at(0).trigger('keydown', { code: 'ArrowRight' });
      expect(document.activeElement).toBe(chips.at(1).element);
    });

    // Catches the same id landing on every chip: ids must be unique in the page.
    it('should not repeat an id from chipProps on the chips', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo'], chipProps: { id: 'shared' } };
      await remount();
      expect(document.querySelectorAll('#shared').length).toBe(0);
    });

    // Catches one aria-label naming every chip the same: each chip must be named by its item.
    it('should not give every chip the aria-label from chipProps', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo'], chipProps: { ariaLabel: 'Person' } };
      await remount();
      chips.forEach(chip => expect(chip.attributes('aria-label')).not.toBe('Person'));
    });

    // Catches chipProps overriding what removal and keyboard movement depend on.
    it('should keep the combobox in control of interactive, showClose and size', async () => {
      props = {
        ...baseProps,
        selectedItems: ['Ann', 'Bo'],
        chipProps: { interactive: false, showClose: false, size: 700 },
      };
      await remount();
      const dtChips = wrapper.findAllComponents(DtChip);
      expect(dtChips.length).toBe(2);
      dtChips.forEach(chip => {
        expect(chip.props('interactive')).toBe(true);
        expect(chip.props('showClose')).toBe(true);
        expect(chip.props('size')).toBe(wrapper.vm.chipSize);
      });
    });

    // Catches a kebab-case copy in chipProps winning because Vue applies it after ours.
    it('should keep showClose when chipProps sets it in both spellings', async () => {
      props = { ...baseProps, selectedItems: ['Ann'], chipProps: { showClose: false, 'show-close': false } };
      await remount();
      expect(wrapper.findComponent(DtChip).props('showClose')).toBe(true);
    });

    it('should merge a kebab-case label-class from chipProps', async () => {
      props = { ...baseProps, selectedItems: ['Ann'], chipProps: { 'label-class': 'my-label' } };
      await remount();
      expect(wrapper.findComponent(DtChip).props('labelClass')).toContain('my-label');
    });

    it('should render chips when chipProps is null', async () => {
      props = { ...baseProps, selectedItems: ['Ann'], chipProps: null };
      await remount();
      expect(chips.length).toBe(1);
    });

    // Catches one aria-labelledby naming every chip the same.
    it('should not give every chip the aria-labelledby from chipProps', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo'], chipProps: { 'aria-labelledby': 'shared' } };
      await remount();
      expect(document.querySelectorAll('[aria-labelledby="shared"]').length).toBe(0);
    });

    // Catches the slot's remove callback skipping the disabled check DtChip does for its own button.
    it('should not emit remove from the chip slot while disabled', async () => {
      let remove;
      props = { ...baseProps, selectedItems: ['Ann'], disabled: true };
      slots = {
        chip: (slotProps) => {
          remove = slotProps.remove;
          return h(DtChip, slotProps.chipProps, () => slotProps.item);
        },
      };
      await remount();
      remove();
      expect(wrapper.emitted('remove')).toBeUndefined();
    });

    // Catches an empty maxWidth from the combobox wiping the one in chipProps.style.
    it('should keep a maxWidth from chipProps.style when chipMaxWidth is unset', async () => {
      props = { ...baseProps, selectedItems: ['Ann'], chipProps: { style: { maxWidth: '120px' } } };
      await remount();
      expect(wrapper.find('.d-combobox-multi-select__chip').element.style.maxWidth).toBe('120px');
    });

    it('should cap and truncate chips at chipMaxWidth, over a maxWidth in chipProps.style', async () => {
      props = {
        ...baseProps,
        selectedItems: ['Ann'],
        chipMaxWidth: '80px',
        chipProps: { style: { maxWidth: '120px' } },
      };
      await remount();
      const chip = wrapper.find('.d-combobox-multi-select__chip');
      expect(chip.element.style.maxWidth).toBe('80px');
      expect(chip.classes()).toContain('d-combobox-multi-select__chip--truncate');
    });

    it('should merge a class from chipProps with the combobox chip class', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo'], chipProps: { class: 'my-chip' } };
      await remount();
      wrapper.findAllComponents(DtChip).forEach(chip => {
        expect(chip.classes()).toEqual(expect.arrayContaining(['my-chip', 'd-combobox-multi-select__chip']));
      });
    });

    // Catches chip lookup going stale after a middle chip is removed: focus went to a removed or wrong chip.
    it('should focus the new last chip after a middle chip is removed', async () => {
      props = { ...baseProps, selectedItems: ['Ann', 'Bo', 'Cy'] };
      await remount();
      await wrapper.setProps({ selectedItems: ['Ann', 'Cy'] });
      await flushPromises();
      _setChildWrappers();
      await input.trigger('keydown', { key: 'Backspace' });
      expect(document.activeElement).toBe(chips.at(1).element);
      await chips.at(1).trigger('keydown', { code: 'ArrowLeft' });
      expect(document.activeElement).toBe(chips.at(0).element);
    });

    describe('When the chip slot is used', () => {
      beforeEach(async () => {
        props = { ...baseProps, selectedItems: ['Ann', 'Bo'] };
        slots = {
          chip: ({ item, chipProps }) => h(
            DtChip,
            mergeProps(chipProps, { variant: item === 'Ann' ? 'people' : 'default' }),
            () => item,
          ),
        };
        await remount();
      });

      // Catches a slot rendered once for all items, or given the wrong item.
      it('should render a chip per item, each with its own props', () => {
        expect(chips.map(chip => chip.text())).toEqual(['Ann', 'Bo']);
        expect(chips.at(0).classes()).toContain('d-chip__label--people');
        expect(chips.at(1).classes()).not.toContain('d-chip__label--people');
      });

      // Catches the chipProps prop leaking into a slotted chip, which the consumer owns.
      it('should not apply the chipProps prop to slotted chips', async () => {
        await wrapper.setProps({ chipProps: { emphasis: 'strong' } });
        await flushPromises();
        _setChildWrappers();
        chips.forEach(chip => expect(chip.classes()).not.toContain('d-chip__label--strong'));
      });

      // Catches a slotted chip that lost the combobox's remove wiring.
      it('should emit remove when the remove button is clicked', async () => {
        await wrapper.findAll('[data-qa="dt-chip-close"]').at(1).trigger('click');
        expect(wrapper.emitted('remove')).toEqual([['Bo']]);
      });

      it('should emit remove when Backspace is pressed on the chip', async () => {
        await chips.at(0).trigger('keydown', { key: 'Backspace' });
        expect(wrapper.emitted('remove')).toEqual([['Ann']]);
      });

      // Catches chip lookup that only finds the default chip: Backspace in the input then had no chip to focus.
      it('should focus the last chip when Backspace is pressed in the empty input', async () => {
        await input.trigger('keydown', { key: 'Backspace' });
        expect(document.activeElement).toBe(chips.at(1).element);
      });

      // Catches a slotted chip that lost the combobox's keydown wiring.
      it('should move to the next chip on ArrowRight', async () => {
        await chips.at(0).trigger('keydown', { code: 'ArrowRight' });
        expect(document.activeElement).toBe(chips.at(1).element);
      });
    });
  });

  describe('Duplicate Items Tests', () => {
    beforeEach(async () => {
      await wrapper.setProps({ selectedItems: ['item1', 'item1', 'item1'] });
      await flushPromises();
      _setChildWrappers();
    });

    it('should render a chip for each duplicate item', () => {
      expect(chips.length).toBe(3);
    });

    it('should return distinct elements from getChips for duplicates', () => {
      const chipElements = wrapper.vm.getChips();
      const unique = new Set(chipElements);
      expect(unique.size).toBe(3);
    });
  });

  describe('Bulk Update Tests', () => {
    it('should return chips in selectedItems order after bulk update', async () => {
      await wrapper.setProps({ selectedItems: ['alpha', 'beta', 'gamma'] });
      await flushPromises();
      _setChildWrappers();

      const chipElements = wrapper.vm.getChips();
      const labels = chipElements.map(
        el => el.querySelector('.d-chip__label')?.textContent?.trim(),
      );
      expect(labels).toEqual(['alpha', 'beta', 'gamma']);
    });
  });

  describe('Layout Tests', () => {
    let field;

    beforeEach(async () => {
      await wrapper.setProps({ selectedItems: ['item1', 'item2'] });
      _setChildWrappers();
      field = wrapper.find('[data-qa="dt-input-wrapper"]');
    });

    // Chips and the text box share one row in DOM order, which is what puts the text after the
    // last chip in both text directions.
    it('renders the chips inside the input box, before the text box', () => {
      const leading = field.find('[data-qa="dt-input-leading"]');
      expect(leading.findAll('[data-qa="dt-chip"]').length).toBe(2);
      expect(leading.element.nextElementSibling).toBe(input.element);
    });

    // Catches the leading slot rendering without chips: the label then pointed at the text box for nothing.
    it('renders no leading element and no label for without chips', async () => {
      await wrapper.setProps({ selectedItems: [] });
      expect(field.find('[data-qa="dt-input-leading"]').exists()).toBe(false);
      expect(wrapper.find('[data-qa="dt-input-label-wrapper"]').attributes('for')).toBeUndefined();
    });

    // The multi-select names its text box with aria-label, so DtInput's label-text naming stays off.
    it('names the text box with aria-label, not aria-labelledby', () => {
      expect(input.attributes('aria-label')).toBe(baseProps.label);
      expect(input.attributes('aria-labelledby')).toBeUndefined();
    });

    it('leaves the text box minimum width to the CSS default when reservedRightSpace is not set', () => {
      const root = wrapper.find('[data-qa="dt-input"]').element;
      expect(root.style.getPropertyValue('--combobox-multi-select-input-min-inline-size')).toBe('');
    });

    it('passes reservedRightSpace to the CSS as the text box minimum width', async () => {
      await wrapper.setProps({ reservedRightSpace: 80 });
      const root = wrapper.find('[data-qa="dt-input"]').element;
      expect(root.style.getPropertyValue('--combobox-multi-select-input-min-inline-size')).toBe('80px');
    });

    describe('When collapseOnFocusOut is true', () => {
      beforeEach(async () => {
        await wrapper.setProps({ collapseOnFocusOut: true });
      });

      it('collapses the field while it does not have focus', () => {
        expect(field.classes()).toContain('d-combobox-multi-select__field--collapsed');
      });

      it('expands the field when the text box gets focus', async () => {
        await input.trigger('focusin');
        expect(field.classes()).not.toContain('d-combobox-multi-select__field--collapsed');
      });
    });

    describe('When the field is clicked outside the chips and the text box', () => {
      let showListSpy;
      let mousedown;

      beforeEach(async () => {
        await wrapper.setProps({ showList: null });
        showListSpy = vi.spyOn(wrapper.vm.$refs.comboboxWithPopover, 'showComboboxList');
        mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        field.element.dispatchEvent(mousedown);
        await field.trigger('click');
      });

      it('keeps focus in place on mousedown', () => {
        expect(mousedown.defaultPrevented).toBe(true);
      });

      it('focuses the text box', () => {
        expect(document.activeElement).toBe(input.element);
      });

      it('opens the list', () => {
        expect(showListSpy).toHaveBeenCalled();
      });
    });

    describe('When the combobox sits inside a tabindex container', () => {
      let container;
      let showListSpy;
      let mousedown;

      beforeEach(async () => {
        wrapper.unmount();
        // A popover dialog or an app region such as <main tabindex="-1"> looks like this.
        container = document.createElement('div');
        container.setAttribute('tabindex', '-1');
        document.body.appendChild(container);
        wrapper = mount(DtComboboxMultiSelect, {
          props: { ...baseProps, showList: null, selectedItems: ['item1', 'item2'] },
          global: { stubs: { transition: false } },
          attachTo: container,
        });
        _setChildWrappers();
        field = wrapper.find('[data-qa="dt-input-wrapper"]');
        showListSpy = vi.spyOn(wrapper.vm.$refs.comboboxWithPopover, 'showComboboxList');
        mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        field.element.dispatchEvent(mousedown);
        await field.trigger('click');
      });

      // The outer afterEach unmounts the wrapper.
      afterEach(() => {
        container.remove();
      });

      it('keeps focus in place on mousedown', () => {
        expect(mousedown.defaultPrevented).toBe(true);
      });

      it('focuses the text box', () => {
        expect(document.activeElement).toBe(input.element);
      });

      it('opens the list', () => {
        expect(showListSpy).toHaveBeenCalled();
      });
    });

    describe('When the component is disabled and the field is clicked', () => {
      let showListSpy;
      let mousedown;

      beforeEach(async () => {
        await wrapper.setProps({ showList: null, disabled: true });
        showListSpy = vi.spyOn(wrapper.vm.$refs.comboboxWithPopover, 'showComboboxList');
        mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        field.element.dispatchEvent(mousedown);
        await field.trigger('click');
      });

      it('does not take over mousedown', () => {
        expect(mousedown.defaultPrevented).toBe(false);
      });

      it('does not focus the text box', () => {
        expect(document.activeElement).not.toBe(input.element);
      });

      it('does not open the list', () => {
        expect(showListSpy).not.toHaveBeenCalled();
      });
    });

    describe('When the label text is clicked', () => {
      let mousedown;
      let click;

      beforeEach(() => {
        const labelText = inputLabel.element;
        mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        labelText.dispatchEvent(mousedown);
        click = new MouseEvent('click', { bubbles: true, cancelable: true });
        labelText.dispatchEvent(click);
      });

      it('leaves the label text selectable', () => {
        expect(mousedown.defaultPrevented).toBe(false);
      });

      // Catches the click handler taking over label clicks: it ended a text selection there.
      it('leaves the click to the native label', () => {
        expect(click.defaultPrevented).toBe(false);
      });

      // jsdom doesn't run label activation, so check what the browser uses to focus the text box.
      it('points the label at the text box', () => {
        const label = wrapper.find('[data-qa="dt-input-label-wrapper"]').element;
        expect(input.element.id).not.toBe('');
        expect(label.htmlFor).toBe(input.element.id);
      });
    });

    describe('When the combobox sits inside another input box and its label text is pressed', () => {
      let outerBox;
      let mousedown;

      beforeEach(() => {
        wrapper.unmount();
        // For example, a multi-select placed in another DtInput's slot.
        outerBox = document.createElement('div');
        outerBox.className = 'd-input__wrapper';
        document.body.appendChild(outerBox);
        wrapper = mount(DtComboboxMultiSelect, {
          props: { ...baseProps, selectedItems: ['item1'] },
          global: { stubs: { transition: false } },
          attachTo: outerBox,
        });
        _setChildWrappers();
        mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        inputLabel.element.dispatchEvent(mousedown);
      });

      // The outer afterEach unmounts the wrapper.
      afterEach(() => {
        outerBox.remove();
      });

      it('leaves the label text selectable', () => {
        expect(mousedown.defaultPrevented).toBe(false);
      });
    });

    describe('When a consumer listens for blur', () => {
      let onBlur;

      beforeEach(async () => {
        onBlur = vi.fn();
        attrs = { onBlur };
        props = { ...baseProps, selectedItems: ['item1', 'item2'] };
        wrapper.unmount();
        _setWrappers();
      });

      it('emits blur when focus leaves the field from a chip', async () => {
        await chips[0].trigger('focusout', { relatedTarget: document.body });
        expect(onBlur).toHaveBeenCalledTimes(1);
      });

      it('does not emit blur when focus moves from the text box to a chip', async () => {
        await input.trigger('blur', { relatedTarget: chips[1].element });
        expect(onBlur).not.toHaveBeenCalled();
      });

      // Catches arrow keys blurring the chip before focusing the next one: focusout then had no relatedTarget.
      it('does not emit blur when arrow keys move between chips and the text box', async () => {
        chips[0].element.focus();
        await chips[0].trigger('keydown', { code: 'ArrowRight' });
        await chips[1].trigger('keydown', { code: 'ArrowRight' });
        expect(document.activeElement).toBe(input.element);
        expect(onBlur).not.toHaveBeenCalled();
      });
    });

    describe('When a consumer listens for focus and blur', () => {
      let events;

      beforeEach(async () => {
        events = [];
        attrs = { onFocus: () => events.push('focus'), onBlur: () => events.push('blur') };
        props = { ...baseProps, selectedItems: ['item1', 'item2'] };
        wrapper.unmount();
        _setWrappers();
      });

      // Catches focus coming from the text box alone: Tab onto a chip emitted nothing.
      it('emits focus once when Tab moves onto a chip', async () => {
        await chips[0].trigger('focusin', { relatedTarget: document.body });
        expect(events).toEqual(['focus']);
      });

      // Catches DtInput's own focus being forwarded: coming back to the text box emitted it again.
      it('emits nothing more when focus moves from the text box to a chip and back', async () => {
        await input.trigger('focusin', { relatedTarget: document.body });
        await input.trigger('focus');
        await input.trigger('blur', { relatedTarget: chips[0].element });
        await chips[0].trigger('focusin', { relatedTarget: input.element });
        await chips[0].trigger('focusout', { relatedTarget: input.element });
        await input.trigger('focusin', { relatedTarget: chips[0].element });
        await input.trigger('focus');
        expect(events).toEqual(['focus']);
      });

      it('emits blur after focus when Shift+Tab leaves the field from a chip', async () => {
        await chips[0].trigger('focusin', { relatedTarget: document.body });
        await chips[0].trigger('focusout', { relatedTarget: document.body });
        expect(events).toEqual(['focus', 'blur']);
      });
    });

    describe('When a chip is clicked', () => {
      it('leaves focus on the chip', async () => {
        chips[0].element.focus();
        await chips[0].trigger('click');
        expect(document.activeElement).toBe(chips[0].element);
      });
    });
  });

  describe('Validation Tests', () => {
    beforeEach(async () => {
      await wrapper.setProps({
        maxSelected: 2,
        maxSelectedMessage: [{
          message: 'More than 2 selected',
          type: VALIDATION_MESSAGE_TYPES.WARNING,
        }],
      });
      _setChildWrappers();
    });

    describe('"max-selected" validation', () => {
      it('should not show warning if not reach max', async () => {
        await wrapper.setProps({ selectedItems: ['1'] });
        expect(validationMsg.exists()).toBe(false);
      });

      it('should show warning if reach max', async () => {
        await wrapper.setProps({ selectedItems: ['item1', 'item2', 'item3'] });
        await flushPromises();
        _setChildWrappers();
        expect(validationMsg.text()).toBe('More than 2 selected');
      });

      it('gives the field the critical border when the message is critical', async () => {
        await wrapper.setProps({
          selectedItems: ['item1', 'item2', 'item3'],
          maxSelectedMessage: [{ message: 'Too many', type: VALIDATION_MESSAGE_TYPES.CRITICAL }],
        });
        await flushPromises();
        expect(wrapper.find('[data-qa="dt-input-wrapper"]').classes()).toContain('d-input--critical');
      });

      it('gives the field the warning border for a warning message', async () => {
        await wrapper.setProps({ selectedItems: ['item1', 'item2', 'item3'] });
        await flushPromises();
        const classes = wrapper.find('[data-qa="dt-input-wrapper"]').classes();
        expect(classes).toContain('d-input--warning');
        expect(classes).not.toContain('d-input--critical');
      });

      it('drops the border once the count is back under the max', async () => {
        await wrapper.setProps({ selectedItems: ['item1', 'item2', 'item3'] });
        await flushPromises();
        await wrapper.setProps({ selectedItems: ['item1'] });
        await flushPromises();
        expect(wrapper.find('[data-qa="dt-input-wrapper"]').classes()).not.toContain('d-input--warning');
      });

      // Catches a positive max-selected message turning a critical field green: .d-input--positive comes last.
      it('keeps the critical border when inputMessages is critical and the max message is positive', async () => {
        await wrapper.setProps({
          selectedItems: ['item1', 'item2', 'item3'],
          showInputMessages: true,
          inputMessages: [{ message: 'Required', type: VALIDATION_MESSAGE_TYPES.CRITICAL }],
          maxSelectedMessage: [{ message: 'Over the max', type: VALIDATION_MESSAGE_TYPES.POSITIVE }],
        });
        await flushPromises();
        const classes = wrapper.find('[data-qa="dt-input-wrapper"]').classes();
        expect(classes).toContain('d-input--critical');
        expect(classes).not.toContain('d-input--positive');
      });
    });
  });

  describe('When dialogClass is provided', () => {
    // Popover teleports to body, so query body directly via data-qa
    // (same pattern as tooltip/split_button/hovercard tests).
    let dialog;

    beforeEach(async () => {
      props = { ...baseProps, dialogClass: 'custom-dialog-class' };
      wrapper?.unmount();
      _setWrappers();
      await input.trigger('focus');
      await flushPromises();
      dialog = document.body.querySelector('[data-qa="dt-popover"]');
    });

    it('should render the popover dialog element', () => {
      expect(dialog).not.toBeNull();
    });

    it('should apply the class to the popover dialog element', () => {
      expect(dialog.classList.contains('custom-dialog-class')).toBe(true);
    });
  });
});
