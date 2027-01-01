import { disableAndClearProps, hasValue } from '@/src/lib/exclusion_rules';

export default {
  defaults: {
    props: {
      size: { tokenCategory: 'component-size:avatar' },
      family: { tokenCategory: 'color:d-avatar[data-avatar-family]:backgroundColor' },
      variant: { slider: { min: 0, max: 9, step: 1 } },
    },
  },

  exclusions: [
    {
      // A glyph avatar (AI agent) takes precedence over every other source.
      when: { glyph: hasValue },
      hide: {
        props: [
          'fullName', 'imageSrc', 'imageAlt', 'presence', 'presenceProps',
          'group', 'iconOnly', 'iconAriaLabel', 'iconClass',
        ],
        slots: ['icon'],
      },
    },
    {
      when: { imageSrc: hasValue },
      disable: { props: ['glyph'] },
    },
    {
      when: { iconOnly: true },
      disable: { props: ['glyph'] },
    },
    {
      when: { presence: hasValue },
      disable: { props: ['glyph'] },
    },
    {
      when: { group: v => v > 1 },
      disable: { props: ['glyph'] },
    },
    {
      whenSlots: { icon: hasValue },
      disable: { props: ['glyph'] },
    },
    {
      when: { imageSrc: hasValue },
      disable: { props: ['variant'] },
    },
    {
      whenSlots: { icon: hasValue },
      disable: { props: ['variant'] },
    },
    {
      when: { iconOnly: true },
      hide: {
        props: ['family', 'variant', 'color', 'seed', 'fullName', 'imageSrc', 'imageAlt'],
      },
      clear: { props: ['color'] },
    },
    {
      when: { group: v => v > 1 },
      hide: { props: ['presence', 'presenceProps'] },
    },
    {
      when: { seed: hasValue },
      ...disableAndClearProps(['color']),
    },
    {
      when: { family: hasValue },
      ...disableAndClearProps(['color']),
    },
    {
      when: { variant: hasValue },
      ...disableAndClearProps(['color']),
    },
    {
      whenSlots: { icon: hasValue },
      ...disableAndClearProps(['color']),
    },
    {
      when: { interactive: true },
      ...disableAndClearProps(['clickable']),
    },
  ],

  default: {
    props: {
      fullName: {
        initialValue: 'Daniel Parker',
      },
      seed: {
        initialValue: 'user-unique-id',
      },
    },
  },

  image: {
    props: {
      fullName: {
        initialValue: 'Daniel Parker',
      },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Avatar user' },
    },
  },

  'ai agent': {
    props: {
      glyph: { initialValue: 'ring-turn' },
      seed: { initialValue: 'agent-1' },
      ariaLabel: { initialValue: 'Sarah, AI agent' },
    },
  },

  'ai agent active': {
    props: {
      glyph: { initialValue: 'ring-turn' },
      glyphActive: { initialValue: true },
      seed: { initialValue: 'agent-1' },
      ariaLabel: { initialValue: 'Sarah, AI agent' },
    },
  },

  'icon avatar': {
    props: {
      size: { initialValue: '200' },
    },
    slots: {
      icon: { initialValue: '<dt-icon-user />' },
    },
  },

  'group small': {
    props: {
      size: { initialValue: '100' },
      group: { initialValue: 3 },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Person Avatar' },
    },
  },

  'group count': {
    props: {
      size: { initialValue: '400' },
      group: { initialValue: 100 },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Person Avatar' },
    },
  },

  'with presence': {
    props: {
      size: { initialValue: '200' },
      presence: { initialValue: 'busy' },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Person Avatar' },
    },
  },

  'with presence, no icon': {
    props: {
      size: { initialValue: '200' },
      presence: { initialValue: 'busy' },
      presenceProps: { initialValue: { showIcon: false } },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Person Avatar' },
    },
  },

  'with overlay icon': {
    props: {
      size: { initialValue: '500' },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Avatar user' },
    },
    slots: {
      overlayIcon: { initialValue: '<dt-icon-hear />' },
    },
  },

  deactivated: {
    props: {
      deactivated: { initialValue: true },
      imageSrc: { initialValue: '/assets/images/person.png' },
      imageAlt: { initialValue: 'Deactivated user' },
    },
  },
};
