import { useState, type ComponentType } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { VALIDATION_MESSAGE_TYPES } from '../../common/constants';
import type { ValidationMessage } from '../../common/utils';
import {
  DtIconBell,
  DtIconCheckCircleFilled,
  DtIconCircle,
  DtIconFile,
  DtIconLayout,
  DtIconLayoutGrid,
  DtIconMail,
  DtIconMessage,
  DtIconPhone,
  DtIconUsers,
  type DtIconProps,
} from '../../icons';
import { DtBadge } from '../Badge';
import { DtBox } from '../Box';
import { DtButton } from '../Button';
import { DtInput } from '../Input';
import { DtLink } from '../Link';
import { DtRadio } from '../Radio';
import { DtRadioGroup } from '../RadioGroup';
import { DtSelectMenu, type SelectMenuOption } from '../SelectMenu';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtTextList, DtTextListItem } from '../TextList';
import { DtChoiceCard } from './ChoiceCard';
import { DtChoiceCardGroup, type DtChoiceCardGroupProps, type DtChoiceCardGroupValue } from './ChoiceCardGroup';
import {
  CHOICE_CARD_CONTROL_POSITIONS,
  CHOICE_CARD_DEFAULT_GAP,
  CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  CHOICE_CARD_GAPS,
  CHOICE_CARD_ITEM_MIN_INLINE_SIZES,
  CHOICE_CARD_LAYOUTS,
  type ChoiceCardControlPosition,
} from './ChoiceCardConstants';

// Vue's slot toggles (`show*`), the example-only args and `dir` are story args. Vue's `$attrs` become the args.
type ChoiceCardStoryArgs = Omit<DtChoiceCardGroupProps, 'children' | 'dir'> & {
  showStart?: boolean;
  showLabelEnd?: boolean;
  showBlockEnd?: boolean;
  showEnd?: boolean;
  showDetails?: boolean;
  disabledIndex?: number;
  dir?: 'ltr' | 'rtl';
  rowWidth?: string;
};

// Default Prop Values
export const argsData = {
  multiple: false,
  name: undefined,
  legend: 'Notify me by',
  showLabel: true,
  description: '',
  controlPosition: 'start',
  layout: 'vertical',
  columns: 2,
  gap: CHOICE_CARD_DEFAULT_GAP,
  itemMinInlineSize: CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  disabled: false,
  required: false,
  maxSelected: undefined,
  messages: [],
  showMessages: true,
  disabledIndex: -1,
  showStart: false,
  showLabelEnd: false,
  showBlockEnd: false,
  showEnd: false,
  showDetails: false,
  dir: 'ltr',
} satisfies Partial<ChoiceCardStoryArgs>;

// Controls
export const argTypesData = {
  // Props
  multiple: { control: 'boolean', table: { category: 'props', type: { summary: 'boolean' } } },
  name: { control: 'text', table: { category: 'props', type: { summary: 'string' } } },
  legend: { control: 'text', table: { category: 'props', type: { summary: 'string' } } },
  showLabel: { control: 'boolean', table: { category: 'props', type: { summary: 'boolean' } } },
  description: { control: 'text', table: { category: 'props', type: { summary: 'string' } } },
  controlPosition: {
    control: 'select',
    options: [...CHOICE_CARD_CONTROL_POSITIONS],
    table: { category: 'props', type: { summary: 'string' } },
  },
  layout: {
    control: 'select',
    options: [...CHOICE_CARD_LAYOUTS],
    table: { category: 'props', type: { summary: 'string' } },
  },
  columns: { control: { type: 'number', min: 1, max: 6 }, table: { category: 'props', type: { summary: 'number' } } },
  gap: {
    control: 'select',
    options: [...CHOICE_CARD_GAPS],
    table: { category: 'props', type: { summary: 'string' } },
  },
  itemMinInlineSize: {
    control: 'select',
    options: [...CHOICE_CARD_ITEM_MIN_INLINE_SIZES],
    table: { category: 'props', type: { summary: 'string' } },
  },
  disabled: { control: 'boolean', table: { category: 'props', type: { summary: 'boolean' } } },
  required: { control: 'boolean', table: { category: 'props', type: { summary: 'boolean' } } },
  maxSelected: { control: { type: 'number', min: 1 }, table: { category: 'props', type: { summary: 'number' } } },
  messages: { control: 'object', table: { category: 'props', type: { summary: 'array' } } },
  showMessages: { control: 'boolean', table: { category: 'props', type: { summary: 'boolean' } } },
  legendClass: { control: 'text', table: { category: 'props', type: { summary: 'string | array | object' } } },
  descriptionClass: { control: 'text', table: { category: 'props', type: { summary: 'string | array | object' } } },
  itemsClass: { control: 'text', table: { category: 'props', type: { summary: 'string | array | object' } } },
  messagesClass: { control: 'text', table: { category: 'props', type: { summary: 'string | array | object' } } },

  // Slots: each toggles that slot on the example cards
  showStart: { control: 'boolean', table: { category: 'slots', type: { summary: 'start' } } },
  showLabelEnd: { control: 'boolean', table: { category: 'slots', type: { summary: 'labelEnd (first card)' } } },
  showBlockEnd: { control: 'boolean', table: { category: 'slots', type: { summary: 'blockEnd' } } },
  showEnd: { control: 'boolean', table: { category: 'slots', type: { summary: 'end' } } },
  showDetails: { control: 'boolean', table: { category: 'slots', type: { summary: 'details' } } },

  // Action Event Handlers
  // Vue's `update:modelValue`.
  onValueChange: { table: { disable: true } },
  onBeforeChange: { table: { disable: true } },

  // Example only
  disabledIndex: {
    control: { type: 'number', min: -1, max: 3 },
    table: { category: 'example', type: { summary: 'which DtChoiceCard is disabled (-1: none)' } },
  },
  dir: {
    control: 'select',
    options: ['ltr', 'rtl'],
    table: { category: 'example', type: { summary: 'text direction of the example' } },
  },
} satisfies Meta<ChoiceCardStoryArgs>['argTypes'];

// Story Collection
const meta = {
  title: 'Components/Choice Card',
  component: DtChoiceCardGroup,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
} satisfies Meta<ChoiceCardStoryArgs>;

export default meta;
type Story = StoryObj<ChoiceCardStoryArgs>;

type IconComponent = ComponentType<DtIconProps>;

// What Vue keeps in `data()` as v-models: one selection per group, by key, read through `bind`.
function useSelections (initial: Record<string, DtChoiceCardGroupValue>) {
  const [values, setValues] = useState(initial);
  return (key: string) => ({
    value: values[key],
    onValueChange: (value: DtChoiceCardGroupValue) => setValues(previous => ({ ...previous, [key]: value })),
  });
}

// DtInput reports a string, or an array of strings for a multiple file input.
const asString = (value: string | string[]) => (Array.isArray(value) ? value.join(',') : value);

// ChoiceCardDefault.story.vue
const DEFAULT_CHANNELS: {
  value: string;
  label: string;
  description: string;
  note: string;
  price: string;
  icon: IconComponent;
}[] = [
  { value: 'email', label: 'Email', description: 'A summary in your inbox.', note: 'Daily digest', price: '$0', icon: DtIconMail },
  { value: 'sms', label: 'Text message', description: 'Short alerts on your phone.', note: 'Carrier rates apply', price: '$4', icon: DtIconMessage },
  { value: 'call', label: 'Phone call', description: 'An automated call for urgent events.', note: 'Urgent events only', price: '$9', icon: DtIconPhone },
  { value: 'push', label: 'Push notification', description: 'On the desktop and mobile apps.', note: 'Instant', price: '$0', icon: DtIconBell },
];

// multiple is fixed for a group's life, so the story remounts with a new key when it changes.
function ChoiceCardDefault (args: ChoiceCardStoryArgs) {
  const [selection, setSelection] = useState<DtChoiceCardGroupValue>(args.multiple ? [] : null);

  return (
    <DtStack
      dir={args.dir}
      gap="400"
    >
      <DtChoiceCardGroup
        value={selection}
        multiple={args.multiple}
        name={args.name}
        legend={args.legend}
        showLabel={args.showLabel}
        description={args.description}
        controlPosition={args.controlPosition}
        layout={args.layout}
        columns={args.layout === 'grid' ? args.columns : undefined}
        gap={args.gap}
        itemMinInlineSize={args.itemMinInlineSize}
        disabled={args.disabled}
        required={args.required}
        maxSelected={args.maxSelected}
        messages={args.messages}
        showMessages={args.showMessages}
        legendClass={args.legendClass}
        descriptionClass={args.descriptionClass}
        itemsClass={args.itemsClass}
        messagesClass={args.messagesClass}
        onValueChange={value => {
          setSelection(value);
          action('update:modelValue')(value);
        }}
      >
        {DEFAULT_CHANNELS.map((channel, index) => (
          <DtChoiceCard
            key={channel.value}
            value={channel.value}
            label={channel.label}
            description={channel.description}
            disabled={index === args.disabledIndex}
            start={args.showStart ? <channel.icon size="300" /> : undefined}
            labelEnd={args.showLabelEnd && index === 0 ? <DtBadge text="Recommended" /> : undefined}
            blockEnd={args.showBlockEnd ? channel.note : undefined}
            end={args.showEnd
              ? (
                <DtText
                  variant="label-sm"
                  strength="semibold"
                >
                  {channel.price}
                </DtText>
              )
              : undefined}
            details={args.showDetails
              ? (
                <DtInput
                  label={`Notes for ${channel.label}`}
                  size="200"
                  name={`notes-${channel.value}`}
                />
              )
              : undefined}
          />
        ))}
      </DtChoiceCardGroup>
      <DtText
        variant="code-xs"
        tone="secondary"
      >
        v-model: {JSON.stringify(selection)}
      </DtText>
    </DtStack>
  );
}

// ChoiceCardVariants.story.vue
const CRITICAL: ValidationMessage[] = [{ message: 'Choose where new messages go.', type: VALIDATION_MESSAGE_TYPES.CRITICAL }];

interface VariantMode {
  id: string;
  title: string;
  multiple: boolean;
}

interface VariantState {
  id: string;
  title: string;
  selected?: boolean;
  link?: boolean;
  linkTones?: boolean;
  disabled?: boolean;
  messages?: ValidationMessage[];
  maxSelected?: number;
  multipleOnly?: boolean;
}

const VARIANT_MODES: VariantMode[] = [
  { id: 'single', title: 'Single', multiple: false },
  { id: 'multiple', title: 'Multiple', multiple: true },
];

// Hover, pressed and focus are live: point at or tab to a card.
const VARIANT_STATES: VariantState[] = [
  { id: 'default', title: 'Default' },
  { id: 'selected', title: 'Selected', selected: true },
  { id: 'selected-link', title: 'Selected, with links in end and details', selected: true, link: true },
  { id: 'selected-link-tones', title: 'Selected, with a link in each tone', selected: true, linkTones: true },
  { id: 'disabled', title: 'Disabled', disabled: true },
  { id: 'selected-disabled', title: 'Selected and disabled', selected: true, disabled: true },
  { id: 'invalid', title: 'Invalid', messages: CRITICAL },
  { id: 'selected-invalid', title: 'Selected and invalid', selected: true, messages: CRITICAL },
  {
    id: 'at-cap',
    title: 'At maxSelected (the other cards are blocked)',
    selected: true,
    maxSelected: 1,
    multipleOnly: true,
  },
];

const LINK_TONES = ['critical', 'warning', 'positive', 'info', 'muted'] as const;

const VARIANT_VALUES = Object.fromEntries(VARIANT_MODES.flatMap(mode => VARIANT_STATES.map(state => {
  const selected = state.selected ? 'shared' : null;
  const value: DtChoiceCardGroupValue = mode.multiple ? (selected ? [selected] : []) : selected;
  return [`${mode.id}-${state.id}`, value];
})));

function ChoiceCardVariants ({ dir, controlPosition }: ChoiceCardStoryArgs) {
  const bind = useSelections(VARIANT_VALUES);
  const statesFor = (mode: VariantMode) => VARIANT_STATES.filter(state => mode.multiple || !state.multipleOnly);

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      {VARIANT_MODES.map(mode => (
        <DtStack
          key={mode.id}
          as="section"
          gap="300"
          data-qa={`choice-card-variants-${mode.id}`}
        >
          <DtText
            as="h2"
            variant="headline-md"
          >
            {mode.title}
          </DtText>
          <DtStack
            direction="row"
            wrap
            align="start"
            gap="400"
          >
            {statesFor(mode).map(state => (
              <DtBox
                key={state.id}
                inlineSize="500"
                maxInlineSize="100p"
                data-state={`${mode.id}-${state.id}`}
              >
                <DtStack gap="100">
                  <DtText
                    as="h3"
                    variant="code-xs"
                    tone="secondary"
                  >
                    {state.title}
                  </DtText>
                  <DtChoiceCardGroup
                    {...bind(`${mode.id}-${state.id}`)}
                    legend={`${mode.title}: ${state.title}`}
                    showLabel={false}
                    multiple={mode.multiple}
                    controlPosition={controlPosition}
                    maxSelected={state.maxSelected}
                    messages={state.messages}
                  >
                    <DtChoiceCard
                      value="shared"
                      label="Shared inbox"
                      description="Everyone on the team sees new messages."
                      disabled={state.disabled}
                      details={state.link
                        ? <DtLink href="#routing-rules">Review routing rules</DtLink>
                        : state.linkTones
                          ? (
                            <DtStack
                              direction="row"
                              gap="100"
                            >
                              {LINK_TONES.map(tone => (
                                <DtLink
                                  key={tone}
                                  tone={tone}
                                  href={`#${tone}`}
                                >
                                  {tone}
                                </DtLink>
                              ))}
                            </DtStack>
                          )
                          : undefined}
                      end={state.link
                        ? ({ labelId }) => (
                          <DtButton
                            href="#inbox-settings"
                            kind="muted"
                            importance="outlined"
                            size="100"
                            aria-describedby={labelId}
                          >
                            Settings
                          </DtButton>
                        )
                        : undefined}
                    />
                    <DtChoiceCard
                      value="personal"
                      label="Personal inbox"
                      description="Only you see new messages."
                    />
                    <DtChoiceCard
                      value="email"
                      label="Email forwarding"
                      description="New messages go to an email address."
                    />
                  </DtChoiceCardGroup>
                </DtStack>
              </DtBox>
            ))}
          </DtStack>
        </DtStack>
      ))}
    </DtStack>
  );
}

// ChoiceCardSlots.story.vue
const PLANS = [
  { value: 'starter', label: 'Starter', description: 'For one person getting started.', seats: '1 seat', price: '$8' },
  {
    value: 'team',
    label: 'Team',
    description: 'Shared inboxes and reporting.',
    seats: 'Up to 20 seats',
    price: '$12',
    recommended: true,
  },
  {
    value: 'business',
    label: 'Business',
    description: 'Single sign-on and audit logs.',
    seats: 'Unlimited seats',
    price: '$20',
  },
];

const POSITIONS: ChoiceCardControlPosition[] = ['start', 'end'];

const THEMES = [
  { value: 'light', label: 'Light', description: 'Dark text on a light background.' },
  { value: 'dark', label: 'Dark', description: 'Light text on a dark background.' },
  { value: 'system', label: 'System', description: 'Follows your device setting.' },
];

const TEMPLATES: { value: string; label: string; description: string; icon: IconComponent }[] = [
  { value: 'blank', label: 'Blank', description: 'Start with an empty page.', icon: DtIconFile },
  { value: 'columns', label: 'Two columns', description: 'A sidebar and a main area.', icon: DtIconLayout },
  { value: 'dashboard', label: 'Dashboard', description: 'A grid of summary cards.', icon: DtIconLayoutGrid },
];

const TIERS = [
  {
    value: 'self-serve',
    label: 'Self-serve',
    description: 'Guides and the community forum.',
    features: ['Help centre', 'Community answers'],
  },
  {
    value: 'standard',
    label: 'Standard',
    description: 'Help during business hours.',
    features: ['Email support', 'Two business days'],
  },
  {
    value: 'priority',
    label: 'Priority',
    description: 'Faster help, any day.',
    features: ['Email and chat', 'Four hours', 'A named contact'],
  },
];

function ChoiceCardSlots ({ dir, controlPosition }: ChoiceCardStoryArgs) {
  const bind = useSelections({
    plan: 'team',
    'position-start': ['email'],
    'position-end': ['email'],
    indicator: 'light',
    template: 'blank',
    tier: 'standard',
  });

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      <DtStack
        as="section"
        gap="300"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Every slot
        </DtText>
        <DtChoiceCardGroup
          {...bind('plan')}
          legend="Choose a plan"
          controlPosition={controlPosition}
        >
          {PLANS.map(option => (
            <DtChoiceCard
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
              start={<DtIconUsers size="300" />}
              labelEnd={option.recommended ? <DtBadge text="Recommended" /> : undefined}
              blockEnd={option.seats}
              end={(
                <DtText
                  variant="label-sm"
                  strength="semibold"
                >
                  {option.price}
                </DtText>
              )}
              details={(
                <DtInput
                  label={`Seats on ${option.label}`}
                  type="number"
                  size="200"
                  name={`seats-${option.value}`}
                />
              )}
            />
          ))}
        </DtChoiceCardGroup>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Control position and a custom control indicator
        </DtText>
        <DtStack
          direction="row"
          wrap
          align="start"
          gap="400"
        >
          {POSITIONS.map(position => (
            <DtBox
              key={position}
              inlineSize="450"
              maxInlineSize="100p"
            >
              <DtChoiceCardGroup
                {...bind(`position-${position}`)}
                multiple
                legend={`controlPosition ${position}`}
                controlPosition={position}
              >
                <DtChoiceCard
                  value="email"
                  label="Email"
                  description="A summary in your inbox."
                />
                <DtChoiceCard
                  value="sms"
                  label="Text message"
                  description="Short alerts on your phone."
                />
                <DtChoiceCard
                  value="push"
                  label="Push notification"
                  description="On the desktop and mobile apps."
                  end={({ labelId }) => (
                    <DtButton
                      kind="muted"
                      importance="outlined"
                      size="200"
                      aria-describedby={labelId}
                    >
                      Preview
                    </DtButton>
                  )}
                />
              </DtChoiceCardGroup>
            </DtBox>
          ))}
          <DtBox
            inlineSize="450"
            maxInlineSize="100p"
          >
            <DtChoiceCardGroup
              {...bind('indicator')}
              legend="A custom control indicator"
              controlPosition="end"
            >
              {THEMES.map(option => (
                <DtChoiceCard
                  key={option.value}
                  value={option.value}
                  label={option.label}
                  description={option.description}
                  controlIndicator={({ checked }) => (checked
                    ? (
                      <DtIconCheckCircleFilled
                        className="d-fc-brand"
                        size="300"
                      />
                    )
                    : (
                      <DtIconCircle
                        className="d-fc-muted"
                        size="300"
                      />
                    ))}
                />
              ))}
            </DtChoiceCardGroup>
          </DtBox>
        </DtStack>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Block start and block end
        </DtText>
        <DtChoiceCardGroup
          {...bind('template')}
          legend="Start from a template"
          layout="grid"
          columns={3}
        >
          {TEMPLATES.map(option => (
            <DtChoiceCard
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
              blockStart={<option.icon size="500" />}
            />
          ))}
        </DtChoiceCardGroup>
        <DtChoiceCardGroup
          {...bind('tier')}
          legend="Choose a support tier"
          layout="horizontal"
        >
          {TIERS.map(option => (
            <DtChoiceCard
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
              blockEnd={(
                <DtTextList>
                  {option.features.map(feature => (
                    <DtTextListItem key={feature}>
                      {feature}
                    </DtTextListItem>
                  ))}
                </DtTextList>
              )}
            />
          ))}
        </DtChoiceCardGroup>
      </DtStack>
    </DtStack>
  );
}

// ChoiceCardLayouts.story.vue
const LAYOUT_CHANNELS: { value: string; label: string; description: string; icon: IconComponent }[] = [
  { value: 'email', label: 'Email', description: 'A summary in your inbox.', icon: DtIconMail },
  { value: 'sms', label: 'Text message', description: 'Short alerts on your phone.', icon: DtIconMessage },
  { value: 'call', label: 'Phone call', description: 'An automated call.', icon: DtIconPhone },
  { value: 'push', label: 'Push notification', description: 'On the desktop and mobile apps.', icon: DtIconBell },
];

const NARROW_TOPICS: { value: string; label: string; description: string; icon: IconComponent }[] = [
  { value: 'notifications', label: 'Notifications', description: 'Alerts about your account.', icon: DtIconBell },
  { value: 'announcements', label: 'Announcements', description: 'News about new features.', icon: DtIconMail },
  {
    value: 'recommendations',
    label: 'Recommendations',
    description: 'Tips based on how you work.',
    icon: DtIconMessage,
  },
];

const JOINED_COUNTS = [4, 12];

function ChoiceCardLayouts ({ dir, rowWidth }: ChoiceCardStoryArgs) {
  const bind = useSelections({
    'layout-vertical': 'email',
    'layout-horizontal': 'email',
    'layout-grid': 'email',
    drawer: 'voicemail',
    'joined-4': 'option-2',
    'joined-12': 'option-7',
    custom: 'default',
    iconRow: 'email',
    narrow: 'notifications',
  });

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      {CHOICE_CARD_LAYOUTS.map(layout => (
        <DtStack
          key={layout}
          as="section"
          gap="300"
          data-qa={`choice-card-layout-${layout}`}
        >
          <DtText
            as="h2"
            variant="headline-md"
          >
            Layout {layout}
          </DtText>
          <DtChoiceCardGroup
            {...bind(`layout-${layout}`)}
            legend={`How should we reach you? (${layout})`}
            showLabel={false}
            layout={layout}
            columns={layout === 'grid' ? 3 : undefined}
          >
            {LAYOUT_CHANNELS.map(channel => (
              <DtChoiceCard
                key={channel.value}
                value={channel.value}
                label={channel.label}
                description={channel.description}
              />
            ))}
          </DtChoiceCardGroup>
        </DtStack>
      ))}

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-layout-drawer"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Horizontal in a narrow drawer
        </DtText>
        <DtBox maxInlineSize="650">
          <DtChoiceCardGroup
            {...bind('drawer')}
            legend="When nobody answers"
            layout="horizontal"
          >
            <DtChoiceCard
              value="voicemail"
              label="Voicemail"
              description="Callers leave a message."
            />
            <DtChoiceCard
              value="forward"
              label="Forward"
              description="Send the call to another number."
            />
            <DtChoiceCard
              value="end"
              label="End the call"
              description="Callers hear a short message first."
            />
          </DtChoiceCardGroup>
        </DtBox>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-layout-joined"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Joined (gap 0)
        </DtText>
        {JOINED_COUNTS.map(count => (
          <DtChoiceCardGroup
            key={count}
            {...bind(`joined-${count}`)}
            legend={`Joined, ${count} cards`}
            showLabel={false}
            gap="0"
            layout={count > 4 ? 'grid' : 'vertical'}
            columns={count > 4 ? 5 : undefined}
          >
            {Array.from({ length: count }, (_, position) => position + 1).map(index => (
              <DtChoiceCard
                key={index}
                value={`option-${index}`}
                label={`Option ${index}`}
              />
            ))}
          </DtChoiceCardGroup>
        ))}
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-layout-customizing"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Customizing with utility classes and props
        </DtText>
        <DtChoiceCardGroup
          {...bind('custom')}
          legend="Radius, padding and gap"
          layout="horizontal"
          gap="200"
          itemMinInlineSize="300"
        >
          <DtChoiceCard
            value="default"
            label="Default"
            description="The card's own radius and padding."
          />
          <DtChoiceCard
            value="square"
            label="Square corners"
            description="d-bar-0 on the card."
            className="d-bar-0"
          />
          <DtChoiceCard
            value="roomy"
            label="More padding"
            description="d-p-300 on the card."
            className="d-p-300"
          />
        </DtChoiceCardGroup>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-layout-icon-row"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          A row of cards with start icons
        </DtText>
        <DtText tone="secondary">
          The row reserves room for the icons, so titles keep their width and the row stacks before a word would split.
        </DtText>
        <div style={{ inlineSize: rowWidth }}>
          <DtChoiceCardGroup
            {...bind('iconRow')}
            legend="Notify me by"
            layout="horizontal"
            controlPosition="end"
          >
            {LAYOUT_CHANNELS.map(channel => (
              <DtChoiceCard
                key={channel.value}
                value={channel.value}
                label={channel.label}
                start={<channel.icon size="400" />}
              />
            ))}
          </DtChoiceCardGroup>
        </div>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-layout-narrow"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          A 320px column, with start and end content
        </DtText>
        <DtText tone="secondary">
          The reflow width: end content moves under the text before a title would split mid-word, and keeps the
          card&apos;s end edge. It&apos;s still the end slot, not blockEnd.
        </DtText>
        <DtBox inlineSize="500">
          <DtChoiceCardGroup
            {...bind('narrow')}
            legend="Send me"
          >
            {NARROW_TOPICS.map(topic => (
              <DtChoiceCard
                key={topic.value}
                value={topic.value}
                label={topic.label}
                description={topic.description}
                start={<topic.icon size="400" />}
                end={({ labelId }) => (
                  <>
                    <DtButton
                      href="#topic-settings"
                      kind="muted"
                      importance="outlined"
                      size="100"
                      aria-describedby={labelId}
                    >
                      Settings
                    </DtButton>
                    <DtButton
                      kind="muted"
                      importance="outlined"
                      size="100"
                      aria-describedby={labelId}
                    >
                      Preview
                    </DtButton>
                  </>
                )}
              />
            ))}
          </DtChoiceCardGroup>
        </DtBox>
      </DtStack>
    </DtStack>
  );
}

// ChoiceCardDetails.story.vue
const PEOPLE: SelectMenuOption[] = [
  { value: 'avery', label: 'Avery Lee' },
  { value: 'jordan', label: 'Jordan Park' },
];

const DAYS: SelectMenuOption[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  .map(day => ({ value: day.toLowerCase(), label: day }));

function ChoiceCardDetails ({ dir, rowWidth }: ChoiceCardStoryArgs) {
  const [destination, setDestination] = useState<DtChoiceCardGroupValue>('person');
  const [person, setPerson] = useState('avery');
  const [address, setAddress] = useState('');
  const [schedule, setSchedule] = useState<DtChoiceCardGroupValue>('daily');
  const [dailyTime, setDailyTime] = useState('08:00');
  const [weeklyDay, setWeeklyDay] = useState('monday');
  const [weeklyTime, setWeeklyTime] = useState('08:00');

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-details-form"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Details for the selected card
        </DtText>
        <DtChoiceCardGroup
          value={destination}
          onValueChange={setDestination}
          legend="Where should replies go?"
        >
          <DtChoiceCard
            value="inbox"
            label="Shared inbox"
            description="Everyone on the team sees replies."
          />
          <DtChoiceCard
            value="person"
            label="One person"
            description="Replies go to the person you choose."
            details={(
              <DtSelectMenu
                value={person}
                onValueChange={setPerson}
                label="Person"
                size="200"
                options={PEOPLE}
              />
            )}
          />
          <DtChoiceCard
            value="address"
            label="Another address"
            description="Forward replies outside the team."
            details={(
              <DtBox maxInlineSize="550">
                <DtInput
                  value={address}
                  onValueChange={value => setAddress(asString(value))}
                  label="Email address"
                  type="email"
                  size="200"
                />
              </DtBox>
            )}
          />
        </DtChoiceCardGroup>
        <DtText
          variant="code-xs"
          tone="secondary"
        >
          v-model: {JSON.stringify(destination)}
        </DtText>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-details-row"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Details in a horizontal row
        </DtText>
        <DtText tone="secondary">
          Switching between two cards with details keeps the row&apos;s height until the new details have opened.
        </DtText>
        <div style={{ inlineSize: rowWidth }}>
          <DtChoiceCardGroup
            value={schedule}
            onValueChange={setSchedule}
            legend="When should the report run?"
            layout="horizontal"
          >
            <DtChoiceCard
              value="daily"
              label="Daily"
              description="Every morning."
              details={(
                <DtInput
                  value={dailyTime}
                  onValueChange={value => setDailyTime(asString(value))}
                  label="Time"
                  type="time"
                  size="200"
                />
              )}
            />
            <DtChoiceCard
              value="weekly"
              label="Weekly"
              description="Once a week."
              details={(
                <DtStack gap="100">
                  <DtSelectMenu
                    value={weeklyDay}
                    onValueChange={setWeeklyDay}
                    label="Day"
                    size="200"
                    options={DAYS}
                  />
                  <DtInput
                    value={weeklyTime}
                    onValueChange={value => setWeeklyTime(asString(value))}
                    label="Time"
                    type="time"
                    size="200"
                  />
                </DtStack>
              )}
            />
            <DtChoiceCard
              value="manual"
              label="Manually"
              description="Only when you run it."
            />
          </DtChoiceCardGroup>
        </div>
        <DtText
          data-qa="choice-card-details-below"
          tone="secondary"
        >
          Content below the group stays put.
        </DtText>
      </DtStack>
    </DtStack>
  );
}

// ChoiceCardForms.story.vue
const TOPIC_OPTIONS = [
  { value: 'releases', label: 'Releases', description: 'New versions and what changed.' },
  { value: 'incidents', label: 'Incidents', description: 'Outages and their follow-ups.' },
  { value: 'design', label: 'Design reviews', description: 'Critiques and decisions.' },
];

function ChoiceCardForms ({ dir }: ChoiceCardStoryArgs) {
  const [plan, setPlan] = useState<DtChoiceCardGroupValue>(null);
  const [billing, setBilling] = useState('');
  const [channels, setChannels] = useState<DtChoiceCardGroupValue>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  const [topics, setTopics] = useState<DtChoiceCardGroupValue>(['releases']);

  const planMessages: ValidationMessage[] = showErrors && !plan
    ? [{ message: 'Choose a plan', type: VALIDATION_MESSAGE_TYPES.CRITICAL }]
    : [];
  const billingMessages: ValidationMessage[] = showErrors && !billing
    ? [{ message: 'Choose how to pay', type: VALIDATION_MESSAGE_TYPES.CRITICAL }]
    : [];
  const channelMessages: ValidationMessage[] = showErrors && !(Array.isArray(channels) && channels.length)
    ? [{ message: 'Choose at least one channel', type: VALIDATION_MESSAGE_TYPES.CRITICAL }]
    : [];

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-forms-validation"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Validation, beside a radio group
        </DtText>
        <DtStack
          as="form"
          gap="500"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            setShowErrors(true);
            // The billing radios aren't required inputs, so check the choice here too.
            if (!event.currentTarget.checkValidity() || !billing) return;
            const data = new FormData(event.currentTarget);
            setSubmitted({ plan: data.get('plan'), billing: data.get('billing'), channels: data.getAll('channels') });
          }}
          // The choice card groups restore themselves on reset; the radio group's model doesn't, so clear it here.
          onReset={() => {
            setSubmitted(null);
            setBilling('');
          }}
        >
          <DtStack
            direction="row"
            wrap
            align="start"
            gap="500"
          >
            <DtBox
              inlineSize="450"
              maxInlineSize="100p"
            >
              <DtChoiceCardGroup
                value={plan}
                onValueChange={setPlan}
                name="plan"
                required
                legend="Choose a plan"
                description="You can change it later."
                messages={planMessages}
              >
                <DtChoiceCard
                  value="starter"
                  label="Starter"
                  description="For one person getting started."
                />
                <DtChoiceCard
                  value="team"
                  label="Team"
                  description="Shared inboxes and reporting."
                />
                <DtChoiceCard
                  value="business"
                  label="Business"
                  description="Single sign-on and audit logs."
                />
              </DtChoiceCardGroup>
            </DtBox>
            <DtBox
              inlineSize="450"
              maxInlineSize="100p"
            >
              <DtRadioGroup
                value={billing}
                onValueChange={value => setBilling(String(value))}
                name="billing"
                legend="Billing"
                messages={billingMessages}
              >
                <DtRadio value="monthly">
                  Monthly
                </DtRadio>
                <DtRadio value="yearly">
                  Yearly
                </DtRadio>
              </DtRadioGroup>
            </DtBox>
            <DtBox
              inlineSize="450"
              maxInlineSize="100p"
            >
              <DtChoiceCardGroup
                value={channels}
                onValueChange={setChannels}
                name="channels"
                multiple
                required
                legend="Which channels should this queue answer?"
                messages={channelMessages}
              >
                <DtChoiceCard
                  value="calls"
                  label="Calls"
                  description="Incoming phone calls."
                />
                <DtChoiceCard
                  value="chat"
                  label="Chat"
                  description="Messages from the website."
                />
                <DtChoiceCard
                  value="email"
                  label="Email"
                  description="Connect an inbox first."
                  disabled
                  end={({ labelId }) => (
                    <DtText variant="label-sm">
                      <DtLink
                        href="#connect-inbox"
                        aria-describedby={labelId}
                      >
                        Connect
                      </DtLink>
                    </DtText>
                  )}
                />
              </DtChoiceCardGroup>
            </DtBox>
          </DtStack>
          <DtStack
            direction="row"
            gap="200"
          >
            <DtButton type="submit">
              Save
            </DtButton>
            <DtButton
              type="reset"
              importance="outlined"
            >
              Reset
            </DtButton>
          </DtStack>
        </DtStack>
        <DtText
          variant="code-xs"
          tone="secondary"
          data-qa="choice-card-forms-submitted"
        >
          Submitted: {submitted ? JSON.stringify(submitted) : 'nothing yet'}
        </DtText>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-forms-max-selected"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          At most two
        </DtText>
        <DtChoiceCardGroup
          value={topics}
          onValueChange={setTopics}
          multiple
          maxSelected={2}
          legend="Pick topics for your digest"
          description="We'll send the most active threads."
        >
          {TOPIC_OPTIONS.map(topic => (
            <DtChoiceCard
              key={topic.value}
              value={topic.value}
              label={topic.label}
              description={topic.description}
            />
          ))}
        </DtChoiceCardGroup>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-forms-disabled"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          A disabled group
        </DtText>
        <DtChoiceCardGroup
          value="team"
          disabled
          legend="Plan (locked while your trial runs)"
        >
          <DtChoiceCard
            value="starter"
            label="Starter"
            description="For one person getting started."
          />
          <DtChoiceCard
            value="team"
            label="Team"
            description="Shared inboxes and reporting."
          />
          <DtChoiceCard
            value="business"
            label="Business"
            description="Single sign-on and audit logs."
          />
        </DtChoiceCardGroup>
      </DtStack>
    </DtStack>
  );
}

// ChoiceCardExamples.story.vue
const EXAMPLE_PLANS = [
  { value: 'starter', label: 'Starter', description: 'For one person getting started.', price: '$8' },
  { value: 'team', label: 'Team', description: 'Shared inboxes and reporting.', price: '$12', recommended: true },
  { value: 'business', label: 'Business', description: 'Single sign-on and audit logs.', price: '$20' },
];

function ChoiceCardExamples ({ dir }: ChoiceCardStoryArgs) {
  const bind = useSelections({ plan: 'team', routing: 'everyone', start: 'blank' });
  const [fallback, setFallback] = useState('voicemail');

  return (
    <DtStack
      dir={dir}
      gap="600"
    >
      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-example-plan"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          A plan step
        </DtText>
        <DtChoiceCardGroup
          {...bind('plan')}
          name="plan"
          legend="Choose a plan"
          layout="horizontal"
          controlPosition="end"
        >
          {EXAMPLE_PLANS.map(option => (
            <DtChoiceCard
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
              labelEnd={option.recommended ? <DtBadge text="Recommended" /> : undefined}
              blockEnd={`${option.price} per user each month`}
            />
          ))}
        </DtChoiceCardGroup>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-example-drawer"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          A settings drawer: choice cards, then a plain radio group
        </DtText>
        <DtBox maxInlineSize="650">
          <DtStack gap="500">
            <DtChoiceCardGroup
              {...bind('routing')}
              name="routing"
              legend="How should calls ring?"
            >
              <DtChoiceCard
                value="everyone"
                label="Ring everyone"
                description="All available members ring at once. The first to answer takes the call."
              />
              <DtChoiceCard
                value="order"
                label="Ring in order"
                description="Members ring one after another, in the order you set."
                details={(
                  <DtInput
                    label="Seconds before the next person"
                    type="number"
                    size="200"
                    defaultValue="20"
                  />
                )}
              />
              <DtChoiceCard
                value="longest-idle"
                label="Longest idle first"
                description="The member who has waited longest rings first."
              />
            </DtChoiceCardGroup>
            <DtRadioGroup
              value={fallback}
              onValueChange={value => setFallback(String(value))}
              name="fallback"
              legend="If nobody answers"
            >
              <DtRadio value="voicemail">
                Send to voicemail
              </DtRadio>
              <DtRadio value="hang-up">
                End the call
              </DtRadio>
            </DtRadioGroup>
          </DtStack>
        </DtBox>
      </DtStack>

      <DtStack
        as="section"
        gap="300"
        data-qa="choice-card-example-unequal"
      >
        <DtText
          as="h2"
          variant="headline-md"
        >
          Unequal content, one row height
        </DtText>
        <DtChoiceCardGroup
          {...bind('start')}
          legend="How do you want to start?"
          layout="horizontal"
        >
          <DtChoiceCard
            value="blank"
            label="From scratch"
            description="An empty project you set up yourself."
          />
          <DtChoiceCard
            value="import"
            label="Import"
            description="Bring in an existing project."
            blockEnd={(
              <DtTextList>
                <DtTextListItem>Keeps your history</DtTextListItem>
                <DtTextListItem>Maps your fields</DtTextListItem>
              </DtTextList>
            )}
          />
          <DtChoiceCard
            value="template"
            label="From a template"
            description="A ready-made project to adapt."
          />
        </DtChoiceCardGroup>
      </DtStack>
    </DtStack>
  );
}

export const Default: Story = {
  render: args => (
    <ChoiceCardDefault
      key={args.multiple ? 'multiple' : 'single'}
      {...args}
    />
  ),
  args: {},
};

// Scenario stories own their state, so the controls panel shows only what they read.
const scenario = (
  render: Story['render'],
  args: Partial<ChoiceCardStoryArgs> = {},
  argTypes: Story['argTypes'] = {},
): Story => ({
  render,
  args,
  argTypes,
  parameters: { controls: { include: Object.keys(argTypes ?? {}) } },
});

const widthArg = (summary: string) => ({
  control: 'text' as const,
  table: { category: 'example', type: { summary } },
});

export const Variants = scenario(args => <ChoiceCardVariants {...args} />, {}, {
  dir: argTypesData.dir,
  controlPosition: argTypesData.controlPosition,
});

export const Slots = scenario(args => <ChoiceCardSlots {...args} />, {}, {
  dir: argTypesData.dir,
  controlPosition: argTypesData.controlPosition,
});

export const Layouts = scenario(args => <ChoiceCardLayouts {...args} />, { rowWidth: '100%' }, {
  dir: argTypesData.dir,
  rowWidth: widthArg('width of the icon row'),
});

export const Details = scenario(args => <ChoiceCardDetails {...args} />, { rowWidth: '100%' }, {
  dir: argTypesData.dir,
  rowWidth: widthArg('width of the row with details'),
});

export const Forms = scenario(args => <ChoiceCardForms {...args} />, {}, { dir: argTypesData.dir });

export const Examples = scenario(args => <ChoiceCardExamples {...args} />, {}, { dir: argTypesData.dir });
