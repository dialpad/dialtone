/* eslint-disable max-len */
import { disableAndClearProps, hasValue } from '@/src/lib/exclusion_rules';

// maxVisible turns the More menu on only with a whole number, at least 1.
const hasNoCap = value => !(Number.isInteger(value) && value >= 1);

// The overflow presets' tabs and panels, built from one list. The panels use DtBox props; DtBox has no border-style
// prop, so d-bas-dashed stays.
const OVERFLOW_VIEWS = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings',
  'Integrations', 'Members', 'Audit log', 'Templates', 'Workflows', 'Security', 'Archive', 'Exports', 'Notes',
  'Schedules', 'Devices', 'Contacts', 'Feedback'];
const overflowTabs = (trailing = () => '') => OVERFLOW_VIEWS
  .map((view, i) => {
    const slot = trailing(i + 1);
    // 8px after a trailing badge: DtButton's trailing region has no end padding.
    const attrs = slot ? ' trailing-class="d-pie-100"' : '';
    return `<dt-tab id="tab-${i + 1}" panel-id="panel-${i + 1}"${attrs}>${view}${slot}</dt-tab>`;
  })
  .join('\n');
const overflowPanels = (boxAttributes = '') => [
  `<dt-box border-width="200" border-color="subtle"${boxAttributes} padding-block="800" padding-inline="200" class="d-bas-dashed">`,
  ...OVERFLOW_VIEWS.map((view, i) => `<dt-tab-panel id="panel-${i + 1}" tab-id="tab-${i + 1}">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>${view}</strong> tab content panel </dt-text>\n</dt-tab-panel>`),
  '</dt-box>',
].join('\n');

// Unread counts for 'overflow: menu, with counts', by tab id.
const UNREAD = { 'tab-1': 3, 'tab-4': 5, 'tab-7': 2, 'tab-9': 4, 'tab-15': 6, 'tab-19': 2 };
const unreadBadge = n => (UNREAD[`tab-${n}`]
  ? `\n  <template #trailing><dt-badge kind="count" text="${UNREAD[`tab-${n}`]}" /></template>\n`
  : '');
// The hidden tabs' unread total, inline: the Combinator's slot template has the slot's bindings and no script.
const UNREAD_TOTAL = `hiddenTabs.reduce((sum, tab) => sum + (${JSON.stringify(UNREAD).replaceAll('"', '\'')}[tab.id] || 0), 0)`;

export default {
  defaults: {
    props: {
      maxVisible: { slider: { min: 1, max: 10, step: 1 } },
    },
  },

  exclusions: [
    {
      // Only the route selects in a navigation group: arrow keys never do.
      when: { navigation: true },
      disable: { props: ['activationMode'] },
      clear: { props: ['activationMode'] },
    },
    {
      when: { tabsClass: hasValue },
      ...disableAndClearProps(['tabListClass']),
    },
    {
      // The More menu, and its row slot, exist only with overflow="menu", which maxVisible turns on by itself. The
      // #overflow slot stays enabled: it shares its name with the overflow prop, and disabled members are tracked by
      // name, so disabling it disables the prop.
      when: { overflow: value => value !== 'menu', maxVisible: hasNoCap },
      disable: {
        props: ['overflowMenuProps', 'overflowClass', 'overflowItemClass'],
        slots: ['overflowItem'],
      },
      clear: { props: ['overflowMenuProps', 'overflowClass', 'overflowItemClass'] },
    },
    {
      // An explicit wrap or scroll wins: no More menu, and maxVisible is ignored.
      when: { overflow: value => value === 'wrap' || value === 'scroll' },
      disable: {
        props: ['maxVisible', 'overflowMenuProps', 'overflowClass', 'overflowItemClass'],
        slots: ['overflowItem'],
      },
      clear: { props: ['maxVisible', 'overflowMenuProps', 'overflowClass', 'overflowItemClass'] },
    },
    {
      // Arrows belong to the scrolling row or column only.
      when: { overflow: value => value !== 'scroll' },
      ...disableAndClearProps(['showOverflowArrows']),
    },
  ],

  default: {
    props: {
      selected: { initialValue: 'panel-1' },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected>First</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Second</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Third</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  // One row that scrolls, with edge fades; the selected tab is far down the list.
  'overflow: scroll': {
    props: {
      overflow: { initialValue: 'scroll' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels() },
    },
  },

  // Previous and next buttons in place of the scrollbar.
  'overflow: scroll, with arrows': {
    props: {
      overflow: { initialValue: 'scroll' },
      showOverflowArrows: { initialValue: true },
      selected: { initialValue: 'panel-9' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels() },
    },
  },

  // The same in a column, which needs a height.
  'overflow: scroll, vertical, with arrows': {
    attributes: {
      class: { initialValue: 'd-h-500' },
    },
    props: {
      overflow: { initialValue: 'scroll' },
      showOverflowArrows: { initialValue: true },
      orientation: { initialValue: 'vertical' },
      selected: { initialValue: 'panel-9' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels(' inline-size="100p"') },
    },
  },

  // The tabs that fit, then More with the rest; the selected tab is far down the list.
  'overflow: menu': {
    props: {
      overflow: { initialValue: 'menu' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels() },
    },
  },

  // A column with More at its bottom; the menu opens beside it. A column needs a height: d-h-500 (320px) fits the
  // preview.
  'overflow: menu, vertical': {
    attributes: {
      class: { initialValue: 'd-h-500' },
    },
    props: {
      overflow: { initialValue: 'menu' },
      orientation: { initialValue: 'vertical' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels(' inline-size="100p"') },
    },
  },

  // At most five tabs, then More with the rest; the selected tab takes the fifth place.
  'max visible': {
    props: {
      maxVisible: { initialValue: 5 },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels() },
    },
  },

  // Tabs that switch pages: links in a nav, no panels. selected is the current page's tab id.
  'navigation': {
    metadata: {
      copyNotice: 'Set selected from your route (the current page\'s tab id); a click follows the link and doesn\'t ' +
        'change it. See https://dialtone.dialpad.com/components/tabs.html#navigation.',
    },
    props: {
      navigation: { initialValue: true },
      ariaLabel: { initialValue: 'Workspace' },
      selected: { initialValue: 'tab-2' },
    },
    slots: {
      tabs: {
        initialValue: '<dt-tab id="tab-1" href="#overview">Overview</dt-tab>\n<dt-tab id="tab-2" href="#activity">Activity</dt-tab>\n<dt-tab id="tab-3" href="#reports">Reports</dt-tab>',
      },
      default: { initialValue: '' },
    },
  },

  // A column with no set height: the cap alone decides where More goes.
  'max visible, vertical': {
    props: {
      maxVisible: { initialValue: 5 },
      orientation: { initialValue: 'vertical' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs() },
      default: { initialValue: overflowPanels(' inline-size="100p"') },
    },
  },

  // Tabs with unread counts, and a custom More that shows the hidden tabs' unread total. The badge is aria-hidden;
  // More's aria-label says how many tabs it holds and the unread total.
  'overflow: menu, with counts': {
    props: {
      overflow: { initialValue: 'menu' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: { initialValue: overflowTabs(unreadBadge) },
      overflow: {
        initialValue: [
          `<dt-tab-overflow :aria-label="'More, ' + count + (count === 1 ? ' hidden tab, ' : ' hidden tabs, ') + ${UNREAD_TOTAL} + ' unread'" trailing-class="d-pie-100">`,
          '  More',
          '  <template #trailing="{ iconSize }">',
          `    <dt-badge v-if="${UNREAD_TOTAL}" kind="count" aria-hidden="true" :text="String(${UNREAD_TOTAL})" />`,
          '    <dt-icon-chevron-down :size="iconSize" />',
          '  </template>',
          '</dt-tab-overflow>',
        ].join('\n'),
      },
      default: { initialValue: overflowPanels() },
    },
  },

  'spread tabs: equal': {
    props: {
      selected: { initialValue: 'panel-1' },
      spread: {
        initialValue: 'equal',
      },
    },
    slots: {
      tabs: {
        initialValue: '<dt-tab id="tab-1" panel-id="panel-1" selected>Tab 1</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Tab 2</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Tab the third</dt-tab>',
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'spread tabs: grow': {
    props: {
      selected: { initialValue: 'panel-1' },
      spread: {
        initialValue: 'grow',
      },
    },
    slots: {
      tabs: {
        initialValue: '<dt-tab id="tab-1" panel-id="panel-1" selected>Tab 1</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Tab the second</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Tab the third</dt-tab>',
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'muted, small': {
    props: {
      kind: { initialValue: 'muted' },
      selected: { initialValue: 'panel-1' },
      size: { initialValue: '200' },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected>First</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Second</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Third</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'outlined, extra small, borderless': {
    props: {
      outlined: { initialValue: true },
      selected: { initialValue: 'panel-1' },
      size: { initialValue: '100' },
      borderless: { initialValue: true },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected>First</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Second</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Third</dt-tab>`,
      },
      default: {
        initialValue: '<div>\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" class="d-py-100"> <strong>First</strong> content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" class="d-py-100"> <strong>Second</strong> content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" class="d-py-100"> <strong>Third</strong> content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'vertical': {
    props: {
      orientation: { initialValue: 'vertical' },
      selected: { initialValue: 'panel-1' },
      tabsClass: {
        initialValue: 'd-w-200',
      },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected>First</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Second</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Third</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'with icons': {
    props: {
      selected: { initialValue: 'panel-1' },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected>
  <template #startIcon="{ iconSize }"><dt-icon-box-select :size="iconSize" /></template>
  First
</dt-tab>
<dt-tab id="tab-2" panel-id="panel-2">
  <template #startIcon="{ iconSize }"><dt-icon-box-select :size="iconSize" /></template>
  Second
</dt-tab>
<dt-tab id="tab-3" panel-id="panel-3">Third</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'with block icons': {
    props: {
      selected: { initialValue: 'panel-1' },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1">First</dt-tab>
<dt-tab id="tab-2" panel-id="panel-2">
  <template #blockStartIcon="{ iconSize }"><dt-icon-inbox :size="iconSize" /></template>
  Second
</dt-tab>
<dt-tab id="tab-3" panel-id="panel-3">
  Third
  <template #blockEndIcon="{ iconSize }"><dt-icon-box-select :size="iconSize" /></template>
</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'icon only': {
    props: {
      selected: { initialValue: 'panel-1' },
    },
    slots: {
      tabs: {
        initialValue: `
<dt-tab id="tab-1" panel-id="panel-1" aria-label="Inbox" selected>
  <template #startIcon="{ iconSize }"><dt-icon-inbox :size="iconSize" /></template>
</dt-tab>
<dt-tab id="tab-2" panel-id="panel-2" aria-label="Send">
  <template #startIcon="{ iconSize }"><dt-icon-send :size="iconSize" /></template>
</dt-tab>
<dt-tab id="tab-3" panel-id="panel-3" aria-label="Archive">
  <template #startIcon="{ iconSize }"><dt-icon-archive :size="iconSize" /></template>
</dt-tab>`
,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>First</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Second</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Third</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },

  'with trailing slot': {
    props: {
      selected: { initialValue: 'panel-1' },
    },
    slots: {
      tabs: {
        initialValue: `<dt-tab id="tab-1" panel-id="panel-1" selected trailing-class="d-pie-100">
  <template #trailing><dt-badge kind="count" type="bulletin" text="9" /></template>
  Inbox
</dt-tab>
<dt-tab id="tab-2" panel-id="panel-2" trailing-class="d-pie-100">
  <template #trailing><dt-badge kind="count" text="99+" /></template>
  Archive
</dt-tab>
<dt-tab id="tab-3" panel-id="panel-3">Drafts</dt-tab>`,
      },
      default: {
        initialValue: '<div class="d-ba d-baw2 d-bas-dashed d-bc-subtle d-w100p d-py-600">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Inbox</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Archive</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center" class="d-p-200"> <strong>Drafts</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</div>',
      },
    },
  },
};
