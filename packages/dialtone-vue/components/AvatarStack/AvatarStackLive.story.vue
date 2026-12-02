<template>
  <dt-stack gap="400">
    <dt-stack
      direction="row"
      gap="200"
    >
      <dt-button
        size="300"
        :disabled="joined.length === people.length"
        @click="join"
      >
        Join
      </dt-button>
      <dt-button
        size="300"
        importance="outlined"
        :disabled="!joined.length"
        @click="leave"
      >
        Leave
      </dt-button>
      <dt-button
        size="300"
        importance="clear"
        :disabled="joined.length < 2"
        @click="shuffle"
      >
        Shuffle
      </dt-button>
    </dt-stack>
    <dt-avatar-stack
      animate
      :size="$attrs.size"
      :max="$attrs.max"
      :stacking="$attrs.stacking"
      label="Participants"
    >
      <dt-avatar
        v-for="person in joined"
        :key="person.id"
        :full-name="person.name"
        :seed="person.id"
        :image-src="person.photo"
        :image-alt="person.photo ? person.name : undefined"
      />
    </dt-avatar-stack>
  </dt-stack>
</template>

<script>
import { DtAvatar } from '@/components/Avatar';
import { DtButton } from '@/components/Button';
import { DtStack } from '@/components/Stack';
import DtAvatarStack from './AvatarStack.vue';

export default {
  name: 'DtAvatarStackLive',
  components: { DtAvatar, DtAvatarStack, DtButton, DtStack },
  inheritAttrs: false,

  data () {
    return {
      joined: this.$attrs.people.slice(0, 3),
    };
  },

  computed: {
    people () {
      return this.$attrs.people;
    },
  },

  methods: {
    join () {
      const next = this.people.find((person) => !this.joined.includes(person));
      // Join somewhere in the middle, as people do in a live call.
      if (next) this.joined.splice(Math.min(1, this.joined.length), 0, next);
    },

    leave () {
      this.joined.splice(Math.floor(this.joined.length / 2), 1);
    },

    shuffle () {
      this.joined = [...this.joined.slice(1), this.joined[0]];
    },
  },
};
</script>
