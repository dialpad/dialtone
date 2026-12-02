const people = (count, extra = '') => [
  ['p1', 'Daniel Parker'],
  ['p2', 'Grace Okafor'],
  ['p3', 'Marcus Chen'],
  ['p4', 'Priya Raman'],
  ['p5', 'Lena Fischer'],
].slice(0, count)
  .map(([id, name]) => `<dt-avatar key="${id}" seed="${id}" full-name="${name}"${extra} />`)
  .join('\n');

export default {
  defaults: {
    props: {
      // The stack's sizes are DtAvatar's.
      size: { tokenCategory: 'component-size:avatar' },
      max: { slider: { min: 0, max: 5, step: 1 } },
      spacing: { searchKeywords: ['overlap', 'density'] },
      stacking: { searchKeywords: ['z-index', 'order', 'front'] },
      expandOnHover: { searchKeywords: ['spread', 'fan out'] },
      overflowInteractive: { searchKeywords: ['more button', 'popover'] },
    },
  },

  // overflowButtonAttrs depends on overflowInteractive through its JSDoc, which
  // the Combinator infers, so it needs no exclusion here.

  default: {
    props: {
      label: { initialValue: 'Participants' },
      total: { initialValue: 12 },
    },
    slots: {
      default: { initialValue: people(4) },
    },
  },

  compact: {
    props: {
      label: { initialValue: 'Participants' },
      spacing: { initialValue: 'compact' },
      total: { initialValue: 12 },
    },
    slots: {
      default: { initialValue: people(4) },
    },
  },

  'last in front': {
    props: {
      label: { initialValue: 'Participants' },
      stacking: { initialValue: 'last-in-front' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
    },
    slots: {
      default: { initialValue: people(4) },
    },
  },

  'compact count': {
    props: {
      label: { initialValue: 'Attendees' },
      total: { initialValue: 1253 },
    },
    slots: {
      default: { initialValue: people(3) },
    },
  },

  'overflow button': {
    props: {
      label: { initialValue: 'Participants' },
      total: { initialValue: 12 },
      overflowInteractive: { initialValue: true },
    },
    slots: {
      default: { initialValue: people(3) },
    },
  },

  'interactive avatars': {
    props: {
      label: { initialValue: 'Participants' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
    },
    slots: {
      default: { initialValue: people(3, ' interactive') },
    },
  },

  'expand on hover': {
    props: {
      label: { initialValue: 'Participants' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
      expandOnHover: { initialValue: true },
    },
    slots: {
      default: { initialValue: people(5) },
    },
  },
};
