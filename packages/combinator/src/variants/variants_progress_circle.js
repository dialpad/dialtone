export default {
  defaults: {
    props: {
      progress: { slider: { min: 0, max: 100, step: 1, suffix: '%' } },
      size: { tokenCategory: 'icon-size' },
      kind: { tokenCategory: 'color:d-progress-circle--:--progress-color' },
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
      progress: {
        initialValue: 66,
      },
      ariaLabel: {
        initialValue: 'Upload progress',
      },
    },
  },

  'critical at 99% progress': {
    props: {
      ariaLabel: { initialValue: 'Upload progress' },
      progress: { initialValue: 99 },
      size: { initialValue: '800' },
      kind: { initialValue: 'critical' },
    },
  },

  positive: {
    props: {
      ariaLabel: { initialValue: 'Upload progress' },
      progress: { initialValue: 81 },
      size: { initialValue: '600' },
      kind: { initialValue: 'positive' },
    },
  },

  ai: {
    props: {
      ariaLabel: { initialValue: 'Upload progress' },
      progress: { initialValue: 38 },
      size: { initialValue: '400' },
      kind: { initialValue: 'ai' },
    },
  },

  'info at 10% progress': {
    props: {
      ariaLabel: { initialValue: 'Upload progress' },
      progress: { initialValue: 10 },
      size: { initialValue: '400' },
      kind: { initialValue: 'info' },
    },
  },

  'warning at 1% progress': {
    props: {
      ariaLabel: { initialValue: 'Upload progress' },
      progress: { initialValue: 1 },
      size: { initialValue: '400' },
      kind: { initialValue: 'warning' },
    },
  },

  indeterminate: {
    props: {
      ariaLabel: { initialValue: 'Loading attachments' },
      indeterminate: { initialValue: true },
    },
  },

  'brand indeterminate, small': {
    props: {
      ariaLabel: { initialValue: 'Uploading photo' },
      indeterminate: { initialValue: true },
      size: { initialValue: '300' },
      kind: { initialValue: 'brand' },
    },
  },

  'count with value text': {
    props: {
      ariaLabel: { initialValue: 'Uploading files' },
      progress: { initialValue: 30 },
    },
    attributes: {
      'aria-valuetext': { initialValue: '3 of 10 files' },
    },
  },
};
