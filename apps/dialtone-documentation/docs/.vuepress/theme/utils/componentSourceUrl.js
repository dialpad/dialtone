import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const GITHUB_COMPONENTS_BASE = 'https://github.com/dialpad/dialtone/tree/staging/packages/dialtone-vue/components';

const COMPONENTS_DIR = fileURLToPath(new URL('../../../../../../packages/dialtone-vue/components/', import.meta.url));

// Pages whose slug doesn't match their folder's name: the tabs page documents the Tab folder.
const FOLDER_OVERRIDES = { tabs: 'Tab' };

// Comparing names without case or separators lets `combobox-multi-select` find `ComboboxMultiSelect`,
// while the link still uses the folder's real name, because GitHub paths are case-sensitive.
const normalize = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');

let folders;

function getComponentFolders () {
  folders ??= readdirSync(COMPONENTS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
  return folders;
}

/**
 * The GitHub URL of the dialtone-vue folder a /components/<slug> page documents, or null
 * when no folder matches the slug (for example the scrollbar and table pages, which have
 * no Vue component) so the page header shows no Source link.
 */
export function getComponentSourceUrl (pagePath) {
  const slug = pagePath.match(/^\/components\/([^/.]+)/)?.[1];
  if (!slug) return null;
  const target = normalize(FOLDER_OVERRIDES[slug] ?? slug);
  const folder = getComponentFolders().find(name => normalize(name) === target);
  return folder ? `${GITHUB_COMPONENTS_BASE}/${folder}/` : null;
}
