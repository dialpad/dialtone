<template>
  <dt-progress-bar
    :aria-label="$attrs.ariaLabel"
    :progress="$attrs.progress"
    :indeterminate="$attrs.indeterminate"
    :auto-stop="$attrs.autoStop"
    :kind="$attrs.kind"
  />
</template>

<script>
import { DtProgressBar } from './';
export default { name: 'DtProgressBarDefault', components: { DtProgressBar } };
</script>
