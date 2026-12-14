import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtBreadcrumbs from './Breadcrumbs.vue';

import DtBreadcrumbsDefaultTemplate from './BreadcrumbsDefault.story.vue';
import DtBreadcrumbsVariantsTemplate from './BreadcrumbsVariants.story.vue';
import DtBreadcrumbsRouterDestinationsTemplate from './BreadcrumbsRouterDestinations.story.vue';

const RouteView = { render: () => null };

// Memory-router routes for the Breadcrumbs stories (see .storybook/preview.js); `team` is named so
// route objects such as `{ name: 'team' }` resolve in the controls too.
export const routerParametersData = {
  routes: [
    { path: '/', component: RouteView },
    { path: '/settings', component: RouteView, children: [{ path: 'team', name: 'team', component: RouteView }] },
  ],
};

// Default Prop Values
export const argsData = {
  breadcrumbs: [
    {
      href: '#',
      label: 'Root',
    },
    {
      href: '#',
      label: 'Section',
    },
    {
      href: '#',
      label: 'Section',
    },
    {
      href: '#',
      label: 'Section',
    },
    {
      href: '#',
      label: 'Current Page',
      selected: true,
    },
  ],
};

export const argTypesData = {
  // Slots
  default: {
    control: 'text',
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },

  // Props
  breadcrumbs: {
    control: 'object',
    table: {
      type: {
        summary: '{ label: string, href?: string, to?: string | object, replace?: boolean, selected?: boolean }[]',
      },
      defaultValue: {
        summary: '[]',
      },
    },
  },
  ariaLabel: {
    control: { type: 'text' },
  },
  inverted: {
    table: { category: 'Deprecated' },
    description: 'Deprecated.',
  },
};

// Story Collection
export default {
  title: 'Components/Breadcrumbs',
  component: DtBreadcrumbs,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
  parameters: {
    router: routerParametersData,
  },
};

// Templates
const DefaultTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtBreadcrumbsDefaultTemplate);
const VariantsTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtBreadcrumbsVariantsTemplate);
const RouterDestinationsTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, DtBreadcrumbsRouterDestinationsTemplate);

export const Default = {
  render: DefaultTemplate,
  args: {},
};

export const Variants = {
  render: VariantsTemplate,
  args: {},

  parameters: {
    options: {
      showPanel: false,
    },
    a11y: {
      config: {
        rules: [
          {
            id: 'landmark-unique',
            enabled: false,
          },
        ],
      },
    },
  },
};

export const RouterDestinations = {
  render: RouterDestinationsTemplate,
  args: {},

  parameters: {
    router: { ...routerParametersData, start: '/settings' },
    controls: { disable: true },
  },
};
