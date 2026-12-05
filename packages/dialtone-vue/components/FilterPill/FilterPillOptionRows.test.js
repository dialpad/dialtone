import { mount, flushPromises } from '@vue/test-utils';
import { h, nextTick, ref, watch } from 'vue';
import DtFilterPill from './FilterPill.vue';
import { DtListItem } from '@/components/ListItem';
import { DtTooltipDirective } from '@/directives/tooltip_directive';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';

const typeOptions = Object.freeze([
  Object.freeze({ value: 'all', label: 'All types' }),
  Object.freeze({ value: 'calls', label: 'Calls', description: 'Includes voicemail' }),
  Object.freeze({
    value: 'archived', label: 'Archived', disabled: true, description: 'Choose All under Status to view archived items',
  }),
]);

const groupedOptions = Object.freeze([
  Object.freeze({ value: 'all', label: 'All types' }),
  Object.freeze({ value: 'calls', label: 'Calls', description: 'Includes voicemail' }),
  Object.freeze({ value: 'archived', label: 'Archived', disabled: true, group: 'Other views' }),
  Object.freeze({ value: 'spam', label: 'Spam', group: 'Other views' }),
]);

const ACTION_EVENTS = ['update:selected', 'selection-change', 'clear', 'apply', 'open', 'update:open'];
const mountGlobal = { plugins: [DtTooltipDirective, DtFocustrapDirective], stubs: { transition: false } };
const reconcile = async () => { await nextTick(); await nextTick(); };
const keydown = (key, code = key) => new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true });

describe('DtFilterPill built-in dropdown option rows', () => {
  let wrapper;
  let hadScrollLock;

  const updateWrapper = (props = {}, slots = {}) => {
    wrapper = mount(DtFilterPill, {
      props: { label: 'Type', useDropdown: true, options: typeOptions, selected: 'all', ...props },
      slots,
      global: mountGlobal,
      attachTo: document.body,
    });
  };
  const mountWithLiveOptions = (liveOptions, selected = 'all') => {
    wrapper = mount({
      setup: () => () => h(DtFilterPill, { label: 'Type', useDropdown: true, options: liveOptions.value, selected }),
    }, { global: mountGlobal, attachTo: document.body });
  };
  // Hovering a disabled row highlights it but leaves focus on the menu.
  const hoverRow = row => row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  // Dropdown takes its keyboard position from the pointer highlight, so set both before pressing keys.
  const focusRow = row => {
    hoverRow(row);
    row.focus();
  };
  const focusedLabelAfter = async (key, code) => {
    document.activeElement.dispatchEvent(keydown(key, code));
    await reconcile();
    return document.activeElement.querySelector('[data-qa="dt-item-layout-title-wrapper"]')?.textContent.trim();
  };
  const pill = () => wrapper.findComponent(DtFilterPill);
  const open = async () => {
    await wrapper.find('[data-qa="dt-filter-pill__button"]').trigger('click');
    await flushPromises();
  };
  const rows = () => [...document.querySelectorAll('[data-qa="dt-filter-pill__option"]')];
  const actions = () => Object.fromEntries(Object.entries(pill().emitted())
    .filter(([name]) => ACTION_EVENTS.includes(name)));
  const descriptionOf = row => document.getElementById(row.getAttribute('aria-describedby'))?.textContent ?? null;
  // A row's accessible name, in accname order: aria-labelledby, then aria-label, then its content minus aria-hidden subtrees.
  const accessibleNameOf = row => {
    const labelledBy = row.getAttribute('aria-labelledby');
    if (labelledBy) return labelledBy.split(' ').map(id => document.getElementById(id)?.textContent.trim()).join(' ');
    if (row.hasAttribute('aria-label')) return row.getAttribute('aria-label');
    const content = row.cloneNode(true);
    content.querySelectorAll('[aria-hidden="true"]').forEach(hidden => hidden.remove());
    return content.textContent.replace(/\s+/g, ' ').trim();
  };

  beforeEach(() => { hadScrollLock = document.documentElement.classList.contains('d-of-hidden'); });

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = '';
    document.documentElement.classList.toggle('d-of-hidden', hadScrollLock);
    vi.restoreAllMocks();
  });

  describe('Availability and descriptions', () => {
    it('disables only the flagged row', async () => {
      updateWrapper();
      await open();
      expect(rows().map(row => row.getAttribute('aria-disabled'))).toEqual([null, null, 'true']);
    });

    it('describes rows with their visible explanation, kept out of the accessible name', async () => {
      updateWrapper();
      await open();
      expect(rows().map(descriptionOf)).toEqual([null, 'Includes voicemail', 'Choose All under Status to view archived items']);
      expect(rows().map(accessibleNameOf)).toEqual(['All types', 'Calls', 'Archived']);
    });

    it('styles every built-in row disabled while the selection is unusable', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      updateWrapper({ selected: ['calls'] });
      await open();
      expect(rows().map(row => row.classList.contains('d-list-item--disabled'))).toEqual([true, true, true]);
    });
  });

  describe('Activation', () => {
    it.each([
      { input: 'pointer', activate: row => row.click() },
      { input: 'Enter', activate: row => row.dispatchEvent(keydown('Enter')) },
      { input: 'Space', activate: row => row.dispatchEvent(keydown(' ', 'Space')) },
    ])('refuses $input activation of a disabled row and stays open with focus on it', async ({ activate }) => {
      updateWrapper();
      await open();
      const archived = rows()[2];
      archived.focus();
      activate(archived);
      await reconcile();
      expect(actions()).toEqual({ open: [[true]] });
      expect(wrapper.find('[data-qa="dt-filter-pill__button"]').attributes('aria-expanded')).toBe('true');
      expect(document.activeElement).toBe(archived);
    });

    it('opens by keyboard onto a disabled first row, so focus and keyboard position agree', async () => {
      updateWrapper({ options: [typeOptions[2], typeOptions[0], typeOptions[1]] });
      await wrapper.find('[data-qa="dt-filter-pill__button"]').trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
      await flushPromises();
      expect(document.activeElement).toBe(rows()[0]);
      expect(await focusedLabelAfter('ArrowDown')).toBe('All types');
    });

    it('refuses a disabled option even when its row emits click', async () => {
      updateWrapper();
      await open();
      wrapper.findAllComponents(DtListItem)[2].vm.$emit('click', new MouseEvent('click'));
      await reconcile();
      expect(actions()).toEqual({ open: [[true]] });
    });

    it('clears to the neutral value even when its option is disabled', async () => {
      updateWrapper({
        neutralValue: 'all',
        selected: 'calls',
        options: [{ ...typeOptions[0], disabled: true }, typeOptions[1], typeOptions[2]],
      });
      await wrapper.find('[data-qa="dt-filter-pill__clear-button"]').trigger('click');
      await reconcile();
      expect(actions()).toEqual({
        'update:selected': [['all']],
        'selection-change': [[{ value: 'all', previousValue: 'calls', reason: 'clear', changed: true }]],
        clear: [[expect.any(MouseEvent)]],
      });
    });
  });

  describe('Committed state', () => {
    it('keeps a selected option checked and labeled after it becomes disabled, and refuses reselecting it', async () => {
      updateWrapper({ selected: 'calls' });
      await open();
      await wrapper.setProps({ options: [typeOptions[0], { ...typeOptions[1], disabled: true }, typeOptions[2]] });
      await reconcile();
      const calls = rows()[1];
      expect(calls.getAttribute('aria-checked')).toBe('true');
      expect(wrapper.find('[data-qa="dt-filter-pill__label-start"]').text()).toBe('Calls');
      // Same-value activation of the selected row must be refused too.
      calls.click();
      await reconcile();
      expect(actions()).toEqual({ open: [[true]] });
    });
  });

  describe('Hidden options', () => {
    const blocked = Object.freeze({ value: 'blocked', label: 'Blocked contacts', shortLabel: 'Blocked', hidden: true });
    const hiddenOptions = Object.freeze([typeOptions[0], typeOptions[1], blocked]);
    const spam = Object.freeze({ value: 'spam', label: 'Spam' });
    // Archived (disabled) sits third, with an enabled row after it.
    const optionsWithSpam = Object.freeze([...typeOptions, spam]);
    const without = value => options => options.filter(option => option.value !== value);
    const hiding = value => options =>
      options.map(option => option.value === value ? { ...option, hidden: true } : option);

    it('labels, names and clears a selected hidden option like a listed one', async () => {
      updateWrapper({ options: hiddenOptions, selected: 'blocked', neutralValue: 'all' });
      expect(wrapper.get('[data-qa="dt-filter-pill__label-start"]').text()).toBe('Blocked');
      expect(wrapper.get('[data-qa="dt-filter-pill__accessible-label"]').text()).toBe('\u2068Type\u2069: \u2068Blocked\u2069');
      await wrapper.get('[data-qa="dt-filter-pill__clear-button"]').trigger('click');
      expect(actions()['update:selected']).toEqual([['all']]);
    });

    it('lists no row for a hidden option, so End, wrapping arrows and typeahead never reach it', async () => {
      updateWrapper({ options: hiddenOptions, selected: 'blocked' });
      await open();
      expect(rows().map(accessibleNameOf)).toEqual(['All types', 'Calls']);
      focusRow(rows()[0]);
      expect(await focusedLabelAfter('End')).toBe('Calls');
      expect(await focusedLabelAfter('ArrowDown')).toBe('All types');
      expect(await focusedLabelAfter('b', 'KeyB')).toBe('All types');
    });

    it('moves focus to the next row when the focused option becomes hidden while open', async () => {
      const live = ref(typeOptions);
      mountWithLiveOptions(live);
      await open();
      focusRow(rows()[1]);
      live.value = [typeOptions[0], { ...typeOptions[1], hidden: true }, typeOptions[2]];
      await reconcile();
      expect(document.activeElement).toBe(rows()[1]);
      expect(await focusedLabelAfter('ArrowUp')).toBe('All types');
    });

    it.each([
      ['removed', without('calls')],
      ['hidden', hiding('calls')],
    ])('keeps the keyboard position on a hovered disabled row when an earlier option is %s', async (_, change) => {
      const live = ref(optionsWithSpam);
      mountWithLiveOptions(live);
      await open();
      hoverRow(rows()[2]);
      live.value = change(optionsWithSpam);
      await reconcile();
      expect(document.activeElement.getAttribute('role')).toBe('menu');
      expect(await focusedLabelAfter('ArrowDown')).toBe('Spam');
    });

    it.each([
      ['removed', without('archived'), 'spam'],
      ['hidden', hiding('archived'), 'spam'],
      ['enabled', options => options.map(option => option.value === 'archived' ? { ...option, disabled: null } : option), 'archived'],
    ])('focuses the enabled row under the pointer when the hovered disabled row is %s', async (_, change, value) => {
      const live = ref(optionsWithSpam);
      mountWithLiveOptions(live);
      await open();
      hoverRow(rows()[2]);
      expect(document.activeElement.getAttribute('role')).toBe('menu');
      live.value = change(optionsWithSpam);
      await reconcile();
      expect(document.activeElement).toBe(rows()[2]);
      document.activeElement.dispatchEvent(keydown('Enter'));
      await reconcile();
      expect(actions()['update:selected']).toEqual([[value]]);
    });

    it.each([
      ['also disabled', [...typeOptions, { value: 'junk', label: 'Junk', disabled: true }, spam], 'all'],
      ['disabled by an unusable selection', optionsWithSpam, ['calls']],
    ])('leaves focus on the menu when the row that replaces a hovered disabled row is %s', async (_, options, selected) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const live = ref(options);
      mountWithLiveOptions(live, selected);
      await open();
      hoverRow(rows()[2]);
      live.value = without('archived')(options);
      await reconcile();
      expect(document.activeElement.getAttribute('role')).toBe('menu');
      // Dropdown only keeps Space from scrolling when the highlight resolves to a disabled row.
      const space = keydown(' ', 'Space');
      document.activeElement.dispatchEvent(space);
      expect(space.defaultPrevented).toBe(true);
      // The highlight moved to the replacement row, so ArrowUp steps from it rather than wrapping.
      expect(await focusedLabelAfter('ArrowUp')).toBe('Calls');
    });

    it('follows the hovered option when it comes back reordered in the same flush', async () => {
      const [all, calls, archived] = typeOptions;
      const live = ref([all, calls, archived, spam]);
      mountWithLiveOptions(live);
      await open();
      hoverRow(rows()[2]);
      // An app watcher republishes the option, in a new order, before focus is restored.
      const stop = watch(live, () => { stop(); live.value = [archived, spam, calls, all]; }, { flush: 'post' });
      live.value = [all, calls, spam];
      await flushPromises();
      expect(document.activeElement.getAttribute('role')).toBe('menu');
      document.activeElement.dispatchEvent(keydown('Enter'));
      await reconcile();
      expect(actions()['update:selected']).toBeUndefined();
      expect(await focusedLabelAfter('ArrowDown')).toBe('Spam');
    });

    it('selects a hidden option through setSelected from a custom content slot and closes', async () => {
      let controls;
      updateWrapper({ options: hiddenOptions }, { content: bindings => { controls = bindings; return 'Custom'; } });
      await open();
      controls.setSelected('blocked');
      await flushPromises();
      expect(actions()['update:selected']).toEqual([['blocked']]);
      expect(wrapper.get('[data-qa="dt-filter-pill__button"]').attributes('aria-expanded')).toBe('false');
    });

    it('still reads Unavailable for a selected value that matches no option', () => {
      updateWrapper({ selected: 'deleted-type' });
      expect(wrapper.get('[data-qa="dt-filter-pill__label-start"]').text()).toBe('Unavailable');
      expect(wrapper.get('[data-qa="dt-filter-pill__accessible-label"]').text()).toBe('\u2068Type\u2069: \u2068Unavailable\u2069');
    });
  });

  describe('Grouping', () => {
    it('renders consecutive grouped options as one labelled group inside a presentational list item', async () => {
      updateWrapper({ options: groupedOptions });
      await open();
      const group = document.querySelector('[role="group"]');
      expect(rows().map(row => row.parentElement.getAttribute('role'))).toEqual(['none', 'none', 'group', 'group']);
      expect(document.getElementById(group.getAttribute('aria-labelledby')).textContent.trim()).toBe('Other views');
      // A list item wraps the group, and it sits in the same list as the ungrouped rows.
      expect(group.parentElement.matches('li[role="none"]')).toBe(true);
      expect(group.parentElement.parentElement).toBe(rows()[0].parentElement);
    });

    it('moves through rows across group boundaries in DOM order, wrapping at the ends', async () => {
      updateWrapper({ options: groupedOptions });
      await open();
      focusRow(rows()[0]);
      expect(await focusedLabelAfter('ArrowDown')).toBe('Calls');
      expect(await focusedLabelAfter('ArrowDown')).toBe('Archived');
      expect(await focusedLabelAfter('ArrowDown')).toBe('Spam');
      expect(await focusedLabelAfter('ArrowDown')).toBe('All types');
      expect(await focusedLabelAfter('ArrowUp')).toBe('Spam');
      expect(await focusedLabelAfter('ArrowUp')).toBe('Archived');
      expect(await focusedLabelAfter('ArrowUp')).toBe('Calls');
    });

    it('keeps focus on a row that moves into a group while open', async () => {
      const live = ref(groupedOptions);
      mountWithLiveOptions(live);
      await open();
      const calls = rows()[1];
      focusRow(calls);
      // Calls also moves from index 1 to 2, so ArrowDown proves the keyboard position followed it.
      const [all, callsOption, archived, spam] = groupedOptions;
      live.value = [all, archived, { ...callsOption, group: 'Other views' }, spam];
      await reconcile();
      expect(document.activeElement.id).toBe(calls.id);
      expect(document.activeElement.parentElement.getAttribute('role')).toBe('group');
      expect(await focusedLabelAfter('ArrowDown')).toBe('Spam');
      expect(actions()).toEqual({ open: [[true]] });
    });
  });
});
