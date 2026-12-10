import DtcCombinator from './combinator.vue';

import { expect } from 'vitest';
import { flushPromises, mount, shallowMount } from '@vue/test-utils';
import { defineComponent, markRaw, nextTick } from 'vue';
import { getSupportedComponents } from '@/src/lib/test/utils_test';
import { DtButton, DtCard, DtDropdown, DtFilterPill, DtInput, DtTabGroup, DtToggle } from '@dialpad/dialtone-vue';
import allDocs from '@/node_modules/@dialpad/dialtone-vue/dist/component-documentation.json';
import variants from '@/src/variants/variants';
import filterPillVariants from '@/src/variants/variants_filter_pill';
import tabGroupVariants from '@/src/variants/variants_tab_group';
import buttonVariants from '@/src/variants/variants_button';
import dropdownVariants from '@/src/variants/variants_dropdown';

const documentation = allDocs;
const buttonDoc = allDocs.find(d => d.displayName === 'DtButton');
const cardDoc = allDocs.find(d => d.displayName === 'DtCard');
const toggleDoc = allDocs.find(d => d.displayName === 'DtToggle');
const inputDoc = allDocs.find(d => d.displayName === 'DtInput');
const variantBank = variants();

function shallowMountCombinator (options) {
  return shallowMount(DtcCombinator, {
    ...options,
    global: {
      ...options.global,
      stubs: {
        ...options.global?.stubs,
        teleport: false,
      },
    },
  });
}

describe('combinator.vue test', function () {
  it('edits controlled scalar and array values with a locked pattern selector', async () => {
    const doc = allDocs.find(doc => doc.displayName === 'DtFilterPill');
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtFilterPill),
        documentation: {
          ...doc,
          props: doc.props.filter(prop => ['selected', 'useDropdown'].includes(prop.name)),
          slots: [],
          events: [],
        },
        variants: filterPillVariants,
      },
      global: {
        directives: { 'dt-focustrap': {}, 'dt-scrollbar': {} },
        stubs: { DtcRenderer: true, DtcCodePanel: true, DtInput: true, DtSelectMenu: true },
      },
    });
    try {
      const control = label => wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
        .find(control => control.props('label') === label);
      expect(control('selected').findComponent({ name: 'DtcControlString' }).exists()).toBe(true);
      expect(control('selected').props('validControls')).toContain('null');
      expect(control('selected').props('validControls')).not.toContain('array');
      expect(control('use-dropdown').get('[role="switch"]').element.disabled).toBe(true);
      await wrapper.findAll('button').find(button => button.text().includes('Preset,')).trigger('click');
      await wrapper.findAllComponents({ name: 'DtListItem' })
        .find(item => item.text() === 'controlled multiple').trigger('click');
      expect(control('selected').findComponent({ name: 'DtcControlArray' }).exists()).toBe(true);
      expect(control('selected').props('validControls')).not.toContain('string');
      expect(control('selected').props('value')).toEqual(['phone']);
    } finally {
      wrapper.unmount();
    }
  });

  it('preserves an unrelated input instance across preset selection and Reset without bank metadata', async () => {
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtInput),
        documentation: inputDoc,
        variants: {
          default: { props: { modelValue: { initialValue: 'Alpha' }, label: { initialValue: 'Name' } } },
          Beta: { props: { modelValue: { initialValue: 'Beta' }, label: { initialValue: 'Name' } } },
        },
      },
      global: {
        directives: { 'dt-focustrap': {} },
        stubs: { DtcOptionBar: true, DtcCodePanel: true },
      },
    });
    try {
      await nextTick();
      await nextTick();
      const input = wrapper.get('input').element;
      await wrapper.findAll('button').find(button => button.text().includes('Preset,')).trigger('click');
      const preset = wrapper.findAllComponents({ name: 'DtListItem' }).find(item => item.text() === 'Beta');
      await preset.trigger('click');
      expect(wrapper.get('input').element).toBe(input);
      expect(input.value).toBe('Beta');
      // The rail's Reset button is commented out; its logic stays.
      wrapper.vm.resetOptions();
      await nextTick();
      expect(wrapper.get('input').element).toBe(input);
      expect(input.value).toBe('Alpha');
    } finally {
      wrapper.unmount();
    }
  });

  it('resets an edited grid cell to its owned preset values', async () => {
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtFilterPill),
        documentation: allDocs.find(doc => doc.displayName === 'DtFilterPill'),
        variants: filterPillVariants,
      },
      global: {
        directives: { 'dt-focustrap': {} },
        stubs: { DtcOptionBar: true, DtcCodePanel: true },
      },
    });
    try {
      await wrapper.get('[role="radiogroup"][aria-label="View"] [aria-label="Spec sheet"]').trigger('click');
      await nextTick();
      await nextTick();
      const cell = () => wrapper.findAllComponents({ name: 'DtcRendererSpecSheetCell' })
        .find(cell => cell.props('name') === 'default');
      expect(cell().text()).toContain('Option 3');
      const first = cell().get('[data-qa="dt-filter-pill__button"]').element;
      await cell().get('[data-qa="dt-filter-pill__clear-button"]').trigger('click');
      expect(cell().text()).not.toContain('Option 3');
      expect(cell().get('[data-qa="dt-filter-pill__button"]').element).toBe(first);
      await wrapper.get('[aria-label="Reset"]').trigger('click');
      expect(cell().text()).toContain('Option 3');
      expect(cell().get('[data-qa="dt-filter-pill__button"]').element).not.toBe(first);
    } finally {
      wrapper.unmount();
    }
  });

  it('resets a controlled preview to its canonical neutral value with a new component instance', async () => {
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtFilterPill),
        documentation: allDocs.find(doc => doc.displayName === 'DtFilterPill'),
        variants: filterPillVariants,
      },
      global: {
        directives: { 'dt-focustrap': {} },
        stubs: { DtcOptionBar: true, DtcCodePanel: true },
      },
    });
    try {
      await nextTick();
      await nextTick();
      const variantButton = () => wrapper.findAll('button').find(button => button.text().includes('Preset,'));
      // The rail's Reset button is commented out; its eligibility and logic stay.
      expect(wrapper.vm.canReset).toBe(false);
      expect(variantButton().text()).toContain('controlled default');
      const anchor = () => wrapper.get('[data-qa="dt-filter-pill__button"]');
      const first = anchor().element;
      const optionBar = wrapper.findComponent({ name: 'DtcOptionBar' });
      optionBar.vm.$emit('update:options', model => { model.props.selected = 'unread'; });
      await nextTick();
      expect(wrapper.get('.d-filter-pill__label-start').text()).toBe('Unread');
      expect(anchor().element).toBe(first);
      expect(wrapper.vm.canReset).toBe(true);
      wrapper.vm.resetOptions();
      await nextTick();
      expect(wrapper.get('.d-filter-pill__label-start').text()).toBe('All');
      expect(anchor().element).not.toBe(first);
      expect(variantButton().text()).toContain('controlled default');
      expect(wrapper.vm.canReset).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  describe('playground header and rail', function () {
    function mountButtonPlayground () {
      return mount(DtcCombinator, {
        attachTo: document.body,
        props: { component: markRaw(DtButton), documentation: buttonDoc, variants: buttonVariants },
        global: { directives: { 'dt-focustrap': {} }, stubs: { DtcCodePanel: true } },
      });
    }

    it('switches between the playground and the spec sheet with a named, icon-only segmented control', async () => {
      const wrapper = mountButtonPlayground();
      try {
        const view = wrapper.get('[role="radiogroup"][aria-label="View"]');
        const radio = name => view.get(`[role="radio"][aria-label="${name}"]`);
        const specSheet = () => wrapper.findComponent({ name: 'DtcRendererSpecSheet' }).exists();
        const names = view.findAll('[role="radio"]').map(item => item.attributes('aria-label'));
        expect(names).toEqual(['Playground', 'Spec sheet']);
        expect(radio('Playground').attributes('aria-checked')).toBe('true');
        expect(radio('Playground').find('svg.d-icon--sliders-horizontal').exists()).toBe(true);
        expect(radio('Spec sheet').find('svg.d-icon--layout-grid').exists()).toBe(true);
        expect(specSheet()).toBe(false);
        await radio('Spec sheet').trigger('click');
        await nextTick();
        expect(radio('Spec sheet').attributes('aria-checked')).toBe('true');
        expect(specSheet()).toBe(true);
        // Arrow keys move the selection, as in any segmented control.
        radio('Spec sheet').element.focus();
        await radio('Spec sheet').trigger('keydown', { key: 'ArrowLeft' });
        await nextTick();
        expect(radio('Playground').attributes('aria-checked')).toBe('true');
        expect(specSheet()).toBe(false);
      } finally {
        wrapper.unmount();
      }
    });

    it('hides the rail and the code in the spec sheet, and the rail keeps its tab when it comes back', async () => {
      const wrapper = mountButtonPlayground();
      try {
        const rail = () => wrapper.get('.dialtone-playground__controls');
        const railTab = name => rail().findAll('[role="tab"]').find(tab => tab.text() === name);
        const choose = async name => {
          await wrapper.get(`[role="radiogroup"][aria-label="View"] [aria-label="${name}"]`).trigger('click');
          await nextTick();
        };
        await railTab('Slots').trigger('click');
        await choose('Spec sheet');
        // jsdom applies no utility CSS. In a browser a d-d-* utility's !important display beats v-show's inline
        // display: none, so the class decides whether the rail shows.
        expect(rail().classes()).toContain('d-d-none');
        expect(rail().classes()).not.toContain('d-d-flex');
        expect(wrapper.findComponent({ name: 'DtcCodePanel' }).exists()).toBe(false);
        await choose('Playground');
        expect(rail().classes()).toContain('d-d-flex');
        expect(rail().classes()).not.toContain('d-d-none');
        expect(wrapper.findComponent({ name: 'DtcCodePanel' }).exists()).toBe(true);
        expect(railTab('Slots').attributes('aria-selected')).toBe('true');
      } finally {
        wrapper.unmount();
      }
    });

    it('names one tab per part in a labelled tablist, linked to the panel that holds the rail', async function () {
      const wrapper = mountButtonPlayground();
      try {
        const tablist = wrapper.get('[role="tablist"][aria-label="Playground components"]');
        const tabs = tablist.findAll('[role="tab"]');
        expect(tabs.map(tab => tab.text())).toEqual(['DtButton']);
        expect(tabs[0].attributes('aria-selected')).toBe('true');
        const panel = wrapper.get(`#${tabs[0].attributes('aria-controls')}`);
        expect(panel.attributes('role')).toBe('tabpanel');
        expect(panel.findComponent({ name: 'DtcOptionBar' }).exists()).toBe(true);
      } finally {
        wrapper.unmount();
      }
    });

    it('gives two playgrounds on one page distinct tab and panel IDs', function () {
      const wrapper = mount(defineComponent({
        components: { DtcCombinator },
        setup: () => ({ component: markRaw(DtButton), documentation: buttonDoc, variants: buttonVariants }),
        template: `
          <dtc-combinator :component="component" :documentation="documentation" :variants="variants" />
          <dtc-combinator :component="component" :documentation="documentation" :variants="variants" />
        `,
      }), {
        attachTo: document.body,
        global: { directives: { 'dt-focustrap': {} }, stubs: { DtcCodePanel: true } },
      });
      try {
        // Both tab levels: the part tabs and each rail's Props, Slots and Class tabs.
        const ids = [...document.body.querySelectorAll('[role="tab"], [role="tabpanel"]')].map(element => element.id);
        expect(ids.length).toBe(2 * (2 + 2 * 3));
        expect(new Set(ids).size).toBe(ids.length);
      } finally {
        wrapper.unmount();
      }
    });

    it('keeps Reset in the header in blueprint mode, which has no rail', async function () {
      const wrapper = mount(DtcCombinator, {
        attachTo: document.body,
        props: { component: markRaw(DtButton), documentation: buttonDoc, variants: buttonVariants, blueprint: true },
        global: { directives: { 'dt-focustrap': {} } },
      });
      try {
        const reset = wrapper.get('.dialtone-playground__actions [aria-label="Reset"]');
        expect(reset.element.disabled).toBe(true);
        const codePanel = wrapper.findComponent({ name: 'DtcCodePanel' });
        codePanel.vm.$emit('update:options', model => { model.props.kind = 'danger'; });
        await nextTick();
        expect(reset.element.disabled).toBe(false);
      } finally {
        wrapper.unmount();
      }
    });

    // The rail's Reset button is commented out: choosing the preset again does the same. Its logic stays.
    it('puts the preset picker in the rail, above Props, Slots and Class, filling its row', async function () {
      const wrapper = mountButtonPlayground();
      try {
        const panel = wrapper.get('[role="tabpanel"]');
        const picker = panel.findComponent({ name: 'DtcOptionBarPicker' });
        const controlTabs = panel.get('[role="tablist"]');
        const precedes = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        // A bookmark icon in place of "Preset:", which stays as hidden text for the button's name.
        const pickerButton = picker.get('button');
        expect(pickerButton.text().replace(/\s+/g, ' ').trim()).toBe('Preset, default');
        expect(pickerButton.get('.d-vi-visible-sr').text()).toBe('Preset,');
        expect(pickerButton.get('svg.d-icon--bookmark').classes()).toContain('d-fc-tertiary');
        expect(picker.get('.d-text--fw-normal').text()).toBe('default');
        expect(precedes(picker.element, controlTabs.element)).toBe(true);
        expect(panel.find('[aria-label="Reset"]').exists()).toBe(false);
        expect(picker.classes()).toContain('d-fl1');
        expect(wrapper.vm.canReset).toBe(false);
        const optionBar = wrapper.findComponent({ name: 'DtcOptionBar' });
        optionBar.vm.$emit('update:options', model => { model.props.kind = 'danger'; });
        await nextTick();
        expect(wrapper.vm.canReset).toBe(true);
      } finally {
        wrapper.unmount();
      }
    });

    it('keeps the preset picker at its inline size in fullscreen', async function () {
      const wrapper = mountButtonPlayground();
      try {
        const pickerButton = () => wrapper.findComponent({ name: 'DtcOptionBarPicker' }).get('button');
        const inline = pickerButton().classes();
        await wrapper.setProps({ fullScreen: true });
        expect(document.querySelector('.dialtone-playground--fullscreen')).not.toBeNull();
        expect(pickerButton().classes()).toEqual(inline);
      } finally {
        wrapper.unmount();
      }
    });

    it('lists the presets as radio menu items, the current one checked', async function () {
      const wrapper = mountButtonPlayground();
      try {
        await wrapper.findAll('button').find(button => button.text().includes('Preset,')).trigger('click');
        const rows = wrapper.findComponent({ name: 'DtcOptionBarPicker' }).findAllComponents({ name: 'DtListItem' });
        expect(rows.length).toBeGreaterThan(1);
        expect(rows.map(row => row.attributes('role'))).toEqual(rows.map(() => 'menuitemradio'));
        const checked = rows.filter(row => row.attributes('aria-checked') === 'true');
        expect(checked.map(row => row.text())).toEqual(['default']);
        // One line each, cut with an ellipsis, the full name in the row's title.
        for (const row of rows) {
          expect(row.attributes('title')).toBe(row.text());
          expect(row.find('.d-truncate').text()).toBe(row.text());
        }
      } finally {
        wrapper.unmount();
      }
    });

    it('opens the preset menu as wide as its button, up to 352px tall, with the Dialtone scrollbar', async function () {
      const wrapper = mountButtonPlayground();
      try {
        const menu = wrapper.findComponent({ name: 'DtcOptionBarPicker' }).findComponent({ name: 'DtDropdown' });
        expect(menu.props()).toMatchObject({
          contentWidth: 'anchor',
          maxHeight: 'var(--dt-layout-550)',
          scrollbar: true,
        });
      } finally {
        wrapper.unmount();
      }
    });
  });

  // A control edit or preset selection rebuilds the demo's slot content, as it always has; a re-render the demo causes
  // itself only patches it, so focus and state inside the slot survive.
  describe('slot content across re-renders', function () {
    const mountCombinator = props => mount(DtcCombinator, {
      attachTo: document.body,
      props,
      global: {
        directives: { 'dt-focustrap': {}, 'dt-scrollbar': {} },
        stubs: { DtcCodePanel: true },
      },
    });
    const control = (wrapper, label) => wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
      .find(control => control.props('label') === label);

    describe('DtTabGroup default preset', function () {
      const tabGroupProps = {
        component: markRaw(DtTabGroup),
        documentation: allDocs.find(d => d.displayName === 'DtTabGroup'),
        variants: tabGroupVariants,
      };
      const selectedTab = wrapper => wrapper.get('.dialtone-playground__component [role="tab"][aria-selected="true"]');

      it('re-selects the preset\'s tab, still focusable, when the Selected control is cleared', async function () {
        const wrapper = mountCombinator(tabGroupProps);
        try {
          await flushPromises();
          await wrapper.findAll('.dialtone-playground__component [role="tab"]')[1].trigger('click');

          await control(wrapper, 'selected').get('input').setValue('');
          await flushPromises();

          expect(selectedTab(wrapper).text()).toBe('First');
          expect(selectedTab(wrapper).attributes('tabindex')).toBe('0');
        } finally {
          wrapper.unmount();
        }
      });

      it('shows the next preset\'s own selected tab after a preset selection', async function () {
        const wrapper = mountCombinator(tabGroupProps);
        try {
          await flushPromises();
          await wrapper.findAll('.dialtone-playground__component [role="tab"]')[1].trigger('click');
          expect(selectedTab(wrapper).text()).toBe('Second');

          await wrapper.findAll('button').find(button => button.text().includes('Preset,')).trigger('click');
          await wrapper.findAllComponents({ name: 'DtListItem' })
            .find(item => item.text() === 'muted, small').trigger('click');
          await flushPromises();

          expect(selectedTab(wrapper).text()).toBe('First');
        } finally {
          wrapper.unmount();
        }
      });
    });

    describe('control edits that change no prop or attribute value', function () {
      const previewButton = wrapper => wrapper.get('.dialtone-playground__component [data-qa="dt-button"]');

      it('keeps the last valid render while a slot draft doesn\'t compile', async function () {
        const wrapper = mountCombinator({
          component: markRaw(DtButton),
          documentation: buttonDoc,
          variants: buttonVariants,
        });
        try {
          await flushPromises();
          const slotInput = control(wrapper, 'default').get('textarea');
          await slotInput.setValue('Place call <span>Hi</span>');
          await flushPromises();

          // Backspacing, as someone editing the slot would.
          for (const draft of ['Place call <span>Hi</spa', 'Place call <span>Hi</sp']) {
            await slotInput.setValue(draft);
            await flushPromises();
          }

          expect(previewButton(wrapper).text()).toBe('Place call Hi');
        } finally {
          wrapper.unmount();
        }
      });

      it('keeps the last valid render of a slot draft that doesn\'t compile through a prop edit', async function () {
        const wrapper = mountCombinator({
          component: markRaw(DtButton),
          documentation: buttonDoc,
          variants: buttonVariants,
        });
        try {
          await flushPromises();
          const slotInput = control(wrapper, 'default').get('textarea');
          await slotInput.setValue('Place call <span>Hi</span>');
          await flushPromises();
          await slotInput.setValue('Place call <span>Hi</sp');
          await flushPromises();

          await control(wrapper, 'disabled').get('[role="switch"]').trigger('click');
          await flushPromises();

          expect(previewButton(wrapper).attributes('disabled')).toBeDefined();
          expect(previewButton(wrapper).text()).toBe('Place call Hi');
        } finally {
          wrapper.unmount();
        }
      });

      it('keeps the slot\'s elements when the current Placement is picked again', async function () {
        const wrapper = mountCombinator({
          component: markRaw(DtDropdown),
          documentation: allDocs.find(d => d.displayName === 'DtDropdown'),
          variants: dropdownVariants,
        });
        try {
          await flushPromises();
          const anchor = previewButton(wrapper).element;
          const placement = control(wrapper, 'placement');
          await placement.get('button').trigger('click');
          await flushPromises();

          await placement.findAllComponents({ name: 'DtListItem' })
            .find(item => item.classes('d-bgc-moderate-opaque')).trigger('click');
          await flushPromises();

          expect(previewButton(wrapper).element).toBe(anchor);
        } finally {
          wrapper.unmount();
        }
      });
    });

    describe('a scoped slot whose bindings hold an array changed in place', function () {
      // Passes the same plain array on every render, so only rebuilt slot content re-reads it.
      const items = [];
      const ItemsFixture = markRaw(defineComponent({
        name: 'ItemsFixture',
        props: { label: { type: String, default: '' } },
        emits: ['update:label'],
        setup: () => ({ items }),
        template: `<div>
          <button data-qa="fixture-label" @click="$emit('update:label', label + '!')">{{ label }}</button>
          <slot :items="items" />
        </div>`,
      }));
      const fixtureProps = {
        component: ItemsFixture,
        documentation: {
          displayName: 'ItemsFixture',
          props: [{ name: 'label', type: { name: 'string' } }],
          slots: [{ name: 'default', bindings: [{ name: 'items' }] }],
          events: [{ name: 'update:label' }],
        },
        variants: {
          default: {
            props: { label: { initialValue: 'A' } },
            slots: { default: { initialValue: '<dt-text data-qa="fixture-items">{{ items.join() }}</dt-text>' } },
          },
        },
      };
      const itemsText = wrapper => wrapper.get('[data-qa="fixture-items"]');

      beforeEach(function () {
        items.splice(0, items.length, 'a');
      });

      it('shows the array\'s current contents after a control edit', async function () {
        const wrapper = mountCombinator(fixtureProps);
        try {
          await flushPromises();
          items.push('b');

          await control(wrapper, 'label').get('input').setValue('B');
          await flushPromises();

          expect(itemsText(wrapper).text()).toBe('a,b');
        } finally {
          wrapper.unmount();
        }
      });

      it('keeps the slot\'s elements when the demo writes a prop back', async function () {
        const wrapper = mountCombinator(fixtureProps);
        try {
          await flushPromises();
          const element = itemsText(wrapper).element;

          await wrapper.get('[data-qa="fixture-label"]').trigger('click');
          await flushPromises();

          expect(wrapper.get('[data-qa="fixture-label"]').text()).toBe('A!');
          expect(itemsText(wrapper).element).toBe(element);
        } finally {
          wrapper.unmount();
        }
      });
    });
  });

  const testComponents = getSupportedComponents();

  let wrapper;

  afterEach(function () {
    window.localStorage.clear();
  });

  describe(`Supported component tests`, function () {
    testComponents.forEach(component => {
      describe(`When mounted with component '${component.name}'`, function () {
        beforeEach(function () {
          wrapper = shallowMountCombinator({
            props: {
              component,
              documentation,
              variants: {},
            },
          });
        });

        afterEach(function () {
          wrapper.unmount();
        });

        it('Should render successfully', function () {
          expect(wrapper.exists()).toBe(true);
        });
      });
    });
  });

  describe('v-model writeback', function () {
    describe('boolean modelValue (DtToggle)', function () {
      beforeEach(function () {
        wrapper = shallowMountCombinator({
          props: {
            component: DtToggle,
            documentation: toggleDoc,
            variants: {},
          },
        });
      });

      afterEach(function () {
        wrapper.unmount();
      });

      it('updates options.props when the renderer emits an update:modelValue event', async function () {
        const renderer = wrapper.findComponent({ name: 'DtcRenderer' });
        const initialValue = renderer.props('options').props.modelValue;

        await renderer.vm.$emit('event', 'update:modelValue', !initialValue);
        await nextTick();

        expect(renderer.props('options').props.modelValue).toBe(!initialValue);
      });

      it('does not mutate options.props for non-update events (e.g. "change")', async function () {
        const renderer = wrapper.findComponent({ name: 'DtcRenderer' });
        const before = JSON.stringify(renderer.props('options').props);

        await renderer.vm.$emit('event', 'change', 'something');
        await nextTick();

        expect(JSON.stringify(renderer.props('options').props)).toBe(before);
      });
    });

    describe('string modelValue (DtInput)', function () {
      beforeEach(function () {
        wrapper = shallowMountCombinator({
          props: {
            component: DtInput,
            documentation: inputDoc,
            variants: {},
          },
        });
      });

      afterEach(function () {
        wrapper.unmount();
      });

      it('updates options.props when the renderer emits an update:modelValue event', async function () {
        const renderer = wrapper.findComponent({ name: 'DtcRenderer' });

        await renderer.vm.$emit('event', 'update:modelValue', 'hello');
        await nextTick();

        expect(renderer.props('options').props.modelValue).toBe('hello');
      });

      it('reflects subsequent updates (simulates typing character by character)', async function () {
        const renderer = wrapper.findComponent({ name: 'DtcRenderer' });

        for (const value of ['h', 'he', 'hel', 'hell', 'hello']) {
          await renderer.vm.$emit('event', 'update:modelValue', value);
          await nextTick();
        }

        expect(renderer.props('options').props.modelValue).toBe('hello');
      });
    });
  });

  describe('component changes', function () {
    beforeEach(function () {
      wrapper = shallowMountCombinator({
        props: {
          component: DtButton,
          documentation: buttonDoc,
          variants: variantBank.DtButton,
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
    });

    it('resets the active preset and options when the target component changes', async function () {
      wrapper.vm.updateVariant('icon only');
      await nextTick();

      await wrapper.setProps({
        component: DtCard,
        documentation: cardDoc,
        variants: variantBank.DtCard,
      });
      await nextTick();

      const renderer = wrapper.findComponent({ name: 'DtcRenderer' });

      expect(wrapper.vm.selectedVariant).toBe('default');
      expect(renderer.props('options').slots.content).toBe(
        variantBank.DtCard.default.slots.content.initialValue,
      );
    });
  });

  describe('fullscreen layout', function () {
    let host;

    beforeEach(function () {
      document.documentElement.setAttribute('data-overlayscrollbars', '');
      host = document.createElement('div');
      document.body.appendChild(host);
      wrapper = shallowMountCombinator({
        attachTo: host,
        props: {
          component: DtButton,
          documentation: buttonDoc,
          fullScreen: true,
          variants: {},
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
      host.remove();
      document.documentElement.removeAttribute('data-overlayscrollbars');
      document.documentElement.classList.remove('d-scrollbar-disabled', 'd-of-hidden');
    });

    it('teleports the fullscreen playground to the document body', function () {
      const fullscreenPlayground = Array.from(document.body.children).find(child => {
        return child.classList.contains('dialtone-playground--fullscreen');
      });

      expect(fullscreenPlayground).toBeTruthy();
      expect(host.querySelector('.dialtone-playground--fullscreen')).toBeNull();
    });

    it('keeps the fullscreen shell below modal popover layers', function () {
      const fullscreenPlayground = document.body.querySelector('.dialtone-playground--fullscreen');

      expect(fullscreenPlayground.classList.contains('d-zi-popover')).toBe(true);
    });

    it('locks the OverlayScrollbars root while fullscreen', async function () {
      expect(document.documentElement.classList.contains('d-scrollbar-disabled')).toBe(true);

      await wrapper.setProps({ fullScreen: false });

      expect(document.documentElement.classList.contains('d-scrollbar-disabled')).toBe(false);
    });
  });

  describe('control display settings', function () {
    beforeEach(function () {
      wrapper = shallowMountCombinator({
        props: {
          component: DtToggle,
          documentation: toggleDoc,
          variants: {},
        },
      });
    });

    afterEach(function () {
      wrapper.unmount();
    });

    it('persists control display settings and passes them to new component views', async function () {
      const optionBar = wrapper.findComponent({ name: 'DtcOptionBar' });

      expect(optionBar.props('settings').controls.hideDeprecated).toBe(true);

      await optionBar.vm.$emit('update:settings', (model) => {
        model.controls.hideDeprecated = false;
      });
      await nextTick();

      expect(window.localStorage.getItem('dialtoneCombinatorControlsHideDeprecated')).toBe('false');

      const nextWrapper = shallowMountCombinator({
        props: {
          component: DtInput,
          documentation: inputDoc,
          variants: {},
        },
      });

      expect(nextWrapper.findComponent({ name: 'DtcOptionBar' }).props('settings').controls.hideDeprecated).toBe(false);
      nextWrapper.unmount();
    });
  });
});
