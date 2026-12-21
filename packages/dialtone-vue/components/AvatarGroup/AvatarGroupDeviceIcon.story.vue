<template>
  <dt-stack gap="300">
    <p>
      The #avatar slot shows a device as an icon avatar. The group still names it,
      by its item's name, as it does people.
    </p>
    <dt-avatar-group
      :items="participants"
      :size="$attrs.size"
      label="On the call"
    >
      <template #avatar="{ item, avatarProps }">
        <dt-avatar
          v-if="item.device"
          v-bind="avatarProps"
        >
          <template #icon>
            <dt-icon-deskphone />
          </template>
        </dt-avatar>
        <dt-avatar
          v-else
          v-bind="avatarProps"
          :full-name="item.name"
          :seed="item.seed"
          :image-src="item.imageSrc"
          image-alt=""
        />
      </template>
    </dt-avatar-group>
  </dt-stack>
</template>

<script>
import { DtIconDeskphone } from '@dialpad/dialtone-icons/vue';
import { DtAvatar } from '@/components/Avatar';
import { DtStack } from '@/components/Stack';
import DtAvatarGroup from './AvatarGroup.vue';

export default {
  name: 'DtAvatarGroupDeviceIcon',
  components: { DtAvatar, DtAvatarGroup, DtIconDeskphone, DtStack },
  inheritAttrs: false,

  computed: {
    participants () {
      return [
        this.$attrs.items[0],
        { id: 'room-1', name: 'Conference room phone', device: true },
        this.$attrs.items[1],
      ];
    },
  },
};
</script>
