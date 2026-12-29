<template>
  <dt-combobox-with-popover
    ref="comboboxWithPopover"
    :label="$attrs.label"
    :show-label="$attrs.showLabel"
    :description="$attrs.description"
    :size="$attrs.size"
    :loading="$attrs.loading"
    :max-height="$attrs.maxHeight"
    :content-width="$attrs.contentWidth"
    :has-suggestion-list="$attrs.hasSuggestionList"
    :max-width="$attrs.maxWidth"
    :show-list="$attrs.showList"
    :padding="$attrs.padding"
    :list-id="$attrs.listId"
    :list-class="$attrs.listClass"
    :dialog-class="$attrs.dialogClass"
    :open-with-arrow-keys="$attrs.openWithArrowKeys"
    :empty-list="$attrs.emptyList"
    :empty-state-message="$attrs.emptyStateMessage"
    :append-to="$attrs.appendTo"
    :z-index="$attrs.zIndex"
    :transition="$attrs.transition"
    @escape="$attrs.onEscape"
    @highlight="$attrs.onHighlight"
    @select="onComboboxSelect"
    @opened="$attrs.onOpened"
  >
    <template
      v-if="$attrs.header"
      #header
    >
      <span v-html="$attrs.header" />
    </template>

    <template #input="{ inputProps, onInput }">
      <dt-input
        v-model="value"
        placeholder="Select one or start typing"
        v-bind="inputProps"
        @update:model-value="onInput"
      />
    </template>
    <template #list="{ listProps }">
      <ul
        v-bind="listProps"
        class="d-p-50"
      >
        <dt-list-item
          v-for="(item, i) in $attrs.items"
          :key="item.id"
          role="option"
          navigation-type="arrow-keys"
          @click="onComboboxSelect(i)"
        >
          {{ item.number }}
          <template #end>
            {{ item.type }}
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
    <template
      v-else-if="!emptyList"
      #footer
    >
      <dt-stack
        direction="row"
        align="center"
        class="d-px-150"
      >
        <dt-checkbox label="Apply primary number to assigned Contact Centers" />
      </dt-stack>
    </template>
  </dt-combobox-with-popover>
</template>

<script>
import DtComboboxWithPopover from './ComboboxWithPopover.vue';
import DtInput from '@/components/Input/Input.vue';
import DtListItem from '@/components/ListItem/ListItem.vue';
import DtCheckbox from '@/components/Checkbox/Checkbox.vue';
import { DtStack } from '@/components/Stack';

export default {
  name: 'DtComboboxWithPopoverDefault',
  components: {
    DtComboboxWithPopover,
    DtInput,
    DtListItem,
    DtCheckbox,
    DtStack,
  },

  data () {
    return {
      value: '',
    };
  },

  methods: {
    onComboboxSelect (i) {
      this.$attrs.onSelect(i);
      this.value = this.$attrs.items[i].number;
    },
  },
};
</script>
