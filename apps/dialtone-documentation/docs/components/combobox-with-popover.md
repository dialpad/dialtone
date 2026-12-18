---
title: Combobox with popover
description: Searchable input paired with popover-rendered option content.
keywords: ["dropdown", "select", "autocomplete", "typeahead", "listbox", "append to body", "DtComboboxWithPopover", "dt-combobox-with-popover"]
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-combobox-with-popover--default
---

<!--
Render these demos in the browser so the generated popover anchor ID matches its element.
Remove ClientOnly once DtComboboxWithPopover generates SSR-stable IDs.
Until then, the code samples appear after JavaScript loads.
-->
<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-with-popover
  label="Label Text"
  :show-list="showList"
  content-width="anchor"
  max-height="300px"
  @select="onSelect"
  @opened="onOpened"
>
  <template #input="{ inputProps, onInput }">
    <dt-input
      v-model="inputValue"
      placeholder="Select one or start typing"
      v-bind="inputProps"
      @update:model-value="onInput"
    />
  </template>
  <template #list="{ listProps }">
    <ul v-bind="listProps" class="d-p-50">
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="onSelect(i)"
      >
        {{ item.number }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </ul>
  </template>
</dt-combobox-with-popover>
```

</ClientOnly>

## Usage

The combobox contains the `input` and `list` slots specified in the [combobox documentation](/components/combobox.html).
Since it's using the popover content to render the list, it's also possible to add a header and footer to the popover
as specified in the [popover documentation](/components/popover.html).

### Closing the list after selection

When not passing `showList` and using the default combobox trigger on input focus,
to close the list with the `select` event or with the `click` event in the list item,
use the `closeComboboxList` method:

```javascript
methods: {
  onSelect (i) {
    this.$refs.comboboxWithPopover.closeComboboxList();
  },
}
```

## With header and footer

You can add header and footer content to the popover using the `header` and `footer` slots.

<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-with-popover
  label="Label Text"
  :show-list="showListHeaderFooter"
  content-width="anchor"
  max-height="300px"
  @select="onSelectHeaderFooter"
  @opened="onOpenedHeaderFooter"
>
  <template #header>
    <div class="d-px-150 d-py-100 d-fw-semibold">Select an option</div>
  </template>
  <template #input="{ inputProps, onInput }">
    <dt-input
      v-model="inputValueHeaderFooter"
      placeholder="Select one or start typing"
      v-bind="inputProps"
      @update:model-value="onInput"
    />
  </template>
  <template #list="{ listProps }">
    <ul v-bind="listProps" class="d-p-50">
      <dt-list-item
        v-for="(item, i) in items"
        :key="item.id"
        role="option"
        navigation-type="arrow-keys"
        @click="onSelectHeaderFooter(i)"
      >
        {{ item.number }}
        <template #right>
          <span class="d-fc-secondary">{{ item.type }}</span>
        </template>
      </dt-list-item>
    </ul>
  </template>
  <template #footer>
    <div class="d-px-150 d-py-100 d-fc-tertiary">Footer content</div>
  </template>
</dt-combobox-with-popover>
```

</ClientOnly>

## Content mode

Combobox popover content renders outside the DOM tree. Use the `contentMode` prop to apply color mode (invert, light, dark) to the positioned content. See [Positioned components](/components/mode-island.html#positioned-components) for details.

<ClientOnly>

```vue demo
<!-- @class d-d-block -->
<dt-combobox-with-popover
  content-mode="invert"
  label="Inverted Combobox"
  content-width="anchor"
  max-height="300px"
>
  <template #input="{ inputProps }">
    <dt-input placeholder="Type to search..." v-bind="inputProps" />
  </template>
  <template #list="{ listProps }">
    <ul v-bind="listProps">
      <dt-list-item navigation-type="arrow-keys" role="option">Option 1</dt-list-item>
      <dt-list-item navigation-type="arrow-keys" role="option">Option 2</dt-list-item>
      <dt-list-item navigation-type="arrow-keys" role="option">Option 3</dt-list-item>
    </ul>
  </template>
</dt-combobox-with-popover>
<!-- @code -->
<dt-combobox-with-popover content-mode="invert">...</dt-combobox-with-popover>
<dt-combobox-with-popover content-mode="dark">...</dt-combobox-with-popover>
<dt-combobox-with-popover content-mode="light">...</dt-combobox-with-popover>
```

</ClientOnly>

## Accessibility

A screen reader visible only close button is added by default.

The list closes when focus moves outside the input and the list, by keyboard or by a click. When `showList` is set, you control when the list closes.

When the header or footer has controls, `TAB` from the input moves focus to the first one and `SHIFT+TAB` from it returns to the input. `TAB` from the last control moves on to the next field on the page and closes the list.

<script setup>
import { ref } from 'vue';

const ITEMS_DATA = [
  { id: 'item1', number: '(732) 338-2720', type: 'MAINLINE' },
  { id: 'item2', number: '(732) 338-2722', type: 'MAINLINE' },
  { id: 'item3', number: '(732) 338-2725', type: 'MAINLINE' },
  { id: 'item4', number: '(732) 338-2764', type: 'MAINLINE' },
  { id: 'item5', number: '(732) 338-2784', type: 'MAINLINE' },
  { id: 'item6', number: '(732) 338-2743', type: 'MAINLINE' },
];

const items = ref([...ITEMS_DATA]);
const inputValue = ref('');
const showList = ref(null);

const inputValueHeaderFooter = ref('');
const showListHeaderFooter = ref(null);

function onSelect (i) {
  if (items.value[i]) {
    inputValue.value = items.value[i].number;
  }
}

function onOpened (opened) {
  if (!opened) {
    showList.value = null;
  }
}

function onSelectHeaderFooter (i) {
  if (items.value[i]) {
    inputValueHeaderFooter.value = items.value[i].number;
  }
}

function onOpenedHeaderFooter (opened) {
  if (!opened) {
    showListHeaderFooter.value = null;
  }
}
</script>

## Vue API

<component-vue-api component-name="comboboxwithpopover" />
