<template>
  <dt-stack gap="400">
    <div
      v-for="active in [false, true]"
      :key="active"
    >
      <h2>{{ active ? 'Active' : 'Resting' }}</h2>
      <dt-stack
        direction="row"
        gap="200"
        align="center"
      >
        <dt-avatar
          v-for="size in avatarSizes"
          :key="`glyph-${active}-${size}`"
          :glyph="$attrs.glyph"
          :glyph-active="active"
          :seed="$attrs.seed"
          :family="$attrs.family"
          :variant="$attrs.variant"
          :size="size"
          aria-label="Sarah, AI agent"
        />
      </dt-stack>
    </div>
    <div>
      <h2>Controlled</h2>
      <p>Use the glyphActive control: the glyph finishes its loop, then rests.</p>
      <dt-avatar
        :glyph="$attrs.glyph"
        :glyph-active="$attrs.glyphActive"
        :seed="$attrs.seed"
        :family="$attrs.family"
        :variant="$attrs.variant"
        size="500"
        aria-label="Sarah, AI agent"
      />
    </div>
    <div>
      <h2>Next to people</h2>
      <dt-stack
        direction="row"
        gap="200"
        align="center"
      >
        <dt-avatar
          full-name="Jaqueline Nackos"
          seed="person-1"
        />
        <dt-avatar
          :glyph="$attrs.glyph"
          :seed="$attrs.seed"
          :family="$attrs.family"
          :variant="$attrs.variant"
          aria-label="Sarah, AI agent"
        />
        <dt-avatar
          full-name="Sam Ortiz"
          seed="person-2"
        />
      </dt-stack>
    </div>
  </dt-stack>
</template>

<script>
import DtAvatar from './Avatar.vue';
import { DtStack } from '@/components/Stack';

export default {
  name: 'DtAvatarGlyphStory',
  components: { DtAvatar, DtStack },
  data () {
    return {
      avatarSizes: [100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900],
    };
  },
};
</script>
