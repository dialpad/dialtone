import { buildPartView, patchPartMember, readPartInstances, readPartValue } from './parts';

const ITEM = 'DtSegmentedControlItem';
const ITEMS = `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites" disabled>Favorites</dt-segmented-control-item>`;
const ICON_ITEM = `<dt-segmented-control-item value="dark">
  Dark
  <template #blockEndIcon="{ iconSize }"><dt-icon-moon :size="iconSize" /></template>
</dt-segmented-control-item>`;

const disabled = { name: 'disabled', defaultValue: false };
const label = { name: 'label', label: 'label', defaultValue: undefined };
const startIcon = { name: 'startIcon', bindings: [{ name: 'icon-size' }] };

function patch (template, index, group, member, value) {
  return patchPartMember(template, readPartInstances(template, ITEM).instances[index], { group, member, value });
}

describe('parts', function () {
  it('finds each instance of the part, named by its text and position', function () {
    const { instances, error } = readPartInstances(ITEMS, ITEM);
    expect(error).toBeUndefined();
    expect(instances.map(instance => instance.label)).toEqual(['All', 'Favorites']);
    expect(ITEMS.slice(instances[1].start, instances[1].end)).toBe(ITEMS.split('\n')[1]);
  });

  it('reads authored attributes and slots, and leaves unauthored members unset', function () {
    const [all, favorites] = readPartInstances(ITEMS, ITEM).instances;
    const [dark] = readPartInstances(ICON_ITEM, ITEM).instances;
    expect(readPartValue(favorites, 'props', 'disabled')).toEqual({ authored: true, value: true });
    expect(readPartValue(all, 'props', 'disabled')).toEqual({ authored: false });
    expect(readPartValue(dark, 'slots', 'default')).toEqual({ authored: true, value: 'Dark' });
    expect(readPartValue(dark, 'slots', 'blockEndIcon'))
      .toEqual({ authored: true, value: '<dt-icon-moon :size="iconSize" />' });
  });

  it('reports markup that does not parse instead of guessing at instances', function () {
    const { instances, error } = readPartInstances('<dt-segmented-control-item value="all">All</dt-segm', ITEM);
    expect(instances).toEqual([]);
    expect(error).toBeInstanceOf(Error);
  });

  it.each([
    ['adds a Boolean attribute', ITEMS, 0, 'props', disabled, true,
      '<dt-segmented-control-item value="all" disabled>All</dt-segmented-control-item>'],
    ['removes an attribute set back to its default', ITEMS, 1, 'props', disabled, false,
      '<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>'],
    ['adds a string attribute by its label', ITEMS, 0, 'props', label, 'Everything',
      '<dt-segmented-control-item value="all" label="Everything">All</dt-segmented-control-item>'],
    ['replaces the default slot text', ITEMS, 0, 'slots', { name: 'default' }, 'Everything',
      '<dt-segmented-control-item value="all">Everything</dt-segmented-control-item>'],
    ['adds a named slot to a one-line item, scoped by what it uses', ITEMS, 0, 'slots', startIcon,
      '<dt-icon-sun :size="iconSize" />',
      `<dt-segmented-control-item value="all">
  <template #startIcon="{ iconSize }"><dt-icon-sun :size="iconSize" /></template>
  All
</dt-segmented-control-item>`],
  ])('%s and changes nothing else', function (_, template, index, group, member, value, expected) {
    const result = patch(template, index, group, member, value);
    const lines = template.split('\n');
    lines[index] = expected;
    expect(result).toBe(lines.join('\n'));
  });

  it.each([
    ['fills a self-closing slot template', '<template #startIcon />'],
    ['gives an unscoped slot template the scope its content uses', '<template #startIcon><dt-icon-sun /></template>'],
  ])('%s', function (_, block) {
    const open = '<dt-segmented-control-item value="all">';
    const rest = `All</dt-segmented-control-item>\n${ITEMS.split('\n')[1]}`;
    const icon = '<dt-icon-moon :size="iconSize" />';
    expect(patch(`${open}${block}${rest}`, 0, 'slots', startIcon, icon))
      .toBe(`${open}<template #startIcon="{ iconSize }">${icon}</template>${rest}`);
  });

  it.each([
    ['keeps a slot template\'s other directives', '#startIcon v-if="false"', '<dt-icon-sun />', '<dt-icon-moon />'],
    ['keeps a slot template\'s scope alias', '#startIcon="{ iconSize: size }"', '<dt-icon-sun :size="size" />',
      '<dt-icon-moon :size="size" />'],
  ])('%s when its content is edited', function (_, directives, before, after) {
    const item = body => `<dt-segmented-control-item value="all"><template ${directives}>${body}</template>`
      + 'All</dt-segmented-control-item>';
    expect(patch(item(before), 0, 'slots', startIcon, after)).toBe(item(after));
  });

  it('adds default content after the last child, outside a slot template that ends the closing line', function () {
    const template = `<dt-text-list-item>
  <template #marker>
    ★
  </template></dt-text-list-item>`;
    expect(patchPartMember(template, readPartInstances(template, 'DtTextListItem').instances[0], {
      group: 'slots',
      member: { name: 'default' },
      value: 'Starred',
    })).toBe(`<dt-text-list-item>
  <template #marker>
    ★
  </template>
  Starred
</dt-text-list-item>`);
  });

  it('locks members a v-bind object can override, and says why', function () {
    const view = buildPartView({
      definition: { component: ITEM, slot: 'default' },
      info: { props: [label], slots: [{ name: 'default' }] },
      template: '<dt-segmented-control-item value="all" v-bind="{ label: \'Spread\' }">All</dt-segmented-control-item>',
      target: 0,
    });
    expect(view.info.props[0]).toMatchObject({
      lockControl: true,
      note: 'Set by a v-bind object here. Edit it in the code.',
    });
    expect(view.info.slots[0].lockControl).toBeUndefined();
  });

  it('writes an attribute value that reads back unchanged', function () {
    const value = 'Fish & "chips" &copy;';
    const [instance] = readPartInstances(patch(ITEMS, 0, 'props', label, value), ITEM).instances;
    expect(readPartValue(instance, 'props', 'label')).toEqual({ authored: true, value });
  });

  it('reads an empty Boolean attribute as on, as Vue does', function () {
    const template = '<dt-segmented-control-item value="all" disabled="">All</dt-segmented-control-item>';
    const view = buildPartView({
      definition: { component: ITEM, slot: 'default' },
      info: { props: [{ ...disabled, types: ['boolean'] }] },
      template,
      target: 0,
    });
    expect(view.values.props.disabled).toBe(true);
  });

  it.each([
    ['unordered', true, 'Applies only when DtTextList type is "ordered".'],
    ['ordered', undefined, undefined],
  ])('locks a value that only applies to some parents, for a %s list', function (type, lockControl, note) {
    const view = buildPartView({
      definition: {
        component: 'DtTextListItem',
        slot: 'default',
        requires: { value: { from: 'type', is: 'ordered' } },
      },
      info: { props: [{ name: 'value', defaultValue: undefined }] },
      template: '<dt-text-list-item :value="3">Three</dt-text-list-item>',
      target: 0,
      parentProps: { type },
      parentName: 'DtTextList',
    });
    expect(view.info.props[0]).toMatchObject({ lockControl, note });
    expect(view.values.props.value).toBe(3);
  });

  it('edits a multi-line instance in place, removing an emptied slot with its line', function () {
    expect(patch(ICON_ITEM, 0, 'slots', { name: 'default' }, 'Night')).toBe(ICON_ITEM.replace('Dark', 'Night'));
    expect(patch(ICON_ITEM, 0, 'slots', { name: 'blockEndIcon' }, '')).toBe(`<dt-segmented-control-item value="dark">
  Dark
</dt-segmented-control-item>`);
  });
});
