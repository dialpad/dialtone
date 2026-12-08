<template>
  <dt-stack gap="500">
    <section>
      <h2>Sizes</h2>
      <p>The tile widens when its count is wider than an avatar.</p>
      <dt-stack gap="300">
        <dt-avatar-stack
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
      <h2>Spacing</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="spacing in spacings"
          :key="spacing"
          :items="peopleWithoutPhotos.slice(0, 5)"
          :spacing="spacing"
          :total="12"
          :label="`Participants, ${spacing} spacing`"
        />
      </dt-stack>
    </section>

    <section>
      <h2>Stacking</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="stacking in stackings"
          :key="stacking"
          :items="people.slice(0, 5)"
          :stacking="stacking"
          :size="400"
          :total="12"
          :label="`Participants, ${stacking}`"
        />
        <!-- first-in-front: the tile is in front of the last avatar, so a wide count keeps the tile's size -->
        <dt-avatar-stack
          v-for="spacing in spacings"
          :key="`first-in-front-${spacing}`"
          :items="peopleWithoutPhotos.slice(0, 3)"
          stacking="first-in-front"
          :spacing="spacing"
          :size="400"
          :total="1203"
          :label="`Participants, first-in-front, ${spacing} spacing, wide count`"
        />
      </dt-stack>
    </section>

    <section>
      <h2>Counts</h2>
      <dt-stack gap="300">
        <!-- Only 3 of 42 people are loaded -->
        <dt-avatar-stack
          :items="peopleWithoutPhotos.slice(0, 3)"
          :total="42"
          label="Partial list of 42"
        />
        <!-- Four items and max 3: the fourth shows instead of "+1" -->
        <dt-avatar-stack
          :items="peopleWithoutPhotos.slice(0, 4)"
          label="Four people, no +1"
        />
        <dt-avatar-stack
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
            <dt-avatar-stack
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
              gap="200"
              class="d-p-300"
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
        <dt-avatar-stack
          :items="peopleWithoutPhotos.slice(0, 3)"
          :size="400"
          :total="12"
          label="Participants"
          interactive
          @avatar-click="clicked = $event.name"
        />
        <p>Last clicked: {{ clicked || 'nobody yet' }}</p>
      </dt-stack>
    </section>

    <section>
      <h2>Backgrounds</h2>
      <dt-stack gap="300">
        <div
          data-dt-mode="dark"
          class="d-bgc-primary d-p-300"
        >
          <dt-avatar-stack
            :items="peopleWithoutPhotos.slice(0, 5)"
            :total="12"
            label="Participants on dark"
          />
        </div>
        <!-- The gap between avatars is transparent, so the gradient shows through it -->
        <div class="d-bgg-to-r d-bgg-from-magenta-400 d-bgg-to-purple-600 d-p-300">
          <dt-avatar-stack
            :items="people.slice(0, 5)"
            :size="500"
            :total="12"
            label="Participants on a gradient"
          />
        </div>
      </dt-stack>
    </section>

    <section dir="rtl">
      <h2>RTL</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="stacking in stackings"
          :key="stacking"
          :items="peopleWithoutPhotos.slice(0, 5)"
          :stacking="stacking"
          :size="400"
          :total="12"
          :label="`Participants, ${stacking}, right to left`"
        />
        <dt-avatar-stack
          v-for="spacing in spacings"
          :key="`first-in-front-${spacing}`"
          :items="peopleWithoutPhotos.slice(0, 3)"
          stacking="first-in-front"
          :spacing="spacing"
          :size="400"
          :total="1203"
          :label="`Participants, first-in-front, ${spacing} spacing, wide count, right to left`"
        />
      </dt-stack>
    </section>
  </dt-stack>
</template>

<script>
import { DtPopover } from '@/components/Popover';
import { DtStack } from '@/components/Stack';
import DtAvatarStack from './AvatarStack.vue';
import { AVATAR_STACK_SIZES, AVATAR_STACK_SPACING, AVATAR_STACK_STACKING } from './AvatarStackConstants';

export default {
  name: 'DtAvatarStackVariants',
  components: { DtAvatarStack, DtPopover, DtStack },
  inheritAttrs: false,

  data () {
    return {
      sizes: AVATAR_STACK_SIZES,
      spacings: AVATAR_STACK_SPACING,
      stackings: AVATAR_STACK_STACKING,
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
    openHiddenPeople (event, hiddenItems) {
      this.hiddenPeople = hiddenItems;
      this.isPopoverOpen = !this.isPopoverOpen;
    },
  },
};
</script>
