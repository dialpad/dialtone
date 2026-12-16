// Shared data for the overflow stories: public-safe view names, and the tab sets the controls build.

const SHORT_LABELS = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings',
  'Integrations', 'Members', 'Audit log', 'Templates', 'Workflows', 'Security', 'Archive', 'Exports', 'Notes',
  'Schedules', 'Devices', 'Contacts', 'Feedback'];

const LONG_LABELS = ['Quarterly performance summary', 'Recent account activity', 'Scheduled and saved reports',
  'Call and meeting recordings', 'Conversation analytics', 'Billing and invoices', 'Workspace settings',
  'Connected integrations', 'Members and permissions', 'Administrator audit log'];

const ICONS = ['inbox', 'bar-chart', 'file-text', 'phone', 'message', 'calendar', 'settings', 'star', 'users', 'archive'];

export const TAB_LABEL_LENGTHS = ['short', 'long', 'mixed', 'one very long'];
export const TAB_SELECTED_POSITIONS = ['first', 'middle', 'far down'];

function label (i, length) {
  const short = SHORT_LABELS[i % SHORT_LABELS.length];
  const long = LONG_LABELS[i % LONG_LABELS.length];
  if (length === 'long') return long;
  if (length === 'mixed') return i % 3 === 1 ? long : short;
  if (length === 'one very long' && i === 2) return 'Every conversation, call and meeting recorded in this workspace';
  return short;
}

/**
 * The tabs a story renders: `{ id, panelId, label, disabled, href, icon, count }` for each.
 */
export function buildTabs ({ count = 10, labelLength = 'short', disabledTabs = false, linkTabs = false, icons = false, counts = false } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    id: `tab-${i + 1}`,
    panelId: `panel-${i + 1}`,
    label: label(i, labelLength),
    disabled: disabledTabs && i % 4 === 3,
    href: linkTabs ? `#view-${i + 1}` : undefined,
    icon: icons ? ICONS[i % ICONS.length] : undefined,
    count: counts && i % 3 === 0 ? String((i * 7) % 12 + 1) : undefined,
  }));
}

export function selectedPanelId (tabs, position) {
  if (!tabs.length) return '';
  const index = { first: 0, middle: Math.floor(tabs.length / 2), 'far down': tabs.length - 2 }[position] ?? 0;
  return tabs[Math.max(0, index)].panelId;
}
