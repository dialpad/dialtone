<template>
  <ul
    ref="listWrapper"
  >
    <dt-list-item
      :id="$attrs.id"
      :role="$attrs.role"
      :element-type="$attrs.elementType"
      :type="$attrs.type"
      :navigation-type="$attrs.navigationType"
      :selected="$attrs.selected"
      :disabled="$attrs.disabled"
      :wrapper-class="$attrs.wrapperClass"
      :href="$attrs.href"
      :to="$attrs.to"
      :target="$attrs.target"
      :rel="$attrs.rel"
      :replace="$attrs.replace"
    >
      <template #start>
        <dt-icon :name="$attrs.start" />
      </template>
      <span v-html="defaultSlot" />
      <template #subtitle>
        <span v-html="$attrs.subtitle" />
      </template>
      <template #blockEnd>
        <span v-html="$attrs.blockEnd" />
      </template>
      <template #end>
        <dt-icon :name="$attrs.end" />
      </template>
    </dt-list-item>
  </ul>
</template>

<script>
import DtListItem from './ListItem.vue';
import { DtIcon } from '@/components/Icon';
import KeyboardNavigation from '@/common/mixins/keyboard_list_navigation';

export default {
  name: 'DtListItemDefault',

  components: {
    DtListItem,
    DtIcon,
  },

  mixins: [
    KeyboardNavigation({
      indexKey: 'highlightIndex',
      idKey: 'highlightId',
      listElementKey: 'getListElement',
    }),
  ],

  methods: {
    getListElement () {
      return this.$refs.listWrapper;
    },
  },
};
</script>
