import { action } from 'storybook/actions';
import { createTemplateFromVueFile, getIconNames } from '@/common/storybook_utils';
import DtListItem from './ListItem.vue';

import { LIST_ITEM_ROLES, LIST_ITEM_NAVIGATION_TYPES, LIST_ITEM_TYPES } from './ListItemConstants';
import DtListItemDefaultTemplate from './ListItemDefault.story.vue';
import DtListItemCustomTemplate from './ListItemCustom.story.vue';
import DtListItemLinksTemplate from './ListItemLinks.story.vue';

const iconsList = getIconNames();

// Default Prop Values
export const argsData = {
  onClick: action('click'),
};

export const argTypesData = {
  // Slots
  default: {
    description: 'Slot for the main content',
    table: {
      category: 'slots',
      type: { summary: 'VNode' },
    },
    control: {
      type: 'text',
    },
  },
  start: {
    options: iconsList,
    description: 'Slot for the start content',
    table: {
      category: 'slots',
      type: { summary: 'component' },
    },
    control: {
      type: 'select',
      labels: {
        undefined: '(empty)',
      },
    },
  },
  left: {
    table: {
      disable: true,
    },
  },
  end: {
    options: iconsList,
    description: 'Slot for the end content',
    table: {
      category: 'slots',
      type: { summary: 'component' },
    },
    control: {
      type: 'select',
      labels: {
        undefined: '(empty)',
      },
    },
  },
  right: {
    table: {
      disable: true,
    },
  },
  subtitle: {
    description: 'Slot for the content below the main content',
    table: {
      category: 'slots',
      type: { summary: 'VNode' },
    },
    control: {
      type: 'text',
    },
  },
  blockEnd: {
    description: 'Slot for the content below the subtitle',
    table: {
      category: 'slots',
      type: { summary: 'VNode' },
    },
    control: {
      type: 'text',
    },
  },
  bottom: {
    table: {
      disable: true,
    },
  },

  // Props
  id: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'generated unique ID' },
    },
    control: {
      type: 'text',
    },
  },
  role: {
    description: 'listitem: ordinary list content; menuitem: menu action; menuitemradio: persistent mutually exclusive menu choice with selected/aria-checked; option: listbox choice. See Dropdown Menu Roles for parent context.',
    options: LIST_ITEM_ROLES,
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'listitem' },
    },
    control: {
      type: 'select',
    },
  },
  elementType: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'li' },
    },
    control: {
      type: 'text',
    },
  },
  type: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: LIST_ITEM_TYPES.DEFAULT },
    },
    options: Object.values(LIST_ITEM_TYPES),
    control: {
      type: 'select',
    },
  },
  navigationType: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'none' },
    },
    control: {
      type: 'select',
      options: Object.values(LIST_ITEM_NAVIGATION_TYPES),
    },
  },
  disabled: {
    table: {
      type: { summary: 'boolean' },
      defaultValue: { summary: false },
    },
    control: {
      type: 'boolean',
    },
  },
  href: {
    table: {
      category: 'props',
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
    control: {
      type: 'text',
    },
  },
  to: {
    table: {
      category: 'props',
      type: { summary: 'string | object' },
      defaultValue: { summary: 'null' },
    },
    control: {
      type: 'text',
    },
  },
  target: {
    table: {
      category: 'props',
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
    control: {
      type: 'text',
    },
  },
  rel: {
    table: {
      category: 'props',
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
    control: {
      type: 'text',
    },
  },
  replace: {
    table: {
      category: 'props',
      type: { summary: 'boolean' },
      defaultValue: { summary: false },
    },
    control: {
      type: 'boolean',
    },
  },

  // Action Event Handlers
  onClick: {
    table: {
      disable: true,
    },
  },

  click: {
    description: 'Click event fired when clicking on the item',
    table: {
      type: { summary: 'event' },
    },
  },
};

const decorator = () => ({
  template: '<div class="d-w-950"><story /></div>',
});

// Story Collection
export default {
  title: 'Components/List Item',
  component: DtListItem,
  args: argsData,
  argTypes: argTypesData,
  decorators: [decorator],
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtListItemDefaultTemplate);
const CustomTemplate = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtListItemCustomTemplate);
const LinksTemplate = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtListItemLinksTemplate);

export const Default = {
  render: DefaultTemplate,

  args: {
    start: 'globe-2',
    end: 'external-link',
    default: 'Default List Item',
    subtitle: 'Description',
    blockEnd: '<span class="d-badge">Label</span>',
    navigationType: LIST_ITEM_NAVIGATION_TYPES.TAB,
  },
};
Default.parameters = {
  // Lets the `to` control render a router link.
  router: true,
  a11y: {
    config: {
      rules: [
        {
          id: 'aria-allowed-attr',
          enabled: false,
        },
      ],
    },
  },
};

export const Custom = {
  render: CustomTemplate,
  args: {},
  parameters: {
    a11y: Default.parameters.a11y,
  },
};

export const Links = {
  render: LinksTemplate,
  args: {},
  parameters: {
    router: true,
    controls: { disable: true },
    docs: {
      description: {
        story: 'Rows that navigate in an ordinary list. A link row with the default role keeps the link role, so each one sits inside an `li`. For link rows in a menu, see the Dropdown Link Rows story.',
      },
    },
  },
};
