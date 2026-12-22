import { hasNoValue } from '@/src/lib/exclusion_rules';

// descriptionPosition only moves a description that renders
const nothingToMove = {
  when: { description: hasNoValue },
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
      hide: { props: ['labelClass', 'labelSize', 'labelStrength', 'labelChildProps'] },
    },
    { ...nothingToMove, disable: { props: ['descriptionPosition'] } },
    // Clearing an untouched default counts as an edit and drops the selected preset
    {
      ...nothingToMove,
      when: { ...nothingToMove.when, descriptionPosition: 'blockEnd' },
      clear: { props: ['descriptionPosition'] },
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
