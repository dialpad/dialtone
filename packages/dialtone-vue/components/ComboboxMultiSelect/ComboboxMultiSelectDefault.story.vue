<template>
  <dt-combobox-multi-select
    ref="comboboxMultiSelect"
    :label="$attrs.label"
    :show-label="$attrs.showLabel"
    :description="$attrs.description"
    :size="$attrs.size"
    :placeholder="$attrs.placeholder"
    :input-messages="$attrs.inputMessages"
    :input-class="$attrs.inputClass"
    :disabled="$attrs.disabled"
    :input-wrapper-class="$attrs.inputWrapperClass"
    :show-input-messages="$attrs.showInputMessages"
    :loading="$attrs.loading"
    :loading-message="$attrs.loadingMessage"
    :show-list="$attrs.showList"
    :selected-items="$attrs.selectedItems"
    :chip-max-width="$attrs.chipMaxWidth"
    :chip-props="$attrs.chipProps"
    :max-selected="$attrs.maxSelected"
    :list-max-height="$attrs.listMaxHeight"
    :list-max-width="$attrs.listMaxWidth"
    :collapse-on-focus-out="$attrs.collapseOnFocusOut"
    :max-selected-message="$attrs.maxSelectedMessage"
    :has-suggestion-list="$attrs.hasSuggestionList"
    :append-to="$attrs.appendTo"
    :dialog-class="$attrs.dialogClass"
    :transition="$attrs.transition"
    :reserved-right-space="$attrs.reservedRightSpace"
    @update:model-value="onComboboxInput"
    @select="onComboboxSelect"
    @remove="onComboboxRemove"
    @max-selected="$attrs.onMaxSelected"
    @combobox-highlight="$attrs.onComboboxHighlight"
    @focus="$attrs.onFocus"
  >
    <template
      v-if="$attrs.header"
      #header
    >
      <span v-html="$attrs.header" />
    </template>
    <template
      v-if="$attrs.chip"
      #chip="slotProps"
    >
      <component
        :is="$attrs.chip"
        v-bind="slotProps"
      />
    </template>
    <template #list>
      <!-- eslint-disable-next-line dialtone/deprecated-stack-flow-classes -->
      <ul
        class="d-ps-relative d-stack2 d-m-50 d-px-0"
      >
        <dt-list-item
          v-for="(item, i) in items"
          :key="item.id"
          role="option"
          navigation-type="arrow-keys"
          @click="$refs.comboboxMultiSelect.onComboboxSelect(i)"
        >
          {{ item.value }}
          <template #end>
            <span class="d-fc-secondary">{{ item.type }}</span>
          </template>
        </dt-list-item>
      </ul>
    </template>
    <template
      v-if="$attrs.footer"
      #footer
    >
      <span v-html="$attrs.footer" />
    </template>
  </dt-combobox-multi-select>
</template>

<script>
import DtListItem from '@/components/ListItem/ListItem.vue';
import DtComboboxMultiSelect from './ComboboxMultiSelect.vue';
import { ITEMS_LIST_DATA } from './ComboboxMultiSelectStoryConstants';

export default {
  name: 'DtComboboxMultiSelectDefault',
  components: {
    DtComboboxMultiSelect,
    DtListItem,
  },

  data () {
    return {
      items: ITEMS_LIST_DATA,
    };
  },

  methods: {
    onComboboxInput (input) {
      const query = typeof input === 'string' ? input : input.target.value;
      this.items = ITEMS_LIST_DATA.filter(item => item.value.includes(query));
      this.$attrs.onInput(input);
    },

    onComboboxSelect (i) {
      // Vue forwards the select action to the root component through the story args.
      if (this.items[i]) {
        const item = this.items[i].value;
        if (!this.$attrs.selectedItems.includes(item)) {
          this.$attrs.selectedItems.push(item);
        }
        this.items = ITEMS_LIST_DATA;
      } else {
        const item = this.$refs.comboboxMultiSelect.$refs.input.value;
        item && this.$attrs.selectedItems.push(item);
      }
    },

    onComboboxRemove (item) {
      this.$attrs.onRemove(item);
      const index = this.$attrs.selectedItems.indexOf(item);
      if (index < 0) {
        return;
      }
      this.$attrs.selectedItems.splice(index, 1);
    },
  },
};
</script>
