import DtTab from './Tab.vue';
import { action } from 'storybook/actions';

// Default Prop Values
export const argsData = {
  id: '1',
  panelId: '1',
  selected: true,
};

export const argTypesData = {
};

// Story Collection
export default {
  title: 'Components/Tabs',
  component: DtTab,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
  parameters: {
    a11y: {
      config: {
        rules: [
          {
            id: 'aria-required-parent',
            enabled: false,
          },
        ],
      },
    },
  },
};

export const Tab = {
  render: (args, { argTypes }) => ({
    components: { DtTab },
    // Props only: an event's argType (DtTab's `focus`) bound as a prop would land on the button as `el.focus`,
    // which Storybook's focus wrapper shares across every element in the page.
    props: Object.keys(argTypes).filter(name => argTypes[name].table?.category !== 'events'),
    provide: {
      setFocus: action('setFocus'),
      changeContentPanel: action('changeContentPanel'),
      groupContext: {
        selected: '',
        disabled: false,
      },
    },
    template: `<DtTab v-bind="$props">
                Tab
               </DtTab>`,
  }),
};
