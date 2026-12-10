import { flushPromises, mount } from '@vue/test-utils';
import { markRaw } from 'vue';
import * as dialtone from '@dialpad/dialtone-vue';
import * as icons from '@dialpad/dialtone-icons/vue';
import allDocs from '@/node_modules/@dialpad/dialtone-vue/dist/component-documentation.json';
import DtcCombinator from './combinator.vue';
import { listVariantNames } from '@/src/lib/variant_state';
import variants from '@/src/variants/variants';

const library = markRaw({
  ...Object.fromEntries(Object.entries(dialtone).filter(([name, value]) => name.startsWith('Dt') && value?.name)),
  ...icons,
});
const banks = variants();
const ITEM_PANEL = 1;
let wrapper;

const count = selector => root => root.querySelectorAll(selector).length;
const classFirst = (slot, tag) => ({
  raw: model => { model.slots[slot] = model.slots[slot].replace(tag, `${tag}class="raw-edit" `); },
  rawCode: 'class="raw-edit"',
});

// Per page with part tabs, for each child part (its rail's position): an edit made on its tab, how many times
// that edit shows in the copied code and the preview, and an edit outside the tab that marks the first instance
// (in the code panel for slot markup, or on the parent's tab for an array prop).
const PAGES = {
  DtSegmentedControl: [{
    panel: 1,
    edit: model => {
      model.props.label = 'Edited label';
      model.props.disabled = !model.props.disabled;
    },
    code: /label="Edited label"/g,
    preview: count('[aria-label="Edited label"]'),
    ...classFirst('default', '<dt-segmented-control-item '),
  }],
  DtTabGroup: [{
    panel: 1,
    edit: model => { model.props.tabPanelClass = 'edited-panel'; },
    code: /tab-panel-class="edited-panel"/g,
    preview: count('.edited-panel'),
    ...classFirst('default', '<dt-tab-panel '),
  }, {
    panel: 2,
    edit: model => {
      model.props.label = 'Edited label';
      model.props.disabled = !model.props.disabled;
    },
    code: /label="Edited label"/g,
    preview: count('[aria-label="Edited label"]'),
    ...classFirst('tabs', '<dt-tab '),
  }],
  DtBreadcrumbs: [{
    panel: 1,
    edit: model => {
      model.props.label = 'Edited label';
      model.props.selected = !model.props.selected;
    },
    code: /label:'Edited label'/g,
    preview: root => [...root.querySelectorAll('[data-qa="breadcrumb-item"]')]
      .filter(link => link.textContent.trim() === 'Edited label').length,
    rawFrom: 0,
    raw: model => {
      const [first, ...rest] = model.props.breadcrumbs;
      model.props.breadcrumbs = [{ ...first, class: 'raw-edit' }, ...rest];
    },
    rawCode: 'class:\'raw-edit\'',
  }],
  DtTextList: [{
    panel: 1,
    edit: model => { model.props.markerTone = 'critical'; },
    code: /marker-tone="critical"/g,
    preview: count('.d-text-list__item--marker-tone-critical'),
    // Some presets' items already have a class, so this marks the item with an attribute no preset uses.
    raw: model => {
      model.slots.default = model.slots.default.replace('<dt-text-list-item', '<dt-text-list-item data-raw-edit');
    },
    rawCode: '<dt-text-list-item data-raw-edit',
  }],
};

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  vi.unstubAllGlobals();
});

// jsdom has no CSS Custom Highlight API; a stand-in registry shows which ranges the editor paints.
function stubHighlights () {
  vi.stubGlobal('Highlight', class extends Set {});
  vi.stubGlobal('CSS', { highlights: new Map() });
}

const highlighted = () => [...(CSS.highlights.get('dtc-code-part') ?? [])].map(range => range.toString());
const previewCrumbs = () => [
  ...document.querySelectorAll('.dialtone-playground__component [data-qa="breadcrumb-item"]'),
].map(link => link.textContent.trim());

async function mountPlayground (name, preset) {
  wrapper = mount(DtcCombinator, {
    attachTo: document.body,
    props: {
      component: markRaw(dialtone[name]),
      documentation: allDocs.find(doc => doc.displayName === name),
      componentsDocumentation: allDocs,
      variants: banks[name],
      library,
      preset,
    },
    global: { directives: { 'dt-focustrap': {} } },
  });
  await flushPromises();
  return wrapper;
}

const mountSegmentedControl = preset => mountPlayground('DtSegmentedControl', preset);
const partTabs = () => wrapper.findAll('[aria-label="Playground components"] [role="tab"]');
const rails = () => wrapper.findAll('.dialtone-playground__panel');
const optionBar = panel => rails()[panel].findComponent({ name: 'DtcOptionBar' });
const instanceBar = (panel = ITEM_PANEL) => rails()[panel].findComponent({ name: 'DtcOptionBarInstanceBar' });
// What the instance bar names as edited, and where it is: "Favorites, 2 of 3".
const editing = (panel = ITEM_PANEL) => {
  const bar = instanceBar(panel);
  const instances = bar.props('instances');
  return `${instances[bar.props('index')].label}, ${bar.props('index') + 1} of ${instances.length}`;
};
const previewRoot = () =>wrapper.get('.dialtone-playground__component-content').element.firstElementChild;
const copiedCode = () => wrapper.findComponent({ name: 'DtcCodeEditor' }).vm.copyText;

async function editPart (panel, edit) {
  optionBar(panel).vm.$emit('update:options', edit);
  await flushPromises();
}

const editItem = edit => editPart(ITEM_PANEL, edit);

async function editCode (edit) {
  wrapper.findComponent({ name: 'DtcCodePanel' }).vm.$emit('update:options', edit);
  await flushPromises();
}

// Two renders of the same markup can differ in IDs, which come from per-instance counters, and in the roving
// tabindex, which DtSegmentedControl moves after an update but not on mount. Neither comes from the markup.
function normalize (html) {
  return html
    .replace(/\s(id|for|aria-labelledby|aria-controls|aria-describedby|tabindex)="[^"]*"/g, ' $1=""')
    .replace(/url\(#[^)]*\)/g, 'url(#)');
}

async function renderCopiedCode () {
  const copy = mount({ template: `<div>${copiedCode()}</div>`, components: library });
  await flushPromises();
  try {
    return normalize(copy.element.firstElementChild.outerHTML);
  } finally {
    copy.unmount();
  }
}

describe('Combinator part tabs', function () {
  describe('switching tabs from the keyboard', function () {
    it('moves to each tab with the arrow keys, keeps focus on it, and keeps the same preview', async function () {
      await mountSegmentedControl();
      const root = previewRoot();
      partTabs()[0].element.focus();
      for (const [key, selected] of [['right', 1], ['left', 0], ['right', 1]]) {
        await partTabs()[1 - selected].trigger(`keydown.${key}`);
        expect(partTabs().map(tab => tab.attributes('aria-selected'))).toEqual(
          selected ? ['false', 'true'] : ['true', 'false']);
        expect(document.activeElement).toBe(partTabs()[selected].element);
        expect(rails()[selected].isVisible()).toBe(true);
        expect(rails()[1 - selected].isVisible()).toBe(false);
      }
      expect(previewRoot()).toBe(root);
    });
  });

  describe('the rail header', function () {
    const header = panel => rails()[panel].find('[data-qa="dtc-rail-header"]');

    it('isn\'t rendered when it has nothing to show, and is when it has the instance bar', async function () {
      // DtBreadcrumbs has one preset, so no preset picker.
      await mountPlayground('DtBreadcrumbs');
      expect(header(0).exists()).toBe(false);
      expect(header(ITEM_PANEL).exists()).toBe(true);
    });
  });

  describe('the count on child part tabs', function () {
    const badge = tab => tab.find('[data-qa="dtc-part-count"]');

    it('shows how many of each child the composition has, and follows edits', async function () {
      await mountSegmentedControl();
      expect(badge(partTabs()[0]).exists()).toBe(false);
      expect(badge(partTabs()[1]).text()).toBe('3');
      // The badge is aria-hidden; the tab's name carries the count, starting with its visible text.
      expect(partTabs()[1].attributes('aria-label')).toBe('DtSegmentedControlItem, 3 items');
      // DtTab renders an empty aria-label without a label, which leaves its text as its name.
      expect(partTabs()[0].attributes('aria-label')).toBeFalsy();
      const recent = /<dt-segmented-control-item value="recent">.*?<\/dt-segmented-control-item>/;
      await editCode(model => { model.slots.default = model.slots.default.replace(recent, ''); });
      expect(badge(partTabs()[1]).text()).toBe('2');
    });

    it('counts each child type on its own tab', async function () {
      await mountPlayground('DtTabGroup');
      expect(partTabs().slice(1).map(tab => badge(tab).text())).toEqual(['3', '3']);
    });

    it('names a single child as one item', async function () {
      await mountPlayground('DtBreadcrumbs');
      await editPart(0, model => { model.props.breadcrumbs = [model.props.breadcrumbs[0]]; });
      expect(partTabs()[1].attributes('aria-label')).toBe('DtBreadcrumbItem, 1 item');
    });
  });

  describe('copied code', function () {
    const cases = Object.entries(PAGES).flatMap(([name, parts]) => listVariantNames(banks[name]).flatMap(preset =>
      parts.flatMap(part => [
        [name, preset, part.panel, ['part']],
        [name, preset, part.panel, ['code']],
        [name, preset, part.panel, ['part', 'code']],
        [name, preset, part.panel, ['code', 'part']],
      ])));

    it.each(cases)('%s %s renders as the preview after edits to part %s in %j', async (name, preset, panel, order) => {
      const part = PAGES[name].find(entry => entry.panel === panel);
      const rawEdit = () => (part.rawFrom === undefined ? editCode(part.raw) : editPart(part.rawFrom, part.raw));
      await mountPlayground(name, preset);
      for (const step of order) await (step === 'part' ? editPart(panel, part.edit) : rawEdit());
      const code = copiedCode();
      if (order.includes('part')) {
        expect(code.match(part.code)).toHaveLength(1);
        expect(part.preview(previewRoot())).toBe(1);
      }
      if (order.includes('code')) expect(code).toContain(part.rawCode);
      expect(await renderCopiedCode()).toBe(normalize(previewRoot().outerHTML));
    });
  });

  describe('editing slots on the item tab', function () {
    it('removes a cleared slot and keeps taking edits', async function () {
      await mountSegmentedControl('with icons and label');
      await editItem(model => { model.slots.startIcon = null; });
      await editItem(model => { model.props.label = 'Compact view'; });
      const firstItem = copiedCode().split('<dt-segmented-control-item').slice(1)[0];
      expect(firstItem).not.toContain('#startIcon');
      expect(firstItem).toContain('label="Compact view"');
    });

    const field = (panel = ITEM_PANEL, slot = 'default') => ({
      value: optionBar(panel).props('options').slots[slot],
      note: optionBar(panel).props('info').slots.find(member => member.name === slot).note,
    });
    const UNFINISHED = /^Unfinished markup: .+\. The code keeps the last markup that worked\.$/;
    // Picks the instance the item tab edits, as the instance bar does.
    const partTargets = index => instanceBar().vm.$emit('select', index);

    it('keeps markup that doesn\'t parse in its field, with the error, and out of the code', async function () {
      await mountSegmentedControl();
      const code = copiedCode();
      const rail = optionBar(ITEM_PANEL).element;
      await editItem(model => { model.slots.default = 'All <b'; });
      expect(copiedCode()).toBe(code);
      expect(optionBar(ITEM_PANEL).element).toBe(rail);
      expect(field().value).toBe('All <b');
      expect(field().note).toMatch(UNFINISHED);
    });

    it('takes another edit to the item while its field\'s markup is unfinished', async function () {
      await mountSegmentedControl();
      const favorites = copiedCode().split('\n').find(line => line.includes('value="favorites"'));
      await editItem(model => { model.slots.default = 'All <b'; });
      await editItem(model => { model.props.label = 'Everything'; });
      expect(copiedCode()).toContain('value="all" label="Everything">All</dt-segmented-control-item>');
      expect(field().value).toBe('All <b');
      await editItem(model => { model.slots.default = 'All <b>new</b>'; });
      expect(copiedCode()).toContain('value="all" label="Everything">All <b>new</b></dt-segmented-control-item>');
      expect(copiedCode()).toContain(favorites);
      expect(field()).toEqual({ value: 'All <b>new</b>', note: undefined });
    });

    it('edits a Tabs panel\'s content, and copies what the preview shows', async function () {
      await mountPlayground('DtTabGroup');
      const content = '<dt-text as="p">Edited <strong>panel</strong></dt-text>';
      await editPart(1, model => { model.slots.default = content; });
      expect(copiedCode().match(/Edited <strong>panel<\/strong>/g)).toHaveLength(1);
      expect(previewRoot().textContent).toContain('Edited panel');
      expect(await renderCopiedCode()).toBe(normalize(previewRoot().outerHTML));
      expect(field(1).note).toBeUndefined();
    });

    it('refuses a Tabs panel edit that would close the panel early, and keeps the code', async function () {
      await mountPlayground('DtTabGroup');
      const code = copiedCode();
      await editPart(1, model => { model.slots.default = 'First</dt-tab-panel><p>Outside</p><dt-tab-panel>'; });
      expect(copiedCode()).toBe(code);
      expect(field(1).note).toMatch(/Edit it in the code\.$|The code keeps the last markup that worked\.$/);
    });

    it('keeps one part\'s unfinished field while another part is edited', async function () {
      await mountPlayground('DtTabGroup');
      await editPart(2, model => { model.slots.default = 'First <b'; });
      await editPart(1, model => { model.props.tabPanelClass = 'edited-panel'; });
      expect(field(2)).toMatchObject({ value: 'First <b', note: expect.stringMatching(UNFINISHED) });
    });

    it('shows the parse error for code that doesn\'t parse, without bringing back old field text', async function () {
      await mountSegmentedControl();
      const code = wrapper.vm.options.slots.default;
      await editItem(model => { model.slots.default = 'All <b'; });
      await editCode(model => { model.slots.default = code.replace('>All<', '>Everything<'); });
      expect(field().value).toBe('Everything');
      await editCode(model => { model.slots.default = code.replace('>All<', '>All <b<'); });
      expect(optionBar(ITEM_PANEL).exists()).toBe(false);
      expect(rails()[ITEM_PANEL].text()).toContain('doesn\'t parse');
      await editCode(model => { model.slots.default = code; });
      expect(field()).toEqual({ value: 'All', note: undefined });
    });

    // The rail's Reset button is commented out; its eligibility and logic stay.
    it('lets Reset clear unfinished field text when it\'s the only change', async function () {
      // The Text list demo writes nothing back on mount, so Reset starts unavailable.
      await mountPlayground('DtTextList');
      const text = field().value;
      expect(wrapper.vm.canReset).toBe(false);
      await editItem(model => { model.slots.default = `${text} <b`; });
      expect(wrapper.vm.canReset).toBe(true);
      wrapper.vm.resetOptions();
      await flushPromises();
      expect(field()).toEqual({ value: text, note: undefined });
      expect(wrapper.vm.canReset).toBe(false);
    });

    it('keeps each item\'s unfinished text while another item is picked and edited', async function () {
      await mountSegmentedControl();
      const pick = async index => {
        partTargets(index);
        await flushPromises();
      };
      await editItem(model => { model.slots.default = 'All <b'; });
      await pick(1);
      await editItem(model => { model.slots.default = 'Favorites <i'; });
      await pick(0);
      expect(field()).toMatchObject({ value: 'All <b', note: expect.stringMatching(UNFINISHED) });
      await pick(1);
      expect(field()).toMatchObject({ value: 'Favorites <i', note: expect.stringMatching(UNFINISHED) });
    });

    it.each([
      ['adds or removes an item', 'All</dt-segmented-control-item><dt-segmented-control-item value="x">X',
        'This adds or removes a DtSegmentedControlItem. Edit it in the code.'],
      ['fills another slot', 'All<template #trailing>99</template>',
        'It would change more than this slot. Edit it in the code.'],
      ['Vue can\'t compile', 'All <span v-else>New</span>',
        expect.stringMatching(/^Vue can't compile it: .+\. The code keeps the last markup that worked\.$/)],
    ])('refuses markup that %s, keeps the code, and says why', async function (_, value, note) {
      await mountSegmentedControl();
      const code = copiedCode();
      await editItem(model => { model.slots.default = value; });
      expect(copiedCode()).toBe(code);
      expect(field()).toEqual({ value, note });
    });
  });

  describe('the preview outline', function () {
    const outline = () => wrapper.find('[data-qa="dtc-renderer-part-outline"]');

    it('outlines the edited item on the item tab only', async function () {
      await mountSegmentedControl();
      expect(outline().exists()).toBe(false);
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(outline().exists()).toBe(true);
    });

    it('draws the outlines flush with the item, with no outset', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      instanceBar().vm.$emit('preview', 2);
      await flushPromises();
      // jsdom measures every element as an empty box at the origin, so a flush outline is one too.
      for (const drawn of [outline(), wrapper.find('[data-qa="dtc-renderer-part-outline-preview"]')]) {
        expect(drawn.element.style.left).toBe('0px');
        expect(drawn.element.style.width).toBe('0px');
      }
    });

    it('outlines a list item that holds a nested list', async function () {
      await mountPlayground('DtTextList', 'nested');
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(outline().exists()).toBe(true);
    });

    it('tags the edited item\'s outline with its name, cut to 9 characters', async function () {
      await mountPlayground('DtTextList');
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(outline().text()).toBe('Collabora…');
      expect(outline().attributes('aria-hidden')).toBe('true');
      expect(copiedCode()).not.toContain('Collabora…');
    });

    it('cuts a tag at a space without leaving the space before the ellipsis', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      // "Favorite things" has a space as its 9th character.
      await editItem(model => { model.slots.default = 'Favorite things'; });
      expect(outline().text()).toBe('Favorite…');
    });

    it('outlines the item a menu row points at, with a thinner line, until it points at none', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const previewed = () => wrapper.find('[data-qa="dtc-renderer-part-outline-preview"]');
      expect(previewed().exists()).toBe(false);
      instanceBar().vm.$emit('preview', 2);
      await flushPromises();
      expect(previewed().classes()).toContain('dtc-renderer-part-outline--preview');
      instanceBar().vm.$emit('preview', null);
      await flushPromises();
      expect(previewed().exists()).toBe(false);
    });

    it.each([
      ['MacIntel', undefined, 'Tip: Option click in preview to select.'],
      // Chromium on a Mac reports userAgentData.platform as "macOS", which takes precedence.
      ['MacIntel', 'macOS', 'Tip: Option click in preview to select.'],
      ['Win32', undefined, 'Tip: Alt click in preview to select.'],
      ['Win32', 'Windows', 'Tip: Alt click in preview to select.'],
    ])('names the shortcut for the platform (%s, %s) in the bar\'s tooltip', async function (platform, ua, hint) {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
      if (ua) vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { userAgentData: { platform: ua } }));
      await mountSegmentedControl();
      expect(instanceBar().props('hint')).toBe(hint);
      vi.restoreAllMocks();
    });

    it('edits the item an Alt-click in the preview lands on; a plain click is the demo\'s', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const items = () => previewRoot().querySelectorAll('[data-qa="dt-segmented-control-item"]');
      const click = (element, altKey) => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, altKey });
        element.dispatchEvent(event);
        return event;
      };
      click(items()[2], false);
      await flushPromises();
      expect(editing()).toBe('All, 1 of 3');
      const altClick = click(items()[1].firstElementChild ?? items()[1], true);
      await flushPromises();
      expect(editing()).toBe('Favorites, 2 of 3');
      expect(altClick.defaultPrevented).toBe(true);
    });

    describe('an item the preview doesn\'t show', function () {
      // jsdom has no checkVisibility; this stand-in hides what `display: none` hides, as DtTabPanel's v-show does.
      beforeEach(() => {
        Element.prototype.checkVisibility = function () { return !this.closest('[style*="display: none"]'); };
      });
      afterEach(() => { delete Element.prototype.checkVisibility; });

      const note = () => rails()[ITEM_PANEL].find('[data-qa="dtc-instance-bar-note"]');

      it('says so, and Show it selects its tab in the demo', async function () {
        await mountPlayground('DtTabGroup');
        await partTabs()[0].trigger('keydown.right');
        await flushPromises();
        expect(note().exists()).toBe(false);
        instanceBar().vm.$emit('select', 1);
        await flushPromises();
        expect(note().text()).toContain('Not shown in the preview.');
        await note().get('button').trigger('click');
        await flushPromises();
        expect(previewRoot().querySelectorAll('[role="tabpanel"]')[1].style.display).toBe('');
        expect(note().exists()).toBe(false);
        expect(copiedCode()).not.toContain('selected="tab-2"');
      });

      it('offers Show it for a panel whose id holds a backslash', async function () {
        await mountPlayground('DtTabGroup');
        await editCode(model => {
          model.slots.tabs = model.slots.tabs.replace('panel-id="panel-2"', 'panel-id="panel\\2"');
          model.slots.default = model.slots.default.replace('id="panel-2"', 'id="panel\\2"');
        });
        await partTabs()[0].trigger('keydown.right');
        await flushPromises();
        instanceBar().vm.$emit('select', 1);
        await flushPromises();
        expect(note().find('button').text()).toBe('Show it');
      });

      it('doesn\'t offer Show it when the panel\'s own tab is disabled', async function () {
        await mountPlayground('DtTabGroup');
        await editCode(model => {
          model.slots.tabs = model.slots.tabs.replace('panel-id="panel-2"', 'panel-id="panel-2" disabled');
        });
        await partTabs()[0].trigger('keydown.right');
        await flushPromises();
        instanceBar().vm.$emit('select', 1);
        await flushPromises();
        expect(note().text()).toBe('Not shown in the preview.');
        expect(note().find('button').exists()).toBe(false);
      });

      it('says when the preview renders the items differently from the markup', async function () {
        await mountSegmentedControl();
        await editCode(model => {
          model.slots.default = model.slots.default.replace('value="all"', 'value="all" v-if="false"');
        });
        await partTabs()[0].trigger('keydown.right');
        await flushPromises();
        expect(note().text()).toBe('The preview renders these items differently from the markup (v-if, v-for), '
          + 'so it can\'t point to this one.');
        expect(note().find('button').exists()).toBe(false);
      });
    });

    it('outlines the item under the pointer while Alt is held, with the menu\'s thinner line', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const previewed = () => wrapper.find('[data-qa="dtc-renderer-part-outline-preview"]');
      const items = () => previewRoot().querySelectorAll('[data-qa="dt-segmented-control-item"]');
      const move = altKey => items()[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true, altKey }));
      move(false);
      await flushPromises();
      expect(previewed().exists()).toBe(false);
      move(true);
      await flushPromises();
      expect(previewed().classes()).toContain('dtc-renderer-part-outline--preview');
      // The arrow cursor while Alt-click would pick, instead of the demo's pointer.
      const picking = () => wrapper.get('.dialtone-playground__start').classes('dialtone-playground__start--picking');
      expect(picking()).toBe(true);
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }));
      await flushPromises();
      expect(previewed().exists()).toBe(false);
      expect(picking()).toBe(false);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
      await flushPromises();
      expect(previewed().exists()).toBe(true);
      wrapper.get('.dialtone-playground__start').trigger('mouseleave');
      await flushPromises();
      expect(previewed().exists()).toBe(false);
    });

    it('draws no outline when rendered items don\'t match the markup one to one', async function () {
      await mountSegmentedControl();
      await editCode(model => {
        model.slots.default = model.slots.default.replace('value="all"', 'value="all" v-if="false"');
      });
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(outline().exists()).toBe(false);
    });
  });

  describe('parts rendered from an array prop', function () {
    it('opens on the last breadcrumb and edits that entry only', async function () {
      await mountPlayground('DtBreadcrumbs');
      expect(editing()).toBe('Current Page, 5 of 5');
      expect(optionBar(ITEM_PANEL).props('info').slots).toEqual([]);
      await editItem(model => { model.props.label = 'Here'; });
      expect(wrapper.vm.options.props.breadcrumbs.map(entry => entry.label))
        .toEqual(['Root', 'Section', 'Section', 'Section', 'Here']);
    });

    it('adds a breadcrumb that renders, then edits it on the item tab', async function () {
      stubHighlights();
      await mountPlayground('DtBreadcrumbs');
      const arrayControl = optionBar(0).findComponent({ name: 'DtcControlArray' });
      await arrayControl.findAllComponents({ name: 'DtButton' }).at(-1).trigger('click');
      await flushPromises();
      expect(wrapper.text()).not.toContain('Invalid combination');
      expect(previewCrumbs()).toEqual(['Root', 'Section', 'Section', 'Section', 'Current Page', 'Section']);
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(highlighted()).toEqual(['{label:\'Section\',href:\'#\'}']);
      await editItem(model => { model.props.label = 'New page'; });
      expect(previewCrumbs().at(-1)).toBe('New page');
    });

    it('keeps the playground and the highlight when an entry is cleared to no value', async function () {
      stubHighlights();
      await mountPlayground('DtBreadcrumbs');
      await editPart(0, model => { model.props.breadcrumbs = [...model.props.breadcrumbs, undefined]; });
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      expect(editing()).toBe('Item 6, 6 of 6');
      expect(highlighted()).toEqual(['null']);
    });

    it('copies a label with quotes and an ampersand so the copy renders like the preview', async function () {
      await mountPlayground('DtBreadcrumbs');
      await editItem(model => { model.props.label = 'A "quote" & co'; });
      expect(previewCrumbs().at(-1)).toBe('A "quote" & co');
      expect(await renderCopiedCode()).toBe(normalize(previewRoot().outerHTML));
    });

    it('writes an entry\'s own off value when the parent turns it on', async function () {
      await mountPlayground('DtBreadcrumbs');
      await editPart(0, model => { model.props.inverted = true; });
      await editItem(model => { model.props.inverted = true; });
      await editItem(model => { model.props.inverted = false; });
      expect(wrapper.vm.options.props.breadcrumbs.at(-1)).toMatchObject({ inverted: false });
    });

    it('offers no item controls while the default slot replaces the array', async function () {
      await mountPlayground('DtBreadcrumbs');
      await editPart(0, model => { model.slots.default = '<dt-breadcrumb-item label="Slotted" />'; });
      expect(optionBar(ITEM_PANEL).exists()).toBe(false);
      // 12px secondary text, like the control notes.
      const message = rails()[ITEM_PANEL].get('[data-qa="dtc-rail-message"]');
      expect(message.text()).toContain('The default slot replaces breadcrumbs');
      expect(message.classes()).toEqual(expect.arrayContaining(['d-text-body--xs', 'd-text--tone-secondary']));
    });

    it('keeps preview links from navigating the page', async function () {
      await mountPlayground('DtBreadcrumbs');
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      wrapper.get('.dialtone-playground__component a[href]').element.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });
  });

  describe('the code highlight', function () {
    beforeEach(stubHighlights);

    it('keeps the highlight when the page moves the playground to another container', async function () {
      // A stand-in ResizeObserver that this test fires, as a browser does when the moved code panel lays out.
      const observers = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { this.callback = callback; observers.push(this); }
        observe () {}
        unobserve () {}
        disconnect () {}
      });
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const lines = highlighted();
      expect(lines).toEqual(['<dt-segmented-control-item value="all">All</dt-segmented-control-item>']);
      const dock = document.createElement('div');
      document.body.append(dock);
      dock.append(document.querySelector('.dialtone-playground'));
      expect(highlighted()).not.toEqual(lines);
      observers.forEach(observer => observer.callback([]));
      await flushPromises();
      expect(highlighted()).toEqual(lines);
    });

    it('keeps the highlight when the playground moves into fullscreen and back', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const lines = highlighted();
      expect(lines).toEqual(['<dt-segmented-control-item value="all">All</dt-segmented-control-item>']);
      wrapper.vm.toggleFullScreen();
      await flushPromises();
      expect(highlighted()).toEqual(lines);
      wrapper.vm.toggleFullScreen();
      await flushPromises();
      expect(highlighted()).toEqual(lines);
    });

    it('highlights the edited item again after a round trip through the spec sheet', async function () {
      await mountSegmentedControl();
      await partTabs()[0].trigger('keydown.right');
      await flushPromises();
      const lines = highlighted();
      expect(lines).toEqual(['<dt-segmented-control-item value="all">All</dt-segmented-control-item>']);
      wrapper.vm.toggleViewMode();
      await flushPromises();
      wrapper.vm.toggleViewMode();
      await flushPromises();
      expect(highlighted()).toEqual(lines);
    });
  });

  describe('a value the parent decides', function () {
    it('shows the item Disabled on and set by the parent, and leaves it out of the item\'s code', async function () {
      await mountSegmentedControl();
      optionBar(0).vm.$emit('update:options', model => { model.props.disabled = true; });
      await flushPromises();
      const disabledControl = rails()[ITEM_PANEL].findAllComponents({ name: 'DtcOptionBarControl' })
        .find(control => control.props('label') === 'disabled');
      expect(disabledControl.props()).toMatchObject({
        value: true,
        locked: true,
        note: 'On, set by DtSegmentedControl',
      });
      const itemLines = copiedCode().split('\n').filter(line => line.includes('<dt-segmented-control-item'));
      expect(itemLines.length).toBe(3);
      expect(itemLines.join('\n')).not.toContain('disabled');
      expect(copiedCode()).toMatch(/<dt-segmented-control\n(.*\n)*\s+disabled\n/);
    });
  });
});
