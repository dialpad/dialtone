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
  DtBreadcrumbItem: {
    inverted: item => item.props('inverted'),
  },
  // The item's tone class comes after the list's, so it wins; without one, the list's tone applies.
  DtTextListItem: {
    markerTone: (item, candidates) => {
      const tones = candidates.filter(Boolean);
      const list = item.element.closest('.d-text-list');
      return tones.find(tone => item.classes().includes(`d-text-list__item--marker-tone-${tone}`))
        ?? tones.find(tone => list.classList.contains(`d-text-list--marker-tone-${tone}`));
    },
  },
};

// For each `requires` rule: a parent value it doesn't apply to, and how the member renders.
const REQUIRED = {
  'DtTextListItem.value': { other: 'unordered', read: item => item.attributes('value'), own: 3, rendered: '3' },
};

// The props each pair needs to render one child, before the rule's own values.
const FIXTURES = {
  DtSegmentedControl: { parent: { modelValue: 'a', ariaLabel: 'Test' }, child: { value: 'a' } },
  DtTabGroup: { parent: { selected: 'panel-a' }, child: { id: 'tab-a', panelId: 'panel-a' } },
  DtBreadcrumbs: { parent: {}, child: { label: 'Current', href: '#' } },
  DtTextList: { parent: {}, child: {} },
};

// Inputs for each resolver: every pairing of a parent value with an own value, including unset.
const INPUTS = {
  either: [[false, undefined], [true, undefined], [false, false], [false, true], [true, false], [true, true]],
  'own-first': [
    ['', undefined],
    ['parent-class', undefined],
    ['parent-class', null],
    ['', 'own-class'],
    ['parent-class', 'own-class'],
  ],
  // An entry with the key, even null, wins; so does its false over the parent's true.
  'entry-first': [[false, undefined], [true, undefined], [true, null], [false, true], [true, false], [true, true]],
};

const bank = variants();
const rules = Object.entries(bank).flatMap(([parent, parentBank]) =>
  getPartDefinitions(parentBank.defaults?.metadata).flatMap(part =>
    Object.entries(part.inherited ?? {}).flatMap(([member, rule]) =>
      INPUTS[rule.resolve].map(([parentValue, own]) => [parent, part, member, rule, parentValue, own]))));

/**
 * Mounts one parent with one child. A part rendered from an array prop gets the child as an entry of that
 * array; a slotted part gets the child in its slot.
 *
 * @param {string} parent - The parent's component name.
 * @param {object} part - The part definition.
 * @param {object} parentProps - Props for the parent.
 * @param {object} childProps - Props for the child.
 * @returns {object} The mounted wrapper.
 */
function mountPair (parent, part, parentProps, childProps) {
  if (part.prop) {
    return mount(dialtone[parent], { props: { ...parentProps, [part.prop]: [childProps] } });
  }
  return mount({
    components: { Parent: dialtone[parent], Child: dialtone[part.component] },
    data: () => ({ parentProps, childProps }),
    template: '<Parent v-bind="parentProps"><Child v-bind="childProps">A</Child></Parent>',
  });
}

describe('declared part inheritance', function () {
  it('covers at least one rule', function () {
    expect(rules.length).toBeGreaterThan(0);
  });

  it.each(rules)('%s > %o %s, rule %j, parent %j, own %j', function (parent, part, member, rule, parentValue, own) {
    const read = READERS[part.component]?.[member];
    expect(read).toBeTypeOf('function');
    expect(Object.keys(FIXTURES)).toContain(parent);
    const fixture = FIXTURES[parent];
    const childProps = { ...fixture.child };
    if (own !== undefined) childProps[member] = own;
    const wrapper = mountPair(parent, part, { ...fixture.parent, [rule.from]: parentValue }, childProps);
    try {
      const expected = resolveInherited(rule.resolve, parentValue, own).value;
      const rendered = read(wrapper.findComponent(dialtone[part.component]), [parentValue, own]);
      // An empty class renders nothing, so neither candidate shows.
      expect(rendered).toBe(expected === '' ? undefined : expected);
    } finally {
      wrapper.unmount();
    }
  });
});

const requirements = Object.entries(bank).flatMap(([parent, parentBank]) =>
  getPartDefinitions(parentBank.defaults?.metadata).flatMap(part =>
    Object.entries(part.requires ?? {}).flatMap(([member, rule]) =>
      [true, false].map(applies => [parent, part, member, rule, applies]))));

describe('declared part requirements', function () {
  it.each(requirements)('%s > %o %s, rule %j, applies %s', function (parent, part, member, rule, applies) {
    const required = REQUIRED[`${part.component}.${member}`];
    expect(required).toBeTypeOf('object');
    expect(Object.keys(FIXTURES)).toContain(parent);
    const fixture = FIXTURES[parent];
    const parentProps = { ...fixture.parent, [rule.from]: applies ? rule.is : required.other };
    const wrapper = mountPair(parent, part, parentProps, { ...fixture.child, [member]: required.own });
    try {
      const rendered = required.read(wrapper.findComponent(dialtone[part.component]));
      expect(rendered).toBe(applies ? required.rendered : undefined);
    } finally {
      wrapper.unmount();
    }
  });
});
