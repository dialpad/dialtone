<template>
  <dt-stack
    direction="row"
    gap="500"
    align="start"
  >
    <dt-dropdown
      :scrollbar="$attrs.scrollbar"
      max-height="320px"
      data-qa="dropdown-scrollbar"
      :visibility-change-callback="$attrs.visibilityChangeCallback"
    >
      <template #anchor="anchorAttrs">
        <dt-button
          data-qa="dropdown-scrollbar-anchor"
          :aria-expanded="anchorAttrs['aria-expanded']"
          :aria-controls="anchorAttrs['aria-controls']"
          :aria-haspopup="anchorAttrs['aria-haspopup']"
        >
          {{ $attrs.scrollbar ? 'Dialtone scrollbar' : 'Native scrollbar' }}
        </dt-button>
      </template>
      <template #list="{ close }">
        <dt-list-item
          v-for="item in items"
          :key="item"
          role="menuitem"
          navigation-type="arrow-keys"
          @click="close"
        >
          {{ item }}
        </dt-list-item>
      </template>
    </dt-dropdown>
  </dt-stack>
</template>

<script>
import { DtDropdown } from '@/components/Dropdown';
import { DtListItem } from '@/components/ListItem';
import { DtButton } from '@/components/Button';
import { DtStack } from '@/components/Stack';

const ACTIONS = ['Copy link', 'Rename', 'Move to folder', 'Duplicate', 'Archive', 'Share', 'Download', 'Print'];

export default {
  name: 'DtDropdownScrollbarStory',
  components: { DtDropdown, DtListItem, DtButton, DtStack },
  computed: {
    items () {
      return Array.from({ length: 40 }, (_, i) => `${ACTIONS[i % ACTIONS.length]} ${i + 1}`);
    },
  },
};
</script>
