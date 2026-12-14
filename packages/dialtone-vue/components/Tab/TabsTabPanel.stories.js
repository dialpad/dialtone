import DtTabPanel from './TabPanel.vue';
import DtTabPanelDefaultTemplate from './TabPanelDefault.story.vue';
import { createTemplateFromVueFile } from '@/common/storybook_utils';

// Default Prop Values
export const argsData = {
  id: '1',
  tabId: '1',
};

export const argTypesData = {
};

// Story Collection
export default {
  title: 'Components/Tabs',
  component: DtTabPanel,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtTabPanelDefaultTemplate);

export const TabPanel = {
  render: DefaultTemplate,
  args: {},
};
