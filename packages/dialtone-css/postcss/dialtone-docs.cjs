const fs = require('fs').promises;
const path = require('path');
const { readdirSync } = require('node:fs');
const { utilityMetadata, tokenMetadata } = require('./migration-metadata.cjs');
const { lessDeprecations } = require('./less-deprecations.cjs');

/**
 * Had to duplicate this function to avoid asynchronous issues with postcss plugins
 * TODO: Find a way to avoid duplication of this function from /common/utils/server.mjs
 * Scans recursively through the provided path
 * and gets the valid contained Vue components and recipes.
 * @param {PathLike} folder
 * @returns {PathLike[]}
 */
function getValidFileList (folder) {
  const parentFolderName = folder.split('/').pop();
  const excludedFolderNamesRegex = /(extensions|modules|decorators)$/;
  const validFileNamesRegex = new RegExp(`^${parentFolderName}\\w*\\.vue$`);

  return readdirSync(folder, { withFileTypes: true })
    .filter((item) => {
      return (item.isDirectory() && !excludedFolderNamesRegex.test(item.name)) ||
      validFileNamesRegex.test(item.name);
    })
    .reduce((files, item) => {
      if (item.isDirectory()) files = [...files, ...getValidFileList(`${folder}/${item.name}`)];
      else files.push(`${folder}/${item.name}`);

      return files;
    }, []);
}

/**
 * A component's own classes are `d-<kebab-name>` plus `--modifier` and `__element` suffixes (`d-box--pie-100`,
 * `d-chip__label`). Match those whole names; a utility that merely starts with a component's name
 * (`d-stack16`) is not one.
 * @returns {RegExp} Regular expression to match component class names
 */
function generateExclusionRegex () {
  const dialtoneVue3ComponentsPath = path.resolve(__dirname, '../../dialtone-vue/components');
  // Classes without a component file, or named against the convention. These also own hyphenated
  // continuations (`d-btn-group`, `d-zoom-enter-active`, `d-tablist__item--vertical`).
  const customList = [
    'recipe', 'btn', 'zoom', 'select', 'validation-message', 'split-btn', 'mention-suggestion', 'suggestion-list',
    'context-menu', 'textarea', 'list-group', 'scrollbar', 'tablist', 'toast-alternate', 'tab-neux',
    'skeleton-placeholder', 'rich-text-editor-bubble-menu', 'toggle-wrapper', 'toast-wrapper', 'tooltip-container',
    'table', 'toggle-group', 'input-icon', 'list-item-separator',
  ];
  // Too generic to own a continuation: `d-description-list` is its own component.
  const exactCustomList = ['description'];

  const kebab = string => string
    .split('/').pop()
    .replace('.vue', '')
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .replaceAll('_', '-')
    .toLowerCase();
  const componentNames = getValidFileList(dialtoneVue3ComponentsPath).map(kebab);
  const exact = [...new Set([...componentNames, ...exactCustomList])];
  // The form label owns `d-label` and `d-label__*`. The single-dash typography names (`d-label-base`,
  // `d-label-compact`) are legacy spellings the Less source keeps for compatibility, so they stay hidden. The
  // `d-label--md` names stay cataloged, marked deprecated for DtText (see metadataRules).
  const label = 'label(?:__|-(?!-)|$)';

  return new RegExp(`^d-(?:(?:${exact.join('|')})(?:--|__|$)|(?:${customList.join('|')})(?:[-_]|$)|${label})`);
}

const documentation = {};
const CSSVarRegex = /var\(([^),]+)\)/g;
// Every plain class in the stylesheet, collected before rules are cataloged so a legacy class can
// name its logical twin regardless of source order.
const knownClasses = new Set();

// Plain class selector (`.d-foo-bar`). Intentionally excludes pseudo-classes, escape sequences,
// and :where/:is wrappers so pseudo/state variants (`.h\:d-fc-primary:hover`) are skipped.
const PLAIN_CLASS_SELECTOR = /^\.[\w-]+$/;

// A utility class with a state built in (`.d-foo:where(:hover...)`), as _generateStatefulColors writes it.
const BUILT_IN_STATE_SELECTOR = /^\.(d-[\w-]+):where\((:hover|:active)\b/;

// The properties the typography notice is about.
const TYPOGRAPHY_PROPERTIES = new Set(['font-weight', 'font-size', 'line-height']);

/**
 * Metadata rules for utility classes
 * Maps patterns to metadata that should be added to the documentation
 * Based on eslint-plugin-dialtone rules
 */
const metadataRules = [
  // The typography migration guide replaces d-label--* with DtText. They stay findable so a lookup says so
  // instead of offering them as current utilities.
  {
    pattern: /^d-label--/,
    metadata: {
      deprecated: true,
      category: 'typography',
      reason: 'The d-label--* classes are deprecated. Use DtText with variant="label-md" or "label-xs"; the typography migration guide maps the plain and compact styles to its strength and density props.',
      alternatives: ['DtText'],
      docs: 'https://dialtone.dialpad.com/guides/migration/typography/',
    },
  },
  // Typography utilities are discouraged in favor of composed typography classes.
  // The prefixes are shared: d-ff-* is font-family and flex-flow, d-fw-* is font-weight and flex-wrap,
  // d-fs-* is font-size and font-style. Among the classes with these prefixes, flag only those that set
  // font weight, size or line height. Font family and font style are left out on purpose: the composed
  // classes set the whole font shorthand, so they are not a replacement for either.
  {
    pattern: /^d-(fw-|ff-|fs-|lh-)/,
    metadata: (values) => {
      if (!values.length || !values.every(({ prop }) => TYPOGRAPHY_PROPERTIES.has(prop))) return null;
      return {
        deprecated: false,
        discouraged: true,
        category: 'typography',
        reason: 'Individual typography utilities are discouraged in favor of composed typography classes',
        alternatives: ['d-headline-*', 'd-body-*', 'd-label-*', 'd-code-*', 'd-helper-*'],
        docs: 'https://dialtone.dialpad.com/design/typography/#api',
      };
    },
  },
  // Child-scoped auto-spacing (`.d-stack16 > * + *`). Selector scope is dropped at generation, so
  // the reason carries it; without this they match margin queries and outrank the logical utilities.
  // The gap stop comes from the class's own spacing token, so no second px-to-gap table is kept here.
  {
    pattern: /^d-(stack|flow)\d+$/,
    metadata: (values) => {
      // Whole-value match only: a calc() multiple has no single stop, so it falls back to generic text.
      const stop = values
        .map(({ value }) => /^(?:var\(--dt-spacing-([\w-]+)\)|(0))(?: !important)?$/.exec(value.trim()))
        .map(match => match && (match[1] ?? match[2]))
        .find(Boolean);
      // Direction comes from the class's own property, matching the deprecated-stack-flow-classes rule
      // docs: d-flow sets margin-inline-start (a row); d-stack sets margin-block-start (a column).
      const direction = values.some(({ prop }) => prop === 'margin-inline-start') ? 'row' : 'column';
      const guidance = stop
        ? `Use DtStack with direction="${direction}" and gap="${stop}".`
        : `Use DtStack with direction="${direction}" and review the gap manually. This size has no exact stop.`;
      return {
        deprecated: true,
        category: 'layout',
        reason: `The d-stack and d-flow utilities are deprecated. They apply margin between adjacent direct children. ${guidance}`,
        alternatives: [],
        docs: 'https://dialtone.dialpad.com/components/stack',
      };
    },
  },
];

const lessDeprecated = lessDeprecations().marked;
const lessKept = new Set([...lessDeprecated].flatMap(([name, { alternatives }]) => [name, ...alternatives]));

/**
 * Get metadata for a utility class based on pattern matching
 * @param {string} className - The utility class name to check
 * @returns {object|null} Metadata object if a rule matches, null otherwise
 */
function getMetadataForClass (className, values = []) {
  const migration = utilityMetadata(className, name => knownClasses.has(name));
  if (migration) return migration;
  const lessNote = lessDeprecated.get(className);
  // Like migration metadata, name only replacements the stylesheet has, so a typo in a note is dropped.
  if (lessNote) return { ...lessNote, alternatives: lessNote.alternatives.filter(name => knownClasses.has(name)) };
  for (const rule of metadataRules) {
    if (rule.pattern.test(className)) {
      return typeof rule.metadata === 'function' ? rule.metadata(values) : rule.metadata;
    }
  }
  return null;
}

function utilityClassNames (rule) {
  // A rule may have multiple comma-separated class selectors (e.g. logical + legacy co-selection
  // like `.d-bar-350, .d-bar6`). Catalog each plain class separately so deprecated metadata
  // attaches to the legacy name while the canonical logical name stays clean.
  return rule.selector
    .split(',')
    .map(sel => sel.trim().split(/\s+/)[0])
    .filter(sel => /^\.(d-|\w{2}\\:)/.test(sel) && PLAIN_CLASS_SELECTOR.test(sel))
    .map(sel => sel.slice(1));
}

/**
 * Generate dialtone-docs.json
 * @param docs
 * @param {import('postcss').Rule} rule
 */
function generateUtilityClassDocumentation (docs, rule, exclusionRegex) {
  // A component class with a `// @deprecated` note in the Less source stays, and so does the class its note
  // names as the replacement: a lookup of `d-input--error` points at `d-input--critical`, which must resolve.
  const classNames = utilityClassNames(rule).filter(name => lessKept.has(name) || !exclusionRegex.test(name));
  const [, statefulClass, state] = BUILT_IN_STATE_SELECTOR.exec(rule.selector) ?? [];
  const statefulRecord = documentation[statefulClass];

  if (classNames.length === 0 && !statefulRecord) return;

  const values = rule.nodes.filter(node => node.type === 'decl').map(node => {
    const _value = node.value;
    const _important = node.important ? ' !important' : '';

    const result = {
      prop: node.prop,
      value: `${_value}${_important}`,
    };

    // Important to use match instead of test due to we're reusing the regex
    // https://stackoverflow.com/a/21373261/16506300
    if (_value.match(CSSVarRegex)) {
      result.description = replaceVariableValue(docs, _value, 'dp-light');
    }

    return result;
  });

  // Listed under the class's own name, so class tables and lookups show every color it can take.
  if (statefulRecord) {
    statefulRecord.values.push(...values.map(value => ({ ...value, prop: `${state} ${value.prop}` })));
  }

  classNames.forEach(className => {
    const metadata = getMetadataForClass(className, values);
    documentation[className] = {
      values,
      ...(metadata && { metadata }),
    };
  });
}

/**
 * Check if a token should have metadata added
 * @param {string} tokenName - The token name to check
 * @returns {object|null} Metadata object if token matches a rule, null otherwise
 */
function getMetadataForToken (tokenName, deprecated, record) {
  const migration = tokenMetadata(tokenName, deprecated, record);
  if (migration) return migration;
  // Base primitive tokens (--base--*) - not meant for direct use
  if (tokenName.startsWith('--base--')) {
    return {
      deprecated: false,
      discouraged: true,
      category: 'internal',
      reason: 'Base tokens are internal primitive values. Use semantic design tokens or CSS utility classes instead',
      alternatives: [],
      docs: 'https://dialtone.dialpad.com/design/tokens/',
    };
  }

  // Tokens ending with -base or -root (internal primitive values)
  // These are not meant for direct use
  if (tokenName.endsWith('-base') || tokenName.endsWith('-root')) {
    return {
      deprecated: false,
      discouraged: true,
      category: 'internal',
      reason: 'Base and root tokens are internal primitive values. Use semantic design tokens or CSS utility classes instead',
      alternatives: [],
      docs: 'https://dialtone.dialpad.com/design/tokens/',
    };
  }

  // Theme tokens (--dt-theme-*) are deprecated in favor of shell tokens
  if (tokenName.startsWith('--dt-theme-')) {
    return {
      deprecated: true,
      discouraged: true,
      category: 'deprecated',
      reason: 'Theme tokens have been replaced by shell tokens',
      alternatives: ['--dt-shell-*'],
      docs: 'https://dialtone.dialpad.com/design/tokens/',
    };
  }

  return null;
}

function generateTokensDocumentation (documentation) {
  const docs = {};

  for (const theme in documentation) {
    Object.values(documentation[theme])
      .forEach(DocEntry => {
        const CSSVarEntry = DocEntry['css/variables'];
        const token = CSSVarEntry.name.replace(CSSVarRegex, '$1');
        const description = CSSVarEntry.description;
        const value = CSSVarEntry.value;

        docs[token] = {
          ...docs[token],
          [theme]: {
            value,
            description,
            ...(CSSVarEntry.deprecated && { deprecated: CSSVarEntry.deprecated }),
            ...(CSSVarEntry.replacements && {
              record: { migration: CSSVarEntry.migration, replacements: CSSVarEntry.replacements },
            }),
          },
        };
      });
  }

  return docs;
}

/**
 * One deprecation record from every theme's copy, so a difference that only one theme's
 * record names (a dark valueChange) survives whatever order the themes come in.
 * Entries for the same context must name the same token; their value changes are combined,
 * and the swap counts as automated only when every theme says so.
 * @param {string} token
 * @param {{ migration: string|null, replacements: object[] }[]} records
 * @returns {{ migration: string|null, replacements: object[] }|undefined}
 */
function mergeDeprecationRecords (token, records) {
  if (records.length === 0) return undefined;
  const contexts = new Map();
  for (const { migration, replacements } of records) {
    if (migration !== records[0].migration) throw new Error(`${token}: themes disagree on the migration`);
    for (const entry of replacements) {
      const seen = contexts.get(entry.context);
      contexts.set(entry.context, seen ? mergeEntry(token, seen, entry) : entry);
    }
  }
  return { migration: records[0].migration, replacements: [...contexts.values()] };
}

function mergeEntry (token, seen, entry) {
  if (seen.token !== entry.token) throw new Error(`${token}: themes disagree on the ${entry.context} replacement`);
  const merged = { ...seen };
  const changes = [...new Set([seen.valueChange, entry.valueChange].filter(Boolean))];
  if (changes.length) merged.valueChange = changes.join('; ');
  if ('automated' in seen || 'automated' in entry) merged.automated = seen.automated === true && entry.automated === true;
  return merged;
}

/**
 * Recursively replaces CSS Variables with its primitive value
 * @param {Object} docs
 * @param {String} variable
 * @param {String} theme
 * @returns {String}
 */
function replaceVariableValue (docs, variable, theme) {
  let value = variable;
  let missingToken = false;
  const baseTheme = theme.replace(/\w+-([\w-]+)/, 'base-$1');

  if (!CSSVarRegex.test(value)) return value;

  do {
    value = value.replace(CSSVarRegex, (match) => {
      const tokenName = match.replace(CSSVarRegex, '$1');

      if (!docs[tokenName]) {
        console.warn(`Missing token value for: ${tokenName}`);
        missingToken = true;
        return match;
      }

      const tokenValue = docs[tokenName][theme] || docs[tokenName][baseTheme];

      if (!tokenValue) {
        console.warn(`Missing ${tokenName} value on themes: [${theme}, ${baseTheme}]`);
        missingToken = true;
        return match;
      }

      return tokenValue.value;
    });
  } while (!missingToken && CSSVarRegex.test(value));

  return value;
}

/**
 * @type {import('postcss').PluginCreator}
 */
module.exports = () => {
  const rawTokensDocumentation = require(path.resolve(__dirname, '../node_modules/@dialpad/dialtone-tokens/dist/doc.json'));
  const tokensDocs = generateTokensDocumentation(rawTokensDocumentation);
  const exclusionRegex = generateExclusionRegex();

  return {
    postcssPlugin: 'postcss-dialtone-documentation',
    async Once (root) {
      knownClasses.clear();
      root.walkRules(rule => utilityClassNames(rule).forEach(name => knownClasses.add(name)));

      // There are many variables that exists only within dialtone-default-theme.css
      // (Should they be included on dialtone-tokens doc.json?)
      // So we need to walk such declaration and add them to the generated tokensDocs;
      root.walkDecls(/^--(.+)/, decl => {
        const token = decl.prop;

        if (tokensDocs[token]) return;

        tokensDocs[token] = {
          'dp-light': {
            value: decl.value,
          },
        };
      });
    },
    async Rule (rule) {
      generateUtilityClassDocumentation(tokensDocs, rule, exclusionRegex);
    },
    async OnceExit () {
      // Iterate over tokens documentation to replace reference variables with primitive values
      const docs = Object.keys(tokensDocs).reduce((tokens, token) => {
        const themeEntries = Object.values(tokensDocs[token]);
        const deprecated = themeEntries.find(theme => theme.deprecated)?.deprecated;
        const record = mergeDeprecationRecords(token, themeEntries.map(theme => theme.record).filter(Boolean));
        const metadata = getMetadataForToken(token, deprecated, record);

        tokens[token] = {
          ...Object.keys(tokensDocs[token]).reduce((themes, theme) => {
            const entry = { ...tokensDocs[token][theme] };
            delete entry.record;
            themes[theme] = {
              ...entry,
              value: replaceVariableValue(tokensDocs, entry.value, theme),
            };
            return themes;
          }, {}),
          ...(metadata && { metadata }),
        };
        return tokens;
      }, {});

      // console.log(tokensDocs);

      await fs.writeFile(path.resolve(__dirname, '../lib/dist/dialtone-docs.json'), JSON.stringify(documentation), 'utf-8');
      await fs.writeFile(path.resolve(__dirname, '../lib/dist/tokens-docs.json'), JSON.stringify(docs), 'utf-8');
    },
  };
};

module.exports.postcss = true;
