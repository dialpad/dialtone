import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { DtBox } from '../Box';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtTab } from './Tab';
import { DtTabGroup, type DtTabGroupChangeEvent, type DtTabGroupProps } from './TabGroup';
import { DtTabPanel } from './TabPanel';
import { TAB_LIST_SIZES, TAB_ORIENTATIONS, TAB_OVERFLOWS, TAB_SPREADS } from './TabsConstants';
import { TAB_LABEL_LENGTHS, TAB_SELECTED_POSITIONS } from './TabsOverflowStoryConstants';
import {
  menuVerticalPlay,
  overflowMenuClippedPlay,
  overflowMenuLongPlay,
  overflowMenuPlay,
  scrollPlay,
} from './TabsOverflowPlays.story';
import {
  TabsMenu,
  TabsMenuClipped,
  TabsMenuLong,
  TabsMenuVertical,
  TabsOverflowPlayground,
  TabsScroll,
  TabsStoryPanels,
  overflowMode,
  type TabsOverflowStoryArgs,
} from './TabsOverflowTemplates.story';

// Slots are args named as in Vue: `default` (the panels' content) and `tabs` (the tabs' content). Vue's template
// renders them through v-html, so they are HTML strings.
type TabsStoryArgs = Omit<DtTabGroupProps, 'children' | 'tabs' | 'overflow'> & TabsOverflowStoryArgs & {
  default?: string;
  tabs?: string;
};

// Default Prop Values
export const argsData = {
  size: 300,
  spread: 'none',
  onChange: action('change'),
} satisfies Partial<TabsStoryArgs>;

export const argTypesData = {
  // Slots
  default: {
    control: 'text',
    table: {
      type: {
        summary: 'ReactNode',
      },
    },
  },
  tabs: {
    control: 'text',
    table: {
      type: {
        summary: 'ReactNode',
      },
    },
  },

  // Props
  size: {
    options: TAB_LIST_SIZES,
    control: {
      type: 'select',
    },
  },
  spread: {
    options: TAB_SPREADS,
    control: {
      type: 'select',
    },
  },
  overflow: {
    options: TAB_OVERFLOWS,
    control: {
      type: 'select',
    },
    table: {
      type: { summary: 'string' },
    },
  },

  // Action Event Handlers
  onChange: {
    description:
      'Change tab event with the arguments: `selected` id of the current tab and `disabled` value',
    table: {
      disable: true,
    },
  },
} satisfies Meta<TabsStoryArgs>['argTypes'];

// Story Collection
const meta = {
  title: 'Components/Tabs',
  component: DtTabGroup,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
} satisfies Meta<TabsStoryArgs>;

export default meta;
type Story = StoryObj<TabsStoryArgs>;

// Renders an HTML string as Vue's v-html does, on the <p> Vue binds it to.
const htmlParagraph = (value: string | undefined, fallback: string): ReactNode => (value
  ? <p dangerouslySetInnerHTML={{ __html: value }} />
  : <p>{fallback}</p>);

function validateChange (event: DtTabGroupChangeEvent) {
  if (!confirm('You might lose changes, change tab?')) {
    event.preventDefault();
  }
}

const defaultPanels = [
  { id: '2', tabId: '1', label: 'First' },
  { id: '4', tabId: '3', label: 'Second' },
  { id: '6', tabId: '5', label: 'Third' },
];

const variantsPanels = [
  { id: '1', panelId: '2', label: 'First', disabled: false, href: undefined, icon: undefined, count: undefined },
  { id: '3', panelId: '4', label: 'Second', disabled: false, href: undefined, icon: undefined, count: undefined },
  { id: '5', panelId: '6', label: 'Third', disabled: false, href: undefined, icon: undefined, count: undefined },
];

// TabsDefault.story.vue
function TabsDefault ({ default: defaultSlot, tabs, ...args }: TabsStoryArgs) {
  return (
    <div>
      <DtTabGroup
        size={args.size}
        spread={args.spread}
        overflow={overflowMode(args.overflow)}
        borderless={args.borderless}
        disabled={args.disabled}
        tabListClass={args.tabListClass}
        tabListChildProps={args.tabListChildProps}
        onBeforeChange={validateChange}
        onChange={args.onChange}
        tabs={(
          <>
            <DtTab
              id="1"
              panelId="2"
              selected
            >
              {htmlParagraph(tabs, 'First')}
            </DtTab>
            <DtTab
              id="3"
              panelId="4"
            >
              {htmlParagraph(tabs, 'Second')}
            </DtTab>
            <DtTab
              id="5"
              panelId="6"
              label="Third Label"
            >
              {htmlParagraph(tabs, 'Third')}
            </DtTab>
          </>
        )}
      >
        {/* The docs site's placeholder panel; the default slot control replaces the placeholder text. */}
        <DtBox
          borderWidth="200"
          borderColor="subtle"
          paddingBlock="800"
          paddingInline="200"
          className="d-bas-dashed"
        >
          {defaultPanels.map(panel => (
            <DtTabPanel
              key={panel.id}
              id={panel.id}
              tabId={panel.tabId}
            >
              {defaultSlot
                ? (
                    <DtText as="div">
                      <span dangerouslySetInnerHTML={{ __html: defaultSlot }} />
                    </DtText>
                  )
                : (
                    <DtText
                      as="p"
                      variant="code-xs"
                      tone="muted"
                      align="center"
                    >
                      <strong>{panel.label}</strong>
                      {' '}
                      tab content panel
                    </DtText>
                  )}
            </DtTabPanel>
          ))}
        </DtBox>
      </DtTabGroup>
    </div>
  );
}

const variantsTabs: { description: string; propsToBind: Partial<DtTabGroupProps> }[] = [
  {
    description: 'Default tabs',
    propsToBind: {},
  },
  {
    description: 'Small size tabs',
    propsToBind: {
      size: 'sm',
    },
  },
  {
    description: 'Borderless tabs',
    propsToBind: {
      borderless: true,
    },
  },
  {
    description: 'Disabled tabs',
    propsToBind: {
      disabled: true,
    },
  },
  {
    description: 'Spread grow tabs',
    propsToBind: {
      spread: 'grow',
    },
  },
  {
    description: 'Spread equal tabs',
    propsToBind: {
      spread: 'equal',
    },
  },
];

// TabsVariants.story.vue
function TabsVariants () {
  return (
    <DtStack gap="100">
      {variantsTabs.map((variant, i) => (
        <div key={i}>
          <p className="d-fw-bold d-mbe-100">
            {variant.description}
          </p>
          <DtTabGroup
            {...variant.propsToBind}
            className="d-mbe-100"
            tabs={(
              <>
                <DtTab
                  id={`${i}1`}
                  panelId={`${i}2`}
                  selected
                >
                  First
                </DtTab>
                <DtTab
                  id={`${i}3`}
                  panelId={`${i}4`}
                >
                  Second
                </DtTab>
                <DtTab
                  id={`${i}5`}
                  panelId={`${i}6`}
                  label="Third Label"
                >
                  Third
                </DtTab>
              </>
            )}
          >
            <TabsStoryPanels tabs={variantsPanels} prefix={`${i}`} />
          </DtTabGroup>
        </div>
      ))}
    </DtStack>
  );
}

export const Default: Story = {
  render: args => <TabsDefault {...args} />,
  args: {},
};

export const Variants: Story = {
  render: () => <TabsVariants />,
  args: {},
  parameters: { options: { showPanel: false }, controls: { disable: true } },
};

// overflow="scroll": a row, and a column beside a full-width panel, each arriving on a tab far down.
export const OverflowScroll: Story = {
  render: args => <TabsScroll {...args} />,
  args: {},
  parameters: { controls: { include: ['size', 'spread'] } },
  play: scrollPlay,
};

// The same, right to left.
export const OverflowScrollRightToLeft: Story = {
  render: args => <TabsScroll {...args} />,
  args: { rtl: true },
  parameters: { controls: { include: ['size', 'spread'] } },
  play: scrollPlay,
};

export const OverflowMenu: Story = {
  render: args => <TabsMenu {...args} />,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: overflowMenuPlay,
};

export const OverflowMenuClipped: Story = {
  render: args => <TabsMenuClipped {...args} />,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: overflowMenuClippedPlay,
};

export const OverflowMenuLong: Story = {
  render: args => <TabsMenuLong {...args} />,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: overflowMenuLongPlay,
};

export const OverflowMenuVertical: Story = {
  render: args => <TabsMenuVertical {...args} />,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: menuVerticalPlay,
};

export const OverflowMenuVerticalRightToLeft: Story = {
  render: args => <TabsMenuVertical {...args} />,
  args: { rtl: true },
  parameters: { controls: { include: ['size'] } },
  play: menuVerticalPlay,
};

// A resizable box for trying every overflow setting by hand. The readout under it reports what the row shows.
export const OverflowPlayground: Story = {
  render: args => <TabsOverflowPlayground {...args} />,
  args: {
    overflow: 'scroll',
    orientation: 'horizontal',
    size: 300,
    spread: 'none',
    rtl: false,
    tabCount: 12,
    labelLength: 'short',
    selectedPosition: 'far down',
    disabledTabs: false,
    linkTabs: false,
    icons: false,
    counts: false,
    trigger: 'default',
  },
  argTypes: {
    overflow: { options: ['unset', ...TAB_OVERFLOWS], control: { type: 'select' } },
    orientation: { options: TAB_ORIENTATIONS, control: { type: 'select' } },
    rtl: { control: 'boolean', description: 'Right-to-left (dir="rtl" on the container).' },
    tabCount: { control: { type: 'range', min: 1, max: 20, step: 1 }, description: 'How many tabs.' },
    labelLength: { options: TAB_LABEL_LENGTHS, control: { type: 'select' }, description: 'Tab label lengths.' },
    selectedPosition: {
      options: TAB_SELECTED_POSITIONS,
      control: { type: 'select' },
      description: 'Which tab starts selected.',
    },
    disabledTabs: { control: 'boolean', description: 'Every fourth tab disabled.' },
    linkTabs: { control: 'boolean', description: 'Tabs are links (href).' },
    icons: { control: 'boolean', description: 'A start icon in each tab.' },
    counts: { control: 'boolean', description: 'A count badge in some tabs.' },
    trigger: {
      options: ['default', 'combined', 'kebab'],
      control: { type: 'select' },
      description: 'For overflow="menu": the default More, More with the hidden tabs\' unread total as a badge, or an '
        + 'icon-only More.',
    },
  },
  parameters: { options: { showPanel: true } },
};
