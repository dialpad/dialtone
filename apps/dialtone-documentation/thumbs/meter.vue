<!--
  Thumbnail override for DtMeter.
  The meter fills its container, so the default render is a 4px line across the
  whole frame. This gives it a width, a heavier size and pieces that set it apart
  from a progress bar.
-->
<template>
  <dt-stack :style="{ width: '240px' }">
    <dt-meter
      size="400"
      :value="66"
      :segments="9"
      kind="positive"
      aria-label="Microphone level"
    />
  </dt-stack>
</template>
