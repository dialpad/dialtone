export default {
  defaults: {
    props: {
      progress: { slider: { min: 0, max: 100, step: 1, suffix: '%' } },
      kind: { tokenCategory: 'color:d-progress-bar--:--progress-bar-color' },
    },
  },

  // progress is ignored while indeterminate. Dependency inference only covers a
  // falsy parent disabling its child, so this one needs an explicit rule.
  exclusions: [
    {
      when: { indeterminate: true },
      disable: { props: ['progress'] },
    },
  ],

  default: {
    props: {
      progress: { initialValue: 66 },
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
      progress: { initialValue: 40 },
      size: { initialValue: '200' },
      kind: { initialValue: 'brand' },
      ariaLabel: { initialValue: 'Syncing recordings' },
    },
  },

  'info at 1% progress': {
    props: {
      progress: { initialValue: 1 },
      size: { initialValue: '400' },
      kind: { initialValue: 'info' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'critical at 99% progress': {
    props: {
      progress: { initialValue: 99 },
      size: { initialValue: '400' },
      kind: { initialValue: 'critical' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'positive, complete': {
    props: {
      progress: { initialValue: 100 },
      size: { initialValue: '400' },
      kind: { initialValue: 'positive' },
      ariaLabel: { initialValue: 'Upload progress' },
    },
  },

  'warning, thick': {
    props: {
      progress: { initialValue: 55 },
      size: { initialValue: '450' },
      kind: { initialValue: 'warning' },
      ariaLabel: { initialValue: 'Transcribing call' },
    },
  },

  ai: {
    props: {
      progress: { initialValue: 80 },
      size: { initialValue: '400' },
      kind: { initialValue: 'ai' },
      ariaLabel: { initialValue: 'Generating summary' },
    },
  },

  'not rounded': {
    props: {
      rounded: { initialValue: false },
      progress: { initialValue: 40 },
      size: { initialValue: '400' },
      ariaLabel: { initialValue: 'Importing contacts' },
    },
  },

  'count with value text': {
    props: {
      progress: { initialValue: 30 },
      ariaLabel: { initialValue: 'Uploading files' },
    },
    attributes: {
      'aria-valuetext': { initialValue: '3 of 10 files' },
    },
  },
};
