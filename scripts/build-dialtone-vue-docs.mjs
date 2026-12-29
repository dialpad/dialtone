import { parse } from 'vue-docgen-api';
import path, { join } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { preserveDeclaredSlotBindings, tagDeprecatedSlots } from './lib/vue-slot-bindings.mjs';
import { applyDefaultTags } from './lib/vue-default-tags.mjs';
import { getValidFileList } from '../common/utils/server.mjs';
import { readPublicComponentExports, uniqueComponentFiles, withComponentIdentity } from './lib/vue-component-identity.mjs';
import { findBuildProblems, publishDocumentation } from './lib/vue-doc-checks.mjs';
import { applyDeprecatedValues } from './lib/vue-deprecated-values.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Deprecated components metadata
 * Based on eslint-plugin-dialtone/lib/rules/deprecated-component.js
 */
const deprecatedComponents = {
  'SelectMenu': {
    replacement: 'DtComboboxWithPopover',
    docs: 'https://dialtone.dialpad.com/vue/?path=/story/components-combobox-with-popover--default',
  },
  'DropdownMenu': {
    replacement: 'DtSelectMenu',
    docs: 'https://dialtone.dialpad.com/vue/?path=/story/components-select-menu--default',
  },
  'BaseToggle': {
    replacement: 'DtToggle',
    docs: 'https://dialtone.dialpad.com/vue/?path=/story/components-toggle--default',
  },
  'BaseDatePicker': {
    replacement: 'DtDatepicker',
    docs: 'https://dialtone.dialpad.com/vue/?path=/story/components-datepicker--default',
  },
  'Checkbox': {
    replacement: 'DtCheckbox',
    docs: 'https://dialtone.dialpad.com/vue/?path=/story/components-checkbox--default',
  },
  'DtIcon': {
    replacement: 'Individual tree-shakable icon components from @dialpad/dialtone-icons/vue (e.g., DtIconBell, DtIconAlertCircle)',
    docs: 'https://dialtone.dialpad.com/components/icon.html',
  },
};

const distPath = join(__dirname, `../packages/dialtone-vue/dist`);
const dialtoneVueRootFolder = join(__dirname, `../packages/dialtone-vue`);
// A test can generate elsewhere, leaving the built package untouched.
const outputPath = process.env.DIALTONE_VUE_DOCS_OUTPUT ?? `${distPath}/component-documentation.json`;
const manifest = JSON.parse(fs.readFileSync(join(dialtoneVueRootFolder, 'package.json'), 'utf8'));
const publicExports = readPublicComponentExports(dialtoneVueRootFolder);
// Preserve records used by editor/docs consumers, adding any public SFCs the
// historical filename scan missed. Export identity, not filenames, is authority.
const fileList = uniqueComponentFiles([
  ...getValidFileList(dialtoneVueRootFolder + '/components'), ...publicExports.keys(),
]);

function writeDocumentationFile (data) {
  const jsonData = JSON.stringify(data);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, jsonData, 'utf8');
  console.info('Documentation created successfully');
}

/**
 * vue-docgen-api does not support defineOptions(), so <script setup> components
 * get the filename as their displayName. This reads the source file and extracts
 * the name from defineOptions({ name: '...' }) when present.
 */
function extractDefineOptionsName (filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const match = source.match(/defineOptions\(\s*\{[^}]*name:\s*['"]([^'"]+)['"]/);
  return match?.[1] ?? null;
}

async function parseDocumentation (fileList) {
  const config = {
    alias: { '@': join(__dirname, `../packages/dialtone-vue/`) },
    addTemplateHandlers: [preserveDeclaredSlotBindings],
  };
  const parsedDocumentationPromises = [];

  fileList.forEach(filePath => {
    parsedDocumentationPromises.push(
      parse(filePath, config).then(doc => ({ doc, filePath })),
    );
  });

  try {
    const results = await Promise.all(parsedDocumentationPromises);

    return results.map(({ doc, filePath }) => {
      // Fix displayName for <script setup> components using defineOptions
      const defineOptionsName = extractDefineOptionsName(filePath);
      if (defineOptionsName) {
        doc.displayName = defineOptionsName;
      }
      doc = withComponentIdentity(tagDeprecatedSlots(doc), filePath, publicExports, dialtoneVueRootFolder, manifest);
      doc = applyDefaultTags(doc);

      // Add metadata to deprecated components
      const componentName = doc.displayName;
      if (deprecatedComponents[componentName]) {
        return {
          ...doc,
          metadata: {
            deprecated: true,
            reason: 'Replaced by Dialtone Vue component',
            ...deprecatedComponents[componentName],
          },
        };
      }
      return doc;
    });
  } catch (cause) {
    throw new Error('Parsing documentation', { cause });
  }
}

parseDocumentation(fileList).then(parsed => {
  const repoRoot = join(__dirname, '..');
  const { docs, findings } = applyDeprecatedValues(parsed, { repoRoot });
  process.exitCode = publishDocumentation(docs, [...findBuildProblems(parsed, { repoRoot }), ...findings], {
    write: writeDocumentationFile,
    remove: () => fs.rmSync(outputPath, { force: true }),
    report: message => console.error(message),
  });
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
