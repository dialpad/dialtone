/**
 * The render harness (render/browser-render.mjs, render/browser-page.js) in its headless browser: a few seconds.
 * checks.mjs runs it after a build, not the unit tests: it needs Playwright's Chromium and the published packages
 * generate.mjs fetches. Run: node --test test/browser/render.test.mjs (with DIALTONE_PUBLISHED_DIR set)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, openBrowser, openPage, renderItems } from '../../render/browser-render.mjs';

const WORK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.work', `test-render-${process.pid}`);

describe('the render harness', () => {
  // DtInputGroup's mixin warns on mount when a group has no legend, passing the component; that warning stays a
  // warning (the system does no accessibility work), and the next render's warnings are still caught.
  it('keeps catching warnings after a Dialtone warning that passes its component', async () => {
    fs.mkdirSync(WORK, { recursive: true });
    try {
      const css = path.join(WORK, 'empty.css');
      fs.writeFileSync(css, '');
      const index = await buildPage(path.join(WORK, 'page'), css);
      const session = await openBrowser({ now: '2026-12-14T17:51:53-06:00' });
      try {
        const page = await openPage(session, index);
        // DtPagination requires an aria-label: missing, it warns and draws the same markup without the attribute, so
        // it stays a warning on the same ground. Any other required prop still fails.
        const [group, badge, pagination, radios] = await renderItems(page, [
          { id: 'group', template: '<dt-checkbox-group name="g"><span>A</span></dt-checkbox-group>' },
          { id: 'badge', template: '<dt-badge kind="nonsense">B</dt-badge>' },
          { id: 'pagination', template: '<dt-pagination :total-pages="5" />' },
          { id: 'radios', template: '<dt-radio-group legend="L"><dt-radio value="a">A</dt-radio></dt-radio-group>' },
        ]);
        assert.match(badge.error ?? '(no error)', /Invalid prop/);
        assert.equal(group.error, null);
        assert.match(group.warnings.join('\n'), /aria-label is provided when there is no legend/);
        assert.equal(pagination.error, null);
        assert.match(pagination.warnings.join('\n'), /Missing required prop: "ariaLabel"/);
        assert.match(radios.error ?? '(no error)', /Missing required prop: "name"/);
      } finally {
        await session.browser.close();
      }
    } finally {
      fs.rmSync(WORK, { recursive: true, force: true });
    }
  });
});
