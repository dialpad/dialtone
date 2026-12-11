<template>
  <dt-stack
    :dir="$attrs.dir"
    gap="600"
  >
    <dt-stack
      as="section"
      gap="300"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Every slot
      </dt-text>
      <dt-choice-card-group
        v-model="plan"
        legend="Choose a plan"
        :control-position="$attrs.controlPosition"
      >
        <dt-choice-card
          v-for="option in plans"
          :key="option.value"
          :value="option.value"
          :label="option.label"
          :description="option.description"
        >
          <template #start>
            <dt-icon-users size="300" />
          </template>
          <template
            v-if="option.recommended"
            #labelEnd
          >
            <dt-badge text="Recommended" />
          </template>
          <template #blockEnd>
            {{ option.seats }}
          </template>
          <template #end>
            <dt-text
              variant="label-sm"
              strength="semibold"
            >
              {{ option.price }}
            </dt-text>
          </template>
          <template #details>
            <dt-input
              :label="`Seats on ${option.label}`"
              type="number"
              size="200"
              :name="`seats-${option.value}`"
            />
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Control position and a custom control indicator
      </dt-text>
      <dt-stack
        direction="row"
        wrap
        align="start"
        gap="400"
      >
        <dt-box
          v-for="position in positions"
          :key="position"
          inline-size="450"
          max-inline-size="100p"
        >
          <dt-choice-card-group
            v-model="positionValues[position]"
            multiple
            :legend="`controlPosition ${position}`"
            :control-position="position"
          >
            <dt-choice-card
              value="email"
              label="Email"
              description="A summary in your inbox."
            />
            <dt-choice-card
              value="sms"
              label="Text message"
              description="Short alerts on your phone."
            />
            <dt-choice-card
              value="push"
              label="Push notification"
              description="On the desktop and mobile apps."
            >
              <template #end="{ labelId }">
                <dt-button
                  kind="muted"
                  importance="outlined"
                  size="200"
                  :aria-describedby="labelId"
                >
                  Preview
                </dt-button>
              </template>
            </dt-choice-card>
          </dt-choice-card-group>
        </dt-box>
        <dt-box
          inline-size="450"
          max-inline-size="100p"
        >
          <dt-choice-card-group
            v-model="indicatorValue"
            legend="A custom control indicator"
            control-position="end"
          >
            <dt-choice-card
              v-for="option in themes"
              :key="option.value"
              :value="option.value"
              :label="option.label"
              :description="option.description"
            >
              <template #controlIndicator="{ checked }">
                <dt-icon-check-circle-filled
                  v-if="checked"
                  class="d-fc-brand"
                  size="300"
                />
                <dt-icon-circle
                  v-else
                  class="d-fc-muted"
                  size="300"
                />
              </template>
            </dt-choice-card>
          </dt-choice-card-group>
        </dt-box>
      </dt-stack>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Block start and block end
      </dt-text>
      <dt-choice-card-group
        v-model="template"
        legend="Start from a template"
        layout="grid"
        :columns="3"
      >
        <dt-choice-card
          v-for="option in templates"
          :key="option.value"
          :value="option.value"
          :label="option.label"
          :description="option.description"
        >
          <template #blockStart>
            <component
              :is="option.icon"
              size="500"
            />
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
      <dt-choice-card-group
        v-model="tier"
        legend="Choose a support tier"
        layout="horizontal"
      >
        <dt-choice-card
          v-for="option in tiers"
          :key="option.value"
          :value="option.value"
          :label="option.label"
          :description="option.description"
        >
          <template #blockEnd>
            <dt-text-list>
              <dt-text-list-item
                v-for="feature in option.features"
                :key="feature"
              >
                {{ feature }}
              </dt-text-list-item>
            </dt-text-list>
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
    </dt-stack>
  </dt-stack>
</template>

<script>
import {
  DtIconCheckCircleFilled,
  DtIconCircle,
  DtIconLayout,
  DtIconLayoutGrid,
  DtIconFile,
  DtIconUsers,
} from '@dialpad/dialtone-icons/vue';
import { DtBadge } from '@/components/Badge';
import { DtBox } from '@/components/Box';
import { DtButton } from '@/components/Button';
import { DtInput } from '@/components/Input';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtTextList, DtTextListItem } from '@/components/TextList';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardSlots',
  components: {
    DtChoiceCardGroup,
    DtChoiceCard,
    DtBadge,
    DtBox,
    DtButton,
    DtInput,
    DtStack,
    DtText,
    DtTextList,
    DtTextListItem,
    DtIconCheckCircleFilled,
    DtIconCircle,
    DtIconLayout,
    DtIconLayoutGrid,
    DtIconFile,
    DtIconUsers,
  },

  inheritAttrs: false,

  data () {
    return {
      plan: 'team',
      plans: [
        { value: 'starter', label: 'Starter', description: 'For one person getting started.', seats: '1 seat', price: '$8' },
        { value: 'team', label: 'Team', description: 'Shared inboxes and reporting.', seats: 'Up to 20 seats', price: '$12', recommended: true },
        { value: 'business', label: 'Business', description: 'Single sign-on and audit logs.', seats: 'Unlimited seats', price: '$20' },
      ],

      positions: ['start', 'end'],
      positionValues: { start: ['email'], end: ['email'] },
      indicatorValue: 'light',
      themes: [
        { value: 'light', label: 'Light', description: 'Dark text on a light background.' },
        { value: 'dark', label: 'Dark', description: 'Light text on a dark background.' },
        { value: 'system', label: 'System', description: 'Follows your device setting.' },
      ],

      template: 'blank',
      templates: [
        { value: 'blank', label: 'Blank', description: 'Start with an empty page.', icon: 'dt-icon-file' },
        { value: 'columns', label: 'Two columns', description: 'A sidebar and a main area.', icon: 'dt-icon-layout' },
        { value: 'dashboard', label: 'Dashboard', description: 'A grid of summary cards.', icon: 'dt-icon-layout-grid' },
      ],

      tier: 'standard',
      tiers: [
        { value: 'self-serve', label: 'Self-serve', description: 'Guides and the community forum.', features: ['Help centre', 'Community answers'] },
        { value: 'standard', label: 'Standard', description: 'Help during business hours.', features: ['Email support', 'Two business days'] },
        { value: 'priority', label: 'Priority', description: 'Faster help, any day.', features: ['Email and chat', 'Four hours', 'A named contact'] },
      ],
    };
  },
};
</script>
