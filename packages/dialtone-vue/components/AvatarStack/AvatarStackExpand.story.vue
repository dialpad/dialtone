<template>
  <dt-stack gap="400">
    <div>
      <p>Hover to spread the stack. Nothing inside is focusable, so it spreads on hover only.</p>
      <dt-avatar-stack
        expand-on-hover
        :size="$attrs.size"
        :total="12"
        label="Participants"
      >
        <dt-avatar
          v-for="person in people.slice(0, 5)"
          :key="person.id"
          :full-name="person.name"
          :seed="person.id"
          :image-src="person.photo"
          :image-alt="person.photo ? person.name : undefined"
        />
      </dt-avatar-stack>
    </div>
    <div>
      <p>Hover, or tab to an avatar, to spread the stack. It gets wider while spread.</p>
      <dt-avatar-stack
        expand-on-hover
        :size="400"
        :total="12"
        label="Participants"
        overflow-interactive
      >
        <dt-avatar
          v-for="person in people.slice(0, 5)"
          :key="person.id"
          :full-name="person.name"
          :seed="person.id"
          interactive
        />
      </dt-avatar-stack>
    </div>
  </dt-stack>
</template>

<script>
import { DtAvatar } from '@/components/Avatar';
import { DtStack } from '@/components/Stack';
import DtAvatarStack from './AvatarStack.vue';

export default {
  name: 'DtAvatarStackExpand',
  components: { DtAvatar, DtAvatarStack, DtStack },
  inheritAttrs: false,

  computed: {
    people () {
      return this.$attrs.people;
    },
  },
};
</script>
