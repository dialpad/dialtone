<!--
  Thumbnail override for DtProgressBar.
  The bar fills its container, so the default render is a 4px line across the
  whole frame. This gives it a width and a heavier size. Determinate, because a
  capture can't show the indeterminate bounce.
-->
<template>
  <dt-stack :style="{ width: '240px' }">
    <dt-progress-bar
      size="300"
      :value="66"
      aria-label="Upload progress"
    />
  </dt-stack>
</template>
