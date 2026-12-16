// maxVisible turns the More menu on only with a whole number, at least 1.
const hasNoCap = value => !(Number.isInteger(value) && value >= 1);

// The overflow presets' items: more than fit in the preview, the selected one far down the list.
const OVERFLOW_ITEMS = `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
<dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
<dt-segmented-control-item value="shared">Shared with me</dt-segmented-control-item>
<dt-segmented-control-item value="team">Team</dt-segmented-control-item>
<dt-segmented-control-item value="external">External</dt-segmented-control-item>
<dt-segmented-control-item value="blocked">Blocked</dt-segmented-control-item>
<dt-segmented-control-item value="archived">Archived</dt-segmented-control-item>`;

export default {
  defaults: {
    props: {
      maxVisible: { slider: { min: 1, max: 10, step: 1 } },
    },
  },

  exclusions: [
    {
      // More, and its tooltip, exist only with overflow="menu", which maxVisible turns on by itself.
      when: { overflow: value => value !== 'menu', maxVisible: hasNoCap },
      disable: { props: ['overflowTooltip'] },
      clear: { props: ['overflowTooltip'] },
    },
  ],

  default: {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
    },
  },

  'with icons and label': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="compact">
  <template #startIcon="{ iconSize }"><dt-icon-list-spacing-compact :size="iconSize" /></template>
  Compact
</dt-segmented-control-item>
<dt-segmented-control-item value="regular">
  <template #startIcon="{ iconSize }"><dt-icon-list-spacing-regular :size="iconSize" /></template>
  Regular
</dt-segmented-control-item>
<dt-segmented-control-item value="expanded">
  <template #startIcon="{ iconSize }"><dt-icon-list-spacing-expanded :size="iconSize" /></template>
  Expanded
</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'compact' },
      ariaLabel: { initialValue: 'List spacing' },
    },
  },

  'with block icons': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="system">System</dt-segmented-control-item>
<dt-segmented-control-item value="light">
  <template #blockStartIcon="{ iconSize }"><dt-icon-sun :size="iconSize" /></template>
  Light
</dt-segmented-control-item>
<dt-segmented-control-item value="dark">
  Dark
  <template #blockEndIcon="{ iconSize }"><dt-icon-moon :size="iconSize" /></template>
</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'system' },
      ariaLabel: { initialValue: 'Appearance mode' },
    },
  },

  'icon only': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="system" aria-label="System">
  <template #startIcon="{ iconSize }"><dt-icon-laptop-2 :size="iconSize" /></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="light" aria-label="Light">
  <template #startIcon="{ iconSize }"><dt-icon-sun :size="iconSize" /></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="dark" aria-label="Dark">
  <template #startIcon="{ iconSize }"><dt-icon-moon :size="iconSize" /></template>
</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'system' },
      ariaLabel: { initialValue: 'Appearance mode' },
    },
  },

  'with trailing slot': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="apples" trailingClass="d-pie-100">
  Apples
  <template #trailing><dt-badge kind="counter" variant="count">24</dt-badge></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="oranges" trailingClass="d-pie-100">
  Oranges
  <template #trailing><dt-badge kind="counter" variant="count">8</dt-badge></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="bananas" trailingClass="d-pie-100">
  Bananas
  <template #trailing><dt-badge kind="counter" variant="count">15</dt-badge></template>
</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'apples' },
      ariaLabel: { initialValue: 'Fruit counts' },
    },
  },

  'borderless': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      borderless: { initialValue: true },
    },
  },

  'no divider': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      showDivider: { initialValue: false },
    },
  },

  'spread evenly': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="1">1</dt-segmented-control-item>
<dt-segmented-control-item value="two">Two</dt-segmented-control-item>
<dt-segmented-control-item value="three">Three</dt-segmented-control-item>
<dt-segmented-control-item value="four">Four long label</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: '1' },
      ariaLabel: { initialValue: 'Spread evenly' },
      spread: { initialValue: 'evenly' },
    },
  },

  'vertical': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      orientation: { initialValue: 'vertical' },
    },
  },

  'disabled': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      disabled: { initialValue: true },
    },
  },

  'individual disabled item': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites" disabled>Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
    },
  },

  'size xs': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      size: { initialValue: '100' },
    },
  },

  'size lg': {
    slots: {
      default: {
        initialValue: `<dt-segmented-control-item value="all">All</dt-segmented-control-item>
<dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
<dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>`,
      },
    },
    props: {
      modelValue: { initialValue: 'all' },
      ariaLabel: { initialValue: 'View filter' },
      size: { initialValue: '400' },
    },
  },

  // The items that don't fit go to a More menu; the selected one, far down the list, stays in the row.
  'overflow: menu': {
    slots: {
      default: { initialValue: OVERFLOW_ITEMS },
    },
    props: {
      modelValue: { initialValue: 'blocked' },
      ariaLabel: { initialValue: 'Contacts filter' },
      overflow: { initialValue: 'menu' },
    },
  },

  // A column with More at its end. A column needs a height: d-h-400 (256px) holds six of the nine items and More.
  'overflow: menu, vertical': {
    attributes: {
      class: { initialValue: 'd-h-400' },
    },
    slots: {
      default: { initialValue: OVERFLOW_ITEMS },
    },
    props: {
      modelValue: { initialValue: 'blocked' },
      ariaLabel: { initialValue: 'Contacts filter' },
      overflow: { initialValue: 'menu' },
      orientation: { initialValue: 'vertical' },
    },
  },

  // At most four items, then More with the rest; the selected item takes the fourth place.
  'max visible': {
    slots: {
      default: { initialValue: OVERFLOW_ITEMS },
    },
    props: {
      modelValue: { initialValue: 'blocked' },
      ariaLabel: { initialValue: 'Contacts filter' },
      maxVisible: { initialValue: 4 },
    },
  },

  // A column with no set height: the cap alone decides where More goes.
  'max visible, vertical': {
    slots: {
      default: { initialValue: OVERFLOW_ITEMS },
    },
    props: {
      modelValue: { initialValue: 'blocked' },
      ariaLabel: { initialValue: 'Contacts filter' },
      maxVisible: { initialValue: 4 },
      orientation: { initialValue: 'vertical' },
    },
  },
};

