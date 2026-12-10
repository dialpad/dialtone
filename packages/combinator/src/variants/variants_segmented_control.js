import { pairedMembers } from '@/src/lib/parts';

export default {
  defaults: {
    metadata: {
      // DtSegmentedControlItem gets its own tab. `inherited` mirrors how the item resolves each value with
      // the group (parts_inheritance.test.js checks it against the real components).
      parts: [
        {
          component: 'DtSegmentedControlItem',
          slot: 'default',
          inherited: {
            disabled: { from: 'disabled', resolve: 'either' },
            labelClass: { from: 'labelClass', resolve: 'own-first' },
          },
          defaults: pairedMembers({
            value: 'model-value on DtSegmentedControl, which selects the item whose value matches it',
          }),
        },
      ],
    },
  },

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
        initialValue: `<dt-segmented-control-item value="system" label="System">
  <template #startIcon="{ iconSize }"><dt-icon-laptop-2 :size="iconSize" /></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="light" label="Light">
  <template #startIcon="{ iconSize }"><dt-icon-sun :size="iconSize" /></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="dark" label="Dark">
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
  <template #trailing><dt-badge kind="count">24</dt-badge></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="oranges" trailingClass="d-pie-100">
  Oranges
  <template #trailing><dt-badge kind="count">8</dt-badge></template>
</dt-segmented-control-item>
<dt-segmented-control-item value="bananas" trailingClass="d-pie-100">
  Bananas
  <template #trailing><dt-badge kind="count">15</dt-badge></template>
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
    // The item tab opens on the disabled item this preset shows.
    metadata: { partTargets: { DtSegmentedControlItem: 1 } },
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
};

