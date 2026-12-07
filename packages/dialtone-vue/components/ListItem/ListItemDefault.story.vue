<template>
  <ul
    ref="listWrapper"
  >
    <row-wrapper :link="isLink">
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
    </row-wrapper>
  </ul>
</template>

<script>
import { h } from 'vue';
import DtListItem from './ListItem.vue';
import { DtIcon } from '@/components/Icon';
import KeyboardNavigation from '@/common/mixins/keyboard_list_navigation';

// A link row renders an anchor, so it gets its own li in the list; other rows are the li.
const RowWrapper = (props, { slots }) => (props.link ? h('li', slots.default()) : slots.default());
RowWrapper.props = ['link'];

export default {
  name: 'DtListItemDefault',

  components: {
    DtListItem,
    DtIcon,
    RowWrapper,
  },

  mixins: [
    KeyboardNavigation({
      indexKey: 'highlightIndex',
      idKey: 'highlightId',
      listElementKey: 'getListElement',
    }),
  ],

  computed: {
    // Mirrors DtListItem: any to, or an href that's set (even empty), makes a link row.
    isLink () {
      return Boolean(this.$attrs.to) || this.$attrs.href != null;
    },
  },

  methods: {
    getListElement () {
      return this.$refs.listWrapper;
    },
  },
};
</script>
