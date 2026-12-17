import type { Meta, StoryObj } from '@storybook/react-vite';
import { ICON_NAMES } from '../Icon';
import { DtTabOverflow } from './TabOverflow';
import { TabOverflowDefault, type TabOverflowStoryArgs } from './TabsOverflowTemplates.story';

// Vue's getIconNames(): every icon name, after an empty choice.
const iconsList = [undefined, ...ICON_NAMES];

// Default Prop Values: the icon slots take a Dialtone icon name.
export const argsData = {
  endIcon: 'chevron-down',
} satisfies Partial<TabOverflowStoryArgs>;

type ArgType = NonNullable<Meta<TabOverflowStoryArgs>['argTypes']>[keyof TabOverflowStoryArgs];

const slot = (summary: string): ArgType => ({ control: 'text', table: { category: 'slots', type: { summary } } });
const iconSlot: ArgType = {
  control: 'select',
  options: iconsList,
  table: { category: 'slots', type: { summary: 'ReactNode' } },
};
const classProp: ArgType = {
  control: 'text',
  table: { category: 'props', type: { summary: 'string | array | object' } },
};

export const argTypesData = {
  // Props
  ariaLabel: {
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
  default: slot('ReactNode'),
  startIcon: iconSlot,
  endIcon: iconSlot,
  blockStartIcon: iconSlot,
  blockEndIcon: iconSlot,
  leading: slot('ReactNode'),
  trailing: slot('ReactNode'),
} satisfies Meta<TabOverflowStoryArgs>['argTypes'];

// Story Collection: with DtTabGroup's own stories, as Tab and Tab Panel are.
const meta = {
  title: 'Components/Tabs',
  component: DtTabOverflow,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
} satisfies Meta<TabOverflowStoryArgs>;

export default meta;
type Story = StoryObj<TabOverflowStoryArgs>;

// DtTabOverflow is DtTabGroup's More trigger: it renders only as the overflowTrigger of a group with overflow="menu".
export const TabOverflow: Story = {
  render: args => <TabOverflowDefault {...args} />,
  args: {},
};
