<template>
  <dt-progress-circle
    :aria-label="$attrs.ariaLabel"
    :value="$attrs.value"
  />
</template>

<script>
import { DtProgressCircle } from './';
export default { name: 'DtProgressCircleDefault', components: { DtProgressCircle } };
</script>
