<template>
  <div
    :class="{
      'd-bgc-contrast': $attrs.inverted,
    }"
  >
    <dt-tab-group
      :size="$attrs.size"
      :spread="$attrs.spread"
      :overflow="$attrs.overflow"
      :show-overflow-arrows="$attrs.showOverflowArrows"
      :inverted="$attrs.inverted"
      :borderless="$attrs.borderless"
      :disabled="$attrs.disabled"
      :tab-list-class="$attrs.tabListClass"
      :tab-list-child-props="$attrs.tabListChildProps"
      @before-change="validateChange"
      @change="$attrs.onChange"
    >
      <template #tabs>
        <dt-tab
          id="1"
          panel-id="2"
          selected
        >
          <p
            v-if="$attrs.tabs"
            v-html="$attrs.tabs"
          />
          <p v-else>
            First
          </p>
        </dt-tab>
        <dt-tab
          id="3"
          panel-id="4"
        >
          <p
            v-if="$attrs.tabs"
            v-html="$attrs.tabs"
          />
          <p v-else>
            Second
          </p>
        </dt-tab>
        <dt-tab
          id="5"
          panel-id="6"
          aria-label="Third Label"
        >
          <p
            v-if="$attrs.tabs"
            v-html="$attrs.tabs"
          />
          <p v-else>
            Third
          </p>
        </dt-tab>
      </template>

      <!-- The docs site's placeholder panel; the default slot control replaces the placeholder text. Inverted, the box
           takes the inverted palette, so its border and text read on the contrast background. -->
      <dt-box
        v-dt-mode:invert="Boolean($attrs.inverted)"
        border-width="200"
        border-color="subtle"
        padding-block="800"
        padding-inline="200"
        class="d-bas-dashed"
      >
        <dt-tab-panel
          v-for="panel in panels"
          :id="panel.id"
          :key="panel.id"
          :tab-id="panel.tabId"
        >
          <dt-text
            v-if="$attrs.default"
            as="div"
          >
            <span v-html="$attrs.default" />
          </dt-text>
          <dt-text
            v-else
            as="p"
            variant="code-xs"
            tone="muted"
            align="center"
          >
            <strong>{{ panel.label }}</strong> tab content panel
          </dt-text>
        </dt-tab-panel>
      </dt-box>
    </dt-tab-group>
  </div>
</template>

<script>
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';
import DtTabPanel from './TabPanel.vue';
import { DtBox } from '../Box';
import { DtText } from '../Text';

export default {
  name: 'DtTabsDefault',
  components: { DtTabGroup, DtTab, DtTabPanel, DtBox, DtText },

  data () {
    return {
      panels: [
        { id: '2', tabId: '1', label: 'First' },
        { id: '4', tabId: '3', label: 'Second' },
        { id: '6', tabId: '5', label: 'Third' },
      ],
    };
  },

  methods: {
    validateChange (event) {
      if (!confirm('You might lose changes, change tab?')) {
        event.preventDefault();
      }
    },
  },
};
</script>
