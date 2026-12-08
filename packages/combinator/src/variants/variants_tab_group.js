/* eslint-disable max-len */
import { disableAndClearProps, hasValue } from '@/src/lib/exclusion_rules';

export default {
  exclusions: [
    {
      when: { tabsClass: hasValue },
      ...disableAndClearProps(['tabListClass']),
    },
    {
      // The More menu, and its row slot, exist only with overflow="menu". The #overflow slot stays enabled: it shares
      // its name with the overflow prop, and disabled members are tracked by name, so disabling it disables the prop.
      when: { overflow: value => value !== 'menu' },
      disable: {
        props: ['overflowMenuProps', 'overflowClass', 'overflowItemClass'],
        slots: ['overflowItem'],
      },
      clear: { props: ['overflowMenuProps', 'overflowClass', 'overflowItemClass'] },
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

  // One row that scrolls, with edge fades; the selected tab is far down the list. The panels use
  // DtBox props; DtBox has no border-style prop, so d-bas-dashed stays.
  'overflow: scroll': {
    props: {
      overflow: { initialValue: 'scroll' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: {
        initialValue: '<dt-tab id="tab-1" panel-id="panel-1">Overview</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Activity</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Reports</dt-tab>\n<dt-tab id="tab-4" panel-id="panel-4">Recordings</dt-tab>\n<dt-tab id="tab-5" panel-id="panel-5">Analytics</dt-tab>\n<dt-tab id="tab-6" panel-id="panel-6">Billing</dt-tab>\n<dt-tab id="tab-7" panel-id="panel-7">Settings</dt-tab>\n<dt-tab id="tab-8" panel-id="panel-8">Integrations</dt-tab>\n<dt-tab id="tab-9" panel-id="panel-9">Members</dt-tab>\n<dt-tab id="tab-10" panel-id="panel-10">Audit log</dt-tab>\n<dt-tab id="tab-11" panel-id="panel-11">Templates</dt-tab>\n<dt-tab id="tab-12" panel-id="panel-12">Workflows</dt-tab>\n<dt-tab id="tab-13" panel-id="panel-13">Security</dt-tab>\n<dt-tab id="tab-14" panel-id="panel-14">Archive</dt-tab>\n<dt-tab id="tab-15" panel-id="panel-15">Exports</dt-tab>\n<dt-tab id="tab-16" panel-id="panel-16">Notes</dt-tab>\n<dt-tab id="tab-17" panel-id="panel-17">Schedules</dt-tab>\n<dt-tab id="tab-18" panel-id="panel-18">Devices</dt-tab>\n<dt-tab id="tab-19" panel-id="panel-19">Contacts</dt-tab>\n<dt-tab id="tab-20" panel-id="panel-20">Feedback</dt-tab>',
      },
      default: {
        initialValue: '<dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Overview</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Activity</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Reports</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-4" tab-id="tab-4">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Recordings</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-5" tab-id="tab-5">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Analytics</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-6" tab-id="tab-6">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Billing</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-7" tab-id="tab-7">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Settings</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-8" tab-id="tab-8">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Integrations</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-9" tab-id="tab-9">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Members</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-10" tab-id="tab-10">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Audit log</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-11" tab-id="tab-11">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Templates</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-12" tab-id="tab-12">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Workflows</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-13" tab-id="tab-13">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Security</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-14" tab-id="tab-14">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Archive</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-15" tab-id="tab-15">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Exports</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-16" tab-id="tab-16">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Notes</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-17" tab-id="tab-17">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Schedules</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-18" tab-id="tab-18">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Devices</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-19" tab-id="tab-19">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Contacts</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-20" tab-id="tab-20">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Feedback</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</dt-box>',
      },
    },
  },

  // The tabs that fit, then More with the rest; the selected tab is far down the list. The panels use
  // DtBox props; DtBox has no border-style prop, so d-bas-dashed stays.
  'overflow: menu': {
    props: {
      overflow: { initialValue: 'menu' },
      selected: { initialValue: 'panel-18' },
    },
    slots: {
      tabs: {
        initialValue: '<dt-tab id="tab-1" panel-id="panel-1">Overview</dt-tab>\n<dt-tab id="tab-2" panel-id="panel-2">Activity</dt-tab>\n<dt-tab id="tab-3" panel-id="panel-3">Reports</dt-tab>\n<dt-tab id="tab-4" panel-id="panel-4">Recordings</dt-tab>\n<dt-tab id="tab-5" panel-id="panel-5">Analytics</dt-tab>\n<dt-tab id="tab-6" panel-id="panel-6">Billing</dt-tab>\n<dt-tab id="tab-7" panel-id="panel-7">Settings</dt-tab>\n<dt-tab id="tab-8" panel-id="panel-8">Integrations</dt-tab>\n<dt-tab id="tab-9" panel-id="panel-9">Members</dt-tab>\n<dt-tab id="tab-10" panel-id="panel-10">Audit log</dt-tab>\n<dt-tab id="tab-11" panel-id="panel-11">Templates</dt-tab>\n<dt-tab id="tab-12" panel-id="panel-12">Workflows</dt-tab>\n<dt-tab id="tab-13" panel-id="panel-13">Security</dt-tab>\n<dt-tab id="tab-14" panel-id="panel-14">Archive</dt-tab>\n<dt-tab id="tab-15" panel-id="panel-15">Exports</dt-tab>\n<dt-tab id="tab-16" panel-id="panel-16">Notes</dt-tab>\n<dt-tab id="tab-17" panel-id="panel-17">Schedules</dt-tab>\n<dt-tab id="tab-18" panel-id="panel-18">Devices</dt-tab>\n<dt-tab id="tab-19" panel-id="panel-19">Contacts</dt-tab>\n<dt-tab id="tab-20" panel-id="panel-20">Feedback</dt-tab>',
      },
      default: {
        initialValue: '<dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">\n<dt-tab-panel id="panel-1" tab-id="tab-1">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Overview</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-2" tab-id="tab-2">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Activity</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-3" tab-id="tab-3">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Reports</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-4" tab-id="tab-4">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Recordings</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-5" tab-id="tab-5">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Analytics</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-6" tab-id="tab-6">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Billing</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-7" tab-id="tab-7">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Settings</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-8" tab-id="tab-8">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Integrations</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-9" tab-id="tab-9">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Members</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-10" tab-id="tab-10">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Audit log</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-11" tab-id="tab-11">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Templates</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-12" tab-id="tab-12">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Workflows</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-13" tab-id="tab-13">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Security</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-14" tab-id="tab-14">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Archive</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-15" tab-id="tab-15">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Exports</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-16" tab-id="tab-16">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Notes</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-17" tab-id="tab-17">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Schedules</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-18" tab-id="tab-18">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Devices</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-19" tab-id="tab-19">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Contacts</strong> tab content panel </dt-text>\n</dt-tab-panel>\n<dt-tab-panel id="panel-20" tab-id="tab-20">\n<dt-text as="p" variant="code-xs" tone="muted" align="center"> <strong>Feedback</strong> tab content panel </dt-text>\n</dt-tab-panel>\n</dt-box>',
      },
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
<dt-tab id="tab-1" panel-id="panel-1" label="Inbox" selected>
  <template #startIcon="{ iconSize }"><dt-icon-inbox :size="iconSize" /></template>
</dt-tab>
<dt-tab id="tab-2" panel-id="panel-2" label="Send">
  <template #startIcon="{ iconSize }"><dt-icon-send :size="iconSize" /></template>
</dt-tab>
<dt-tab id="tab-3" panel-id="panel-3" label="Archive">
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
