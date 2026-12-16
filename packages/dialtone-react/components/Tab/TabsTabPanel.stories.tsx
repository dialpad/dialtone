import type { Meta, StoryObj } from '@storybook/react-vite';
import { DtBox } from '../Box';
import { DtText } from '../Text';
import { DEFAULT_TAB_GROUP_STATE, TabGroupContext } from './TabGroupContext';
import { DtTabPanel, type DtTabPanelProps } from './TabPanel';

// Default Prop Values
export const argsData = {
  id: '1',
  tabId: '1',
} satisfies Partial<DtTabPanelProps>;

export const argTypesData = {
} satisfies Meta<DtTabPanelProps>['argTypes'];

// Story Collection
const meta = {
  title: 'Components/Tabs',
  component: DtTabPanel,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
} satisfies Meta<DtTabPanelProps>;

export default meta;
type Story = StoryObj<DtTabPanelProps>;

// TabPanelDefault.story.vue: a panel shows when its group selects it, so the story stands in for the group and selects
// the panel's own id, outside any DtTabGroup.
export const TabPanel: Story = {
  render: ({ id, tabId, hidden, tabPanelClass }) => (
    <TabGroupContext.Provider
      value={{
        groupContext: { ...DEFAULT_TAB_GROUP_STATE, selected: id, disabled: false },
        setFocus: () => {},
        setSelected: () => {},
      }}
    >
      {/* The docs site's placeholder panel. DtBox has no border-style prop, so the dashed style is the one utility. */}
      <DtBox
        borderWidth="200"
        borderColor="subtle"
        paddingBlock="800"
        paddingInline="200"
        className="d-bas-dashed"
      >
        <DtTabPanel
          id={id}
          tabId={tabId}
          hidden={hidden}
          tabPanelClass={tabPanelClass}
        >
          <DtText
            as="p"
            variant="code-xs"
            tone="muted"
            align="center"
          >
            <strong>Tab</strong>
            {' '}
            panel content
          </DtText>
        </DtTabPanel>
      </DtBox>
    </TabGroupContext.Provider>
  ),
};
