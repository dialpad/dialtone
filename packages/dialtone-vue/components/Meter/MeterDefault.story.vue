<template>
  <dt-meter
    :aria-label="$attrs.ariaLabel"
    :value="$attrs.value"
    :min="$attrs.min"
    :max="$attrs.max"
    :segments="$attrs.segments"
    :size="$attrs.size"
    :kind="$attrs.kind"
  />
</template>

<script>
import { DtMeter } from './';
export default { name: 'DtMeterDefault', components: { DtMeter } };
</script>
