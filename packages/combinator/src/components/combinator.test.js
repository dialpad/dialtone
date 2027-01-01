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
import iconVariants from '@/src/variants/variants_icon';
import illustrationVariants from '@/src/variants/variants_illustration';
import { DtIcon, DtIllustration } from '@dialpad/dialtone-vue';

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
      await wrapper.findAll('button').find(button => button.text().includes('DtFilterPill:')).trigger('click');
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
      await wrapper.findAll('button').find(button => button.text().includes('DtInput:')).trigger('click');
      const preset = wrapper.findAllComponents({ name: 'DtListItem' }).find(item => item.text() === 'Beta');
      await preset.trigger('click');
      expect(wrapper.get('input').element).toBe(input);
      expect(input.value).toBe('Beta');
      await wrapper.get('[aria-label="Reset"]').trigger('click');
      expect(wrapper.get('input').element).toBe(input);
      expect(input.value).toBe('Alpha');
    } finally {
      wrapper.unmount();
    }
  });

  describe('preset menu', function () {
    let wrappers = [];

    function mountPresetMenu () {
      const wrapper = mount(DtcCombinator, {
        attachTo: document.body,
        props: {
          component: markRaw(DtInput),
          documentation: inputDoc,
          variants: { default: {}, 'Beta (two)': {}, Gamma: {} },
        },
        global: {
          directives: { 'dt-focustrap': {} },
          stubs: { DtcRenderer: true, DtcOptionBar: true, DtcCodePanel: true },
        },
      });
      wrappers.push(wrapper);
      // A pointer click (detail 1): a keyboard one would start on the first row by itself.
      const open = async () => {
        await nextTick();
        wrapper.findAll('button').find(button => button.text().includes('DtInput:')).element
          .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        await flushPromises();
      };
      return { wrapper, open };
    }

    afterEach(function () {
      wrappers.forEach(wrapper => wrapper.unmount());
      wrappers = [];
    });

    it('opens on the current preset, with row ids unique to each instance', async () => {
      const first = mountPresetMenu();
      const second = mountPresetMenu();
      first.wrapper.vm.updateVariant('Beta (two)');
      second.wrapper.vm.updateVariant('Gamma');

      await first.open();
      const firstRow = document.activeElement;
      await second.open();
      const secondRow = document.activeElement;

      expect(firstRow.textContent.trim()).toBe('Beta (two)');
      expect(secondRow.textContent.trim()).toBe('Gamma');
      const ids = first.wrapper.findAllComponents({ name: 'DtListItem' })
        .concat(second.wrapper.findAllComponents({ name: 'DtListItem' }))
        .map(row => row.element.id);
      expect(new Set(ids).size).toBe(6);
    });

    it('moves on from the current preset with the arrow keys', async () => {
      const { wrapper, open } = mountPresetMenu();
      wrapper.vm.updateVariant('Beta (two)');
      await open();

      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }));
      await flushPromises();

      expect(document.activeElement.textContent.trim()).toBe('Gamma');
      expect(document.querySelector('.d-list-item--highlighted').textContent.trim()).toBe('Gamma');
    });

    // A fixed 352px taller than the window scrolls the page to reach the starting row.
    it('caps the menu at 352px, or the window height when that is shorter', () => {
      const { wrapper } = mountPresetMenu();

      // The prop, since jsdom drops a min() style. --dt-layout-550 is 352px.
      expect(wrapper.findComponent({ name: 'DtDropdown' }).props('maxHeight'))
        .toBe('min(var(--dt-layout-550), calc(100vh - var(--dt-spacing-50)))');
    });

    // Tethered to its trigger, a menu that fits neither above nor below it hangs out of the window.
    it('lets the menu leave its trigger to stay inside the window', () => {
      const { wrapper } = mountPresetMenu();

      expect(wrapper.findComponent({ name: 'DtDropdown' }).props('tether')).toBe(false);
    });

    it('opens with no starting row when no preset is selected', async () => {
      const { wrapper, open } = mountPresetMenu();
      wrapper.vm.updateVariant('');

      expect(document.querySelector('[role="menuitem"]')).toBeNull();
      await open();

      expect(document.querySelector('[role="menuitem"]')).not.toBeNull();
      expect(document.querySelector('.d-list-item--highlighted')).toBeNull();
    });
  });

  it.each([true, false])('offers the icon name list and named tag only with namePickers: %s', async (namePickers) => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtIcon),
        documentation: allDocs.find(d => d.displayName === 'DtIcon'),
        variants: iconVariants,
        namePickers,
        devMode: true,
      },
      global: { directives: { 'dt-focustrap': {}, 'dt-scrollbar': {} }, stubs: { DtcRenderer: true } },
    });
    const copy = async (button) => {
      await wrapper.get(`[data-qa="${button}"]`).trigger('click');
      return writeText.mock.lastCall[0];
    };
    try {
      await flushPromises();
      const name = wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
        .find(control => control.props('label') === 'name');
      expect(name.findComponent({ name: 'DtcControlSelection' }).exists()).toBe(namePickers);
      const panel = wrapper.findComponent({ name: 'DtcCodeEditor' }).text().replace(/\s+/g, ' ');
      const markup = await copy('dtc-code-copy');

      if (!namePickers) {
        expect(markup).toContain('<dt-icon\n  size="500"\n  name="settings"\n/>');
        expect(panel).not.toContain('import');
        return;
      }
      const importLine = '<!-- import { DtIconSettings } from \'@dialpad/dialtone-icons/vue\' -->';
      expect(markup).toBe(`${importLine}\n<dt-icon-settings\n  size="500"\n/>`);
      expect(panel).toContain(importLine);
      expect(panel).toContain('dt-icon-settings');
      expect(panel).not.toContain('name=');
      // Copy JSON appears once something is edited.
      wrapper.findComponent({ name: 'DtcOptionBar' }).vm
        .$emit('update:options', model => { model.props.size = '200'; });
      await flushPromises();
      expect(await copy('dtc-code-copy-json')).toMatch(/name: \{\s+initialValue: 'settings'/);
      await name.get('.d-w100p').trigger('click');
      await flushPromises();
      expect(document.querySelector('[role="menuitem"] svg.d-icon--size-400')).not.toBeNull();
    } finally {
      wrapper.unmount();
    }
  });

  it('offers a text-only illustration name list and keeps the generic tag', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const wrapper = mount(DtcCombinator, {
      attachTo: document.body,
      props: {
        component: markRaw(DtIllustration),
        documentation: allDocs.find(d => d.displayName === 'DtIllustration'),
        variants: illustrationVariants,
        namePickers: true,
      },
      global: { directives: { 'dt-focustrap': {}, 'dt-scrollbar': {} }, stubs: { DtcRenderer: true } },
    });
    try {
      await flushPromises();
      const name = wrapper.findAllComponents({ name: 'DtcOptionBarControl' })
        .find(control => control.props('label') === 'name');
      await name.get('.d-w100p').trigger('click');
      await flushPromises();
      // The list's rows only: the menu also has a screen-reader Close button.
      expect(document.querySelectorAll('.d-list-item').length).toBeGreaterThan(20);
      expect(document.querySelector('.d-list-item svg')).toBeNull();
      await wrapper.get('[data-qa="dtc-code-copy"]').trigger('click');
      expect(writeText.mock.lastCall[0]).toMatch(/^<dt-illustration\n[^>]*name="/);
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
      await wrapper.get('[aria-label="Toggle spec sheet view"]').trigger('click');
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
      const variantButton = () => wrapper.findAll('button').find(button => button.text().includes('DtFilterPill:'));
      expect(wrapper.find('[aria-label="Reset"]').exists()).toBe(false);
      expect(variantButton().text()).toContain('controlled default');
      const anchor = () => wrapper.get('[data-qa="dt-filter-pill__button"]');
      const first = anchor().element;
      const optionBar = wrapper.findComponent({ name: 'DtcOptionBar' });
      optionBar.vm.$emit('update:options', model => { model.props.selected = 'unread'; });
      await nextTick();
      expect(wrapper.get('.d-filter-pill__label-start').text()).toBe('Unread');
      expect(anchor().element).toBe(first);
      await wrapper.get('[aria-label="Reset"]').trigger('click');
      expect(wrapper.get('.d-filter-pill__label-start').text()).toBe('All');
      expect(anchor().element).not.toBe(first);
      expect(variantButton().text()).toContain('controlled default');
      expect(wrapper.find('[aria-label="Reset"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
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

          await wrapper.findAll('button').find(button => button.text().includes('DtTabGroup:')).trigger('click');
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
