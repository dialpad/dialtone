<template>
  <dt-stack
    gap="400"
    align="start"
  >
    <dt-select-menu
      v-model="level"
      label="zIndex of the outer popover"
      :options="levelOptions"
    />

    <dt-popover
      placement="bottom-start"
      :modal="false"
      :z-index="zIndex"
      :close-on-click="false"
    >
      <template #anchor="{ attrs }">
        <dt-button v-bind="attrs">
          Popover over the panel
        </dt-button>
      </template>
      <template #content="{ close }">
        <dt-stack
          gap="200"
          align="start"
        >
          <dt-text as="p">
            Change the level above while this is open.
          </dt-text>

          <dt-tooltip message="A DtTooltip on popover content">
            <template #anchor>
              <dt-button importance="outlined">
                Tooltip
              </dt-button>
            </template>
          </dt-tooltip>
          <dt-button
            v-dt-tooltip="'A v-dt-tooltip on popover content'"
            importance="outlined"
          >
            Directive tooltip
          </dt-button>

          <dt-popover
            :modal="false"
            placement="right-start"
          >
            <template #anchor="{ attrs }">
              <dt-button v-bind="attrs">
                Nested popover
              </dt-button>
            </template>
            <template #content>
              <dt-text as="p">
                Nested content
              </dt-text>
            </template>
          </dt-popover>

          <dt-popover placement="right-start">
            <template #anchor="{ attrs }">
              <dt-button v-bind="attrs">
                Modal child popover
              </dt-button>
            </template>
            <template #content="child">
              <dt-button @click="child.close">
                Close modal child
              </dt-button>
            </template>
          </dt-popover>

          <dt-dropdown placement="right-start">
            <template #anchor="attrs">
              <dt-button
                :aria-expanded="attrs['aria-expanded']"
                :aria-controls="attrs['aria-controls']"
                :aria-haspopup="attrs['aria-haspopup']"
              >
                Nested dropdown
              </dt-button>
            </template>
            <template #list="{ close: closeMenu }">
              <dt-list-item
                role="menuitem"
                navigation-type="arrow-keys"
                @click="closeMenu"
              >
                Menu item
              </dt-list-item>
            </template>
          </dt-dropdown>

          <dt-button
            importance="clear"
            @click="close"
          >
            Close popover
          </dt-button>
        </dt-stack>
      </template>
    </dt-popover>

    <dt-box
      position="relative"
      z-index="drawer"
      surface="secondary"
      padding="500"
      block-size="500"
    >
      <dt-text as="p">
        This panel is at the drawer level.
      </dt-text>
    </dt-box>
  </dt-stack>
</template>

<script>
import { DtPopover } from './';
import { POPOVER_Z_INDEX_VALUES } from './PopoverConstants';
import { DtBox } from '../Box';
import { DtButton } from '../Button';
import { DtDropdown } from '../Dropdown';
import { DtListItem } from '../ListItem';
import { DtSelectMenu } from '../SelectMenu';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtTooltip } from '../Tooltip';

export default {
  name: 'PopoverZIndexStory',
  components: {
    DtBox,
    DtButton,
    DtDropdown,
    DtListItem,
    DtPopover,
    DtSelectMenu,
    DtStack,
    DtText,
    DtTooltip,
  },

  data () {
    return {
      level: 'unset',
      levelOptions: ['unset', ...POPOVER_Z_INDEX_VALUES].map(value => ({ value, label: value })),
    };
  },

  computed: {
    zIndex () {
      return this.level === 'unset' ? undefined : this.level;
    },
  },
};
</script>
