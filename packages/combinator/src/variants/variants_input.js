import { disableAndClearProps, hasNoValue } from '@/src/lib/exclusion_rules';

// descriptionPosition only moves something that renders: a description or a length hint
const nothingToMove = {
  when: {
    description: hasNoValue,
    validate: validate => !(validate?.length?.description && validate?.length?.max),
  },
  whenSlots: { description: hasNoValue },
};

export default {
  defaults: {
    props: {
      labelSize: { tokenCategory: 'typography-size:label' },
    },
  },

  exclusions: [
    {
      when: { showLabel: false },
      hide: { props: ['labelClass', 'labelSize', 'labelStrength'] },
    },
    { ...nothingToMove, disable: { props: ['descriptionPosition'] } },
    // Clearing an untouched default counts as an edit and drops the selected preset
    {
      ...nothingToMove,
      when: { ...nothingToMove.when, descriptionPosition: 'blockEnd' },
      clear: { props: ['descriptionPosition'] },
    },
    {
      when: { type: (type) => type !== 'textarea' },
      ...disableAndClearProps(['autoGrow', 'minRows', 'maxRows']),
    },
    // Disabled but not cleared: `resizable` defaults to true, and a cleared value reads as off.
    {
      when: { type: (type) => type !== 'textarea' },
      disable: { props: ['resizable'] },
    },
    {
      when: { autoGrow: true },
      disable: { props: ['resizable'] },
    },
    {
      when: { type: (type) => type !== 'number' },
      ...disableAndClearProps(['stepButtons']),
    },
  ],

  default: {
    props: {
      label: {
        initialValue: 'Label',
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Placeholder',
      },
    },
  },

  'small input': {
    props: {
      label: {
        initialValue: 'Label',
      },
      size: {
        initialValue: '200',
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Placeholder',
      },
    },
  },

  'with step buttons': {
    props: {
      label: { initialValue: 'Seats' },
      type: { initialValue: 'number' },
      stepButtons: { initialValue: 'end' },
      modelValue: { initialValue: '3' },
    },
  },

  'with split step buttons': {
    props: {
      label: { initialValue: 'Seats' },
      type: { initialValue: 'number' },
      stepButtons: { initialValue: 'split' },
      modelValue: { initialValue: '3' },
    },
  },

  'with start icon': {
    props: {
      label: {
        initialValue: 'Start icon',
      },
      type: {
        initialValue: 'text',
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Placeholder',
      },
    },
    slots: {
      startIcon: {
        initialValue: '<dt-icon-box-select :size="iconSize" />',
      },
    },
  },

  'with start and end icon': {
    props: {
      label: {
        initialValue: 'Start and end icon',
      },
      type: {
        initialValue: 'text',
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Placeholder',
      },
    },
    slots: {
      startIcon: {
        initialValue: '<dt-icon-box-select :size="iconSize" />',
      },
      endIcon: {
        initialValue: '<dt-icon-box-select :size="iconSize" />',
      },
    },
  },

  'with custom label size and strength': {
    props: {
      label: {
        initialValue: 'Label',
      },
      labelStrength: {
        initialValue: 'bold',
      },
      labelSize: {
        initialValue: '100',
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Placeholder',
      },
    },
  },

  disabled: {
    props: {
      label: { initialValue: 'Label' },
      disabled: { initialValue: true },
    },
    attributes: {
      placeholder: { initialValue: 'Placeholder' },
    },
  },

  textarea: {
    props: {
      label: { initialValue: 'Label' },
      type: { initialValue: 'textarea' },
    },
  },

  'auto-grow textarea': {
    props: {
      label: { initialValue: 'Label' },
      type: { initialValue: 'textarea' },
      autoGrow: { initialValue: true },
      minRows: { initialValue: 2 },
      maxRows: { initialValue: 5 },
    },
    attributes: {
      placeholder: { initialValue: 'Placeholder' },
    },
  },

  // Taller text than the field: hover it to see the scrollbar.
  'textarea with scrollbar': {
    metadata: {
      copyNotice: 'Needs app.use(DtScrollbarDirective) and the overlayscrollbars/overlayscrollbars.css stylesheet ' +
        'in the app; see https://dialtone.dialpad.com/components/scrollbar.html#usage.',
      lookupExclude: {
        reason: 'Generated example apps install no directive plugins or stylesheets yet, so the copy would show ' +
          'the native scrollbar. Include it once the generator can set up DtScrollbarDirective and its stylesheet.',
        owner: 'Combinator preset example generator',
      },
    },
    props: {
      label: { initialValue: 'Call notes' },
      type: { initialValue: 'textarea' },
      modelValue: { initialValue: 'Note 1\nNote 2\nNote 3\nNote 4\nNote 5\nNote 6\nNote 7\nNote 8' },
    },
  },

  'with description': {
    props: {
      label: { initialValue: 'Label' },
      description: { initialValue: 'Helpful description text' },
    },
    attributes: {
      placeholder: { initialValue: 'Placeholder' },
    },
  },

  'with description below': {
    props: {
      label: { initialValue: 'Label' },
      description: { initialValue: 'Helpful description text' },
      descriptionPosition: { initialValue: 'blockEnd' },
    },
    attributes: {
      placeholder: { initialValue: 'Placeholder' },
    },
  },

  'search, with clear button': {
    props: {
      type: {
        initialValue: 'search',
      },
      modelValue: {
        initialValue: 'Tokens',
      },
      label: {
        initialValue: 'Search',
      },
      showLabel: {
        initialValue: false,
      },
    },
    attributes: {
      placeholder: {
        initialValue: 'Search Items',
      },
    },
    slots: {
      startIcon: {
        initialValue: '<dt-icon-search :size="iconSize" />',
      },
      endIcon: {
        initialValue: `<dt-stack class="d-pie-25">
  <dt-button kind="muted" importance="clear" size="100" aria-label="Clear search" @click="clear">
    <template #startIcon="{ iconSize }"><dt-icon-close :size="iconSize" /></template>
  </dt-button>
</dt-stack>`,
      },
    },
  },

  'with error': {
    props: {
      label: { initialValue: 'Label' },
      type: { initialValue: 'email' },
      messages: { initialValue: [{ message: 'Please enter a valid email address.', type: 'critical' }] },
    },
  },
};
