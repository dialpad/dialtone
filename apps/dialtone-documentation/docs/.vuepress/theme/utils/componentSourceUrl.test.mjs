import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GITHUB_COMPONENTS_BASE, getComponentSourceUrl } from './componentSourceUrl.js';

const docsComponentsDir = fileURLToPath(new URL('../../../components/', import.meta.url));
const vueComponentsDir = fileURLToPath(new URL('../../../../../../packages/dialtone-vue/components/', import.meta.url));

// Pages under docs/components/ that deliberately have no Source link: they document a
// directive, a CSS-only pattern, or are not a component page at all.
const PAGES_WITHOUT_SOURCE_LINK = ['/components/', '/components/scrollbar.html', '/components/status/', '/components/table.html'];

const sourceFolders = readdirSync(vueComponentsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name);

// Mirrors how VuePress derives a page path: foo.md -> foo.html, foo/index.md -> foo/.
const componentPagePaths = readdirSync(docsComponentsDir, { withFileTypes: true }).map(entry => {
  if (entry.isDirectory()) return `/components/${entry.name}/`;
  return entry.name === 'index.md' ? '/components/' : `/components/${entry.name.replace(/\.md$/, '.html')}`;
});

describe('getComponentSourceUrl', () => {
  it('finds the docs component pages and the dialtone-vue folders to check against', () => {
    assert.ok(componentPagePaths.includes('/components/avatar.html'));
    assert.ok(sourceFolders.includes('Avatar'));
  });

  it('links every component page to a folder that exists, matching its case exactly', () => {
    const broken = componentPagePaths.flatMap(pagePath => {
      const url = getComponentSourceUrl(pagePath);
      if (!url) return [];
      const folder = url.slice(GITHUB_COMPONENTS_BASE.length + 1).replace(/\/$/, '');
      return sourceFolders.includes(folder) ? [] : [`${pagePath} -> ${folder}/`];
    });

    assert.deepEqual(broken, []);
  });

  it('only leaves out the Source link on the pages that are meant not to have one', () => {
    const withoutLink = componentPagePaths.filter(pagePath => !getComponentSourceUrl(pagePath));

    assert.deepEqual(withoutLink.sort(), PAGES_WITHOUT_SOURCE_LINK);
  });

  it('links multi-word and renamed pages to their PascalCase folders', () => {
    assert.equal(getComponentSourceUrl('/components/avatar.html'), `${GITHUB_COMPONENTS_BASE}/Avatar/`);
    assert.equal(getComponentSourceUrl('/components/combobox-multi-select.html'), `${GITHUB_COMPONENTS_BASE}/ComboboxMultiSelect/`);
    assert.equal(getComponentSourceUrl('/components/tabs.html'), `${GITHUB_COMPONENTS_BASE}/Tab/`);
  });
});
