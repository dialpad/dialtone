// Sample people in the item shape DtAvatarStack renders by default. Two have a photo.
const PEOPLE = [
  { id: 'p1', name: 'Daniel Parker', seed: 'p1', imageSrc: '/assets/images/person.png' },
  { id: 'p2', name: 'Grace Okafor', seed: 'p2' },
  { id: 'p3', name: 'Marcus Chen', seed: 'p3' },
  { id: 'p4', name: 'Priya Raman', seed: 'p4', imageSrc: '/assets/images/person.png' },
  { id: 'p5', name: 'Lena Fischer', seed: 'p5' },
];

// A fresh copy per preset, so editing one preset's items in the Combinator can't change another's.
const people = (count) => PEOPLE.slice(0, count).map((person) => ({ ...person }));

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
      interactive: { searchKeywords: ['clickable avatars', 'profile'] },
    },
  },

  // overflowButtonAttrs depends on overflowInteractive through its JSDoc, which
  // the Combinator infers, so it needs no exclusion here.

  // Four people and a total of 12: three avatars and a "+9" tile. Also the thumbnail.
  default: {
    props: {
      items: { initialValue: people(4) },
      label: { initialValue: 'Participants' },
      total: { initialValue: 12 },
    },
  },

  compact: {
    props: {
      items: { initialValue: people(4) },
      label: { initialValue: 'Participants' },
      spacing: { initialValue: 'compact' },
      total: { initialValue: 12 },
    },
  },

  'first in front': {
    props: {
      items: { initialValue: people(4) },
      label: { initialValue: 'Participants' },
      stacking: { initialValue: 'first-in-front' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
    },
  },

  'compact count': {
    props: {
      items: { initialValue: people(3) },
      label: { initialValue: 'Attendees' },
      total: { initialValue: 1253 },
    },
  },

  'overflow button': {
    props: {
      items: { initialValue: people(3) },
      label: { initialValue: 'Participants' },
      total: { initialValue: 12 },
      overflowInteractive: { initialValue: true },
    },
  },

  'interactive avatars': {
    props: {
      items: { initialValue: people(3) },
      label: { initialValue: 'Participants' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
      interactive: { initialValue: true },
    },
  },

  'expand on hover': {
    props: {
      items: { initialValue: people(5) },
      label: { initialValue: 'Participants' },
      size: { initialValue: '400' },
      total: { initialValue: 12 },
      expandOnHover: { initialValue: true },
    },
  },
};
