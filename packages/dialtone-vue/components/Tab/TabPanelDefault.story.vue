<template>
  <!-- The docs site's placeholder panel. DtBox has no border-style prop, so the dashed style is the one utility. -->
  <dt-box
    border-width="200"
    border-color="subtle"
    padding-block="800"
    padding-inline="200"
    class="d-bas-dashed"
  >
    <dt-tab-panel
      :id="$attrs.id"
      :tab-id="$attrs.tabId"
      :hidden="$attrs.hidden"
      :tab-panel-class="$attrs.tabPanelClass"
    >
      <dt-text
        as="p"
        variant="code-xs"
        tone="muted"
        align="center"
      >
        <strong>Tab</strong> panel content
      </dt-text>
    </dt-tab-panel>
  </dt-box>
</template>

<script>
import { computed } from 'vue';
import { DtTabPanel } from './';
import { DtBox } from '../Box';
import { DtText } from '../Text';

// A panel shows when its group selects it: the story stands in for the group and selects the panel's own id.
export default {
  name: 'DtTabPanelDefault',
  components: { DtTabPanel, DtBox, DtText },
  provide () {
    const selected = computed(() => this.$attrs.id);
    return {
      groupContext: {
        get selected () { return selected.value; },
        disabled: false,
      },
    };
  },

  inheritAttrs: false,
};
</script>
