import { buildPartView, checkSlotPatch, patchPartMember, readPartInstances, readPartValue } from './parts';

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
    // Inline, so the item's text keeps its exact bytes: new lines around it would add spaces Vue renders.
    ['adds a named slot to a one-line item, scoped by what it uses', ITEMS, 0, 'slots', startIcon,
      '<dt-icon-sun :size="iconSize" />',
      '<dt-segmented-control-item value="all"><template #startIcon="{ iconSize }"><dt-icon-sun :size="iconSize" />'
      + '</template>All</dt-segmented-control-item>'],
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

  it('keeps a plain slot template\'s spelling and scope when its content is edited', function () {
    const item = body => `<dt-segmented-control-item value="all"><template v-slot:startIcon="{ iconSize }">${body}`
      + '</template>All</dt-segmented-control-item>';
    expect(patch(item('<dt-icon-sun :size="iconSize" />'), 0, 'slots', startIcon, '<dt-icon-moon :size="iconSize" />'))
      .toBe(item('<dt-icon-moon :size="iconSize" />'));
  });

  // Markup a patch can't rewrite without changing what renders, or what the inspector shows, is read-only.
  const endIcon = { name: 'endIcon', bindings: [{ name: 'icon-size' }] };
  const lockView = (inner, attributes = '') => buildPartView({
    definition: { component: ITEM, slot: 'default' },
    info: { props: [label], slots: [startIcon, endIcon, { name: 'default' }] },
    template: `<dt-segmented-control-item value="all"${attributes}>${inner}</dt-segmented-control-item>`,
    target: 0,
  }).info;
  const locks = info => Object.fromEntries(['props', 'slots'].flatMap(group => info[group]
    .filter(member => member.lockControl).map(member => [member.name, member.note])));

  it.each([
    ['a scope alias', '<template #startIcon="{ iconSize: size }"><dt-icon-sun :size="size" /></template>All',
      { startIcon: 'Its slot scope is { iconSize: size }. Edit it in the code.' }],
    ['a named scope', '<template #startIcon="slotProps"><dt-icon-sun :size="slotProps.iconSize" /></template>All',
      { startIcon: 'Its slot scope is slotProps. Edit it in the code.' }],
    ['one slot\'s v-if and v-else', '<template #startIcon v-if="true"><dt-icon-sun /></template>'
      + '<template #startIcon v-else><dt-icon-moon /></template>All', {
      startIcon: 'It declares a slot twice. Edit it in the code.',
      endIcon: 'It declares a slot twice. Edit it in the code.',
      default: 'It declares a slot twice. Edit it in the code.',
    }],
    ['a computed slot name', '<template #[\'startIcon\']><dt-icon-sun /></template>All', {
      startIcon: 'A slot here has a computed name. Edit it in the code.',
      endIcon: 'A slot here has a computed name. Edit it in the code.',
      default: 'A slot here has a computed name. Edit it in the code.',
    }],
    ['default content split around a slot template', 'Left<template #trailing v-if="true">99</template>Right',
      { default: 'Its content is split around a slot template. Edit it in the code.' }],
    ['a slot declared twice, the second without a condition', '<template #startIcon v-if="on"><dt-icon-sun />'
      + '</template><template #startIcon><dt-icon-moon /></template>All', {
      startIcon: 'It declares a slot twice. Edit it in the code.',
      endIcon: 'It declares a slot twice. Edit it in the code.',
      default: 'It declares a slot twice. Edit it in the code.',
    }],
  ])('locks a slot with %s, and says why', function (_, inner, expected) {
    expect(locks(lockView(inner))).toEqual(expected);
  });

  it('leaves conditional slot templates and markup in default content editable, for the check to guard', function () {
    expect(locks(lockView('<template #startIcon v-if="true"><dt-icon-sun /></template>'
      + '<template #endIcon v-else><dt-icon-moon /></template><!-- label -->All<b>!</b> {{ count }}'))).toEqual({});
  });

  describe('checking a slot patch before it\'s written', function () {
    const check = (value, slot = { name: 'default' }, template = ITEMS) => {
      const after = patch(template, 0, 'slots', slot, value);
      return { after, note: checkSlotPatch(template, after, { component: ITEM, index: 0, member: slot, value }) };
    };

    it('takes an edit that reads back as typed and changes nothing else', function () {
      expect(check('Everything').note).toBeNull();
      expect(check('<dt-icon-sun :size="iconSize" />', startIcon).note).toBeNull();
    });

    const item = inner => `<dt-segmented-control-item value="all">${inner}</dt-segmented-control-item>`;

    it.each([
      ['fills a self-closing conditional template, keeping its v-if', startIcon, '<dt-icon-moon />',
        '<template #startIcon v-if="false" />All', '<template #startIcon v-if="false"><dt-icon-moon /></template>All'],
      ['edits a conditional template\'s body, keeping its v-if', startIcon, '<dt-icon-moon />',
        '<template #startIcon v-if="on"><dt-icon-sun /></template><template #endIcon v-else>!</template>All',
        '<template #startIcon v-if="on"><dt-icon-moon /></template><template #endIcon v-else>!</template>All'],
      ['edits default content after a comment, keeping the comment', { name: 'default' }, 'Every<b>thing</b>',
        '<!-- label -->All<b>!</b>', '<!-- label -->Every<b>thing</b>'],
      ['edits default content with an expression', { name: 'default' }, '{{ count }} things',
        '{{ count }} items', '{{ count }} things'],
    ])('%s', function (_, slot, value, before, after) {
      expect(check(value, slot, item(before))).toEqual({ after: item(after), note: null });
    });

    const CHAIN = 'It\'s part of a v-if chain, so clearing it would change which branch renders. '
      + 'Edit it in the code.';
    const leading = { name: 'leading' };

    it.each([
      ['the first', startIcon],
      ['a middle', leading],
    ])('refuses clearing %s template of a v-if chain', function (_, slot) {
      const before = item('<template #startIcon v-if="false"><dt-icon-sun /></template>'
        + '<template #leading v-else-if="true">L</template><template #trailing v-else>T</template>All');
      expect(check('', slot, before).note).toBe(CHAIN);
    });

    it.each([
      ['markup with a broken expression', '{{ 1 + }} items', /^Vue can't compile it: .+\./],
      ['a style tag, which Vue drops', '<style>.example { color: red }</style>All',
        'Vue drops <style> and <script> from a template, so the preview wouldn\'t show it. Edit it in the code.'],
      ['a script tag, which Vue drops', '<script>run()</script>All',
        'Vue drops <style> and <script> from a template, so the preview wouldn\'t show it. Edit it in the code.'],
    ])('refuses %s', function (_, value, note) {
      expect(check(value).note).toEqual(typeof note === 'string' ? note : expect.stringMatching(note));
    });

    it('refuses content using a binding its slot scope doesn\'t declare', function () {
      const blockStartIcon = { name: 'blockStartIcon', bindings: [{ name: 'iconSize' }] };
      const before = item('<template #blockStartIcon="{ unused }"><dt-icon-sun size="800" /></template>All');
      expect(check('<dt-icon-moon :size="iconSize" />', blockStartIcon, before).note)
        .toBe('It uses iconSize, which its slot scope doesn\'t declare. Edit it in the code.');
    });

    it('keeps a non-breaking space in default content when a slot is added', function () {
      const { after, note } = check('<dt-icon-moon :size="iconSize" />', startIcon, item(' All'));
      expect(note).toBeNull();
      expect(after).toContain('</template> All</dt-segmented-control-item>');
    });

    it('adds a marker to a one-line Text List item without touching its text', function () {
      const template = '<dt-text-list-item>Collaborative inboxes</dt-text-list-item>';
      const marker = { name: 'marker' };
      const [instance] = readPartInstances(template, 'DtTextListItem').instances;
      const after = patchPartMember(template, instance, { group: 'slots', member: marker, value: '★' });
      expect(after).toBe('<dt-text-list-item><template #marker>★</template>Collaborative inboxes</dt-text-list-item>');
      expect(checkSlotPatch(template, after, { component: 'DtTextListItem', index: 0, member: marker, value: '★' }))
        .toBeNull();
    });

    it('takes markup that reads back exactly, without adding a space', function () {
      const { after, note } = check('All<b>!</b>');
      expect(note).toBeNull();
      expect(after).toContain('value="all">All<b>!</b></dt-segmented-control-item>');
    });

    it.each([
      ['markup that doesn\'t parse', 'All <b',
        /^Unfinished markup: .+\. The code keeps the last markup that worked\.$/],
      ['markup Vue can\'t compile', 'All <span v-else>New</span>',
        /^Vue can't compile it: .+\. The code keeps the last markup that worked\.$/],
      ['a slot template typed into another slot', 'All<template #trailing>99</template>',
        'It would change more than this slot. Edit it in the code.'],
      ['a default template typed into the default content', '<template #default>All</template>',
        'It wouldn\'t read back as typed. Edit it in the code.'],
      ['markup that closes the item and opens another',
        'All</dt-segmented-control-item><dt-segmented-control-item value="x">X',
        'This adds or removes a DtSegmentedControlItem. Edit it in the code.'],
    ])('refuses %s, and says why', function (_, value, note) {
      expect(check(value).note).toEqual(typeof note === 'string' ? note : expect.stringMatching(note));
    });
  });

  it('locks every slot of an instance whose own tag takes a slot (v-slot)', function () {
    expect(locks(lockView('99', ' v-slot:trailing'))).toEqual({
      startIcon: 'Its tag takes a slot itself (v-slot). Edit it in the code.',
      endIcon: 'Its tag takes a slot itself (v-slot). Edit it in the code.',
      default: 'Its tag takes a slot itself (v-slot). Edit it in the code.',
    });
  });

  it('locks props and attributes a computed attribute name can set', function () {
    expect(locks(lockView('All', ' label="Authored" :[\'label\']="\'Dynamic\'"')))
      .toEqual({ label: 'A computed attribute name here can set it. Edit it in the code.' });
  });

  it('leaves plain slots editable', function () {
    expect(locks(lockView('<template #startIcon="{ iconSize }"><dt-icon-sun :size="iconSize" /></template>'
      + '<template #endIcon />All'))).toEqual({});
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
