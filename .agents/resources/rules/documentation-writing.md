# Documentation Writing Rules

Apply to `packages/dialtone-docs/**` and user-facing documentation.

## Accuracy

- Document only behavior that exists in the source.
- Read source and existing docs before editing.
- Use exact package, component, prop, event, token, and command names.

## Examples

- Code examples should be complete enough to be useful.
- Lay out examples with DtBox (sizing and surfaces), DtStack (direction and gap) and DtText (text), not layout, spacing or width utilities, where a primitive prop expresses it (see [stories](stories.md#layout)).
- Avoid placeholders and invented APIs.
- Keep public docs free of private Dialpad context.
- New examples import Vue components from `@dialpad/dialtone/vue`; `@dialpad/dialtone/vue3` is a compatibility alias. Don't present `@dialpad/dialtone-vue` as the import for new apps. Existing pages that still use it stay as they are.

## Copy and headings

The [content guides](../../../apps/dialtone-documentation/docs/guides/content/index.md) own writing policy for docs and product UI text. Before you write or change a heading, label, link, message or UI string, read the guide section for that kind of text and follow it. The points agents most often miss:

- **Sentence case** for headings, buttons, links and menus: capitalize the first word and proper nouns only. Names in code, such as `DtButton`, stay as written. See [Sentence vs. title casing](../../../apps/dialtone-documentation/docs/guides/content/grammar-and-mechanics/index.md#sentence-vs-title-casing).
- **Button labels** are a verb plus a noun with no article, such as "Create holiday"; common actions such as "Done", "Close" and "Cancel" stand alone, and a deletion confirmation uses the one-word "Delete" and "Cancel". See [Buttons](../../../apps/dialtone-documentation/docs/guides/content/action-language/index.md#buttons).
- **Link text** names where the link goes, never "click here" or "here". See [Links](../../../apps/dialtone-documentation/docs/guides/content/action-language/index.md#links).
- **"Learn more":** link the relevant words in the sentence instead. Add a "Learn more" sentence only when the sentence before it covers several topics that each have their own page. See ["Learn more" links](../../../apps/dialtone-documentation/docs/guides/content/action-language/index.md#learn-more-links).
- **Empty states, errors and confirmations:** empty-state headings are conversational and can use articles (see [Articles](../../../apps/dialtone-documentation/docs/guides/content/action-language/index.md#articles) and the [Empty state writing guidelines](../../../apps/dialtone-documentation/docs/components/empty-state.md#writing-guidelines)). See [Error messages](../../../apps/dialtone-documentation/docs/guides/content/error-messages/index.md), [Forms and validation](../../../apps/dialtone-documentation/docs/guides/content/forms-and-validation/index.md) and [Confirmations](../../../apps/dialtone-documentation/docs/guides/content/action-language/index.md#confirmations).

## Component Page Descriptions

For the `description` frontmatter of a VuePress component page, follow the
[component page description rule](../../../apps/dialtone-documentation/.github/CONTRIBUTING.md#component-page-descriptions).
It is the single source for purpose, voice, and the advisory length target.

## Documentation Site Examples

For live VuePress examples, use a `vue demo` fence:

````md
```vue demo
<dt-button>Save</dt-button>
```
````

Use `vue demo-only` for a preview without a code tab, or `vue code-only` for
code without a live preview. Plain language fences remain appropriate for
ordinary non-live snippets. Preserve required imports, registration and state;
a demo fence alone does not make a snippet a complete application.

See the [fenced-demo renderer](../../../apps/dialtone-documentation/docs/.vuepress/plugins/markdown-it-fenced-demo.js)
for supported directives and the [Button page](../../../apps/dialtone-documentation/docs/components/button.md)
for authored examples. Keep renderer-specific details there rather than copying
the full client-specific documentation rule.

## AI Docs

- Preserve frontmatter and update `last_updated` when changing `packages/dialtone-docs/src/content/**`.
- Keep content concise, technical, and grep-friendly.
