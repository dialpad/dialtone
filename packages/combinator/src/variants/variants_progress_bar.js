export default {
  defaults: {
    props: {
      value: { slider: { min: 0, max: 100, step: 1, suffix: '%' } },
      kind: { tokenCategory: 'color:d-progress-bar--:--progress-bar-color' },
    },
  },

  // value is ignored while indeterminate. Dependency inference only covers a
  // falsy parent disabling its child, so this one needs an explicit rule.
  exclusions: [
    {
      when: { indeterminate: true },
      disable: { props: ['value'] },
    },
  ],

  default: {
    props: {
      value: { initialValue: 66 },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  indeterminate: {
    props: {
      indeterminate: { initialValue: true },
      ariaLabel: { initialValue: 'Importing contacts' },
    },
  },

  'brand, thin': {
    props: {
      value: { initialValue: 40 },
      size: { initialValue: '100' },
      kind: { initialValue: 'brand' },
      ariaLabel: { initialValue: 'Syncing recordings' },
    },
  },

  'info at 1% progress': {
    props: {
      value: { initialValue: 1 },
      size: { initialValue: '300' },
      kind: { initialValue: 'info' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'critical at 99% progress': {
    props: {
      value: { initialValue: 99 },
      size: { initialValue: '300' },
      kind: { initialValue: 'critical' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'positive, complete': {
    props: {
      value: { initialValue: 100 },
      size: { initialValue: '300' },
      kind: { initialValue: 'positive' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'warning, thick': {
    props: {
      value: { initialValue: 55 },
      size: { initialValue: '400' },
      kind: { initialValue: 'warning' },
      ariaLabel: { initialValue: 'Transcribing call' },
    },
  },

  ai: {
    props: {
      value: { initialValue: 80 },
      size: { initialValue: '300' },
      kind: { initialValue: 'ai' },
      ariaLabel: { initialValue: 'Generating summary' },
    },
  },

  'not rounded': {
    props: {
      rounded: { initialValue: false },
      value: { initialValue: 40 },
      size: { initialValue: '300' },
      ariaLabel: { initialValue: 'Importing contacts' },
    },
  },

  'Screen-reader value text': {
    props: {
      value: { initialValue: 30 },
      ariaLabel: { initialValue: 'Uploading files' },
    },
    attributes: {
      'aria-valuetext': { initialValue: '3 of 10 files' },
    },
  },
};
