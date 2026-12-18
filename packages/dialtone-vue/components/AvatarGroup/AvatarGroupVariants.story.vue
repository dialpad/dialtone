<template>
  <dt-stack gap="500">
    <section>
      <h2>Sizes</h2>
      <p>
        The tile widens when its count is wider than the room a regular avatar leaves for its initials.
      </p>
      <dt-stack gap="300">
        <dt-avatar-group
          v-for="size in sizes"
          :key="size"
          :items="people.slice(0, 5)"
          :size="size"
          :total="12"
          :label="`Participants, size ${size}`"
        />
      </dt-stack>
    </section>

    <section>
      <h2>Overlap</h2>
      <p>
        With none, the avatars sit side by side with a 4px gap.
        Hover an avatar in the other two to raise it in front of its neighbors.
      </p>
      <dt-stack gap="300">
        <dt-avatar-group
          v-for="overlap in overlaps"
          :key="overlap"
          :items="peopleWithoutPhotos.slice(0, 5)"
          :overlap="overlap"
          :total="12"
          :label="`Participants, ${overlap} overlap`"
        />
      </dt-stack>
    </section>

    <section>
      <h2>Counts</h2>
      <dt-stack gap="300">
        <!-- Only 3 of 42 people are loaded -->
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 3)"
          :total="42"
          label="Partial list of 42"
        />
        <!-- Four items and max 3: the fourth shows instead of "+1" -->
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 4)"
          label="Four people, no +1"
        />
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 3)"
          :total="1253"
          label="Compact count"
        />
      </dt-stack>
    </section>

    <section>
      <h2>Interactive</h2>
      <dt-stack gap="300">
        <!-- The popover lists the people the "+N" button stands for. -->
        <dt-popover
          :open="isPopoverOpen"
          placement="bottom-start"
          @update:open="isPopoverOpen = $event"
        >
          <template #anchor="{ attrs }">
            <dt-avatar-group
              :items="peopleWithoutPhotos"
              label="Participants"
              overflow-interactive
              :overflow-button-attrs="attrs"
              @overflow-click="openHiddenPeople"
            />
          </template>
          <template #content>
            <dt-stack
              as="ul"
              gap="100"
            >
              <li
                v-for="person in hiddenPeople"
                :key="person.id"
              >
                {{ person.name }}
              </li>
            </dt-stack>
          </template>
        </dt-popover>
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 3)"
          :size="400"
          :total="12"
          label="Participants"
          interactive
          @avatar-click="clicked = $event.name"
        />
        <!-- Without overlap nothing is covered, so a hovered or focused avatar isn't raised. -->
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 3)"
          :size="300"
          :total="12"
          label="Participants, no overlap"
          overlap="none"
          interactive
          overflow-interactive
          @avatar-click="clicked = $event.name"
        />
        <p>Last clicked: {{ clicked || 'nobody yet' }}</p>
      </dt-stack>
    </section>

    <section>
      <h2>Backgrounds</h2>
      <dt-stack gap="300">
        <dt-box
          data-dt-mode="dark"
          class="d-bgc-primary"
          padding="300"
        >
          <dt-avatar-group
            :items="peopleWithoutPhotos.slice(0, 5)"
            :total="12"
            label="Participants on dark"
          />
        </dt-box>
        <!-- The gap between avatars is transparent, so the gradient shows through it -->
        <dt-box
          class="d-bgg-to-r d-bgg-from-magenta-400 d-bgg-to-purple-600"
          padding="300"
        >
          <dt-avatar-group
            :items="people.slice(0, 5)"
            :size="500"
            :total="12"
            label="Participants on a gradient"
          />
        </dt-box>
      </dt-stack>
    </section>

    <section dir="rtl">
      <h2>RTL</h2>
      <dt-stack gap="300">
        <dt-avatar-group
          :items="peopleWithoutPhotos.slice(0, 5)"
          :size="400"
          :total="12"
          label="Participants, right to left"
        />
        <dt-avatar-group
          v-for="overlap in overlaps"
          :key="overlap"
          :items="peopleWithoutPhotos.slice(0, 3)"
          :overlap="overlap"
          :size="400"
          :total="1203"
          :label="`Participants, ${overlap} overlap, wide count, right to left`"
        />
      </dt-stack>
    </section>
  </dt-stack>
</template>

<script>
import { DtBox } from '@/components/Box';
import { DtPopover } from '@/components/Popover';
import { DtStack } from '@/components/Stack';
import DtAvatarGroup from './AvatarGroup.vue';
import { AVATAR_GROUP_OVERLAP, AVATAR_GROUP_SIZES } from './AvatarGroupConstants';

export default {
  name: 'DtAvatarGroupVariants',
  components: { DtAvatarGroup, DtBox, DtPopover, DtStack },
  inheritAttrs: false,

  data () {
    return {
      sizes: AVATAR_GROUP_SIZES,
      overlaps: AVATAR_GROUP_OVERLAP,
      isPopoverOpen: false,
      hiddenPeople: [],
      clicked: '',
    };
  },

  computed: {
    people () {
      return this.$attrs.items;
    },

    // The same people with initials only, where photos don't matter.
    peopleWithoutPhotos () {
      return this.people.map((person) => ({ ...person, imageSrc: undefined }));
    },
  },

  methods: {
    openHiddenPeople (hiddenItems) {
      this.hiddenPeople = hiddenItems;
      this.isPopoverOpen = !this.isPopoverOpen;
    },
  },
};
</script>
