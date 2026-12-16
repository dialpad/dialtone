---
title: Combobox multi-select
description: Searchable input for selecting multiple options.
keywords: ["filter", "dropdown", "listbox", "DtComboboxMultiSelect", "dt-combobox-multi-select"]
status: ready
thumb: true
# image: assets/images/components/combobox-multi-select.png
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-combobox-multi-select--default
---

<!--
Render these demos in the browser so the generated popover anchor and validation message IDs match their elements.
Remove ClientOnly once DtComboboxWithPopover and DtComboboxMultiSelect generate SSR-stable IDs.
Until then, the code samples appear after JavaScript loads.
-->
<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-multi-select
  ref="comboboxMultiSelect"
  label="Label Text"
  :selected-items="selectedItems"
  @update:model-value="onComboboxInput"
  @select="onComboboxSelect"
  @remove="onComboboxRemove"
>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="comboboxMultiSelect.onComboboxSelect(i)"
      >
        {{ item.value }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
<!-- @code -->
<dt-combobox-multi-select
  ref="comboboxMultiSelect"
  label="Label Text"
  :selected-items="selectedItems"
  @update:model-value="onInput"
  @select="onSelect"
  @remove="onRemove"
>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <!-- Demo wiring: use the internal selection handler to clear the search on click. -->
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="$refs.comboboxMultiSelect.onComboboxSelect(i)"
      >
        {{ item.value }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
```

</ClientOnly>

## Usage

The Combobox Multi-Select component combines an input element with a dropdown list, allowing users to select multiple items. Selected items appear as chips within the input field. It is commonly used for multi-select user pickers — for example, selecting team members, recipients, or participants.

### Closing the list after selection

In these demos, option clicks use the component's internal `onComboboxSelect` method. It clears the search before emitting `select`, just as keyboard selection does.

When not passing `showList` and `hasSuggestionList` is `true`, to close the list with the `select` event, use the `closeComboboxList` method:

```javascript
methods: {
  onSelect (i) {
    this.$refs.comboboxMultiSelect.closeComboboxList();
  },
}
```

## With max selected validation

Adds validation for max selection. Make sure to provide the following props:

- `maxSelected` the maximum number of selections you can make. 0 is unlimited
- `maxSelectedMessage` should be the message that shown if max selection has been reached

<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-multi-select
  ref="maxSelectedCombobox"
  label="Label Text"
  description="Select up to 2 options."
  :selected-items="maxSelectedItems"
  :max-selected="2"
  :max-selected-message="[{ message: 'More than 2 selected', type: 'critical' }]"
  @update:model-value="onMaxSelectInput"
  @select="onMaxSelectSelect"
  @remove="onMaxSelectRemove"
  @max-selected="onMaxSelected"
>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <dt-list-item
        v-for="(item, i) in maxSelectItems"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="maxSelectedCombobox.onComboboxSelect(i)"
      >
        {{ item.value }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
<!-- @code -->
<dt-combobox-multi-select
  ref="comboboxMultiSelect"
  label="Label Text"
  description="Select up to 2 options."
  :selected-items="selectedItems"
  :max-selected="2"
  :max-selected-message="[{ message: 'More than 2 selected', type: 'critical' }]"
  @update:model-value="onInput"
  @select="onSelect"
  @remove="onRemove"
  @max-selected="onMaxSelected"
>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <!-- Demo wiring: use the internal selection handler to clear the search on click. -->
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="$refs.comboboxMultiSelect.onComboboxSelect(i)"
      >
        {{ item.value }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
```

</ClientOnly>

## Chip customization

Each selected item shows as a DtChip. Use `chipProps` to pass DtChip props to every chip, or the `chip` slot to draw a different chip per item. `chipProps` accepts any DtChip prop except `id` and `ariaLabel`, and drops an `aria-labelledby` attribute: each chip is named by its item. The combobox keeps control of removal, keyboard movement, `interactive`, `showClose`, `size`, `disabled` and the remove button label.

Selected items are always chips. DtBadge is not supported here: a badge shows a status and has no remove button.

### People chips

<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-multi-select
  label="Recipients"
  :selected-items="peopleSelected"
  :chip-props="{ variant: 'people' }"
  @select="onPeopleSelect"
  @remove="onPeopleRemove"
>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <dt-list-item
        v-for="(name, i) in PEOPLE"
        :key="name"
        role="option"
        navigation-type="arrow-keys"
        @click="onPeopleSelect(i)"
      >
        {{ name }}
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
```

</ClientOnly>

### A different chip per item

The `chip` slot is rendered once per selected item. Bind its `chipProps` onto your DtChip so removal and keyboard movement keep working. The slot replaces the default chip, so the `chipProps` prop does not apply to it: the slot's `chipProps` carries only what the combobox needs. Leave `interactive` and `show-close` as they are. Render exactly one DtChip per item: keyboard movement and layout count one chip per item.

The slot props are `item`, `index`, `chipProps`, `size`, `disabled`, `removeLabel` and `remove`, a function that removes the item.

<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-multi-select
  label="Share with"
  :selected-items="mixedSelected"
  @select="onMixedSelect"
  @remove="onMixedRemove"
>
  <template #chip="{ item, chipProps }">
    <dt-chip
      v-bind="chipProps"
      :variant="PEOPLE.includes(item) ? 'people' : 'default'"
    >
      <template
        v-if="PEOPLE.includes(item)"
        #startAvatar
      >
        <dt-avatar :full-name="item" />
      </template>
      {{ item }}
    </dt-chip>
  </template>
  <template #list>
    <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
      <dt-list-item
        v-for="(name, i) in SHARE_TARGETS"
        :key="name"
        role="option"
        navigation-type="arrow-keys"
        @click="onMixedSelect(i)"
      >
        {{ name }}
      </dt-list-item>
    </dt-stack>
  </template>
</dt-combobox-multi-select>
```

</ClientOnly>

## Accessibility

A screen reader visible only close button is added by default.

Each chip has a remove button named after its item, for example "Remove Jaqueline", so a screen reader user can tell the buttons apart.

### Keyboard support

- User can navigate between chips pressing the `LEFT` and `RIGHT` key.
- Pressing `LEFT` key when you have chips in the input and you are at the start of the text would select the last chip.
- Pressing `RIGHT` key when you are at the last chip would focus on the start of the input.
- Pressing `BACKSPACE` key would focus the chip.
- When a chip is focused, pressing `BACKSPACE` or `DELETE` key would remove the chip.
- User can navigate the popover list pressing `UP` and `DOWN` key.

See full [Keyboard support](/components/popover.html#keyboard-support) for popover list.

<script setup>
import { ref } from 'vue';

const ITEMS_LIST_DATA = [
  { id: 'item1', value: 'item1', type: 'MAINLINE' },
  { id: 'item2', value: 'item2', type: 'MAINLINE' },
  { id: 'item3', value: 'item3', type: 'MAINLINE' },
  { id: 'item4', value: 'item4', type: 'MAINLINE' },
  { id: 'item5', value: 'item5', type: 'MAINLINE' },
  { id: 'item6', value: 'item6', type: 'MAINLINE' },
  { id: 'item7', value: 'item7', type: 'MAINLINE' },
  { id: 'item8', value: 'item8', type: 'Other' },
];

const items = ref([...ITEMS_LIST_DATA]);
const selectedItems = ref([]);
const comboboxMultiSelect = ref(null);

const maxSelectItems = ref([...ITEMS_LIST_DATA]);
const maxSelectedItems = ref(['item1', 'item2', 'item3']);
const maxSelectedCombobox = ref(null);

function filterItems (input) {
  // Multi-Select currently forwards the native input event when typing.
  const query = typeof input === 'string' ? input : input.target.value;
  return ITEMS_LIST_DATA.filter(item => item.value.includes(query));
}

function onComboboxInput (input) {
  items.value = filterItems(input);
}

function onComboboxSelect (i) {
  if (items.value[i]) {
    const item = items.value[i].value;
    if (!selectedItems.value.includes(item)) {
      selectedItems.value.push(item);
    }
    items.value = [...ITEMS_LIST_DATA];
  }
}

function onComboboxRemove (item) {
  const index = selectedItems.value.indexOf(item);
  if (index >= 0) {
    selectedItems.value.splice(index, 1);
  }
}

function onMaxSelectInput (input) {
  maxSelectItems.value = filterItems(input);
}

function onMaxSelectSelect (i) {
  if (maxSelectItems.value[i]) {
    const item = maxSelectItems.value[i].value;
    if (!maxSelectedItems.value.includes(item)) {
      maxSelectedItems.value.push(item);
    }
    maxSelectItems.value = [...ITEMS_LIST_DATA];
  }
}

function onMaxSelectRemove (item) {
  const index = maxSelectedItems.value.indexOf(item);
  if (index >= 0) {
    maxSelectedItems.value.splice(index, 1);
  }
}

const PEOPLE = ['Jaqueline Nackos', 'Ahmed Khan', 'Mei Lin', 'Sam Ortiz'];
const SHARE_TARGETS = [...PEOPLE, 'Design team', 'Support queue'];

const peopleSelected = ref(['Jaqueline Nackos', 'Ahmed Khan']);
const mixedSelected = ref(['Mei Lin', 'Design team']);

function addOnce (list, item) {
  if (!list.value.includes(item)) {
    list.value.push(item);
  }
}

function removeItem (list, item) {
  const index = list.value.indexOf(item);
  if (index >= 0) {
    list.value.splice(index, 1);
  }
}

function onPeopleSelect (i) {
  addOnce(peopleSelected, PEOPLE[i]);
}

function onPeopleRemove (item) {
  removeItem(peopleSelected, item);
}

function onMixedSelect (i) {
  addOnce(mixedSelected, SHARE_TARGETS[i]);
}

function onMixedRemove (item) {
  removeItem(mixedSelected, item);
}

function onMaxSelected () {
  console.log('Max selected reached');
}
</script>

## Vue API

<component-vue-api component-name="comboboxmultiselect" />
