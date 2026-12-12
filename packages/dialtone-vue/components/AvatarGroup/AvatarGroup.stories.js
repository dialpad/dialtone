import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import avatar1 from '@/common/assets/avatar1.png';
import avatar2 from '@/common/assets/avatar2.png';
import DtAvatarGroup from './AvatarGroup.vue';
import { AVATAR_GROUP_OVERLAP, AVATAR_GROUP_SIZES } from './AvatarGroupConstants';
import DtAvatarGroupDefaultTemplate from './AvatarGroupDefault.story.vue';
import DtAvatarGroupVariantsTemplate from './AvatarGroupVariants.story.vue';
import DtAvatarGroupLiveTemplate from './AvatarGroupLive.story.vue';
import DtAvatarGroupExpandTemplate from './AvatarGroupExpand.story.vue';
import DtAvatarGroupCustomAvatarTemplate from './AvatarGroupCustomAvatar.story.vue';
import DtAvatarGroupDeviceIconTemplate from './AvatarGroupDeviceIcon.story.vue';

// Story-only people, in the item shape the group renders by default. Two have photos.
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
  overlap: 'default',
  interactive: false,
  animate: false,
  expandOnHover: false,
  overflowInteractive: false,
  overflowButtonAttrs: {},
  avatarClass: '',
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
    options: AVATAR_GROUP_SIZES,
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
  overlap: {
    control: { type: 'select' },
    options: AVATAR_GROUP_OVERLAP,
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
  avatarClass: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string | array | object' } },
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
    description: 'Replaces the tile\'s visible content. Scoped with hiddenItems, hiddenCount, total and text.',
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
    table: { category: 'events', type: { summary: '(hiddenItems, PointerEvent | KeyboardEvent)' } },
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
  title: 'Components/Avatar Group',
  component: DtAvatarGroup,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupDefaultTemplate);

const VariantsTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupVariantsTemplate);

const LiveTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupLiveTemplate);

const ExpandTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupExpandTemplate);

const CustomAvatarTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupCustomAvatarTemplate);

const DeviceIconTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtAvatarGroupDeviceIconTemplate);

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
    controls: { include: ['size', 'max'] },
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
