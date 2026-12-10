<template>
  <!-- The docs site's placeholder panel. DtBox has no border-style prop, so the dashed style is the one utility. -->
  <dt-box
    border-width="200"
    border-color="subtle"
    inline-size="100p"
    padding-block="800"
    padding-inline="200"
    class="d-bas-dashed"
  >
    <dt-tab-panel
      v-for="tab in tabs"
      :id="`${prefix}${tab.panelId}`"
      :key="tab.id"
      :tab-id="`${prefix}${tab.id}`"
    >
      <dt-text
        as="p"
        variant="code-xs"
        tone="muted"
        align="center"
      >
        <strong>{{ tab.label }}</strong> tab content panel
      </dt-text>
    </dt-tab-panel>
  </dt-box>
</template>

<script>
import { DtTabPanel } from './';
import { DtBox } from '../Box';
import { DtText } from '../Text';

// The overflow stories' tab panels, the way the docs site shows them.
export default {
  name: 'DtTabsStoryPanels',
  components: { DtTabPanel, DtBox, DtText },
  props: {
    // `{ id, panelId, label }` for each tab.
    tabs: { type: Array, required: true },
    // Prefixes the tab and panel ids, for a story with several groups.
    prefix: { type: String, default: '' },
  },
};
</script>
