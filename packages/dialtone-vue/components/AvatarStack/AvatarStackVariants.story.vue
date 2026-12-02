<template>
  <dt-stack gap="500">
    <section>
      <h2>Sizes</h2>
      <p>Sizes 100 and 150 show "+" only.</p>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="size in sizes"
          :key="size"
          :size="size"
          :total="12"
          :label="`Participants, size ${size}`"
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
      </dt-stack>
    </section>

    <section>
      <h2>Spacing</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="spacing in spacings"
          :key="spacing"
          :spacing="spacing"
          :total="12"
          :label="`Participants, ${spacing} spacing`"
        >
          <dt-avatar
            v-for="person in people.slice(0, 5)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
          />
        </dt-avatar-stack>
      </dt-stack>
    </section>

    <section>
      <h2>Stacking</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="stacking in stackings"
          :key="stacking"
          :stacking="stacking"
          :size="400"
          :total="12"
          :label="`Participants, ${stacking}`"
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
      </dt-stack>
    </section>

    <section>
      <h2>Counts</h2>
      <dt-stack gap="300">
        <!-- Only 3 of 42 people are loaded -->
        <dt-avatar-stack
          :total="42"
          label="Partial list of 42"
        >
          <dt-avatar
            v-for="person in people.slice(0, 3)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
          />
        </dt-avatar-stack>
        <!-- Four children and max 3: the fourth shows instead of "+1" -->
        <dt-avatar-stack label="Four people, no +1">
          <dt-avatar
            v-for="person in people.slice(0, 4)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
          />
        </dt-avatar-stack>
        <dt-avatar-stack
          :total="1253"
          label="Compact count"
        >
          <dt-avatar
            v-for="person in people.slice(0, 3)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
          />
        </dt-avatar-stack>
      </dt-stack>
    </section>

    <section>
      <h2>Interactive</h2>
      <dt-stack gap="300">
        <dt-popover
          :open="isPopoverOpen"
          placement="bottom-start"
          @update:open="isPopoverOpen = $event"
        >
          <template #anchor="{ attrs }">
            <dt-avatar-stack
              :total="people.length"
              label="Participants"
              overflow-interactive
              :overflow-button-attrs="attrs"
              @overflow-click="isPopoverOpen = !isPopoverOpen"
            >
              <dt-avatar
                v-for="person in people.slice(0, 3)"
                :key="person.id"
                :full-name="person.name"
                :seed="person.id"
              />
            </dt-avatar-stack>
          </template>
          <template #content>
            <dt-stack
              as="ul"
              gap="200"
              class="d-p-300"
            >
              <li
                v-for="person in people"
                :key="person.id"
              >
                {{ person.name }}
              </li>
            </dt-stack>
          </template>
        </dt-popover>
        <dt-avatar-stack
          :size="400"
          :total="12"
          label="Participants"
        >
          <dt-avatar
            v-for="person in people.slice(0, 3)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
            interactive
          />
        </dt-avatar-stack>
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
            :total="12"
            label="Participants on dark"
          >
            <dt-avatar
              v-for="person in people.slice(0, 5)"
              :key="person.id"
              :full-name="person.name"
              :seed="person.id"
            />
          </dt-avatar-stack>
        </div>
        <!-- The gap between avatars is transparent, so the gradient shows through it -->
        <div class="d-bgg-to-r d-bgg-from-magenta-400 d-bgg-to-purple-600 d-p-300">
          <dt-avatar-stack
            :size="500"
            :total="12"
            label="Participants on a gradient"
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
      </dt-stack>
    </section>

    <section dir="rtl">
      <h2>RTL</h2>
      <dt-stack gap="300">
        <dt-avatar-stack
          v-for="stacking in stackings"
          :key="stacking"
          :stacking="stacking"
          :size="400"
          :total="12"
          :label="`Participants, ${stacking}, right to left`"
        >
          <dt-avatar
            v-for="person in people.slice(0, 5)"
            :key="person.id"
            :full-name="person.name"
            :seed="person.id"
          />
        </dt-avatar-stack>
      </dt-stack>
    </section>
  </dt-stack>
</template>

<script>
import { DtAvatar } from '@/components/Avatar';
import { DtPopover } from '@/components/Popover';
import { DtStack } from '@/components/Stack';
import DtAvatarStack from './AvatarStack.vue';
import { AVATAR_STACK_SIZES, AVATAR_STACK_SPACING, AVATAR_STACK_STACKING } from './AvatarStackConstants';

export default {
  name: 'DtAvatarStackVariants',
  components: { DtAvatar, DtAvatarStack, DtPopover, DtStack },
  inheritAttrs: false,

  data () {
    return {
      sizes: AVATAR_STACK_SIZES,
      spacings: AVATAR_STACK_SPACING,
      stackings: AVATAR_STACK_STACKING,
      isPopoverOpen: false,
    };
  },

  computed: {
    people () {
      return this.$attrs.people;
    },
  },
};
</script>
