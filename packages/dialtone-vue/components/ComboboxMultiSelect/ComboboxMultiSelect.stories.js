import { h, mergeProps } from 'vue';
import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtComboboxMultiSelect from './ComboboxMultiSelect.vue';
import DtChip from '@/components/Chip/Chip.vue';
import DtAvatar from '@/components/Avatar/Avatar.vue';

import DtComboboxMultiSelectDefaultTemplate from './ComboboxMultiSelectDefault.story.vue';
import { CHIP_SIZES } from './ComboboxMultiSelectConstants';
import { ITEMS_LIST_DATA } from './ComboboxMultiSelectStoryConstants';

const NUMERIC_SIZE_OPTIONS = Object.keys(CHIP_SIZES)
  .filter(size => !Number.isNaN(Number(size)))
  .map(Number);

// Default Prop Values
export const argsData = {
  label: 'Label Text',
  showLabel: true,
  listMaxHeight: '300px',
  loading: false,
  loadingMessage: 'loading...',
  selectedItems: [],
  maxSelected: 0,
  maxSelectedMessage: [],
  hasSuggestionList: true,
  appendTo: 'body',
  showList: null,
  disabled: false,
  onInput: action('input'),
  onSelect: action('select'),
  onRemove: action('remove'),
  onMaxSelected: action('maxSelected'),
  onComboboxHighlight: action('comboboxHighlight'),
  onFocus: action('focus'),
  onKeydown: action('keydown'),
  onChipKeydown: action('chip-keydown'),
  onEscape: action('escape'),
  onEnter: action('enter'),
};

export const argTypesData = {
  // Slots
  list: {
    description: 'Slot for the list',
    control: 'text',
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
  },
  header: {
    description: 'Slot for popover header content',
    control: 'text',
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
  },
  chip: {
    description: 'Slot for each selected item\'s chip. Bind the chipProps slot prop onto a DtChip.',
    control: false,
    table: {
      category: 'slots',
      type: {
        summary: '{ item, index, chipProps, size, disabled, removeLabel, remove }',
      },
    },
  },
  footer: {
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
  label: {
    control: {
      type: 'text',
    },
  },
  description: {
    control: {
      type: 'text',
    },
  },
  disabled: {
    control: {
      type: 'boolean',
    },
  },
  appendTo: {
    table: {
      defaultValue: {
        summary: 'body',
      },
    },
  },
  size: {
    control: {
      type: 'select',
    },
    options: NUMERIC_SIZE_OPTIONS,
  },

  showLabel: {
    control: { type: 'boolean' },
  },
  showList: {
    control: { type: 'boolean' },
  },
  listMaxHeight: {
    control: { type: 'text' },
  },
  loading: {
    control: { type: 'boolean' },
  },
  loadingMessage: {
    control: { type: 'text' },
  },
  selectedItems: {
    control: 'object',
  },
  maxSelected: {
    control: { type: 'number' },
  },
  maxSelectedMessage: {
    control: 'object',
  },
  hasSuggestionList: {
    control: { type: 'boolean' },
  },
  collapseOnFocusOut: {
    control: { type: 'boolean' },
  },
  chipProps: {
    control: 'object',
  },
  inputWrapperClass: {
    description: 'Additional class name for the input wrapper element.',
  },

  // Action Event Handlers
  onEscape: {
    table: {
      disable: true,
    },
  },
  onEnter: {
    table: {
      disable: true,
    },
  },
  onKeydown: {
    table: {
      disable: true,
    },
  },
  onChipKeydown: {
    table: {
      disable: true,
    },
  },
  onHighlight: {
    table: {
      disable: true,
    },
  },
  onInput: {
    table: {
      disable: true,
    },
  },
  onSelect: {
    table: {
      disable: true,
    },
  },
  onMaxSelected: {
    table: {
      disable: true,
    },
  },

  onRemove: {
    table: {
      disable: true,
    },
  },

  select: {
    description: 'Select item event',
    table: {
      type: { summary: 'event' },
    },
  },

  onComboboxHighlight: {
    table: {
      disable: true,
    },
  },
  dialogClass: {
    description: 'Additional class for the popover dialog element.',
    control: {
      type: 'text',
    },
  },
};

// Story Collection
export default {
  title: 'Components/Combobox Multi-Select',
  component: DtComboboxMultiSelect,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const Template = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtComboboxMultiSelectDefaultTemplate,
);

export const Default = {
  render: Template,
};

export const WithMaxSelectValidation = {
  render: Template,

  args: {
    description: 'Select up to 2 options.',
    maxSelected: 2,
    selectedItems: ['item12', 'item13', 'item14'],
    maxSelectedMessage: [{ message: 'More than 2 selected', type: 'critical' }],
  },

  parameters: {
    a11y: {
      config: {
        rules: [
          {
            id: 'color-contrast',
            enabled: false,
          },
          {
            id: 'label',
            enabled: false,
          },
        ],
      },
    },
    percy: {
      args: {
        showList: true,
      },
    },
  },
};

export const DuplicatedNames = {
  render: Template,

  args: {
    selectedItems: ['item12', 'item12', 'item12'],
  },
};

export const WithCollapseOnFocusOut = {
  render: Template,

  args: {
    selectedItems: ITEMS_LIST_DATA.map(item => item.value),
    collapseOnFocusOut: true,
  },
};

export const WithStyledInput = {
  render: Template,

  args: {
    selectedItems: ['item12', 'item13', 'item14'],
    inputWrapperClass: ['d-ba-none', 'd-bgc-primary'],
  },
};

const PEOPLE = ['Jaqueline Nackos', 'Ahmed Khan', 'Mei Lin'];

export const WithPeopleChips = {
  render: Template,

  args: {
    selectedItems: [...PEOPLE],
    chipProps: { variant: 'people' },
  },
};

// Renders a people chip with an avatar for a person and a default chip for anything else.
const PeopleOrDefaultChip = ({ item, chipProps }) => {
  const isPerson = PEOPLE.includes(item);
  return h(
    DtChip,
    mergeProps(chipProps, { variant: isPerson ? 'people' : 'default' }),
    {
      default: () => item,
      ...(isPerson && { startAvatar: () => h(DtAvatar, { fullName: item }) }),
    },
  );
};

export const WithChipSlot = {
  render: Template,

  args: {
    selectedItems: ['Jaqueline Nackos', 'item12', 'Mei Lin'],
    chip: PeopleOrDefaultChip,
  },
};
