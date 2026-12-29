<template>
  <dt-stack gap="400">
    <dt-stack
      direction="row"
      gap="300"
      align="end"
      wrap
    >
      <dt-select-menu
        v-model="level"
        label="zIndex of the outer popovers"
        :options="levelOptions"
      />
      <dt-box padding-block-end="100">
        <dt-checkbox
          v-model="isModal"
          label="Modal outer popovers"
        />
      </dt-box>
      <dt-button
        importance="outlined"
        @click="isDialogOpen = true"
      >
        Open a non-modal DtModal
      </dt-button>
    </dt-stack>

    <dt-popover
      placement="bottom-start"
      :modal="isModal"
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
            With modal off, change the level above while this is open.
          </dt-text>

          <dt-stack
            direction="row"
            gap="200"
          >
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
          </dt-stack>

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
              <dt-popover
                :modal="false"
                placement="right-start"
              >
                <template #anchor="{ attrs }">
                  <dt-button v-bind="attrs">
                    Grandchild popover
                  </dt-button>
                </template>
                <template #content>
                  <dt-text as="p">
                    Grandchild content
                  </dt-text>
                </template>
              </dt-popover>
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
      class="d-zi-drawer"
      position="relative"
      padding="400"
      surface="secondary"
    >
      <dt-stack
        gap="200"
        align="start"
      >
        <dt-text as="p">
          This panel is at the drawer level (500).
        </dt-text>
        <dt-popover
          placement="bottom-start"
          :modal="isModal"
          :z-index="zIndex"
        >
          <template #anchor="{ attrs }">
            <dt-button v-bind="attrs">
              Popover anchored in the drawer
            </dt-button>
          </template>
          <template #content>
            <dt-text as="p">
              Drawer popover content
            </dt-text>
          </template>
        </dt-popover>
        <dt-box block-size="500" />
      </dt-stack>
    </dt-box>

    <dt-modal
      v-model:open="isDialogOpen"
      header-text="A modal elsewhere on the page"
    >
      <dt-text as="p">
        Non-modal, so popovers can sit above or below it.
      </dt-text>
    </dt-modal>
  </dt-stack>
</template>

<script>
import { DtPopover } from './';
import { DtBox, DT_BOX_Z_INDEX_VALUES } from '../Box';
import { DtButton } from '../Button';
import { DtCheckbox } from '../Checkbox';
import { DtDropdown } from '../Dropdown';
import { DtListItem } from '../ListItem';
import { DtModal } from '../Modal';
import { DtSelectMenu } from '../SelectMenu';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtTooltip } from '../Tooltip';

export default {
  name: 'PopoverZIndexStory',
  components: {
    DtBox,
    DtButton,
    DtCheckbox,
    DtDropdown,
    DtListItem,
    DtModal,
    DtPopover,
    DtSelectMenu,
    DtStack,
    DtText,
    DtTooltip,
  },

  data () {
    return {
      level: 'unset',
      isModal: false,
      isDialogOpen: false,
      levelOptions: ['unset', ...DT_BOX_Z_INDEX_VALUES].map(value => ({ value, label: value })),
    };
  },

  computed: {
    zIndex () {
      return this.level === 'unset' ? undefined : this.level;
    },
  },
};
</script>
