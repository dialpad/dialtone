export default {
  defaults: {
    props: {
      value: { slider: { min: 0, max: 100, step: 1 } },
      kind: { tokenCategory: 'color:d-meter--:--meter-color' },
    },
  },

  default: {
    props: {
      value: { initialValue: 66 },
      ariaLabel: { initialValue: 'Storage used' },
    },
  },

  segmented: {
    props: {
      value: { initialValue: 66 },
      segments: { initialValue: 9 },
      size: { initialValue: '300' },
      kind: { initialValue: 'positive' },
      ariaLabel: { initialValue: 'Microphone level' },
    },
  },

  'Screen-reader value text': {
    props: {
      value: { initialValue: 75 },
      segments: { initialValue: 4 },
      kind: { initialValue: 'positive' },
      ariaLabel: { initialValue: 'Password strength' },
    },
    attributes: {
      'aria-valuetext': { initialValue: 'Good' },
    },
  },
};
