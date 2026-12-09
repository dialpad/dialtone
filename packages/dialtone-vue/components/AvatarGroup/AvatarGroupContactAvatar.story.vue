<template>
  <!-- Forwards everything it doesn't take itself, avatarProps included, to the DtAvatar. -->
  <dt-avatar
    v-bind="$attrs"
    :full-name="contact.displayName"
    :image-src="contact.photoUrl"
    image-alt=""
    :seed="contact.userId"
    :deactivated="contact.deactivated"
  />
</template>

<script>
import { DtAvatar } from '@/components/Avatar';

/**
 * Story-only example of an app's own avatar component: it takes the app's
 * contact record and forwards the group's avatarProps to a DtAvatar.
 */
export default {
  name: 'DtAvatarGroupContactAvatar',
  components: { DtAvatar },
  inheritAttrs: false,

  props: {
    contact: {
      type: Object,
      required: true,
    },
  },
};
</script>
