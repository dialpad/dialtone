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
import DtAvatarStackCustomAvatarTemplate from './AvatarStackCustomAvatar.story.vue';
import DtAvatarStackDeviceIconTemplate from './AvatarStackDeviceIcon.story.vue';

// Story-only people, in the item shape the stack renders by default. Two have photos.
const PEOPLE = [
  { id: 'u1', name: 'Jaqueline Nackos', seed: 'u1', imageSrc: avatar2 },
  { id: 'u2', name: 'Marcus Chen', seed: 'u2' },
  { id: 'u3', name: 'Priya Raman', seed: 'u3', imageSrc: avatar1 },
  { id: 'u4', name: 'Tomás Ortega', seed: 'u4' },
  { id: 'u5', name: 'Grace Okafor', seed: 'u5' },
  { id: 'u6', name: 'Lena Fischer', seed: 'u6' },
  { id: 'u7', name: 'Sam Patel', seed: 'u7' },
  { id: 'u8', name: 'Yuki Tanaka', seed: 'u8' },
];

export const argsData = {
  items: PEOPLE,
  size: 300,
  max: 3,
  total: 137,
  label: 'Participants',
  spacing: 'default',
  stacking: 'first-in-front',
  interactive: false,
  animate: false,
  expandOnHover: false,
  overflowInteractive: false,
  overflowButtonAttrs: {},
  overflowClass: '',
  peopleCount: 5,
  onAvatarClick: action('avatar-click'),
  onOverflowClick: action('overflow-click'),
};

export const argTypesData = {
  // Props
  items: {
    control: 'object',
    table: { category: 'props', type: { summary: 'array' } },
  },
  itemKey: {
    control: false,
    table: { category: 'props', type: { summary: '(item, index) => string | number' } },
  },
  itemName: {
    control: false,
    table: { category: 'props', type: { summary: '(item) => string' } },
  },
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
  interactive: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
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
  avatar: {
    control: false,
    description: 'Renders one avatar. Scoped with item, index and avatarProps; bind avatarProps onto a DtAvatar.',
    table: { category: 'slots', type: { summary: 'VNode' } },
  },
  overflow: {
    control: false,
    description: 'Replaces the tile\'s visible content. Scoped with hiddenItems, hiddenCount and total.',
    table: { category: 'slots', type: { summary: 'VNode' } },
  },

  // Story-only controls
  peopleCount: {
    name: 'number of items',
    control: { type: 'number', min: 0, max: PEOPLE.length },
    table: { category: 'story' },
  },

  // Events
  'avatar-click': {
    table: { category: 'events', type: { summary: '(item, index, PointerEvent | KeyboardEvent)' } },
  },
  'overflow-click': {
    table: { category: 'events', type: { summary: '(PointerEvent | KeyboardEvent, hiddenItems)' } },
  },

  // Action Event Handlers
  onAvatarClick: {
    table: { disable: true },
  },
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

const CustomAvatarTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackCustomAvatarTemplate);

const DeviceIconTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarStackDeviceIconTemplate);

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

export const CustomAvatar = {
  render: CustomAvatarTemplate,
  args: { size: 400 },
  parameters: {
    controls: { include: ['size', 'interactive'] },
  },
};

export const DeviceIcon = {
  render: DeviceIconTemplate,
  args: { size: 400 },
  parameters: {
    controls: { include: ['size'] },
  },
};
