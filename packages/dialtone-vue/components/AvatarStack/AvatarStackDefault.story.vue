<template>
  <dt-avatar-stack
    :size="$attrs.size"
    :max="$attrs.max"
    :total="$attrs.total"
    :label="$attrs.label"
    :spacing="$attrs.spacing"
    :stacking="$attrs.stacking"
    :animate="$attrs.animate"
    :expand-on-hover="$attrs.expandOnHover"
    :overflow-interactive="$attrs.overflowInteractive"
    :overflow-button-attrs="$attrs.overflowButtonAttrs"
    :overflow-class="$attrs.overflowClass"
    @overflow-click="$attrs.onOverflowClick"
  >
    <dt-avatar
      v-for="person in shownPeople"
      :key="person.id"
      :full-name="person.name"
      :seed="person.id"
      :image-src="person.photo"
      :image-alt="person.photo ? person.name : undefined"
      :interactive="$attrs.interactiveAvatars"
    />
  </dt-avatar-stack>
</template>

<script>
import { DtAvatar } from '@/components/Avatar';
import DtAvatarStack from './AvatarStack.vue';

export default {
  name: 'DtAvatarStackDefault',
  components: { DtAvatar, DtAvatarStack },
  inheritAttrs: false,

  computed: {
    shownPeople () {
      return this.$attrs.people.slice(0, this.$attrs.peopleCount);
    },
  },
};
</script>
