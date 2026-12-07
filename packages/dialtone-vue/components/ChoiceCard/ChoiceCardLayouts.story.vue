<template>
  <div
    :dir="$attrs.dir"
    class="d-d-flex d-fd-column d-g-600"
  >
    <section
      v-for="layout in layouts"
      :key="layout"
      class="d-d-flex d-fd-column d-g-300"
      :data-qa="`choice-card-layout-${layout}`"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Layout {{ layout }}
      </dt-text>
      <dt-choice-card-group
        v-model="layoutValues[layout]"
        :legend="`How should we reach you? (${layout})`"
        :show-label="false"
        :layout="layout"
        :columns="layout === 'grid' ? 3 : undefined"
      >
        <dt-choice-card
          v-for="channel in channels"
          :key="channel.value"
          :value="channel.value"
          :label="channel.label"
          :description="channel.description"
        />
      </dt-choice-card-group>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-layout-drawer"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Horizontal in a 400px drawer
      </dt-text>
      <div class="choice-card-story-drawer">
        <dt-choice-card-group
          v-model="drawerValue"
          legend="When nobody answers"
          layout="horizontal"
        >
          <dt-choice-card
            value="voicemail"
            label="Voicemail"
            description="Callers leave a message."
          />
          <dt-choice-card
            value="forward"
            label="Forward"
            description="Send the call to another number."
          />
          <dt-choice-card
            value="end"
            label="End the call"
            description="Callers hear a short message first."
          />
        </dt-choice-card-group>
      </div>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-layout-joined"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Joined (gap 0)
      </dt-text>
      <dt-choice-card-group
        v-for="count in joinedCounts"
        :key="count"
        v-model="joinedValues[count]"
        :legend="`Joined, ${count} cards`"
        :show-label="false"
        gap="0"
        :layout="count > 4 ? 'grid' : 'vertical'"
        :columns="count > 4 ? 5 : undefined"
      >
        <dt-choice-card
          v-for="index in count"
          :key="index"
          :value="`option-${index}`"
          :label="`Option ${index}`"
        />
      </dt-choice-card-group>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-layout-customizing"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Customizing with utility classes and props
      </dt-text>
      <dt-choice-card-group
        v-model="customValue"
        legend="Radius, padding and gap"
        layout="horizontal"
        gap="300"
        item-min-inline-size="300"
      >
        <dt-choice-card
          value="default"
          label="Default"
          description="The card's own radius and padding."
        />
        <dt-choice-card
          value="square"
          label="Square corners"
          description="d-bar-0 on the card."
          class="d-bar-0"
        />
        <dt-choice-card
          value="roomy"
          label="More padding"
          description="d-p-300 on the card."
          class="d-p-300"
        />
      </dt-choice-card-group>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-layout-icon-row"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        A row of cards with start icons
      </dt-text>
      <dt-text tone="secondary">
        The row reserves room for the icons, so titles keep their width and the row stacks before a word would split.
      </dt-text>
      <div
        class="choice-card-story-icon-row"
        :style="{ inlineSize: $attrs.rowWidth }"
      >
        <dt-choice-card-group
          v-model="iconRowValue"
          legend="Notify me by"
          layout="horizontal"
          control-position="end"
        >
          <dt-choice-card
            v-for="channel in channels"
            :key="channel.value"
            :value="channel.value"
            :label="channel.label"
          >
            <template #start>
              <component
                :is="channel.icon"
                size="400"
              />
            </template>
          </dt-choice-card>
        </dt-choice-card-group>
      </div>
    </section>
  </div>
</template>

<script>
import { DtIconBell, DtIconMail, DtIconMessage, DtIconPhone } from '@dialpad/dialtone-icons/vue';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';
import { CHOICE_CARD_LAYOUTS } from './ChoiceCardConstants';

export default {
  name: 'DtChoiceCardLayouts',
  components: {
    DtChoiceCardGroup,
    DtChoiceCard,
    DtText,
    DtIconBell,
    DtIconMail,
    DtIconMessage,
    DtIconPhone,
  },

  inheritAttrs: false,

  data () {
    return {
      layouts: CHOICE_CARD_LAYOUTS,
      layoutValues: { vertical: 'email', horizontal: 'email', grid: 'email' },
      channels: [
        { value: 'email', label: 'Email', description: 'A summary in your inbox.', icon: 'dt-icon-mail' },
        { value: 'sms', label: 'Text message', description: 'Short alerts on your phone.', icon: 'dt-icon-message' },
        { value: 'call', label: 'Phone call', description: 'An automated call.', icon: 'dt-icon-phone' },
        { value: 'push', label: 'Push notification', description: 'On the desktop and mobile apps.', icon: 'dt-icon-bell' },
      ],

      drawerValue: 'voicemail',
      joinedCounts: [4, 12],
      joinedValues: { 4: 'option-2', 12: 'option-7' },
      customValue: 'default',
      iconRowValue: 'email',
    };
  },
};
</script>

<style>
.choice-card-story-drawer {
  max-inline-size: 40rem;
}
</style>
