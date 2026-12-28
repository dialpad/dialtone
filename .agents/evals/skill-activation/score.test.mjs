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
