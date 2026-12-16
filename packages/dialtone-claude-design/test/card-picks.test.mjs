/**
 * A card's examples (lib/components.mjs cardPicks): distinct headings, and no example that renders what one already on
 * the card does, so the next one fills its slot (the Filter pill card got "Unavailable choices and groups" back).
 * Run: node --test packages/dialtone-claude-design/test/card-picks.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cardPicks } from '../lib/components.mjs';

describe('cardPicks', () => {
  const ex = (heading, html) => ({ heading, html });
  it('skips an example whose markup is already on the card, ids and an empty <template> set aside, and fills its slot', () => {
    const ordered = [
      ex('Filter pill', '<button aria-controls="pill-0-1" class="d-btn">All</button>'),
      ex('Controlled single selection', '<button aria-controls="pill-1-1" class="d-btn">All</button><template></template>'),
      ex('Filter pill', '<span class="d-badge">x</span>'),
      ex('Unavailable choices and groups', '<button aria-controls="pill-2-1" class="d-btn">All types</button>'),
      ex('Labels and counts', '<button class="d-btn">Unread · 4</button>'),
    ];
    const { picks, skipped } = cardPicks(ordered, 2);
    assert.deepEqual(picks.map(e => e.heading), ['Filter pill', 'Unavailable choices and groups']);
    assert.deepEqual(skipped, ['Controlled single selection (= Filter pill)']);
  });

  it('lists only skips that changed the card, an example without a heading by title', () => {
    const ordered = [ex('A', '<i>a</i>'), ex('B', '<i>b</i>'), ex('C', '<i>a</i>')];
    assert.deepEqual(cardPicks(ordered, 2), { picks: ordered.slice(0, 2), skipped: [] });
    assert.deepEqual(cardPicks([ex('', '<i>a</i>'), ex('Base style', '<i>a</i>'), ex('B', '<i>b</i>')], 2, 'List item').skipped, ['Base style (= List item)']);
  });
});
