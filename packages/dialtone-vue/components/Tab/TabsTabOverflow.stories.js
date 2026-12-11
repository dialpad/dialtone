import DtTabOverflow from './TabOverflow.vue';
import DtTabOverflowDefaultTemplate from './TabOverflowDefault.story.vue';
import { createTemplateFromVueFile, getIconNames } from '@/common/storybook_utils';

const iconsList = getIconNames();

// Default Prop Values: the icon slots take a Dialtone icon name.
export const argsData = {
  endIcon: 'chevron-down',
};

const slot = summary => ({ control: 'text', table: { category: 'slots', type: { summary } } });
const iconSlot = { control: 'select', options: iconsList, table: { category: 'slots', type: { summary: 'VNode' } } };
const classProp = {
  control: 'text',
  table: { category: 'props', type: { summary: 'string | array | object' } },
};

export const argTypesData = {
  // Props
  ariaLabel: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string' } },
  },
  label: {
    table: { category: 'Deprecated' },
    description: 'Use `ariaLabel` (`aria-label`) instead.',
  },
  labelClass: classProp,
  startIconClass: classProp,
  endIconClass: classProp,
  blockStartIconClass: classProp,
  blockEndIconClass: classProp,
  leadingClass: classProp,
  trailingClass: classProp,

  // Slots
  default: slot('VNode'),
  startIcon: iconSlot,
  endIcon: iconSlot,
  blockStartIcon: iconSlot,
  blockEndIcon: iconSlot,
  leading: slot('VNode'),
  trailing: slot('VNode'),
};

// Story Collection: with DtTabGroup's own stories, as Tab and Tab Panel are.
export default {
  title: 'Components/Tabs',
  component: DtTabOverflow,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabOverflowDefaultTemplate,
);

// DtTabOverflow is DtTabGroup's More trigger: it renders only in the #overflow slot of a group with overflow="menu".
export const TabOverflow = {
  render: DefaultTemplate,
  args: {},
};
