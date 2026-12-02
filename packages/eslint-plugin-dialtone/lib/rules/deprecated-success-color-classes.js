/**
 * @fileoverview Detects usage of deprecated `success`-named color utility classes
 * (`d-bgc-success*`, `d-bc-success*`, `d-fc-success*`) and recommends the
 * `positive`-named replacements. The foreground (`d-fc-success*`) variants are
 * already deprecated as part of the base-color cleanup but are still in active
 * use, so this rule covers them too.
 * @author Dialtone Team
 */
'use strict';

const { findStringLiterals } = require('../util/string-literals');

// ------------------------------------------------------------------------------
// Rule Definition
// ------------------------------------------------------------------------------

// Anchor at token boundaries. `\b` would slice through
// `d-bgc-success-strong-inverted-foo`, so we use explicit lookarounds.
// TOKEN_END mirrors the `success-to-positive` migration helper's CLASS_BOUNDARY
// so every lint finding matches a class the success-to-positive helper rewrites.
const TOKEN_START = '(?<![A-Za-z0-9_-])';
const TOKEN_END = '(?=$|[\\s"\'><:=,;{}()\\[\\]!`./])';

// Suffixes that follow `success` in the deprecated namespace. Order longest
// first so alternation matches greedily where needed (regex matching is
// leftmost-first, but we still keep this ordered for clarity).
const SUCCESS_SUFFIXES = [
  '-subtle-opaque-inverted',
  '-strong-inverted',
  '-subtle-inverted',
  '-opaque-inverted',
  '-inverted-hover',
  '-subtle-opaque',
  '-inverted',
  '-subtle',
  '-strong',
  '-opaque',
  '-hover',
].join('|');

// Per-role detect regexes. Each matches `d-{role}-success` optionally followed
// by one of the known suffixes — and ONLY by one of the known suffixes (the
// trailing `TOKEN_END` rejects unrelated continuations like
// `d-bgc-success-foo`).
const BG_SUCCESS_RE = new RegExp(`${TOKEN_START}d-bgc-success(?:${SUCCESS_SUFFIXES})?${TOKEN_END}`);
const FG_SUCCESS_RE = new RegExp(`${TOKEN_START}d-fc-success(?:${SUCCESS_SUFFIXES})?${TOKEN_END}`);
const BORDER_SUCCESS_RE = new RegExp(`${TOKEN_START}d-bc-success(?:${SUCCESS_SUFFIXES})?${TOKEN_END}`);

// Generic detect for the script-string visitor (any role).
const ANY_SUCCESS_RE = new RegExp(`${TOKEN_START}d-(?:bgc|bc|fc)-success(?:${SUCCESS_SUFFIXES})?${TOKEN_END}`);

const DOCS_BACKGROUND = 'https://dialtone.dialpad.com/utilities/backgrounds/color.html';
const DOCS_FOREGROUND = 'https://dialtone.dialpad.com/utilities/typography/font-color.html';
const DOCS_BORDER = 'https://dialtone.dialpad.com/utilities/borders/color.html';

// The pinned success-to-positive command, read from the generated projection so the
// version is set in one place. Every success token's record carries the same one.
const { DEPRECATED_TOKENS } = require('../generated/deprecated-tokens.json');
const COMMAND = Object.values(DEPRECATED_TOKENS).find(record => record.migration === 'success-to-positive')?.command;

// Build per-role messages following the precedent of deprecated-base-color-classes
// (separate messageId per role family). The command comes last, so nothing follows `--dry-run`.
const buildMessage = (role, docs) =>
  `\`d-${role}-success-...\` is deprecated. Use \`d-${role}-positive-...\` instead (utility docs: ${docs}). ` +
  (COMMAND ? `Run: ${COMMAND}` : 'Review manually.');

function checkClassString (context, node, classes) {
  if (BG_SUCCESS_RE.test(classes)) {
    context.report({ node, messageId: 'deprecatedBackgroundSuccess' });
  }
  if (FG_SUCCESS_RE.test(classes)) {
    context.report({ node, messageId: 'deprecatedForegroundSuccess' });
  }
  if (BORDER_SUCCESS_RE.test(classes)) {
    context.report({ node, messageId: 'deprecatedBorderSuccess' });
  }
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Detects deprecated success color utilities that have positive replacements.',
      recommended: false,
      url: 'https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-success-color-classes.md',
    },
    fixable: null,
    schema: [],
    messages: {
      deprecatedBackgroundSuccess: buildMessage('bgc', DOCS_BACKGROUND),
      deprecatedForegroundSuccess: buildMessage('fc', DOCS_FOREGROUND),
      deprecatedBorderSuccess: buildMessage('bc', DOCS_BORDER),
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    const defineTemplateBodyVisitor = sourceCode.parserServices?.defineTemplateBodyVisitor;

    // Visitor that scans all string-typed AST nodes inside `<script>` or in
    // plain `.js`/`.ts` files for class-name strings containing the deprecated
    // tokens. This catches things like `:class="['d-bgc-success']"` (the array
    // literal lives in the script-side AST that vue-eslint-parser exposes via
    // the standard ESLint visitor) and `const c = 'd-bgc-success';`.
    const scriptVisitor = {
      Literal (node) {
        if (typeof node.value !== 'string') return;
        if (!ANY_SUCCESS_RE.test(node.value)) return;
        checkClassString(context, node, node.value);
      },
      TemplateElement (node) {
        const cooked = node.value && node.value.cooked;
        if (typeof cooked !== 'string') return;
        if (!ANY_SUCCESS_RE.test(cooked)) return;
        checkClassString(context, node, cooked);
      },
    };

    if (!defineTemplateBodyVisitor) {
      // Plain JS/TS file — no Vue template, only the script visitor applies.
      return scriptVisitor;
    }

    return defineTemplateBodyVisitor(
      // Template visitor — handles `class="..."` static attributes and the
      // string-literal halves of `:class="..."` dynamic bindings.
      {
        VAttribute (node) {
          // Static `class="..."` attribute.
          if (!node.directive && node.key.name === 'class' && node.value && typeof node.value.value === 'string') {
            checkClassString(context, node, node.value.value);
            return;
          }
          // Dynamic `:class="..."` / `v-bind:class="..."` binding.
          if (
            node.directive &&
            node.key.name &&
            node.key.name.name === 'bind' &&
            node.key.argument &&
            (node.key.argument.rawName === 'class' || node.key.argument.name === 'class') &&
            node.value &&
            node.value.expression
          ) {
            const literals = [];
            findStringLiterals(node.value.expression, literals);
            for (const { node: litNode, value } of literals) {
              if (ANY_SUCCESS_RE.test(value)) {
                checkClassString(context, litNode, value);
              }
            }
          }
        },
      },
      // ESLint visitor for the script half (i.e., the surrounding JS/TS that
      // vue-eslint-parser exposes through the regular AST traversal). Plain
      // `.js`/`.ts` files also fall through here.
      scriptVisitor,
    );
  },
};
