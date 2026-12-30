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
