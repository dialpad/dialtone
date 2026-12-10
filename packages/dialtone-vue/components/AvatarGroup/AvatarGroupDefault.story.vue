<template>
  <dt-avatar-group
    :items="shownItems"
    :size="$attrs.size"
    :max="$attrs.max"
    :total="$attrs.total"
    :label="$attrs.label"
    :overlap="$attrs.overlap"
    :interactive="$attrs.interactive"
    :animate="$attrs.animate"
    :expand-on-hover="$attrs.expandOnHover"
    :overflow-interactive="$attrs.overflowInteractive"
    :overflow-button-attrs="$attrs.overflowButtonAttrs"
    :avatar-class="$attrs.avatarClass"
    :overflow-class="$attrs.overflowClass"
    @avatar-click="$attrs.onAvatarClick"
    @overflow-click="$attrs.onOverflowClick"
  />
</template>

<script>
import DtAvatarGroup from './AvatarGroup.vue';

export default {
  name: 'DtAvatarGroupDefault',
  components: { DtAvatarGroup },
  inheritAttrs: false,

  computed: {
    shownItems () {
      return (this.$attrs.items ?? []).slice(0, this.$attrs.peopleCount);
    },
  },
};
</script>
