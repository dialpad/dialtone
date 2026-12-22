import { disableAndClearProps, hasNoValue } from '@/src/lib/exclusion_rules';

export default {
  defaults: {
    props: {
      labelSize: { tokenCategory: 'typography-size:label' },
    },
  },

  exclusions: [
    {
      when: { showLabel: false },
      hide: { props: ['labelClass', 'labelSize', 'labelStrength', 'labelChildProps'] },
    },
    // descriptionPosition only moves a description that renders
    {
      when: { description: hasNoValue },
      whenSlots: { description: hasNoValue },
      ...disableAndClearProps(['descriptionPosition']),
    },
  ],

  default: {
    props: {
      label: {
        initialValue: 'Label',
      },
      options: {
        initialValue: [
          { value: 1, label: 'Option 1' },
          { value: 2, label: 'Option 2' },
          { value: 3, label: 'Option 3' },
        ],
      },
    },
    attributes: {
      value: {
        initialValue: '1',
      },
    },
  },

  'with description': {
    props: {
      label: { initialValue: 'Label' },
      description: { initialValue: 'Optional description text' },
      options: {
        initialValue: [
          { value: 1, label: 'Option 1' },
          { value: 2, label: 'Option 2' },
          { value: 3, label: 'Option 3' },
        ],
      },
    },
  },

  'with description below': {
    props: {
      label: { initialValue: 'Label' },
      description: { initialValue: 'Optional description text' },
      descriptionPosition: { initialValue: 'blockEnd' },
      options: {
        initialValue: [
          { value: 1, label: 'Option 1' },
          { value: 2, label: 'Option 2' },
          { value: 3, label: 'Option 3' },
        ],
      },
    },
  },

  'positive validation': {
    props: {
      label: { initialValue: 'Label' },
      options: {
        initialValue: [
          { value: 1, label: 'Option 1' },
          { value: 2, label: 'Option 2' },
          { value: 3, label: 'Option 3' },
        ],
      },
      messages: { initialValue: [{ message: 'Positive validation message', type: 'positive' }] },
    },
  },

  'with custom label size and strength': {
    props: {
      label: { initialValue: 'Label' },
      labelSize: { initialValue: '100' },
      labelStrength: { initialValue: 'normal' },
      options: {
        initialValue: [
          { value: 1, label: 'Option 1' },
          { value: 2, label: 'Option 2' },
          { value: 3, label: 'Option 3' },
        ],
      },
    },
  },
};
