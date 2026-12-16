const contains = (id, value) => ({ id, kind: 'contains', value });
const order = (value) => ({ id: 'top-results', kind: 'order', value });
const includes = (value) => ({ id: 'top-results', kind: 'includes', value });
const baseline = (id, domain, query, checks, options = {}) => ({
  id,
  domain,
  query,
  adapters: ['core', 'cli', 'mcp'],
  limit: 3,
  checks,
  ...options,
});
const topThree = (id, domain, query, name, options) =>
  baseline(id, domain, query, [includes(name)], options);
const leads = (id, domain, query, name) =>
  baseline(id, domain, query, [order([name])]);
// The CLI and query-core return records; MCP returns headed Markdown sections.
const docPageInTopThree = (id, query, docId, title) =>
  baseline(id, 'documentation', query, [], {
    checksByAdapter: {
      core: [contains('source-page', `"docId":"${docId}"`)],
      cli: [contains('source-page', `"docId":"${docId}"`)],
      mcp: [contains('subject-heading', `### ${title} —`)],
    },
  });
const missing = (id, domain, query, diagnostic) =>
  baseline(id, domain, query, [{ id: 'negative', kind: 'empty' }], {
    checksByAdapter: {
      mcp: [contains('meaningful-negative', diagnostic)],
    },
  });
export const cases = [
  baseline('button-exact', 'components', 'DtButton', [
    order(['DtButton']),
    contains('description', 'allows users to take an action'),
  ]),
  baseline('keyword-spinner', 'components', 'spinner', [
    order(['DtLoader']),
  ], { limit: 1 }),
  baseline('keyword-context-spinner', 'components', 'loading spinner', [
    order(['DtLoader']),
  ], { limit: 1 }),
  baseline('keyword-context-combobox-docs', 'documentation', 'typeahead autocomplete search', [], {
    limit: 1,
    checksByAdapter: {
      core: [contains('source-page', '"docId":"components/combobox"')],
      cli: [contains('source-page', '"docId":"components/combobox"')],
      mcp: [contains('subject-heading', '### Combobox')],
    },
  }),
  baseline('keyword-notification-ambiguity', 'components', 'notification', [
    order(['DtBanner', 'DtNotice', 'DtToast']),
  ]),
  baseline('keyword-text-field-docs', 'documentation', 'text-field', [
    order(['Input > Usage']),
  ], { limit: 1 }),
  baseline('input-exact', 'components', 'DtInput', [
    order(['DtInput', 'DtInputGroup']),
    contains('label-slot', 'label'),
  ]),
  baseline('text-exact', 'components', 'DtText', [
    order(['DtText']),
    contains('variant-prop', 'variant'),
  ]),
  baseline(
    'box-exact',
    'components',
    'DtBox',
    [order(['DtBox']), contains('padding-prop', 'padding')],
    {
      mcp: {
        tool: 'get_component',
        arguments: { component: 'DtBox', projection: 'props', field: 'padding' },
      },
    },
  ),
  baseline('button-ambiguous', 'components', 'button', [
    order(['DtButton', 'DtButtonGroup', 'DtSplitButton']),
  ]),
  missing(
    'component-missing',
    'components',
    'DLT3652MissingWidget',
    'No components found for "DLT3652MissingWidget".',
  ),
  baseline('breadcrumb-public-name', 'components', 'DtBreadcrumbItem', [
    order(['DtBreadcrumbItem']),
    contains('canonical-subject', 'DtBreadcrumbItem'),
  ]),
  baseline('breadcrumb-family', 'components', 'DtBreadcrumbs', [
    order(['DtBreadcrumbs']),
    contains('context', 'currently-viewed page'),
  ]),
  baseline(
    'button-complete-prop',
    'components',
    'DtButton',
    [
      order(['DtButton']),
      contains('description', 'allows users to take an action'),
      contains('late-prop', 'assertiveOnFocus'),
    ],
    {
      adapters: ['mcp'], limit: 1,
      mcp: {
        tool: 'get_component',
        arguments: { component: 'DtButton', projection: 'props', field: 'assertiveOnFocus' },
      },
    },
  ),
  baseline(
    'utility-pixel-ranking',
    'utilities',
    'padding 8px',
    [order(['d-p-100']), contains('spacing-value', '--dt-spacing-100')],
    {
      checksByAdapter: {
        core: [contains('padding-property', '"prop":"padding"')],
        cli: [contains('padding-property', '"prop":"padding"')],
        mcp: [contains('padding-property', 'padding:')],
      },
    },
  ),
  baseline(
    'utility-display-facts',
    'utilities',
    'display flex',
    [order(['d-d-flex']), contains('flex-value', 'flex')],
    { limit: 1 },
  ),
  missing(
    'utility-missing',
    'utilities',
    'DLT3652MissingProperty',
    'No results found for "DLT3652MissingProperty".',
  ),
  baseline('spacing-token', 'tokens', '--dt-spacing-100', [
    order(['--dt-spacing-100']),
    contains('value', '8px'),
  ]),
  baseline(
    'foreground-token',
    'tokens',
    '--dt-color-foreground-primary',
    [
      order(['--dt-color-foreground-primary']),
      contains('description', 'Default text color'),
    ],
    { limit: 1 },
  ),
  missing(
    'token-missing',
    'tokens',
    'DLT3652MissingToken',
    'No token results found for "DLT3652MissingToken".',
  ),
  baseline(
    'icon-exact-import',
    'icons',
    'alert-circle',
    [order(['alert-circle']), contains('keyword', 'warning')],
    {
      checksByAdapter: {
        mcp: [
          contains('public-import', '@dialpad/dialtone-icons/vue'),
          {
            id: 'wrong-import',
            kind: 'absent',
            value: `from '@dialpad/dialtone-vue'`,
          },
        ],
      },
    },
  ),
  baseline('icon-keyword-order', 'icons', 'notification', [
    order(['bell-off', 'bell-plus', 'bell-ring']),
  ]),
  missing(
    'icon-missing',
    'icons',
    'DLT3652MissingIcon',
    'No icons found for "DLT3652MissingIcon".',
  ),
  baseline(
    'button-primary-importance',
    'documentation',
    'DtButton primary',
    [order(['Button > Variants'])],
    {
      limit: 1,
      checksByAdapter: {
        core: [contains('primary-importance', 'importance="primary"')],
        cli: [contains('primary-importance', 'importance=\\"primary\\"')],
        mcp: [contains('primary-importance', 'importance="primary"')],
      },
    },
  ),
  baseline(
    'modal-dismissal',
    'documentation',
    'modal outside click',
    [contains('default-backdrop-dismissal', 'clicking the backdrop closes DtModal')],
    {
      limit: 1,
      checksByAdapter: {
        core: [contains('disable-backdrop-dismissal', ':close-on-click="false"')],
        cli: [contains('disable-backdrop-dismissal', ':close-on-click=\\"false\\"')],
        mcp: [contains('disable-backdrop-dismissal', ':close-on-click="false"')],
      },
    },
  ),
  baseline(
    'checkbox-accessibility-literal',
    'documentation',
    'checkbox aria-describedby',
    [
      order(['Checkbox > Accessibility']),
      contains('checkbox-label', 'Associate checkbox labels'),
      contains('aria-literal', 'aria-describedby'),
    ],
    {
      limit: 1,
      mcp: {
        tool: 'get_documentation',
        arguments: { id: 'components/checkbox#accessibility' },
      },
    },
  ),
  baseline(
    'popover-migration',
    'documentation',
    'hideOnClick closeOnClick',
    [
      order(['Migrating component props, events, and slots > hideOnClick → closeOnClick on DtPopover']),
      contains('prop-rename', 'hideOnClick on dt-popover is now closeOnClick'),
    ],
    {
      limit: 1,
      mcp: {
        tool: 'get_documentation',
        arguments: { id: 'guides/migration/component-props/index#hideonclick-closeonclick-on-dtpopover' },
      },
    },
  ),
  baseline(
    'tooltip-wrapper-literal',
    'documentation',
    'tooltip disabled',
    [
      order(['Tooltip > Tooltip as a component']),
      contains('span-literal', 'anchor the tooltip to a wrapper such as a `<span>`'),
      contains('conditional-focus', 'Give the wrapper a Tab stop only while disabled'),
      contains('accessible-focus-target', 'expose the action\'s name and disabled state'),
      contains('remount-when-anchor-changes', 'DtTooltip binds its anchor on mount. Replace the instance if the anchor changes'),
      contains('restore-focus', 'move focus to the new target only if the previous one held it'),
    ],
    { limit: 1 },
  ),
  missing(
    'documentation-negative',
    'documentation',
    'DLT3652MissingDocument',
    'No documentation',
  ),
  // DLT-4027: phrasings people type for a need, each expected in the top 3. Expected
  // tokens come from the token source and the layout and spacing token guide: layout
  // tokens for widths and heights, spacing tokens for padding, margin and gap.
  // The CLI's search command mixes every domain and lists documentation before
  // tokens for two of these phrasings, so those two check query-core and MCP only.
  topThree('natural-height-32px', 'tokens', '32px height', '--dt-layout-50', { adapters: ['core', 'mcp'] }),
  topThree('natural-layout-height-24px', 'tokens', 'layout 24px height', '--dt-layout-24px'),
  topThree('natural-padding-16px', 'tokens', 'padding 16px', '--dt-spacing-200'),
  topThree('natural-gap-8px', 'tokens', 'gap 8px', '--dt-spacing-100', { adapters: ['core', 'mcp'] }),
  topThree('natural-muted-text', 'tokens', 'muted text', '--dt-color-foreground-muted'),
  topThree('natural-card-shadow', 'tokens', 'card shadow', '--dt-shadow-card'),
  topThree('natural-radius-8px', 'tokens', '8px radius', '--dt-size-radius-400'),
  topThree('natural-icon-button', 'components', 'icon button', 'DtButton'),
  docPageInTopThree('natural-touch-target-docs', 'touch target', 'guides/accessibility/index', 'Accessibility and inclusive design'),
  docPageInTopThree('natural-card-shadow-docs', 'card shadow', 'components/card', 'Card'),
  // Controls: phrasings that already led with the right result before DLT-4027.
  leads('control-spacing-16px', 'tokens', 'spacing 16px', '--dt-spacing-200'),
  leads('control-foreground-muted', 'tokens', 'foreground muted', '--dt-color-foreground-muted'),
  leads('control-radius-8px', 'tokens', 'radius 8px', '--dt-size-radius-400'),
  // "height" selects layout tokens, which must not displace a literal match. The
  // CLI's mixed search lists documentation first for this phrase, as above.
  baseline('control-line-height', 'tokens', 'line height', [order(['--dt-font-line-height-100'])], { adapters: ['core', 'mcp'] }),
  leads('control-toggle-switch', 'components', 'toggle switch', 'DtToggle'),
  leads('control-progress-bar', 'components', 'progress bar', 'DtProgressBar'),
  leads('control-user-avatar', 'components', 'user avatar', 'DtAvatar'),
  leads('control-confirmation-dialog', 'components', 'confirmation dialog', 'DtModal'),
  baseline(
    'legacy-import-qualification',
    'components',
    'DtButton',
    [
      order(['DtButton']),
      contains('legacy-value', 'xs'),
      {
        id: 'unverified-import',
        kind: 'absent',
        value: `import { DtButton } from '@dialpad/dialtone-vue'`,
      },
    ],
    { adapters: ['core'], fixture: 'legacy', limit: 1 },
  ),
  baseline(
    'mcp-answer-provenance',
    'components',
    'DtButton',
    [
      order(['DtButton']),
      contains('description', 'allows users to take an action'),
      contains(
        'answer-provenance',
        '**Source:** bundled; installed compatibility not checked.',
      ),
    ],
    { adapters: ['mcp'], limit: 1, wire: true },
  ),
  baseline(
    'legacy-cli-local-selection',
    'components',
    'DtButton',
    [
      order(['DtButton']),
      contains('old-size-values', '"values":["xs","sm","md","lg","xl"]'),
    ],
    { adapters: ['cli'], fixture: 'legacy-cli', limit: 1 },
  ),
];
// The checks one adapter must satisfy, including its transmitted-size budget.
export const checksFor = (testCase, adapter) => [
  ...testCase.checks,
  ...(testCase.checksByAdapter?.[adapter] ?? []),
  {
    id: 'output-budget',
    kind: 'bytes',
    value: adapter === 'mcp' ? 16000 : 100000,
  },
];
export const expectedFailures = {};
