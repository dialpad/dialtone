import {
  DtPopover,
  POPOVER_PADDING_CLASSES,
  POPOVER_ROLES,
  POPOVER_CONTENT_WIDTHS,
  POPOVER_INITIAL_FOCUS_STRINGS,
} from './';
import PopoverDefault from './PopoverDefault.story.vue';
import PopoverVariants from './PopoverVariants.story.vue';
import PopoverIframe from './PopoverIframe.story.vue';
import PopoverInsideDialog from './PopoverInsideDialog.story.vue';
import PopoverZIndex from './PopoverZIndex.story.vue';
import { createTemplateFromVueFile } from '@/common/storybook_utils';

import { action } from 'storybook/actions';
import { POPOVER_DIRECTIONS, POPOVER_STICKY_VALUES } from './PopoverConstants';
import { CONTENT_MODE_ARG_TYPE } from '@/common/mode_constants';
import { DT_BOX_Z_INDEX_VALUES } from '@/components/Box/BoxConstants';

// Default Props for all variations
export const argsData = {
  placement: 'bottom-end',
  contentWidth: null,
  sticky: false,
  offset: [0, 4],
  appendTo: 'body',
  onOpened: action('opened'),
};

export const argTypesData = {
  // Slots
  anchor: {
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },
  content: {
    control: 'text',
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },
  headerContent: {
    name: 'headerContent',
    description: 'Slot for popover header content',
    control: 'text',
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
  },
  footerContent: {
    name: 'footerContent',
    description: 'Slot for popover footer content',
    control: 'text',
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
  },

  // Props
  anchorClass: {
    description: 'Pass through classes. Used to customize the anchor wrapper element',
  },
  id: {
    table: {
      defaultValue: {
        summary: 'generated unique ID',
      },
    },
  },
  padding: {
    options: Object.keys(POPOVER_PADDING_CLASSES),
    control: {
      type: 'select',
    },
  },
  initialFocusElement: {
    options: [...Object.values(POPOVER_INITIAL_FOCUS_STRINGS), '#content-close'],
    control: {
      type: 'select',
    },
  },
  role: {
    options: POPOVER_ROLES,
    control: {
      type: 'select',
    },
  },
  placement: {
    options: POPOVER_DIRECTIONS,
    control: {
      type: 'select',
    },
    table: {
      defaultValue: {
        summary: 'bottom-end',
      },
    },
  },
  contentMode: CONTENT_MODE_ARG_TYPE,
  contentWidth: {
    options: POPOVER_CONTENT_WIDTHS,
    control: {
      type: 'select',
    },
  },
  sticky: {
    options: POPOVER_STICKY_VALUES,
    control: {
      type: 'select',
    },
    table: {
      defaultValue: {
        summary: 'false',
      },
    },
  },
  transition: {
    options: ['', 'fade', 'pop', 'shake'],
    control: {
      type: 'select',
    },
  },
  appendTo: {
    table: {
      defaultValue: {
        summary: 'body',
      },
    },
  },
  zIndex: {
    options: DT_BOX_Z_INDEX_VALUES,
    control: {
      type: 'select',
    },
  },

  // Events
  onOpened: {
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
    description: `emitted when popover is shown or hidden.`,
    table: {
      type: {
        summary: 'event',
      },
    },
  },
};

export default {
  title: 'Components/Popover',
  component: DtPopover,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.Data$/,
};

const Template = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, PopoverDefault);
const TemplateVariants = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, PopoverVariants);
const TemplateIFrame = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, PopoverIframe);
const TemplateInsideDialog = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, PopoverInsideDialog);
const TemplateZIndex = (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, PopoverZIndex);

export const Default = {
  render: Template,
  args: {},

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-500"><story /></dt-stack>`,
    }),
  ],
};

export const Variants = {
  render: TemplateVariants,
  args: {},

  parameters: {
    options: {
      showPanel: false,
    },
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

    percy: {
      args: {
        open: true,
      },
    },
  },
};

export const IframeTest = {
  render: TemplateIFrame,

  args: {
    placement: 'top-end',
  },

  parameters: {
    options: {
      showPanel: false,
    },

    percy: {
      args: {
        open: true,
      },
    },
  },
};

export const InsideDialog = {
  render: TemplateInsideDialog,

  args: {
    open: false,
    popoverOpen: false,
    tooltipOpen: false,
  },

  parameters: {
    options: {
      showPanel: false,
    },

    percy: {
      args: {
        open: true,
        popoverOpen: true,
        tooltipOpen: true,
      },
    },
  },
};

export const ZIndex = {
  render: TemplateZIndex,
  args: {},

  parameters: {
    options: {
      showPanel: false,
    },

    // Every popover starts closed, so there is nothing to compare.
    percy: {
      skip: true,
    },
  },
};
