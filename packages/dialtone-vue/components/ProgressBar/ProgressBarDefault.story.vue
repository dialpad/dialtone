<template>
  <dt-stack
    direction="row"
    gap="300"
    align="center"
  >
    <dt-progress-bar
      :aria-label="$attrs.ariaLabel"
      :progress="$attrs.progress"
      :indeterminate="$attrs.indeterminate"
      :auto-stop="$attrs.autoStop"
      :kind="$attrs.kind"
    />
    <!-- ai needs a visible value: its gradient's gold end is low contrast -->
    <span
      v-if="$attrs.kind === 'ai' && !$attrs.indeterminate"
      class="d-code--sm"
    >{{ $attrs.progress }}%</span>
  </dt-stack>
</template>

<script>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
export default { name: 'DtProgressBarDefault', components: { DtProgressBar, DtStack } };
</script>
