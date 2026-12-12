// Sample people in the item shape DtAvatarGroup renders by default. Two have a photo.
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
      // The group's sizes are DtAvatar's.
      size: { tokenCategory: 'component-size:avatar' },
      max: { slider: { min: 0, max: 5, step: 1 } },
      overlap: { searchKeywords: ['density', 'unstacked', 'no overlap', 'side by side'] },
      expandOnHover: { searchKeywords: ['spread', 'fan out'] },
      overflowInteractive: { searchKeywords: ['more button', 'popover'] },
      interactive: { searchKeywords: ['clickable avatars', 'profile'] },
    },
  },

  // overflowButtonAttrs depends on overflowInteractive through its JSDoc, which
  // the Combinator infers, so it needs no exclusion here.

  // interactive wins over expandOnHover: the component ignores expandOnHover (and warns
  // in development) when both are on, so each one disables the other's switch.
  // overflowInteractive works with either, so it has no rule.
  // overlap none also ignores expandOnHover (the avatars don't overlap, so there is nothing
  // to spread), so expandOnHover and overlap none disable each other the same way.
  exclusions: [
    {
      when: { interactive: true },
      disable: { props: ['expandOnHover'] },
    },
    {
      when: { expandOnHover: true },
      disable: { props: ['interactive'] },
      disableValues: { props: { overlap: ['none'] } },
    },
    {
      when: { overlap: 'none' },
      disable: { props: ['expandOnHover'] },
    },
  ],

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
      overlap: { initialValue: 'compact' },
      total: { initialValue: 12 },
    },
  },

  'no overlap': {
    props: {
      items: { initialValue: people(4) },
      label: { initialValue: 'Participants' },
      overlap: { initialValue: 'none' },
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
