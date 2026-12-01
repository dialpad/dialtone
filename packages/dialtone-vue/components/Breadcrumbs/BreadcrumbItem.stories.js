import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtBreadcrumbItem from './BreadcrumbItem.vue';

import DtBreadcrumbItemDefaultTemplate from './BreadcrumbItemDefault.story.vue';

// Default Prop Values
export const argsData = {
  href: '#',
  label: 'Breadcrumb Item',
  selected: false,
};

export const argTypesData = {
  // HTML attributes
  href: {
    description: 'HTML a href attribute',
    type: {
      summary: 'string',
    },
    table: {
      category: 'html attributes',
    },
    control: 'text',
  },
  to: {
    description: 'Vue Router destination (path string or route location object), forwarded to DtLink. ' +
      'Requires Vue Router in the host app. Takes precedence over href when truthy.',
    type: {
      summary: 'string | object',
    },
    table: {
      category: 'html attributes',
    },
    control: 'object',
  },
  replace: {
    description: 'Replaces the current history entry instead of pushing one. Only applies with `to`.',
    type: {
      summary: 'boolean',
    },
    table: {
      category: 'html attributes',
    },
    control: 'boolean',
  },
  label: {
    control: { type: 'text' },
  },
  selected: {
    control: { type: 'boolean' },
  },
  inverted: {
    table: { category: 'Deprecated' },
    description: 'Deprecated.',
  },
};

// Story Collection
export default {
  title: 'Components/Breadcrumbs',
  component: DtBreadcrumbItem,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
  parameters: {
    // Installs a memory router so the `to` control works; see .storybook/preview.js.
    router: true,
  },
};

// Templates
const DefaultTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtBreadcrumbItemDefaultTemplate);

export const BreadcrumbItem = {
  render: DefaultTemplate,
  args: {},
};
