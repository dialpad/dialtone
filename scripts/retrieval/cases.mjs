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
const leads = (id, domain, query, name, options) =>
  baseline(id, domain, query, [order([name])], options);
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
const typographyNotice = 'Individual typography utilities are discouraged';
const absentNotice = { id: 'typography-notice', kind: 'absent', value: typographyNotice };
// One exact class at the top, its own property present, and a check on the typography notice.
const utilityNotice = (id, name, property, checks) =>
  baseline(id, 'utilities', name, [order([name]), contains('declaration', property), ...checks], { limit: 1 });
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
  // A component's own classes are not utilities, so a search for a utility must not return them.
  baseline(
    'utility-component-class-excluded',
    'utilities',
    'd-pie',
    [order(['d-pie-unset']), { id: 'no-component-class', kind: 'absent', value: 'd-box--pie' }],
    { limit: 1 },
  ),
  // A utility that merely starts with a component's name is still a utility.
  leads('utility-component-name-prefix-kept', 'utilities', 'd-stack16', 'd-stack16'),
  // A base color class is answered with the class for its own property, not a mixed list.
  baseline(
    'utility-base-foreground-alternative',
    'utilities',
    'd-fc-red-600',
    [
      order(['d-fc-red-600']),
      contains('foreground-alternative', 'd-fc-critical'),
      { id: 'no-background-alternative', kind: 'absent', value: 'd-bgc-critical' },
    ],
    { limit: 1 },
  ),
  baseline(
    'utility-base-background-alternative',
    'utilities',
    'd-bgc-red-100',
    [
      order(['d-bgc-red-100']),
      contains('background-alternative', 'd-bgc-critical'),
      { id: 'no-foreground-alternative', kind: 'absent', value: 'd-fc-primary' },
    ],
    { limit: 1 },
  ),
  baseline(
    'utility-success-alternative',
    'utilities',
    'd-bgc-success',
    [order(['d-bgc-success']), contains('positive-alternative', 'd-bgc-positive')],
    { limit: 1 },
  ),
  // A property query leads with the logical token stops, not physical twins and auto/unset resets (d-mis-100 was 25th).
  baseline(
    'utility-logical-margin-ranking',
    'utilities',
    'margin-inline-start',
    [order(['d-mis-0', 'd-mis-1', 'd-mis-25'])],
  ),
  // The color docs say to avoid -inverted classes, so a success -inverted class gets no replacement class, only the directive.
  baseline(
    'utility-inverted-color-points-at-directive',
    'utilities',
    'd-bc-success-inverted',
    [
      order(['d-bc-success-inverted']),
      contains('mode-directive', 'v-dt-mode:invert'),
      { id: 'no-inverted-alternative', kind: 'absent', value: 'd-bc-positive-inverted' },
    ],
    { limit: 1 },
  ),
  // A mapped base color stop is the closest class; a stop with no map entry has no automatic mapping.
  baseline(
    'utility-base-color-mapped-is-closest',
    'utilities',
    'd-fc-green-800',
    [
      order(['d-fc-green-800']),
      contains('closest-class', 'is the closest semantic class'),
      { id: 'not-exact', kind: 'absent', value: 'No exact semantic equivalent' },
    ],
    { limit: 1 },
  ),
  // The stop whose light value equals a semantic token maps to that token: green-700 is positive, green-800 positive-strong
  // (the helper had them one stop off). The strong class contains the plain name, so the plain case also forbids the strong one.
  ...[
    ['d-fc-green-700', 'd-fc-positive', 'd-fc-positive-strong'],
    ['d-fc-green-800', 'd-fc-positive-strong'],
    ['d-fc-gold-700', 'd-fc-warning', 'd-fc-warning-strong'],
    ['d-fc-gold-800', 'd-fc-warning-strong'],
    ['d-bgc-green-600', 'd-bgc-positive-strong'],
    ['d-bgc-gold-500', 'd-bgc-warning-strong'],
  ].map(([name, alternative, wrong]) =>
    baseline(
      `utility-base-color-exact-${name.slice(2)}`,
      'utilities',
      name,
      [
        order([name]),
        contains('exact-alternative', alternative),
        ...(wrong ? [{ id: 'not-the-strong-class', kind: 'absent', value: wrong }] : []),
      ],
      { limit: 1 },
    ),
  ),
  baseline(
    'utility-base-color-unmapped-has-no-mapping',
    'utilities',
    'd-fc-green-500',
    [
      order(['d-fc-green-500']),
      contains('no-mapping', 'No automatic mapping'),
      { id: 'not-exact', kind: 'absent', value: 'No exact semantic equivalent' },
    ],
    { limit: 1 },
  ),
  // solid and default are value words, so a border query that names one keeps the source order (d-ba first).
  leads('utility-border-solid-keeps-source-order', 'utilities', 'border solid', 'd-ba', { limit: 1 }),
  // The d-label--* classes are deprecated for DtText; they stay findable and say so.
  baseline(
    'utility-label-class-points-at-dttext',
    'utilities',
    'd-label--md',
    [order(['d-label--md']), contains('component-pointer', 'DtText')],
    { limit: 1 },
  ),
  // A component class is not a utility, so an exact lookup says which component to use instead of a substring match.
  baseline(
    'utility-component-class-points-at-component',
    'utilities',
    'd-link',
    [
      order(['d-link']),
      contains('component-pointer', 'DtLink'),
      { id: 'no-substring-match', kind: 'absent', value: 'd-ff-custom' },
    ],
    { limit: 1 },
  ),
  topThree('utility-shell-color-after-page-colors', 'utilities', 'primary', 'd-bgc-primary'),
  leads('utility-shell-color-when-asked', 'utilities', 'shell primary', 'd-fc-shell-primary'),
  leads('utility-shell-color-with-hover-built-in', 'utilities', 'shell hover background', 'd-bgc-shell-action-primary'),
  missing(
    'utility-table-class-excluded',
    'utilities',
    'd-table',
    'No results found for "d-table".',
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
  baseline('icon-synonym-spinner', 'icons', 'spinner', [order(['loading'])]),
  baseline('icon-synonym-recording', 'icons', 'recording', [
    order(['record-filled', 'record', 'video']),
  ]),
  // CLI search also returns every documentation match for "screen", which exceeds its output budget.
  baseline(
    'icon-synonym-screen-sharing',
    'icons',
    'screen sharing',
    [order(['screen-share-off', 'share-screen'])],
    { adapters: ['core', 'mcp'] },
  ),
  baseline('icon-synonym-celebrate', 'icons', 'celebrate party joy happy', [
    order(['party-popper']),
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
  // Token cases check query-core and MCP: the CLI's mixed search keeps utilities
  // first and leaves property words to `dialtone token`. Each token leads.
  ...[
    ['natural-height-32px', '32px height', '--dt-layout-50'],
    ['natural-layout-height-24px', 'layout 24px height', '--dt-layout-24px'],
    ['natural-padding-16px', 'padding 16px', '--dt-spacing-200'],
    ['natural-gap-8px', 'gap 8px', '--dt-spacing-100'],
    ['natural-muted-text', 'muted text', '--dt-color-foreground-muted'],
    ['natural-card-shadow', 'card shadow', '--dt-shadow-card'],
    ['natural-radius-8px', '8px radius', '--dt-size-radius-400'],
  ].map(([id, query, token]) => leads(id, 'tokens', query, token, { adapters: ['core', 'mcp'] })),
  topThree('natural-icon-button', 'components', 'icon button', 'DtButton'),
  docPageInTopThree('natural-touch-target-docs', 'touch target', 'guides/accessibility/index', 'Accessibility and inclusive design'),
  docPageInTopThree('natural-card-shadow-docs', 'card shadow', 'components/card', 'Card'),
  // Controls: phrasings that already led with the right result before DLT-4027.
  leads('control-spacing-16px', 'tokens', 'spacing 16px', '--dt-spacing-200'),
  leads('control-foreground-muted', 'tokens', 'foreground muted', '--dt-color-foreground-muted'),
  leads('control-radius-8px', 'tokens', 'radius 8px', '--dt-size-radius-400'),
  // With "height" as a property word, line-height tokens still lead: no layout
  // token's text says "line". A property word on its own keeps its literal
  // matches. The CLI's mixed search lists documentation first for these.
  ...[
    ['control-line-height', 'line height', '--dt-font-line-height-100'],
    ['control-width', 'width', '--dt-checkbox-size-width'],
    ['control-text', 'text', '--dt-font-text-case-uppercase'],
  ].map(([id, query, token]) => leads(id, 'tokens', query, token, { adapters: ['core', 'mcp'] })),
  leads('control-toggle-switch', 'components', 'toggle switch', 'DtToggle'),
  leads('control-progress-bar', 'components', 'progress bar', 'DtProgressBar'),
  leads('control-user-avatar', 'components', 'user avatar', 'DtAvatar'),
  leads('control-confirmation-dialog', 'components', 'confirmation dialog', 'DtModal'),
  // Lookups mined from real sessions that returned nothing, or put a generic word's
  // page first. Each long query is an expected failure (see minedMisses below) with a
  // control on the same adapter that passes today. Token cases skip the CLI, as above.
  // d-g-cols1 leads the template-columns family, which is the best partial match for the
  // words that work; the d-gc* span classes are the rest of the query.
  topThree('mined-grid-columns-span', 'utilities', 'grid template columns column span', 'd-g-cols1'),
  leads('control-grid-template-columns', 'utilities', 'grid template columns', 'd-g-cols1'),
  topThree('grid-auto-fit-columns', 'utilities', 'auto-fit columns', 'd-g-cols-fit-100'),
  leads('grid-auto-columns-property', 'utilities', 'grid-auto-columns', 'd-gl-header'),
  leads('mined-width-class', 'utilities', 'width d-w464', 'd-w464'),
  leads('control-width-class', 'utilities', 'd-w464', 'd-w464'),
  topThree('mined-flex-grow-value', 'utilities', 'flex grow 1 flex: 1', 'd-fl-grow1'),
  leads('control-flex-grow', 'utilities', 'flex grow 1', 'd-fl-grow1'),
  topThree('mined-margin-left-class', 'utilities', 'margin left 8px spacing d-ml8', 'd-ml8'),
  leads('control-margin-left-class', 'utilities', 'd-ml8', 'd-ml8'),
  // CLI search also returns every documentation match for "hand", which exceeds its output budget.
  topThree('mined-hand-raised-icon', 'icons', 'hand raised', 'hand', { adapters: ['core', 'mcp'] }),
  leads('control-hand-icon', 'icons', 'hand', 'hand', { adapters: ['core', 'mcp'] }),
  topThree('mined-foreground-status', 'tokens', 'foreground positive warning critical', '--dt-color-foreground-positive', { adapters: ['core', 'mcp'] }),
  leads('control-foreground-positive', 'tokens', 'foreground positive', '--dt-color-foreground-positive', { adapters: ['core', 'mcp'] }),
  topThree('mined-space-300-padding', 'tokens', 'space 300 padding', '--dt-spacing-300', { adapters: ['core', 'mcp'] }),
  leads('control-spacing-300', 'tokens', 'spacing 300', '--dt-spacing-300', { adapters: ['core', 'mcp'] }),
  docPageInTopThree('mined-error-message-text', 'error message text', 'guides/content/error-messages/index', 'Error messages'),
  docPageInTopThree('control-validation-messages', 'form validation error message', 'components/validation-messages', 'Validation messages'),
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
  // Among classes with the d-fw, d-ff, d-fs and d-lh prefixes, only those that set font-weight,
  // font-size or line-height carry the typography notice. Flex, font-family and font-style classes do not.
  ...[
    ['d-ff-mono', 'font-family'],
    ['d-ff-sans', 'font-family'],
    ['d-ff-custom', 'font-family'],
    ['d-ff-unset', 'font-family'],
    ['d-fw-wrap', 'flex-wrap'],
    ['d-fw-wrap-reverse', 'flex-wrap'],
    ['d-fw-nowrap', 'flex-wrap'],
    ['d-ff-row-wrap', 'flex-flow'],
    ['d-ff-column-reverse-nowrap', 'flex-flow'],
    ['d-fs-italic', 'font-style'],
    ['d-fs-normal', 'font-style'],
  ].map(([name, property]) =>
    utilityNotice(`typography-unflagged-${name}`, name, property, [absentNotice]),
  ),
  ...[
    ['d-fw-bold', 'font-weight'],
    ['d-fw-normal', 'font-weight'],
    ['d-fw-medium', 'font-weight'],
    ['d-fw-semibold', 'font-weight'],
    ['d-fw-unset', 'font-weight'],
    ['d-fs-100', 'font-size'],
    ['d-fs-200', 'font-size'],
    ['d-fs-200-mobile', 'font-size'],
    ['d-lh-300', 'line-height'],
    ['d-lh-100', 'line-height'],
  ].map(([name, property]) =>
    utilityNotice(`typography-flagged-${name}`, name, property, [
      contains('typography-notice', typographyNotice),
      contains('typography-alternative', 'd-headline-*'),
    ]),
  ),
  ...[
    ['d-fd-row', 'flex-direction'],
    ['d-fl-grow1', 'flex-grow'],
    ['d-ol-focusring', 'outline'],
    ['d-bgc-critical', 'background-color'],
    ['d-mis-100', 'margin-inline-start'],
    ['d-headline-small', 'var(--dt-typography-headline-sm)'],
    ['d-body-base', 'var(--dt-typography-body-md)'],
  ].map(([name, property]) =>
    utilityNotice(`typography-untouched-${name}`, name, property, [absentNotice]),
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
// Owned failures for the mined lookup misses. The ticket id appears only here.
const minedIssue = 'DLT-4182';
const minedOwner = 'lookup search owners';
const extraWordFix =
  'a query with an unknown extra word returns the best partial match';
const genericWordFix = 'a generic word does not outrank the topic page';
const docAssertion = { core: 'source-page', cli: 'source-page', mcp: 'subject-heading' };
// [case, control on the same adapter, assertion that fails, removal condition]
const minedMisses = [
  ['mined-grid-columns-span', 'control-grid-template-columns', 'top-results', extraWordFix],
  ['mined-width-class', 'control-width-class', 'top-results', extraWordFix],
  ['mined-flex-grow-value', 'control-flex-grow', 'top-results', extraWordFix],
  ['mined-margin-left-class', 'control-margin-left-class', 'top-results', extraWordFix],
  ['mined-hand-raised-icon', 'control-hand-icon', 'top-results', extraWordFix],
  ['mined-foreground-status', 'control-foreground-positive', 'top-results', extraWordFix],
  ['mined-space-300-padding', 'control-spacing-300', 'top-results', extraWordFix],
  ['mined-error-message-text', 'control-validation-messages', docAssertion, genericWordFix],
];
export const expectedFailures = Object.fromEntries(
  minedMisses.flatMap(([id, control, assertion, removeWhen]) =>
    cases
      .find((value) => value.id === id)
      .adapters.map((adapter) => [
        `${id}/${adapter}`,
        {
          issue: minedIssue,
          owner: minedOwner,
          removeWhen,
          control,
          assertion: typeof assertion === 'string' ? assertion : assertion[adapter],
        },
      ]),
  ),
);
