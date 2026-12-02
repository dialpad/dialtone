import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import avatar1 from '@/common/assets/avatar1.png';
import avatar2 from '@/common/assets/avatar2.png';
import DtAvatarStack from './AvatarStack.vue';
import { AVATAR_STACK_SIZES, AVATAR_STACK_SPACING, AVATAR_STACK_STACKING } from './AvatarStackConstants';
import DtAvatarStackDefaultTemplate from './AvatarStackDefault.story.vue';
import DtAvatarStackVariantsTemplate from './AvatarStackVariants.story.vue';
import DtAvatarStackLiveTemplate from './AvatarStackLive.story.vue';
import DtAvatarStackExpandTemplate from './AvatarStackExpand.story.vue';

// Story-only people. Two have photos; the rest show initials.
const PEOPLE = [
  { id: 'u1', name: 'Jaqueline Nackos', photo: avatar2 },
  { id: 'u2', name: 'Marcus Chen' },
  { id: 'u3', name: 'Priya Raman', photo: avatar1 },
  { id: 'u4', name: 'Tomás Ortega' },
  { id: 'u5', name: 'Grace Okafor' },
  { id: 'u6', name: 'Lena Fischer' },
  { id: 'u7', name: 'Sam Patel' },
  { id: 'u8', name: 'Yuki Tanaka' },
];

export const argsData = {
  size: 300,
  max: 3,
  total: 137,
  label: 'Participants',
  spacing: 'default',
  stacking: 'first-in-front',
  animate: false,
  expandOnHover: false,
  overflowInteractive: false,
  overflowButtonAttrs: {},
  overflowClass: '',
  people: PEOPLE,
  peopleCount: 5,
  interactiveAvatars: false,
  onOverflowClick: action('overflow-click'),
};

export const argTypesData = {
  // Props
  size: {
    control: { type: 'select' },
    options: AVATAR_STACK_SIZES,
    table: { category: 'props', type: { summary: 'string | number' } },
  },
  max: {
    control: { type: 'number', min: 0 },
    table: { category: 'props', type: { summary: 'number' } },
  },
  total: {
    control: { type: 'number', min: 0 },
    table: { category: 'props', type: { summary: 'number' } },
  },
  label: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string' } },
  },
  spacing: {
    control: { type: 'select' },
    options: AVATAR_STACK_SPACING,
    table: { category: 'props', type: { summary: 'string' } },
  },
  stacking: {
    control: { type: 'select' },
    options: AVATAR_STACK_STACKING,
    table: { category: 'props', type: { summary: 'string' } },
  },
  animate: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
  },
  expandOnHover: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
  },
  overflowInteractive: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
  },
  overflowButtonAttrs: {
    control: 'object',
    table: { category: 'props', type: { summary: 'object' } },
  },
  overflowClass: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string | array | object' } },
  },

  // Slots
  default: {
    control: false,
    description: 'DtAvatar children. Other elements are dropped.',
    table: { category: 'slots', type: { summary: 'VNode' } },
  },
  overflow: {
    control: false,
    description: 'Replaces the tile\'s visible content. Scoped with hiddenCount and total.',
    table: { category: 'slots', type: { summary: 'VNode' } },
  },

  // Story-only controls
  peopleCount: {
    name: 'number of DtAvatar children',
    control: { type: 'number', min: 0, max: PEOPLE.length },
    table: { category: 'story' },
  },
  interactiveAvatars: {
    name: 'interactive children',
    control: 'boolean',
    table: { category: 'story' },
  },
  people: {
    table: { disable: true },
  },

  // Events
  'overflow-click': {
    table: { category: 'events', type: { summary: 'PointerEvent | KeyboardEvent' } },
  },

  // Action Event Handlers
  onOverflowClick: {
    table: { disable: true },
  },
};

// Story Collection
export default {
  title: 'Components/Avatar Stack',
  component: DtAvatarStack,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackDefaultTemplate);

const VariantsTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackVariantsTemplate);

const LiveTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackLiveTemplate);

const ExpandTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackExpandTemplate);

// Stories
export const Default = {
  render: DefaultTemplate,
  args: {},
};

export const Variants = {
  render: VariantsTemplate,
  parameters: {
    options: { showPanel: false },
    controls: { disable: true },
  },
};

export const Live = {
  render: LiveTemplate,
  args: { size: 400, max: 4 },
  parameters: {
    controls: { include: ['size', 'max', 'stacking'] },
  },
};

export const Expand = {
  render: ExpandTemplate,
  args: { size: 400 },
  parameters: {
    controls: { include: ['size'] },
  },
};
