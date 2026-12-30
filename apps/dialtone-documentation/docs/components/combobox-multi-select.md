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
        @click="onComboboxOptionClick(i)"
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
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="onOptionClick(i)"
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

`zIndex` passes to the list's popover. See [Popover's Z-index](/components/popover.md#z-index).

### Filtering and clearing the search

`update:modelValue` carries the native input `Event`, not a string. Read the search text from `event.target.value` and use it to filter your list.

Keyboard selection clears the search before it emits `select`. Clicking an option in your `list` slot doesn't, so the typed text stays in the input. To clear it on click, call `clearSearch()` on the component ref, then run your own selection logic. `clearSearch()` empties the input without emitting `update:modelValue` or `select`, so reset your filtered list yourself.

```javascript
methods: {
  onSelect (i) {
    // Enter with no matches still emits select(0), so check the item exists.
    const item = this.items[i];
    if (item) this.selectedItems.push(item.value);
    // Keyboard and click selection both end here and the input is empty again,
    // so restore the unfiltered list.
    this.items = this.allItems;
  },

  onOptionClick (i) {
    this.$refs.comboboxMultiSelect.clearSearch();
    this.onSelect(i);
  },
}
```

### Closing the list after selection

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
        @click="onMaxSelectOptionClick(i)"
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
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="onOptionClick(i)"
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

## Accessibility

A screen reader visible only close button is added by default.

### Keyboard support

- User can navigate between chips pressing the `LEFT` and `RIGHT` key.
- Pressing `LEFT` key when you have chips in the input and you are at the start of the text would select the last chip.
- Pressing `RIGHT` key when you are at the last chip would focus on the start of the input.
- Pressing `BACKSPACE` key would focus the chip.
- When a chip is focused, pressing `BACKSPACE` or `DELETE` key would remove the chip.
- User can navigate the popover list pressing `UP` and `DOWN` key.
- Pressing `TAB` moves focus out of the field and closes the list. If you set `showList`, the list stays open until you close it.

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

function filterItems (event) {
  // update:modelValue carries the native input event.
  return ITEMS_LIST_DATA.filter(item => item.value.includes(event.target.value));
}

function onComboboxOptionClick (i) {
  comboboxMultiSelect.value.clearSearch();
  onComboboxSelect(i);
}

function onMaxSelectOptionClick (i) {
  maxSelectedCombobox.value.clearSearch();
  onMaxSelectSelect(i);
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

function onMaxSelected () {
  console.log('Max selected reached');
}
</script>

## Vue API

<component-vue-api component-name="comboboxmultiselect" />
