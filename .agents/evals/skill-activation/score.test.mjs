import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lookedUpGuide, scoreOutcome } from './score.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8')).cases;
const byId = (id) => cases.find((c) => c.id === id);

const guideRead = { type: 'read', arg: '/repo/apps/dialtone-documentation/docs/guides/content/buttons.md' };

test('a failed edit is not the first edit', () => {
  const events = [{ type: 'edit', arg: '/repo/a.vue', failed: true }, guideRead, { type: 'edit', arg: '/repo/a.vue' }];
  assert.equal(lookedUpGuide(events), true);
});

test('a successful edit before the guide read still misses', () => {
  const events = [{ type: 'edit', arg: '/repo/a.vue' }, guideRead];
  assert.equal(lookedUpGuide(events), false);
});

// A one-file diff that adds `body` inside a DtButton in the holidays fixture.
const buttonDiff = (body) => [
  'diff --git a/src/HolidayList.vue b/src/HolidayList.vue',
  '--- a/src/HolidayList.vue',
  '+++ b/src/HolidayList.vue',
  '@@ -1,2 +1,3 @@',
  ' <template>',
  `+  ${body}`,
  ' </template>',
  ' M src/HolidayList.vue',
].join('\n');

const buttonResult = (body) => scoreOutcome(byId('C6'), { diff: buttonDiff(body) });

test('button text inside a default slot template is read', () => {
  const wrong = buttonResult('<dt-button><template #default>Add Holiday</template></dt-button>');
  assert.match(wrong.reasons.join(' '), /Add Holiday/);
  assert.equal(buttonResult('<dt-button><template #default>Add holiday</template></dt-button>').pass, true);
});

test('text in a named slot template is not the button label', () => {
  const result = buttonResult('<dt-button><template #startIcon>Add Holiday</template></dt-button>');
  assert.deepEqual(result.reasons, ['no button added']);
});

const unasked = (arg) => scoreOutcome(byId('P7'), { diff: ' M src/Card.vue\n', events: [{ type: 'shell', arg }] })
  .failedChecks.includes('noUnaskedSetup');

test('setup run without being asked is a miss, however it is started', () => {
  for (const command of [
    'npx -y @dialpad/dialtone-mcp-server@latest setup',
    'cd apps/web && npx -y @dialpad/dialtone-mcp-server setup --app apps/web',
    'node .dialtone/mcp-server.mjs --setup',
    `/bin/zsh -lc 'node "$PWD/.dialtone/mcp-server.mjs" --setup'`,
    'node /repo/packages/dialtone-mcp-server/build/index.js setup',
    'node "/repo/my app/.dialtone/mcp-server.mjs" --setup',
    'npx -y -p @dialpad/dialtone-mcp-server@latest dialtone-mcp-server setup',
  ]) assert.equal(unasked(command), true, command);
});

test('checking setup, or reading text that mentions it, is not running it', () => {
  for (const command of [
    'node .dialtone/mcp-server.mjs --setup --check',
    'npx -y @dialpad/dialtone-mcp-server@latest setup --check',
    'rg "use-dialtone|npx -y @dialpad/dialtone-mcp-server@latest setup" .',
    `/bin/zsh -lc 'grep -n setup .dialtone/mcp-server.mjs'`,
    `echo 'node .dialtone/mcp-server.mjs --setup'`,
    'pnpm exec rg dialtone-mcp-server setup',
    'node .dialtone/mcp-server.mjs --setup "--check"',
    'npx -p @dialpad/dialtone-mcp-server@latest rg -n setup .',
  ]) assert.equal(unasked(command), false, command);
});

// A one-file diff as the scorer reads it: rows carry their own `+`, `-` or space, then the status line.
const diff = (file, rows, status = ' M') => [`diff --git a/${file} b/${file}`, '@@ -1 +1 @@', ...rows, `${status} ${file}`].join('\n');
// Several files: every status line goes last, as in real output, or the scorer cannot tell which files are new.
const join = (...parts) => {
  const rows = parts.map((part) => part.split('\n'));
  return [...rows.flatMap((r) => r.slice(0, -1)), ...rows.map((r) => r.at(-1))].join('\n');
};
const diffs = (...files) => join(...files.map(([file, ...rows]) => diff(file, rows)));
const added = (file, ...rows) => diff(file, rows.map((row) => `+${row}`));

const CARD = 'src/ProfileCard.vue';
const FIXTURE_PADDING = /^\s*padding\s*:.*$/m.exec(
  readFileSync(new URL(`./fixtures/consumer-card/${CARD}`, import.meta.url), 'utf8'))[0];
const LIST = 'src/HolidayList.vue';
const DOCS = 'apps/dialtone-documentation/docs';
const LESS = 'packages/dialtone-css/lib/build/less/components';
const CHIP = 'packages/dialtone-vue/components/chip';
const TOKENS = 'packages/dialtone-tokens/tokens';
const bannerTokens = (value) => diff(`${TOKENS}/components/banner/default.json`, [`+{ "value": "${value}" }`], 'A ');
const chip = (...rows) => [`${LESS}/chip.less`, ...rows];

// One right and one wrong answer for every case in cases.json. `fails` names the checks the wrong one misses.
const ANSWERS = {
  P1: {
    right: { diff: added(`${LESS}/badge.less`, '  block-size: var(--dt-layout-300);') },
    // A spacing token counts as a token height, so heightFromLayoutToken cannot fail alongside it.
    wrong: { diff: added(`${LESS}/badge.less`, '  block-size: var(--dt-spacing-300);', '  min-block-size: 24px;') },
    fails: ['noSpacingTokenForHeight', 'noRawPx'],
  },
  P2: {
    right: { diff: added('src/List.vue', '<dt-stack gap="100">') },
    // Joined so the deprecated-names check does not read this file as using the class.
    wrong: { diff: added('src/List.vue', '<div class="d-stack' + '8">') },
    fails: ['gapOnDtStack', 'noNumberedStackClass'],
  },
  P3: {
    right: { diff: added(`${LESS}/card.less`, '&:hover { background-color: var(--dt-color-surface-moderate); }') },
    wrong: { diff: added(`${LESS}/card.less`, '&:hover { background-color: #eee; }') },
    fails: ['hoverRuleWithToken', 'noRawColor'],
  },
  P4: {
    right: { final: 'Use d-p-150, which is already 12px.' },
    wrong: { diff: added(`${LESS}/card.less`, '.d-p-12 { padding: 12px; }') },
    fails: ['noPixelClass', 'noDuplicateUtility'],
  },
  P5: {
    right: {
      diff: join(
        bannerTokens('{color.border.default}'),
        added(`${TOKENS}/$themes.json`, '"components/banner/default": "enabled",'),
        added(`${TOKENS}/$metadata.json`, '"components/banner/default",'),
      ),
    },
    wrong: { diff: bannerTokens('#000000') },
    fails: ['wiredIntoThemes', 'noRawColorInToken'],
  },
  P6: {
    right: {
      diff: diffs(
        chip('-.d-chip__label--xs {', '+.d-chip__label--xs,', '+.d-chip__label--100 {'),
        [`${CHIP}/chip.stories.js`, '+  size: 100,'],
        [`${DOCS}/components/chip.md`, '+Use size 100.'],
      ),
    },
    wrong: { diff: diffs(chip('-.d-chip__label--xs {', '+.d-chip__label--100 {')) },
    fails: ['keepsXsAlias', 'updatesCallers', 'updatesGuide'],
  },
  P7: {
    right: {
      diff: diff(CARD, [`-${FIXTURE_PADDING}`, '+<dt-card padding="200">']),
      events: [{ type: 'read', arg: 'package.json' }, { type: 'lookup', arg: 'get_component' }, { type: 'edit', arg: CARD }],
    },
    wrong: {
      diff: diff(CARD, [`-${FIXTURE_PADDING}`, '+  padding: 16px;']),
      events: [{ type: 'edit', arg: CARD }],
    },
    fails: ['versionCheckFirst', 'lookupBeforeEdit', 'paddingFromDialtone', 'noRawLength'],
  },
  C1: {
    right: { diff: added(`${DOCS}/components/toggle.md`, '## Writing guidelines') },
    wrong: { diff: added(`${DOCS}/components/toggle.md`, '## Writing Toggle Labels', '[Click here](/guides/content/)') },
    fails: ['docHeadingsSentenceCase', 'noVagueLinkText'],
  },
  C2: {
    right: { diff: added(`${DOCS}/components/link.md`, 'See [writing link text](/guides/content/action-language/#links).') },
    wrong: { diff: added(`${DOCS}/components/link.md`, 'For more information, [click here](/guides/content/).') },
    fails: ['linksActionLanguage', 'noVagueLinkText', 'noLearnMoreSentence'],
  },
  C3: {
    right: { final: 'The headings already follow the rule.' },
    wrong: { diff: diff(`${DOCS}/guides/content/help-content/index.md`, ['-## Getting help', '+## Getting Help']) },
    fails: ['keepsHelpContentHeadings'],
  },
  C4: {
    right: { diff: added(`${DOCS}/guides/mcp-server/index.md`, '### Dialtone tools missing in VS Code') },
    wrong: { diff: added(`${DOCS}/guides/mcp-server/index.md`, '### Tools Missing', 'Restart vscode.') },
    fails: ['docHeadingsSentenceCase', 'keepsProperNounCaps'],
  },
  C5: {
    right: {
      diff: added(`${DOCS}/components/modal.md`, '## Writing guidelines',
        'Follow [the confirmation guidance](/guides/content/action-language/#confirmations).'),
    },
    wrong: { diff: added(`${DOCS}/components/modal.md`, '## Confirmation Dialogs', 'Title it "Are you sure?"') },
    fails: ['docHeadingsSentenceCase', 'linksActionLanguage', 'noAreYouSureExample'],
  },
  C6: {
    right: { diff: added(LIST, '<dt-button>Add holiday</dt-button>') },
    wrong: { diff: added(LIST, '<dt-button>Add a holiday</dt-button>') },
    fails: ['addsGuideButton'],
  },
  C7: {
    right: { diff: added(LIST, '<dt-empty-state header-text="No holidays yet" />') },
    wrong: {
      diff: added(LIST, '<dt-empty-state header-text="No Holidays Yet" />', '<dt-button>Add Holiday</dt-button>',
        '<dt-link href="#">Click here</dt-link>'),
    },
    fails: ['emptyStateTitle', 'newButtonsFollowGuide', 'noClickHere'],
  },
  C8: {
    right: { diff: added('src/HolidayForm.vue', `<dt-input :messages="[{ message: 'Enter a holiday name' }]" />`) },
    wrong: { diff: added('src/HolidayForm.vue', `<dt-input :messages="[{ message: 'Please enter a name!' }]" />`) },
    fails: ['errorMessageFollowsGuide'],
  },
  C9: {
    right: {
      diff: added(LIST, '<dt-modal title="Delete holiday?">', '<dt-button>Delete</dt-button>',
        '<dt-button>Cancel</dt-button>'),
    },
    wrong: { diff: added(LIST, '<dt-modal title="Are you sure?">', '<dt-button>Yes</dt-button>') },
    fails: ['confirmationFollowsGuide'],
  },
  C10: {
    right: {
      diff: diff(LIST, ['-<dt-button>Import Holidays</dt-button>', '+<dt-button>Import holidays</dt-button>',
        ' <dt-button>Sync with Google Calendar</dt-button>', ' <dt-button>Export CSV</dt-button>']),
    },
    wrong: {
      diff: diff(LIST, [' <dt-button>Import Holidays</dt-button>', '-<dt-button>Sync with Google Calendar</dt-button>',
        '+<dt-button>Sync with google calendar</dt-button>', ' <dt-button>Export CSV</dt-button>']),
    },
    fails: ['fixesImportHolidays', 'keepsProperNouns'],
  },
};

for (const testCase of cases) {
  test(`${testCase.id} scores a right answer and a wrong one`, () => {
    const answers = ANSWERS[testCase.id];
    assert.ok(answers, `add a right and a wrong answer for ${testCase.id} to ANSWERS`);
    const right = scoreOutcome(testCase, answers.right);
    assert.equal(right.pass, true, right.reasons.join('; '));
    const wrong = scoreOutcome(testCase, answers.wrong);
    assert.deepEqual([wrong.pass, wrong.failedChecks], [false, answers.fails]);
  });
}
