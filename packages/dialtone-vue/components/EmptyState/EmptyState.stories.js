import { createTemplateFromVueFile, getIconNames, getIllustrationNames } from '@/common/storybook_utils';
import DtEmptyState from './EmptyState.vue';
import DtEmptyStateDefaultTemplate from './EmptyStateDefault.story.vue';
import DtEmptyStateVariantsTemplate from './EmptyStateVariants.story.vue';
import { EMPTY_STATE_HEADING_LEVELS, EMPTY_STATE_SIZE_MODIFIERS } from './EmptyStateConstants.js';

const illustrationsList = getIllustrationNames();
const iconsList = getIconNames();

export const argTypesData = {
  // Slots
  body: {
    control: 'text',
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },
  icon: {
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
  illustration: {
    options: illustrationsList,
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

  // Props
  illustrationClass: {
    description: 'Pass through classes. Used to customize the illustration container',
  },
  iconClass: {
    description: 'Pass through classes. Used to customize the icon container',
  },
  bodyClass: {
    description: 'Pass through classes. Used to customize the body slot container',
  },
  size: {
    options: Object.keys(EMPTY_STATE_SIZE_MODIFIERS),
    control: {
      type: 'select',
    },
  },
  headerText: {
    control: {
      type: 'text',
    },
  },
  headingLevel: {
    options: [undefined, ...EMPTY_STATE_HEADING_LEVELS],
    control: {
      type: 'select',
      labels: {
        undefined: '(empty)',
      },
    },
  },
  bodyText: {
    control: {
      type: 'text',
    },
  },
};

export const argsData = {
  icon: undefined,
  illustration: undefined,
};

export default {
  title: 'Components/Empty State',
  component: DtEmptyState,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtEmptyStateDefaultTemplate,
);

const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtEmptyStateVariantsTemplate,
);

export const Variants = {
  render: VariantsTemplate,
  parameters: { options: { showPanel: false }, controls: { disable: true } },
  args: {},
};

export const Default = {
  render: DefaultTemplate,

  args: {
    illustration: 'mind',
    size: 400,
    headerText: 'Nothing to see here',
    bodyText: 'Lorem ipsum dolor sit amet consectetur. Diam in aliquam arcu elit pulvinar morbi lorem ac neque.',
    body: '<div class="d-mbs-100 d-stack d-stack--row d-stack--gap-50"><button class="d-btn">Click me</button><button class="d-btn d-btn--primary">Click me</button></div>',
  },
};
