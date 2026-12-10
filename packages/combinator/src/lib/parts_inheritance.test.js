import { mount } from '@vue/test-utils';
import * as dialtone from '@dialpad/dialtone-vue';
import variants from '@/src/variants/variants';
import { getPartDefinitions, resolveInherited } from './parts';

// What each declared rule renders as, read from the child's DOM; `candidates` are the two input values.
// A rule without a reader here fails the sweep.
const READERS = {
  DtSegmentedControlItem: {
    disabled: item => item.attributes('aria-disabled') === 'true',
    labelClass: (item, candidates) => candidates
      .find(name => name && item.get('.d-segmented-control__item-label').classes().includes(name)),
  },
  DtTab: {
    disabled: tab => tab.attributes('aria-disabled') === 'true',
  },
};

// The props each pair needs to render one child, before the rule's own values.
const FIXTURES = {
  DtSegmentedControl: { parent: { modelValue: 'a', ariaLabel: 'Test' }, child: { value: 'a' } },
  DtTabGroup: { parent: { selected: 'panel-a' }, child: { id: 'tab-a', panelId: 'panel-a' } },
};

// Inputs for each resolver: every pairing of a parent value with an own value, including unset.
const INPUTS = {
  either: [[false, false], [false, true], [true, false], [true, true]],
  'own-first': [
    ['', undefined],
    ['parent-class', undefined],
    ['parent-class', null],
    ['', 'own-class'],
    ['parent-class', 'own-class'],
  ],
};

const bank = variants();
const rules = Object.entries(bank).flatMap(([parent, parentBank]) =>
  getPartDefinitions(parentBank.defaults?.metadata).flatMap(part =>
    Object.entries(part.inherited ?? {}).flatMap(([member, rule]) =>
      INPUTS[rule.resolve].map(([parentValue, own]) => [parent, part.component, member, rule, parentValue, own]))));

describe('declared part inheritance', function () {
  it('covers at least one rule', function () {
    expect(rules.length).toBeGreaterThan(0);
  });

  it.each(rules)('%s > %s %s, rule %j, parent %j, own %j', function (parent, child, member, rule, parentValue, own) {
    const read = READERS[child]?.[member];
    expect(read).toBeTypeOf('function');
    const fixture = FIXTURES[parent];
    const wrapper = mount({
      components: { Parent: dialtone[parent], Child: dialtone[child] },
      data: () => ({
        parentProps: { ...fixture.parent, [rule.from]: parentValue },
        childProps: { ...fixture.child, [member]: own },
      }),
      template: '<Parent v-bind="parentProps"><Child v-bind="childProps">A</Child></Parent>',
    });
    try {
      const expected = resolveInherited(rule.resolve, parentValue, own).value;
      const rendered = read(wrapper.findComponent(dialtone[child]), [parentValue, own]);
      // An empty class renders nothing, so neither candidate shows.
      expect(rendered).toBe(expected === '' ? undefined : expected);
    } finally {
      wrapper.unmount();
    }
  });
});
