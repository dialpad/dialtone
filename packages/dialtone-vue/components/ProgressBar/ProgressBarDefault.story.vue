<template>
  <dt-progress-bar
    :aria-label="$attrs.ariaLabel"
    :progress="$attrs.progress"
    :indeterminate="$attrs.indeterminate"
    :kind="$attrs.kind"
  />
</template>

<script>
import { DtProgressBar } from './';
export default { name: 'DtProgressBarDefault', components: { DtProgressBar } };
</script>
