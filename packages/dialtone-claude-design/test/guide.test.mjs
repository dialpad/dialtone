/**
 * Build errors the maintenance guide covers end with a pointer to its row (lib/guide.mjs); any other error is left as
 * it is.
 * Run: node --test packages/dialtone-claude-design/test/guide.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { withGuide } from '../lib/guide.mjs';

describe('withGuide', () => {
  const row = (e) => withGuide([e])[0].split(' → packages/dialtone-claude-design/README.md, "When Dialtone changes": ')[1];
  it('points each covered build error at its row', () => {
    assert.equal(row('mounted: no API for DtBadge'), 'A mounted component was renamed or removed');
    assert.equal(row('mounted: no docs page badge for DtBadge'), 'A mounted component was renamed or removed');
    assert.equal(row('mounted: DtRadio takes from RadioGroup, which isn\'t a mounted component'), 'A mounted component was renamed or removed');
    assert.equal(row('mounted: DtBox has no prop scrollbar to leave out'), 'Dialtone renamed or removed a prop a MOUNTED entry names');
    assert.equal(row('mounted: DtEmptyState has no string prop body-text that lists no values, to draw as text'), 'Dialtone renamed or removed a prop a MOUNTED entry names');
    assert.equal(row('mounted: DtSplitButton has no prop start-icon-position with the value top to leave out'), 'Dialtone renamed or removed a prop a MOUNTED entry names');
    assert.equal(row('mounted: DtProgressBar has no prop value without values to step'), 'Dialtone renamed or removed a prop a MOUNTED entry names');
    // The keys that name a prop, a slot or a text prop for groups, parts, Avatar's initials and its picks.
    for (const e of [
      'mounted: DtSegmentedControl has no prop size to hand its items',
      'mounted: DtToast has no prop open to set',
      'mounted: DtAvatar has no prop size its initials depend on',
      'mounted: DtAvatar has no prop family with values to pick',
      'mounted: DtAvatar has no text or slot prop image-src to pick unless',
      'mounted: DtSegmentedControlItem has no text prop value to match SegmentedControl\'s model-value',
      'mounted: DtCard has no header slot for its Header part',
      'mounted: DtAvatar picks from full-name, which isn\'t one of its text props',
      'mounted: DtSplitButton\'s choice names endIcon, which is neither an optional text prop nor a slot prop',
    ]) assert.equal(row(e), 'Dialtone renamed or removed a prop a MOUNTED entry names', e);
    assert.equal(row('no README opens with BreadcrumbItem\'s "Mounted" line'), 'A mounted component\'s README lost its Mounted line');
    assert.equal(row('mounted: Button kind="muted" isn\'t a value the API lists'), 'The data or index.d.ts disagrees with Dialtone\'s API');
    assert.equal(row('mounted: Button\'s leading slot is neither a prop nor left out with a reason'), 'The data or index.d.ts disagrees with Dialtone\'s API');
    assert.equal(row('mounted: Dialtone\'s extractInitialsFromName changed (components/Avatar/Utils.js): port it again'), 'Dialtone changed how it computes initials');
    assert.equal(row('mounted: DtBadge render with startIcon failed: error'), 'The mounted one can\'t draw what Dialtone now draws');
    // A render error whose own text ends like a config error is still a render error.
    for (const e of [
      'mounted: DtRadio bare render failed: DtRadio takes from RadioGroup, which isn\'t a mounted component',
      'mounted: DtSplitButton bare render failed: DtSplitButton\'s choice names endIcon, which is neither an optional text prop nor a slot prop',
      'mounted: DtBox bare render failed: DtBox has no prop scrollbar to leave out',
    ]) assert.equal(row(e), 'The mounted one can\'t draw what Dialtone now draws', e);
    assert.equal(row('the mounted components\' part of bundle.js is 99000 stored, over its 98304 budget'), 'The mounted data outgrew MOUNTED_BYTES');
    assert.equal(row('README_LEAVE: the tabs page has no example "Vertical" to leave out'), 'A left-out example\'s heading changed or went');
    assert.equal(row('Checkbox\'s class table lists d-checkbox-group as its base: the checkbox-group component\'s base'), 'Dialtone\'s class table names another component\'s class as this one\'s base');
    assert.equal(row('KNOWN_TABLE_BASES names radio: d-radio-group, which no longer fails: drop the entry'), 'Dialtone fixed that class table');
    assert.equal(row('host: .d-x+.d-list-item walks into a mounted component\'s root in a way lib/host.mjs can\'t repeat through the canvas\'s wrapper'), 'A dialtone-css selector reaches a mounted component in a new way');
    assert.equal(row('README_UNRENDERED: the radio example "With description text" renders now: drop its entry'), 'A docs example named as not rendered renders now, or its heading changed');
    assert.equal(row('the card note names d-card__x, which bundle.css doesn\'t define'), 'dialtone-css dropped a class a component note names');
    assert.equal(row('EXCLUDED_DOCS_PAGES names scroller, which isn\'t a docs page at this ref: drop it, or use the page\'s new name'), 'An excluded page was renamed or removed');
    assert.equal(row('components.md names the scroller page\'s component or its d-scroller classes, which EXCLUDED_DOCS_PAGES leaves out: drop the mention, or keep the component'), 'A file mentions an excluded component');
    assert.equal(row('coverage: the docs example "tabs: Sizes" is gone'), 'Something the system had no longer reaches it');
    assert.equal(row('coverage: the combinations grid on the "Button" card is gone'), 'Something the system had no longer reaches it');
  });
  it('leaves an error the guide doesn\'t cover as it is', () => {
    assert.deepEqual(withGuide(['bad token name x', 'coverage: 50 cards, the floor is 56']), ['bad token name x', 'coverage: 50 cards, the floor is 56']);
  });
});
