<template>
  <div>
    <dt-dropdown
      v-for="mode in ['scrollbar', 'native']"
      :key="mode"
      :scrollbar="mode === 'scrollbar'"
      max-height="320px"
      :data-qa="`dropdown-scrollbar-check-${mode}`"
    >
      <template #anchor="anchorAttrs">
        <dt-button
          :data-qa="`dropdown-scrollbar-check-${mode}-button`"
          :aria-expanded="anchorAttrs['aria-expanded']"
          :aria-controls="anchorAttrs['aria-controls']"
          :aria-haspopup="anchorAttrs['aria-haspopup']"
        >
          {{ mode }}
        </dt-button>
      </template>
      <template #list>
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          :data-qa="`dropdown-scrollbar-check-${mode}-shrink`"
          @click="counts[mode] = 20"
        >
          Show 20 items
        </dt-list-item>
        <dt-list-item
          v-for="i in counts[mode]"
          :key="i"
          role="menuitem"
          navigation-type="arrow-keys"
        >
          Item {{ i }}
        </dt-list-item>
      </template>
    </dt-dropdown>
  </div>
</template>

<script>
import { DtDropdown } from '@/components/Dropdown';
import { DtListItem } from '@/components/ListItem';
import { DtButton } from '@/components/Button';

export default {
  name: 'DtDropdownScrollbarChecksStory',
  components: { DtDropdown, DtListItem, DtButton },
  inheritAttrs: false,
  data: () => ({ counts: { scrollbar: 200, native: 200 } }),
};
</script>
