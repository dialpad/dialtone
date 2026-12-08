import DtTabOverflow from './TabOverflow.vue';
import DtTabOverflowDefaultTemplate from './TabOverflowDefault.story.vue';
import { createTemplateFromVueFile } from '@/common/storybook_utils';

// Default Prop Values: the icon slots take a Dialtone icon name.
export const argsData = {
  endIcon: 'chevron-down',
};

const slot = summary => ({ control: 'text', table: { category: 'slots', type: { summary } } });
const classProp = {
  control: 'text',
  table: { category: 'props', type: { summary: 'string | array | object' } },
};

export const argTypesData = {
  // Props
  label: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string' } },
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
  startIcon: slot('icon name'),
  endIcon: slot('icon name'),
  blockStartIcon: slot('icon name'),
  blockEndIcon: slot('icon name'),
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
