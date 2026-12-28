<template>
  <dt-stack
    direction="row"
    gap="400"
    class="d-m-800"
  >
    <span v-dt-tooltip="'Default placement'">Span with tooltip</span>
    <dt-button
      v-dt-tooltip:bottom="'Tooltip on bottom'"
      importance="clear"
      kind="critical"
      circle
      aria-label="example button"
    >
      <template #startIcon>
        <dt-icon name="phone-hang-up" />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip:top-end="'Tooltip on top end'">
      Button with tooltip
    </dt-button>

    <dt-button v-dt-tooltip="empty">
      Empty tooltip
    </dt-button>

    <dt-button
      v-dt-tooltip:top-end="message"
      @click="changeOnClick"
    >
      Change content on click
    </dt-button>
  </dt-stack>
</template>

<script>
import DtStack from '@/components/Stack/Stack.vue';
import DtButton from '@/components/Button/Button.vue';
import DtIcon from '@/components/Icon/Icon.vue';
export default {
  name: 'DtTooltipDirectiveDefault',
  components: { DtIcon, DtButton, DtStack },
  data () {
    return {
      empty: undefined,
      message: 'This is a simple tooltip. You can set the position of the tooltip using the placement prop! Click to change content',
    };
  },

  methods: {
    async changeOnClick () {
      const defaultValue = this.message;
      this.message = 'Changed!';
      await new Promise(resolve => setTimeout(resolve, 750));
      this.message = defaultValue;
    },
  },
};
</script>
