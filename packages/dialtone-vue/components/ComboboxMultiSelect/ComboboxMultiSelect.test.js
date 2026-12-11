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

  describe('Input Visibility Recovery Tests', () => {
    // jsdom never lays anything out, so getBoundingClientRect() returns 0 for every element by
    // default — exactly the "input had a zero layout box at mount" condition this recovers from.
    // The real ResizeObserver is mocked out globally as a no-op (tests/setupTests.js), so a local
    // stub is installed here to capture the callback the component registers on the input itself,
    // letting the test invoke it directly to simulate the input actually gaining layout later.
    let inputEl;
    let inputObserverCallback;
    let OriginalResizeObserver;

    beforeEach(() => {
      wrapper.unmount();
      OriginalResizeObserver = global.ResizeObserver;
      global.ResizeObserver = class {
        constructor (callback) {
          this.callback = callback;
        }

        observe (target) {
          if (target?.classList?.contains('d-input__input')) {
            inputObserverCallback = this.callback;
          }
        }

        disconnect () {}
        unobserve () {}
      };

      // selectedItems is populated *before* mount, matching a real "mounted hidden with
      // preselected items" case: initSelectedItems() runs at mount too, but only ever reads
      // whatever height the initial (still-hidden) measurement found.
      props = { ...baseProps, selectedItems: ['item1'] };
      _setWrappers();
      inputEl = wrapper.find('[data-qa="dt-input-input"]').element;
    });

    afterEach(() => {
      global.ResizeObserver = OriginalResizeObserver;
    });

    it('should have a falsy initialInputHeight before the input has ever had real layout', () => {
      expect(wrapper.vm.initialInputHeight).toBeFalsy();
    });

    it('should register a visibility observer on the input itself', () => {
      expect(inputObserverCallback).toBeInstanceOf(Function);
    });

    describe('When the input later gains real layout on its own, with no other trigger', () => {
      beforeEach(() => {
        vi.spyOn(inputEl, 'getBoundingClientRect').mockReturnValue({
          top: 0, left: 0, width: 300, height: 40, bottom: 40, right: 300,
        });
        inputObserverCallback();
      });

      it('should recover a non-zero initialInputHeight instead of staying stuck at 0', () => {
        expect(wrapper.vm.initialInputHeight).toBe(40);
      });

      it('should set a min-height on the input so wrapped rows have room to grow into', () => {
        expect(inputEl.style.minHeight).toBe('40px');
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
