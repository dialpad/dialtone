import { action } from 'storybook/actions';
import { createTemplateFromVueFile, getIconNames } from '@/common/storybook_utils';
import DtSplitButton from './SplitButton.vue';
import DtSplitButtonDefaultTemplate from './SplitButtonDefault.story.vue';
import DtSplitButtonVariantsTemplate from './SplitButtonVariants.story.vue';
import {
  BUTTON_SIZE_MODIFIERS,
  BUTTON_KIND_MODIFIERS,
  BUTTON_IMPORTANCE_MODIFIERS,
  ICON_POSITION_MODIFIERS,
} from '@/components/Button';
import { POPOVER_DIRECTIONS } from '../Popover/PopoverConstants';

const iconsList = getIconNames();

// Set default values at the story level here.
export const argsData = {
  onStartClicked: action('start-clicked'),
  onEndClicked: action('end-clicked'),
  endAriaLabel: 'Open dropdown',
  default: 'Place call',
  dropdownPlacement: 'bottom-end',
  endTooltipText: 'More calling options',
  startIcon: undefined,
  endIcon: undefined,
};

export const argTypesData = {
  // Slots
  startIcon: {
    options: iconsList,
    table: {
      type: { summary: 'VNode' },
    },
    control: {
      type: 'select',
      labels: {
        undefined: '(empty)',
      },
    },
  },

  dropdownList: {
    table: {
      type: { summary: 'VNode' },
    },
  },

  end: {
    table: {
      type: { summary: 'VNode' },
    },
  },

  endIcon: {
    options: iconsList,
    table: {
      type: { summary: 'VNode' },
    },
    control: {
      type: 'select',
      labels: {
        undefined: '(empty)',
      },
    },
  },

  default: {
    table: {
      type: { summary: 'VNode' },
    },
  },

  // Deprecated slots
  alphaIcon: {
    table: { category: 'Deprecated' },
    description: 'Use `startIcon` instead.',
  },
  omega: {
    table: { category: 'Deprecated' },
    description: 'Use `end` instead.',
  },
  omegaIcon: {
    table: { category: 'Deprecated' },
    description: 'Use `endIcon` instead.',
  },

  // Props
  assertiveOnFocus: {
    control: 'boolean',
  },

  disabled: {
    control: 'boolean',
  },

  importance: {
    control: 'select',
    options: Object.keys(BUTTON_IMPORTANCE_MODIFIERS),
  },

  kind: {
    control: 'select',
    options: Object.keys(BUTTON_KIND_MODIFIERS).filter(k => k !== 'inverted'),
  },

  size: {
    control: 'select',
    options: Object.keys(BUTTON_SIZE_MODIFIERS),
  },

  startActive: {
    control: 'boolean',
  },

  startButtonClass: {
    control: 'text',
  },

  startDisabled: {
    control: 'boolean',
  },

  startIconPosition: {
    control: 'select',
    options: Object.keys(ICON_POSITION_MODIFIERS),
  },

  showDivider: {
    control: 'boolean',
  },

  startLoading: {
    control: 'boolean',
  },

  endActive: {
    control: 'boolean',
  },

  endButtonClass: {
    control: 'text',
  },

  endDisabled: {
    control: 'boolean',
  },

  startTo: {
    control: 'text',
  },

  startHref: {
    control: 'text',
  },

  startTarget: {
    control: 'text',
  },

  startRel: {
    control: 'text',
  },

  startReplace: {
    control: 'boolean',
  },

  dropdownPlacement: {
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

  dropdownScrollbar: {
    control: 'boolean',
    table: {
      type: { summary: 'boolean' },
      defaultValue: { summary: 'undefined (the app default, else on)' },
    },
  },

  // Deprecated props
  alphaActive: {
    table: { category: 'Deprecated' },
    description: 'Use `startActive` instead.',
  },
  alphaAriaLabel: {
    table: { category: 'Deprecated' },
    description: 'Use `startAriaLabel` instead.',
  },
  alphaDisabled: {
    table: { category: 'Deprecated' },
    description: 'Use `startDisabled` instead.',
  },
  alphaIconPosition: {
    table: { category: 'Deprecated' },
    description: 'Use `startIconPosition` instead.',
  },
  alphaLabelClass: {
    table: { category: 'Deprecated' },
    description: 'Use `startLabelClass` instead.',
  },
  alphaLoading: {
    table: { category: 'Deprecated' },
    description: 'Use `startLoading` instead.',
  },
  alphaTooltipText: {
    table: { category: 'Deprecated' },
    description: 'Use `startTooltipText` instead.',
  },
  omegaActive: {
    table: { category: 'Deprecated' },
    description: 'Use `endActive` instead.',
  },
  omegaAriaLabel: {
    table: { category: 'Deprecated' },
    description: 'Use `endAriaLabel` instead.',
  },
  omegaDisabled: {
    table: { category: 'Deprecated' },
    description: 'Use `endDisabled` instead.',
  },
  omegaId: {
    table: { category: 'Deprecated' },
    description: 'Use `endId` instead.',
  },
  omegaTooltipText: {
    table: { category: 'Deprecated' },
    description: 'Use `endTooltipText` instead.',
  },

  // Action Event Handlers
  onStartClicked: {
    table: {
      disable: true,
    },
  },

  onEndClicked: {
    table: {
      disable: true,
    },
  },

  onAlphaClicked: {
    table: { category: 'Deprecated' },
    description: 'Use `onStartClicked` instead.',
  },

  onOmegaClicked: {
    table: { category: 'Deprecated' },
    description: 'Use `onEndClicked` instead.',
  },
};

// Story Collection
export default {
  title: 'Components/Split Button',
  component: DtSplitButton,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSplitButtonDefaultTemplate,
);

const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtSplitButtonVariantsTemplate,
);

export const Default = {
  render: DefaultTemplate,

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-250"><story /></dt-stack>`,
    }),
  ],
};

export const WithLink = {
  render: DefaultTemplate,

  args: {
    ...argsData,
    startHref: 'https://dialpad.com',
    startTarget: '_blank',
    startRel: 'noopener noreferrer',
    default: 'Visit Dialpad',
  },

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-250"><story /></dt-stack>`,
    }),
  ],
};

export const WithDropdownScrollbar = {
  render: DefaultTemplate,

  args: {
    ...argsData,
    dropdownOptions: Array.from({ length: 40 }, (_, index) => `Option ${index + 1}`),
  },

  argTypes: { dropdownOptions: { table: { disable: true } } },

  parameters: {
    // The menu is closed in a snapshot, so it would only repeat Default.
    percy: { skip: true },
    docs: {
      description: {
        story: 'A menu taller than the viewport shows the Dialtone scrollbar once it opens. It is on by default; ' +
          'turn `dropdownScrollbar` off to compare with the native scrollbar.',
      },
    },
  },

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-250"><story /></dt-stack>`,
    }),
  ],
};

export const WithRouterLink = {
  render: DefaultTemplate,

  parameters: { router: true },

  args: {
    ...argsData,
    startTo: '/components/button',
    default: 'Go to Button',
  },

  decorators: [
    () => ({
      template: `<dt-stack direction="row" justify="center" align="center" class="d-h-250"><story /></dt-stack>`,
    }),
  ],
};

export const Variants = {
  render: VariantsTemplate,

  parameters: { options: { showPanel: false }, controls: { disable: true } },
};
