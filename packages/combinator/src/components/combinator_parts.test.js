import { flushPromises, mount } from '@vue/test-utils';
import { markRaw } from 'vue';
import * as dialtone from '@dialpad/dialtone-vue';
import * as icons from '@dialpad/dialtone-icons/vue';
import allDocs from '@/node_modules/@dialpad/dialtone-vue/dist/component-documentation.json';
import DtcCombinator from './combinator.vue';
import segmentedControlVariants from '@/src/variants/variants_segmented_control';
import { listVariantNames } from '@/src/lib/variant_state';

const library = markRaw({
  ...Object.fromEntries(Object.entries(dialtone).filter(([name, value]) => name.startsWith('Dt') && value?.name)),
  ...icons,
});
const ITEM_PANEL = 1;
let wrapper;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

async function mountSegmentedControl (preset) {
  wrapper = mount(DtcCombinator, {
    attachTo: document.body,
    props: {
      component: markRaw(dialtone.DtSegmentedControl),
      documentation: allDocs.find(doc => doc.displayName === 'DtSegmentedControl'),
      componentsDocumentation: allDocs,
      variants: segmentedControlVariants,
      library,
      preset,
    },
    global: { directives: { 'dt-focustrap': {} } },
  });
  await flushPromises();
  return wrapper;
}

const partTabs = () => wrapper.findAll('[aria-label="Playground components"] [role="tab"]');
const rails = () => wrapper.findAll('.dialtone-playground__panel');
const optionBar = panel => rails()[panel].findComponent({ name: 'DtcOptionBar' });
const previewRoot = () => wrapper.get('.dialtone-playground__component-content').element.firstElementChild;
const copiedCode = () => wrapper.findComponent({ name: 'DtcCodeEditor' }).vm.copyText;

async function editItem (edit) {
  optionBar(ITEM_PANEL).vm.$emit('update:options', edit);
  await flushPromises();
}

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
      await partTabs()[0].trigger('focus');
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

  describe('copied code', function () {
    const childEdit = model => {
      model.props.label = 'Edited label';
      model.props.disabled = !model.props.disabled;
    };
    const rawEdit = model => {
      const tag = '<dt-segmented-control-item ';
      model.slots.default = model.slots.default.replace(tag, `${tag}class="raw-edit" `);
    };

    it.each(listVariantNames(segmentedControlVariants).flatMap(preset => [
      [preset, 'the item tab', [editItem], [childEdit]],
      [preset, 'the code', [editCode], [rawEdit]],
      [preset, 'the item tab, then the code', [editItem, editCode], [childEdit, rawEdit]],
      [preset, 'the code, then the item tab', [editCode, editItem], [rawEdit, childEdit]],
    ]))('renders as the preview after %s is edited in %s', async function (preset, _, editors, edits) {
      await mountSegmentedControl(preset);
      for (const [index, edit] of edits.entries()) await editors[index](edit);
      const code = copiedCode();
      if (edits.includes(childEdit)) {
        expect(code.match(/label="Edited label"/g)).toHaveLength(1);
        expect(previewRoot().querySelectorAll('[aria-label="Edited label"]')).toHaveLength(1);
      }
      if (edits.includes(rawEdit)) expect(code).toContain('class="raw-edit"');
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

    it('keeps the item controls while typed markup is unfinished', async function () {
      await mountSegmentedControl();
      const rail = () => optionBar(ITEM_PANEL).exists() && optionBar(ITEM_PANEL).element;
      const before = rail();
      for (const text of ['All <b', 'All <b>new', 'All <b>new</b>']) {
        await editItem(model => { model.slots.default = text; });
        expect(rail()).toBe(before);
      }
      expect(copiedCode()).toContain('value="all">All <b>new</b></dt-segmented-control-item>');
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
