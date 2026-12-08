/* eslint-disable max-len */
const PLANS = '<dt-choice-card value="starter" label="Starter" description="For one person getting started." /><dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." /><dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />';

const CHANNELS = '<dt-choice-card value="email" label="Email" description="A summary in your inbox."><template #start><dt-icon-mail size="300" /></template></dt-choice-card><dt-choice-card value="sms" label="Text message" description="Short alerts on your phone."><template #start><dt-icon-message size="300" /></template></dt-choice-card><dt-choice-card value="push" label="Push notification" description="On the desktop and mobile apps."><template #start><dt-icon-bell size="300" /></template></dt-choice-card>';

export default {
  defaults: {
    props: {
      gap: { tokenCategory: 'spacing' },
      // multiple changes the shape of modelValue, so a lone toggle would leave the wrong one: the presets,
      // which set both, switch modes. Locked, not disabled: a disabled member drops out of the bindings.
      multiple: { lockControl: true },
    },
    metadata: {
      // multiple is fixed for a group's life (the v-model changes shape), so switching it remounts the preview.
      previewIdentity: bindings => [Boolean(bindings.multiple)],
    },
  },

  exclusions: [
    {
      when: { layout: v => v !== 'grid' },
      disable: { props: ['columns'] },
    },
  ],

  default: {
    props: {
      legend: { initialValue: 'Choose a plan' },
      modelValue: { initialValue: 'team' },
    },
    slots: {
      default: { initialValue: PLANS },
    },
  },

  multiple: {
    props: {
      legend: { initialValue: 'Notify me by' },
      multiple: { initialValue: true },
      modelValue: { initialValue: ['email'] },
    },
    slots: {
      default: { initialValue: CHANNELS },
    },
  },

  'control at the end, horizontal': {
    props: {
      legend: { initialValue: 'Choose a plan' },
      layout: { initialValue: 'horizontal' },
      controlPosition: { initialValue: 'end' },
      modelValue: { initialValue: 'team' },
    },
    slots: {
      default: { initialValue: '<dt-choice-card value="starter" label="Starter" description="For one person getting started."><template #blockEnd>$8 per user each month</template></dt-choice-card><dt-choice-card value="team" label="Team" description="Shared inboxes and reporting."><template #labelEnd><dt-badge text="Recommended" /></template><template #blockEnd>$12 per user each month</template></dt-choice-card><dt-choice-card value="business" label="Business" description="Single sign-on and audit logs."><template #blockEnd>$20 per user each month</template></dt-choice-card>' },
    },
  },

  'with details': {
    props: {
      legend: { initialValue: 'Where should replies go?' },
      modelValue: { initialValue: 'address' },
    },
    slots: {
      default: { initialValue: '<dt-choice-card value="inbox" label="Shared inbox" description="Everyone on the team sees replies." /><dt-choice-card value="address" label="Another address" description="Forward replies outside the team."><template #details><dt-input label="Email address" type="email" size="200" /></template></dt-choice-card><dt-choice-card value="sender" label="The sender only" description="Replies go back to whoever wrote in." />' },
    },
  },

  joined: {
    props: {
      legend: { initialValue: 'Choose a plan' },
      gap: { initialValue: '0' },
      modelValue: { initialValue: 'team' },
    },
    slots: {
      default: { initialValue: PLANS },
    },
  },

  'joined grid': {
    props: {
      legend: { initialValue: 'Choose a plan' },
      layout: { initialValue: 'grid' },
      columns: { initialValue: 3 },
      gap: { initialValue: '0' },
      modelValue: { initialValue: 'team' },
    },
    slots: {
      default: { initialValue: PLANS },
    },
  },

  'with validation': {
    props: {
      legend: { initialValue: 'Choose a plan' },
      required: { initialValue: true },
      messages: { initialValue: [{ message: 'Choose a plan', type: 'critical' }] },
      modelValue: { initialValue: null },
    },
    slots: {
      default: { initialValue: PLANS },
    },
  },

  'at most two': {
    props: {
      legend: { initialValue: 'Notify me by' },
      multiple: { initialValue: true },
      maxSelected: { initialValue: 2 },
      modelValue: { initialValue: ['email', 'sms'] },
    },
    slots: {
      default: { initialValue: CHANNELS },
    },
  },
};
