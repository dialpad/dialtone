import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtSegmentedControl from './SegmentedControl.vue';
import DtSegmentedControlDefaultTemplate from './SegmentedControlDefault.story.vue';
import DtSegmentedControlVariantsTemplate from './SegmentedControlVariants.story.vue';
import DtSegmentedControlOverflowTemplate from './SegmentedControlOverflow.story.vue';
import DtSegmentedControlMaxVisibleTemplate from './SegmentedControlMaxVisible.story.vue';
import {
  SEGMENTED_CONTROL_SIZES,
  SEGMENTED_CONTROL_SIZE_DEFAULT,
  SEGMENTED_CONTROL_ORIENTATIONS,
  SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  SEGMENTED_CONTROL_ACTIVATION_MODES,
  SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  SEGMENTED_CONTROL_SPREADS,
  SEGMENTED_CONTROL_SPREAD_DEFAULT,
  SEGMENTED_CONTROL_OVERFLOWS,
} from './SegmentedControlConstants';

export const argsData = {
  orientation: SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  size: SEGMENTED_CONTROL_SIZE_DEFAULT,
  activationMode: SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  disabled: false,
  showDivider: true,
  borderless: false,
  spread: SEGMENTED_CONTROL_SPREAD_DEFAULT,
  labelClass: '',
};

export const argTypesData = {
  // Props
  modelValue: {
    control: 'text',
    table: {
      type: { summary: 'String' },
    },
  },
  ariaLabel: {
    control: 'text',
  },
  orientation: {
    defaultValue: SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
    control: 'select',
    options: SEGMENTED_CONTROL_ORIENTATIONS,
  },
  size: {
    defaultValue: SEGMENTED_CONTROL_SIZE_DEFAULT,
    control: 'select',
    options: SEGMENTED_CONTROL_SIZES,
  },
  activationMode: {
    defaultValue: SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
    control: 'select',
    options: SEGMENTED_CONTROL_ACTIVATION_MODES,
  },
  disabled: {
    control: 'boolean',
  },
  showDivider: {
    control: 'boolean',
  },
  borderless: {
    control: 'boolean',
  },
  spread: {
    defaultValue: SEGMENTED_CONTROL_SPREAD_DEFAULT,
    control: 'select',
    options: SEGMENTED_CONTROL_SPREADS,
  },
  labelClass: {
    control: 'text',
  },
  overflow: {
    control: 'select',
    options: [undefined, ...SEGMENTED_CONTROL_OVERFLOWS],
  },
  overflowTooltip: {
    control: 'text',
  },
  maxVisible: {
    control: { type: 'number', min: 1, step: 1 },
  },

  // Slots
  default: {
    control: 'text',
    table: {
      type: { summary: 'VNode' },
    },
  },

  // Events
  'update:modelValue': {
    action: 'update:modelValue',
    table: {
      type: { summary: 'event' },
    },
  },
  change: {
    action: 'change',
    table: {
      type: { summary: 'event' },
    },
  },
  'before-change': {
    action: 'before-change',
    table: {
      type: { summary: 'event' },
    },
  },
};

// Story Collection
export default {
  title: 'Components/Segmented Control',
  component: DtSegmentedControl,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSegmentedControlDefaultTemplate,
);

const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSegmentedControlVariantsTemplate,
);

export const Default = {
  render: DefaultTemplate,
  args: {},
};

export const Variants = {
  render: VariantsTemplate,
  args: {},
  parameters: {
    controls: { disable: true },
  },
};

const OverflowTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSegmentedControlOverflowTemplate,
);

// overflow="menu": a row, icon-only items, a column, and a box to resize by hand.
export const Overflow = {
  render: OverflowTemplate,
  args: {},
  parameters: { controls: { include: ['size', 'spread', 'activationMode', 'disabled', 'overflowTooltip'] } },
};

export const OverflowRightToLeft = {
  render: OverflowTemplate,
  args: { rtl: true },
  parameters: { controls: { include: ['size', 'spread', 'activationMode', 'disabled', 'overflowTooltip'] } },
};

const MaxVisibleTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSegmentedControlMaxVisibleTemplate,
);

// maxVisible alone: a wide row, a column with no set height, and a column too short for the cap.
export const OverflowMaxVisible = {
  render: MaxVisibleTemplate,
  args: { maxVisible: 4 },
  parameters: { controls: { include: ['maxVisible', 'size', 'spread', 'activationMode', 'disabled'] } },
};

export const OverflowMaxVisibleRightToLeft = {
  render: MaxVisibleTemplate,
  args: { maxVisible: 4, rtl: true },
  parameters: { controls: { include: ['maxVisible', 'size', 'spread', 'activationMode', 'disabled'] } },
};
