<template>
  <dt-dropdown
    v-model:open="isOpen"
    :placement="$attrs.placement"
    :fallback-placements="$attrs.fallbackPlacements"
    :content-width="$attrs.contentWidth"
    :padding="$attrs.padding"
    :modal="$attrs.modal"
    :z-index="$attrs.zIndex"
    :max-height="$attrs.maxHeight"
    :scrollbar="$attrs.scrollbar"
    :max-width="$attrs.maxWidth"
    :list-class="$attrs.listClass"
    :navigation-type="$attrs.navigationType"
    :open-on-context="$attrs.openOnContext"
    :tether="$attrs.tether"
    :transition="$attrs.transition"
    @highlight="$attrs.onHighlight"
    @opened="$attrs.onOpened"
  >
    <template #anchor="anchorAttrs">
      <div
        v-if="$attrs.anchor"
        v-html="$attrs.anchor"
      />
      <dt-button
        v-else
        :aria-expanded="anchorAttrs['aria-expanded']"
        :aria-controls="anchorAttrs['aria-controls']"
        :aria-haspopup="anchorAttrs['aria-haspopup']"
      >
        Click to open
      </dt-button>
    </template>
    <template #list="{ close }">
      <div
        v-if="$attrs.list"
        v-html="$attrs.list"
      />
      <dt-list-item
        v-for="(item) in items"
        v-else
        :key="item.id"
        role="menuitem"
        :navigation-type="$attrs.navigationType"
        @click="close"
      >
        {{ item.name }}
      </dt-list-item>
    </template>
    <template #footer>
      <div
        v-if="$attrs.footer"
        v-html="$attrs.footer"
      />
    </template>
  </dt-dropdown>
</template>

<script>
import DtDropdown from './Dropdown.vue';
import { DtListItem } from '../ListItem';
import { DtButton } from '../Button';
import { LIST_ITEM_NAVIGATION_TYPES } from '../ListItem/ListItemConstants';
import { DROPDOWN_STORY_ITEMS } from './DropdownStoryConstants';

export default {
  name: 'DtDropdownDefault',

  components: { DtDropdown, DtListItem, DtButton },

  data () {
    return {
      LIST_ITEM_NAVIGATION_TYPES,
      isOpen: this.$attrs.open,
    };
  },

  computed: {
    items () {
      return DROPDOWN_STORY_ITEMS;
    },
  },

  watch: {
    open (open) {
      this.isOpen = open;
    },
  },
};
</script>
