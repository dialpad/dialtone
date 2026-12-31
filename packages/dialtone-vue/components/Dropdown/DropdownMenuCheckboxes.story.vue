<template>
  <dt-dropdown
    :visibility-change-callback="$attrs.visibilityChangeCallback"
    @opened="$attrs.onOpened"
  >
    <template #anchor="anchorAttrs">
      <dt-button
        :aria-expanded="anchorAttrs['aria-expanded']"
        :aria-controls="anchorAttrs['aria-controls']"
        :aria-haspopup="anchorAttrs['aria-haspopup']"
      >
        Apps ({{ apps.filter(app => app.on).length }} on)
      </dt-button>
    </template>
    <template #list>
      <dt-list-item-group heading="Show apps">
        <dt-list-item
          v-for="app in apps"
          :key="app.name"
          role="menuitemcheckbox"
          navigation-type="arrow-keys"
          :selected="app.on"
          @click="app.on = !app.on"
        >
          {{ app.name }}
        </dt-list-item>
      </dt-list-item-group>
    </template>
  </dt-dropdown>
</template>

<script>
import { DtDropdown } from './index';
import { DtListItem } from '@/components/ListItem';
import { DtListItemGroup } from '@/components/ListItemGroup';
import { DtButton } from '@/components/Button';

export default {
  name: 'DtDropdownMenuCheckboxes',
  components: { DtDropdown, DtListItem, DtListItemGroup, DtButton },
  data () {
    return {
      apps: [
        { name: 'Calendar', on: true },
        { name: 'Notes', on: false },
        { name: 'Tasks', on: false },
      ],
    };
  },
};
</script>
