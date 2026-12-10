<template>
  <dt-stack gap="300">
    <p>
      The #avatar slot renders each contact with the app's own avatar component,
      which forwards avatarProps to its DtAvatar. The last contact is deactivated.
    </p>
    <dt-avatar-group
      :items="contacts"
      :item-key="contactKey"
      :item-name="contactName"
      :size="$attrs.size"
      :interactive="$attrs.interactive"
      :max="4"
      :total="9"
      label="Members"
      @avatar-click="$attrs.onAvatarClick"
    >
      <template #avatar="{ item, avatarProps }">
        <contact-avatar
          :contact="item"
          v-bind="avatarProps"
        />
      </template>
    </dt-avatar-group>
  </dt-stack>
</template>

<script>
import { DtStack } from '@/components/Stack';
import DtAvatarGroup from './AvatarGroup.vue';
import ContactAvatar from './AvatarGroupContactAvatar.story.vue';

export default {
  name: 'DtAvatarGroupCustomAvatar',
  components: { ContactAvatar, DtAvatarGroup, DtStack },
  inheritAttrs: false,

  computed: {
    // The app's contact records, in their own shape rather than the group's.
    contacts () {
      return this.$attrs.items.slice(0, 4).map((person, index) => ({
        userId: person.id,
        displayName: person.name,
        photoUrl: person.imageSrc,
        deactivated: index === 3,
      }));
    },
  },

  methods: {
    contactKey (contact) {
      return contact.userId;
    },

    contactName (contact) {
      return contact.displayName;
    },
  },
};
</script>
