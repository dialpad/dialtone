<template>
  <dt-stack gap="400">
    <div>
      <p>Hover to spread the group. Nothing inside is focusable, so it spreads on hover only.</p>
      <dt-avatar-group
        :items="people.slice(0, 5)"
        expand-on-hover
        :size="$attrs.size"
        :total="12"
        label="Participants"
      />
    </div>
    <div>
      <p>
        Hover, or tab to the "+N" button, to spread the group. It spreads toward the inline end, past its box,
        and the button stays clickable. With interactive avatars it wouldn't spread: interactive wins.
      </p>
      <dt-avatar-group
        :items="people.slice(0, 5)"
        expand-on-hover
        :size="$attrs.size"
        :total="12"
        label="Participants"
        overflow-interactive
      />
    </div>
  </dt-stack>
</template>

<script>
import { DtStack } from '@/components/Stack';
import DtAvatarGroup from './AvatarGroup.vue';

export default {
  name: 'DtAvatarGroupExpand',
  components: { DtAvatarGroup, DtStack },
  inheritAttrs: false,

  computed: {
    people () {
      return this.$attrs.items;
    },
  },
};
</script>
