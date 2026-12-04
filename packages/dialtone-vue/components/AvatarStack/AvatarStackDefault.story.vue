<template>
  <dt-avatar-stack
    :items="shownItems"
    :size="$attrs.size"
    :max="$attrs.max"
    :total="$attrs.total"
    :label="$attrs.label"
    :spacing="$attrs.spacing"
    :stacking="$attrs.stacking"
    :interactive="$attrs.interactive"
    :animate="$attrs.animate"
    :expand-on-hover="$attrs.expandOnHover"
    :overflow-interactive="$attrs.overflowInteractive"
    :overflow-button-attrs="$attrs.overflowButtonAttrs"
    :overflow-class="$attrs.overflowClass"
    @avatar-click="$attrs.onAvatarClick"
    @overflow-click="$attrs.onOverflowClick"
  />
</template>

<script>
import DtAvatarStack from './AvatarStack.vue';

export default {
  name: 'DtAvatarStackDefault',
  components: { DtAvatarStack },
  inheritAttrs: false,

  computed: {
    shownItems () {
      return (this.$attrs.items ?? []).slice(0, this.$attrs.peopleCount);
    },
  },
};
</script>
