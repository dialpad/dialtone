import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtDropdown from './Dropdown.vue';

import DtDropdownDefaultTemplate from './DropdownDefault.story.vue';
import DtDropdownControlledArrowsTemplate from './DropdownControlledArrows.story.vue';
import DtDropdownMenuRolesTemplate from './DropdownMenuRoles.story.vue';
import DtDropdownMenuCheckboxesTemplate from './DropdownMenuCheckboxes.story.vue';
import DtDropdownLinkRowsTemplate from './DropdownLinkRows.story.vue';
import DtDropdownVariantsTemplate from './DropdownVariants.story.vue';
import DtDropdownScrollbarTemplate from './DropdownScrollbar.story.vue';
import DtDropdownScrollbarChecksTemplate from './DropdownScrollbarChecks.story.vue';
import { wheelCheck, shrinkCheck, overscrollCheck, modalLockCheck } from './DropdownScrollbarChecks.story';
import { LIST_ITEM_NAVIGATION_TYPES } from '../ListItem/ListItemConstants';
import { POPOVER_CONTENT_WIDTHS } from '../Popover';
import { DROPDOWN_PADDING_CLASSES } from './DropdownConstants';
import { POPOVER_DIRECTIONS } from '../Popover/PopoverConstants';
import { CONTENT_MODE_ARG_TYPE } from '@/common/mode_constants';

// Default Prop Values
export const argsData = {
  onHighlight: action('highlight'),
  onOpened: action('opened'),
  navigationType: 'arrow-keys',
  placement: 'bottom',
  appendTo: 'body',
  padding: 'none',
  contentWidth: '',
};

export const argTypesData = {
  // Slots
  anchor: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },
  list: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },
  footer: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },

  // Props
  contentMode: CONTENT_MODE_ARG_TYPE,
  navigationType: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'arrow-keys' },
    },
    options: Object.values(LIST_ITEM_NAVIGATION_TYPES),
    control: {
      type: 'select',
    },
  },
  listId: {
    table: {
      defaultValue: {
        summary: 'generated unique ID',
      },
    },
  },
  placement: {
    options: POPOVER_DIRECTIONS,
    control: {
      type: 'select',
    },
    table: {
      defaultValue: {
        summary: 'bottom',
      },
    },
  },
  appendTo: {
    table: {
      defaultValue: {
        summary: 'body',
      },
    },
  },
  padding: {
    options: Object.keys(DROPDOWN_PADDING_CLASSES),
    control: {
      type: 'select',
    },
  },
  contentWidth: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
    options: POPOVER_CONTENT_WIDTHS,
    control: {
      type: 'select',
    },
  },
  scrollbar: {
    table: {
      category: 'props',
      type: { summary: 'boolean' },
      defaultValue: { summary: 'undefined (the app default, else off)' },
    },
    control: {
      type: 'boolean',
    },
  },
  initialHighlightId: {
    table: {
      category: 'props',
      type: { summary: 'string' },
      defaultValue: { summary: 'undefined' },
    },
    control: {
      type: 'text',
    },
  },

  // Action Event Handlers
  onOpened: {
    table: {
      disable: true,
    },
  },
  onHighlight: {
    table: {
      disable: true,
    },
  },
  'update:open': {
    table: {
      disable: true,
    },
  },

  opened: {
    description: `emitted when dropdown is shown or hidden.`,
    table: {
      type: { summary: 'event' },
    },
  },
  highlight: {
    description: 'Event fired when the highlight changes',
    table: {
      type: { summary: 'event' },
    },
  },
};

// Story Collection
export default {
  title: 'Components/Dropdown',
  component: DtDropdown,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtDropdownDefaultTemplate,
);
const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtDropdownVariantsTemplate,
);

export const Default = {
  render: DefaultTemplate,
  args: {},

  parameters: {
    percy: {
      args: {
        open: true,
      },
    },
  },

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-250"><story /></dt-stack>`,
    }),
  ],
};

export const Variants = {
  render: VariantsTemplate,
  args: {},

  parameters: {
    ...Default.parameters,
    options: { showPanel: false },
    controls: { disable: true },
    // The context-menu example's anchor is a plain div, which takes the popover's aria-expanded.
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
  },

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center"><story /></dt-stack>`,
    }),
  ],
};

export const MenuRoles = {
  render: (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtDropdownMenuRolesTemplate),
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'ListItem defaults to ordinary list content. Menu actions explicitly use menuitem; persistent mutually exclusive menu choices explicitly use menuitemradio and consumer-owned selected state. Highlight moves focus without changing checked state. Listbox choices remain option.',
      },
    },
  },
};

export const MenuCheckboxes = {
  render: (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtDropdownMenuCheckboxesTemplate),
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'A menu where you can turn several apps on and off. A radio row picks one; checkbox rows turn on as many as you like. Each row uses role="menuitemcheckbox" and selected, and the menu stays open while you change them.',
      },
    },
  },
};

export const LinkRows = {
  render: (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtDropdownLinkRowsTemplate),
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    router: true,
    docs: {
      description: {
        story: 'Menu rows that navigate. `to` renders a router link and `href` an anchor; Enter and a click follow the link once, and modified clicks are left to the browser. A disabled link row has no destination, so no mouse button opens it.',
      },
    },
  },
};

export const Scrollbar = {
  render: (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtDropdownScrollbarTemplate),
  args: { scrollbar: true, visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'A menu with more items than fit shows the Dialtone scrollbar, so people can see there are more below. It is created just after the menu first opens and fades in, with no wrapper element around the list; creating it can move the menu\'s children out and back, so an `iframe` in the menu can reload once. The app needs `app.use(DtScrollbarDirective)` and the `overlayscrollbars/overlayscrollbars.css` stylesheet. Turn `scrollbar` off to compare with the native scrollbar.',
      },
    },
  },
};

// Browser checks for the Dialtone scrollbar, played by the Storybook test runner in CI (see
// DropdownScrollbarChecks.story.js, kept out of the published library like other story files); hidden from the
// sidebar, the docs page and Percy (their plays open and close menus, so a snapshot would depend on when it's
// taken). Each is a plain object: Storybook reads `tags` statically, so they can't come from a shared factory.
const scrollbarCheckRender = (args, { argTypes }) => (
  createTemplateFromVueFile(args, argTypes, DtDropdownScrollbarChecksTemplate)
);

export const ScrollbarWheelCheck = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: wheelCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarShrinkCheck = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: shrinkCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarOverscrollCheck = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: overscrollCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarModalLockCheck = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: modalLockCheck,
  parameters: { percy: { skip: true } },
};

export const ControlledArrows = {
  render: (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, DtDropdownControlledArrowsTemplate),
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'The boolean-open menu accepts anchor arrows synchronously in its own emitted keydown callback and checks the target. Turn acceptance off to ignore arrows, then click the trigger to verify pointer opening retains dialog focus.',
      },
    },
  },
};
