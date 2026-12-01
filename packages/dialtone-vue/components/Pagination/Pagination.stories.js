import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtPagination from './Pagination.vue';

import DtPaginationDefaultTemplate from './PaginationDefault.story.vue';
import DtPaginationVariantsTemplate from './PaginationVariants.story.vue';

// Default Prop Values
export const argsData = {
  ariaLabel: 'pagination',
  totalPages: 5,
  activePage: 1,
  maxVisible: 5,
  showEdges: true,
  onChange: action('change'),
  'onUpdate:activePage': action('update:activePage'),
};

export const argTypesData = {
  // Props
  totalPages: {
    control: {
      type: 'number',
    },
  },
  activePage: {
    control: {
      type: 'number',
    },
  },
  maxVisible: {
    control: {
      type: 'number',
    },
  },
  showEdges: {
    control: {
      type: 'boolean',
    },
  },

  // Action Event Handlers
  onChange: {
    table: {
      disable: true,
    },
  },

  'onUpdate:activePage': {
    table: {
      disable: true,
    },
  },

  change: {
    description: 'Page Change event',
    table: {
      type: { summary: 'event' },
    },
  },

  'update:activePage': {
    description: 'Active page update event, enables v-model:active-page',
    table: {
      type: { summary: 'event' },
    },
  },
};

// Story Collection
export default {
  title: 'Components/Pagination',
  component: DtPagination,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtPaginationDefaultTemplate,
);
const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtPaginationVariantsTemplate,
);

export const Default = {
  render: DefaultTemplate,
  args: {},
  parameters: {
    docs: {
      source: {
        code: `
  <dt-pagination
      :total-pages="totalPages"
      :active-page="activePage"
      :max-visible="maxVisible"
      :aria-label="ariaLabel"
      @change="onChange"
      @update:active-page="onUpdateActivePage"
    />   `,
      },
    },
  },
};

export const Variants = {
  render: VariantsTemplate,
  args: {},

  parameters: {
    docs: {
      source: {
        code: `
   <div class="d-divide-y">
      <div class="d-m-400">
        <p class="d-my-200 d-fs-200 d-fw-bold">
          Separator in the end
        </p>
        <dt-pagination
          :total-pages="10"
          :aria-label="'pagination with separator in the end'"
        />
      </div>
      <div class="d-m-400">
        <p class="d-my-200 d-fs-200 d-fw-bold">
          Separator in the beginning
        </p>
        <dt-pagination
          :total-pages="15"
          :active-page="13"
          :aria-label="'pagination with separator in the beginning'"
        />
      </div>
      <div class="d-m-400">
        <p class="d-my-200 d-fs-200 d-fw-bold">
          Separator on both sides
        </p>
        <dt-pagination
          :total-pages="10"
          :active-page="5"
          :aria-label="'pagination with separator on both sides'"
        />
      </div>
    </div>
  `,
      },
    },
  },
};
