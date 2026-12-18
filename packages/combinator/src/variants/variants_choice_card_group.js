/* eslint-disable max-len */
const PLANS = '<dt-choice-card value="starter" label="Starter" description="For one person getting started." /><dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." /><dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />';

const CHANNELS = '<dt-choice-card value="email" label="Email" description="A summary in your inbox."><template #start><dt-icon-mail size="300" /></template></dt-choice-card><dt-choice-card value="sms" label="Text message" description="Short alerts on your phone."><template #start><dt-icon-message size="300" /></template></dt-choice-card><dt-choice-card value="push" label="Push notification" description="On the desktop and mobile apps."><template #start><dt-icon-bell size="300" /></template></dt-choice-card>';

// A tinted icon box in start and a round indicator that fills with the brand color and shows a check when selected.
const task = (value, label, description, icon) => `<dt-choice-card value="${value}" label="${label}" description="${description}"><template #start><dt-box inline-size="75" block-size="75" padding="175" border-radius="300" surface="moderate-opaque"><dt-stack><dt-icon-${icon} class="d-fc-secondary" size="400" /></dt-stack></dt-box></template><template #controlIndicator="{ checked }"><dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" /><dt-icon-circle v-else class="d-fc-muted" size="300" /></template></dt-choice-card>`;

const AGENT_TASKS = [
  task('questions', 'Answer questions', 'Answers customers\' questions about your business using your website and other sources.', 'help-circle'),
  task('appointments', 'Book appointments', 'Checks availability and schedules appointments directly on your team\'s calendars.', 'calendar-plus'),
  task('details', 'Capture caller details', 'Captures who is calling, why, and key details from the conversation.', 'user-plus'),
  task('transfers', 'Transfer calls', 'Understands why customers are calling and connects them to the right person or team.', 'transfer'),
].join('');

const ANSWER_LINES = '<dt-choice-card value="main" label="Main line" description="The number most callers dial."><template #labelEnd><dt-badge text="Recommended" /></template><template #details><dt-stack gap="300"><dt-box max-inline-size="550"><dt-stack wrap direction="row" gap="200" align="center" justify="space-between"><dt-stack direction="row" gap="100" align="center"><dt-icon-building size="300" /><dt-text>Singapore main line</dt-text></dt-stack><dt-text class="d-ws-nowrap" tone="tertiary">+65 6555 0100</dt-text></dt-stack></dt-box><dt-radio-group model-value="voicemail" name="open-hours" legend="During open hours"><dt-radio label-size="200" value="every">Answer every call</dt-radio><dt-radio label-size="200" value="fallback">Answer when no agent is available</dt-radio><dt-radio label-size="200" value="voicemail">Keep voicemail (current setting)</dt-radio></dt-radio-group><dt-radio-group model-value="voicemail" name="closed-hours" legend="During closed hours"><dt-radio label-size="200" value="every">Answer every call</dt-radio><dt-radio label-size="200" value="voicemail">Keep voicemail (current setting)</dt-radio></dt-radio-group></dt-stack></template></dt-choice-card><dt-choice-card value="department" label="Another department or contact center" description="Pick from your numbers."><template #details><dt-stack gap="300"><dt-box max-inline-size="550"><dt-select-menu model-value="sales" name="department-line" label="Department or contact center" :options="[{ value: `sales`, label: `Sales +65 6555 0142` }, { value: `support`, label: `Support contact center +65 6555 0199` }, { value: `billing`, label: `Billing +65 6555 0177` }]" /></dt-box><dt-radio-group model-value="fallback" name="department-hours" legend="When it answers"><dt-radio label-size="200" value="every">Answer every call</dt-radio><dt-radio label-size="200" value="fallback">Answer when no agent is available</dt-radio></dt-radio-group></dt-stack></template></dt-choice-card><dt-choice-card value="later" label="Skip for now" description="Create it without assigning a line." />';

export default {
  defaults: {
    props: {
      gap: { tokenCategory: 'spacing' },
      // A multiple preset's initial array isn't a valid default for the single-mode text editor.
      modelValue: { controlDefaultValue: '' },
    },
    metadata: {
      // Convert the live selection before the new group mounts and the code sample updates.
      onControlEdit (props, previous) {
        const { multiple, modelValue } = props;
        if (multiple === previous.multiple) return;
        if (multiple && !Array.isArray(modelValue)) {
          props.modelValue = modelValue == null ? [] : [modelValue];
        } else if (!multiple && Array.isArray(modelValue)) {
          props.modelValue = modelValue[0] ?? null;
        }
      },
      // multiple is fixed for a group's life (the v-model changes shape), so switching it remounts the preview.
      retainSlotsOnRemount: true,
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
      default: { initialValue: '<dt-choice-card value="inbox" label="Shared inbox" description="Everyone on the team sees replies." /><dt-choice-card value="address" label="Another address" description="Forward replies outside the team."><template #details><dt-box max-inline-size="550"><dt-input label="Email address" type="email" size="200" /></dt-box></template></dt-choice-card><dt-choice-card value="sender" label="The sender only" description="Replies go back to whoever wrote in." />' },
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

  'custom slots': {
    props: {
      legend: { initialValue: 'What should the agent do?' },
      multiple: { initialValue: true },
      layout: { initialValue: 'grid' },
      columns: { initialValue: 2 },
      controlPosition: { initialValue: 'end' },
      modelValue: { initialValue: ['appointments', 'details'] },
    },
    slots: {
      default: { initialValue: AGENT_TASKS },
    },
  },

  'nested choices': {
    props: {
      legend: { initialValue: 'Where it answers' },
      gap: { initialValue: '0' },
      modelValue: { initialValue: 'main' },
    },
    slots: {
      default: { initialValue: ANSWER_LINES },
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
