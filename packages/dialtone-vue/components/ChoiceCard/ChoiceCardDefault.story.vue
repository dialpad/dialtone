<template>
  <dt-stack
    :dir="$attrs.dir"
    gap="400"
  >
    <dt-choice-card-group
      :key="$attrs.multiple ? 'multiple' : 'single'"
      v-model="selection"
      :multiple="$attrs.multiple"
      :name="$attrs.name"
      :legend="$attrs.legend"
      :show-label="$attrs.showLabel"
      :description="$attrs.description"
      :control-position="$attrs.controlPosition"
      :layout="$attrs.layout"
      :columns="$attrs.layout === 'grid' ? $attrs.columns : undefined"
      :gap="$attrs.gap"
      :item-min-inline-size="$attrs.itemMinInlineSize"
      :disabled="$attrs.disabled"
      :required="$attrs.required"
      :max-selected="$attrs.maxSelected"
      :messages="$attrs.messages"
      :show-messages="$attrs.showMessages"
      :legend-class="$attrs.legendClass"
      :description-class="$attrs.descriptionClass"
      :items-class="$attrs.itemsClass"
      :messages-class="$attrs.messagesClass"
    >
      <dt-choice-card
        v-for="(channel, index) in channels"
        :key="channel.value"
        :value="channel.value"
        :label="channel.label"
        :description="channel.description"
        :disabled="index === $attrs.disabledIndex"
      >
        <template
          v-if="$attrs.showStart"
          #start
        >
          <component
            :is="channel.icon"
            size="300"
          />
        </template>
        <template
          v-if="$attrs.showLabelEnd && index === 0"
          #labelEnd
        >
          <dt-badge text="Recommended" />
        </template>
        <template
          v-if="$attrs.showBlockEnd"
          #blockEnd
        >
          {{ channel.note }}
        </template>
        <template
          v-if="$attrs.showEnd"
          #end
        >
          <dt-text
            variant="label-sm"
            strength="semibold"
          >
            {{ channel.price }}
          </dt-text>
        </template>
        <template
          v-if="$attrs.showDetails"
          #details
        >
          <dt-input
            :label="`Notes for ${channel.label}`"
            size="200"
            :name="`notes-${channel.value}`"
          />
        </template>
      </dt-choice-card>
    </dt-choice-card-group>
    <dt-text
      variant="code-xs"
      tone="secondary"
    >
      v-model: {{ JSON.stringify(selection) }}
    </dt-text>
  </dt-stack>
</template>

<script>
import { DtIconBell, DtIconMail, DtIconMessage, DtIconPhone } from '@dialpad/dialtone-icons/vue';
import { DtBadge } from '@/components/Badge';
import { DtInput } from '@/components/Input';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardDefault',
  components: {
    DtChoiceCardGroup,
    DtChoiceCard,
    DtBadge,
    DtInput,
    DtStack,
    DtText,
    DtIconBell,
    DtIconMail,
    DtIconMessage,
    DtIconPhone,
  },

  inheritAttrs: false,

  data () {
    return {
      selection: this.$attrs.multiple ? [] : null,
      channels: [
        { value: 'email', label: 'Email', description: 'A summary in your inbox.', note: 'Daily digest', price: '$0', icon: 'dt-icon-mail' },
        { value: 'sms', label: 'Text message', description: 'Short alerts on your phone.', note: 'Carrier rates apply', price: '$4', icon: 'dt-icon-message' },
        { value: 'call', label: 'Phone call', description: 'An automated call for urgent events.', note: 'Urgent events only', price: '$9', icon: 'dt-icon-phone' },
        { value: 'push', label: 'Push notification', description: 'On the desktop and mobile apps.', note: 'Instant', price: '$0', icon: 'dt-icon-bell' },
      ],
    };
  },

  watch: {
    // multiple is fixed for a group's life, so the template remounts the group with a new key.
    '$attrs.multiple' (multiple) {
      this.selection = multiple ? [] : null;
    },
  },
};
</script>
