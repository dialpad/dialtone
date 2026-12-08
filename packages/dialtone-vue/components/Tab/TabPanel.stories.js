import DtTabPanel from './TabPanel.vue';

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

export const TabPanel = {
  render: (args, { argTypes }) => ({
    components: { DtTabPanel },
    // Props only: an event's argType (DtTab's `focus`) bound as a prop would land on the button as `el.focus`,
    // which Storybook's focus wrapper shares across every element in the page.
    props: Object.keys(argTypes).filter(name => argTypes[name].table?.category !== 'events'),
    provide: {
      groupContext: {
        selected: '1',
        disabled: false,
      },
    },
    template: `<DtTabPanel v-bind="$props">
                Tab panel content
               </DtTabPanel>`,
  }),
};
