---
paths:
  - 'packages/combinator/src/variants/**'
---

# Combinator Variant Rules

Combinator variants are part of the Dialtone Vue component contract. When a component prop, slot, valid value, visual default, or supported state changes, check its variant file:

```text
packages/combinator/src/variants/variants_<component>.js
```

Register new variant files in `packages/combinator/src/variants/variants.js`.

This checked-in rule supersedes any personal, repo-external `me_dialtone-variant` guidance. Do not rely on private skill copies for shared component work.

## Why variants matter

Variant files drive three downstream surfaces:

- Combinator preset behavior;
- documentation-site component playgrounds;
- component-wall thumbnails, unless an override exists in
  `apps/dialtone-documentation/thumbs/<slug>.vue`.

Component support is opt-out. Components with generated documentation are
eligible for the standalone app unless they appear in
`packages/combinator/src/unsupported_components.json` with a reason.

## File shape

Reserved top-level keys:

- `defaults`: metadata applied before every preset.
- `exclusions`: rules that hide, disable, clear, or disable specific values.
- `default`: the initial preset and reset target unless the bank declares `defaults.metadata.initialPreset`.

Every other top-level key is a named preset shown in the Combinator preset dropdown.

Set `defaults.metadata.initialPreset` to an existing preset name only when the UI should initially show and Reset to that preset. The preference also supplies the edit-comparison baseline; it does not rename the `default` preset or its lookup ID. Component-wall thumbnails still use `default` unless an override exists. Banks without this metadata keep their existing behavior.

```js
export default {
  defaults: {
    props: {
      size: { tokenCategory: 'component-size:button' },
    },
  },

  exclusions: [
    {
      when: { kind: 'muted' },
      disableValues: { props: { importance: ['primary'] } },
    },
  ],

  default: {
    slots: {
      default: { initialValue: 'Label' },
    },
  },

  'with icon': {
    slots: {
      startIcon: { initialValue: '<dt-icon-phone :size="iconSize" />' },
      default: { initialValue: 'Call' },
    },
  },
};
```

## Preset names and shared URLs

Preset names are public deep-link identifiers on documentation pages. For example,
`with presence` becomes `?preset=with-presence`. The preferred initial preset
(`defaults.metadata.initialPreset`, or `default` when unset) uses the page URL
without a preset parameter. An explicit `default` remains linkable with
`?preset=default` when another preset is preferred.

- Keep existing names stable. Renaming or deleting a preset breaks its shared links.
- Choose names that normalize to nonempty, distinct slugs. Case, spaces and punctuation
  can make different names collide. The docs playground tests reject empty or duplicate
  slugs in shipped banks.
- After changing a bank, run `pnpm nx run dialtone-documentation:test-playground`.

## Member values

- Use `initialValue` for the value a preset applies to a prop, attribute, or slot.
- Slot values are Vue template strings.
- Token-numbered values are strings, for example `'200'`, not `200`.
- Match member names exactly to docgen output. The variant merge ignores unknown names, and `check-controls` fails on them.

## Defaults and token categories

Use `defaults` for metadata shared by every preset. Common use:

```js
defaults: {
  props: {
    size: { tokenCategory: 'component-size:avatar' },
    tone: { tokenCategory: 'color:d-text--:color' },
  },
},
```

`tokenCategory` enables token-aware value previews in controls. Verify category
strings against `packages/combinator/src/lib/tokens.js` and existing variant
files before adding a new form.

For an array prop whose component validates its entries, set `newItem` on the
member in `defaults.props` to the entry the array control's Add appends, for example
`breadcrumbs: { newItem: { label: 'Section', href: '#' } }`. Without it, Add
appends an empty entry.

## Optional preview and copy metadata

Follow the [shared preview and copy metadata rules](../../.agents/resources/rules/combinator-variants.md#optional-preview-and-copy-metadata) for `previewIdentity` and `copyNotice`, and the [child part tab rules](../../.agents/resources/rules/combinator-variants.md#child-part-tabs) for `parts`, `partTargets`, `shadowedBy`, `requires` and `inertLinks`. For owned `metadata.lookupExclude` annotations, follow the [shared materialization and delivery lifecycle](../../.agents/resources/documentation-examples.md#combinator-presets). These fields are bank metadata, separate from component members.

## Search keywords

Use `searchKeywords` only when likely user search terms are not already covered
by the member name or the logical alias map. Prefer a short, stable list. Do not
add deprecated state here; deprecation comes from generated component docs.

## Exclusions

Use `exclusions` for invalid or misleading combinations, for example disabling a value that another prop's value makes invalid. Mutual exclusions need a rule in both directions.

See `packages/combinator/.github/documentation/internal/EXCLUSIONS.md` for the rule shape, the full effect list, and worked examples.

## Prop dependencies

Do not write exclusions for simple parent-off, child-disabled cases. The Combinator infers those from the component's prop names and JSDoc, so update the component API docs rather than the variant file. See `packages/combinator/.github/documentation/internal/EXCLUSIONS.md` for how inference works.

## Control type

Control type is normally inferred from the prop type and values by
`packages/combinator/src/lib/control.js`. A Boolean prop that also takes modes
(`true, false, reference, popper`) gets a selection of all of them, not a switch.
To change selectable values, edit the component's prop constants and JSDoc. The
narrow slider exception follows.

## Control drift check

`pnpm nx run dialtone-combinator:check-controls` builds the docs data, then compares
every supported component's controls and presets with its Vue-resolved props: values a
control emits that the validator rejects, accepted values a control can't show, Boolean
switches on mode props, defaults that disagree, unknown bank members, and presets that
set a deprecated prop. It also compares every public component's documented defaults
with the runtime defaults. Fix the source first. Only an intentional difference gets a
reasoned, value-keyed entry in `packages/combinator/src/control_drift_exceptions.json`;
an entry whose finding no longer fires fails the check.

## Explicit slider opt-in

For a property suited to exploration along a numeric scale, add editor metadata:

```js
progress: { slider: { min: 0, max: 100, step: 1, suffix: '%' } },
```

Numeric type or choice count alone never opts in; keep segmented controls for
small choice sets and selection controls for categorical values. See
`packages/combinator/.github/documentation/internal/CONTROLS.md#explicit-slider-opt-in`
for eligibility rules and editor behavior. Explicit scalar numeric enums must
cover the complete configured grid.

## Logical naming

New props and slots use logical names. When you add a new logical axis, the option-bar search needs its alias map updated so physical-term searches still find the prop or slot. See `.claude/rules/logical-naming.md` ("Combinator Filter") for the alias map and how to extend it.

## Class and slot-class props

The native `class` attribute and props ending in `Class` appear in the Class tab.
A new slot-class relationship needs its mapping updated in
`packages/combinator/src/lib/utils.js` plus a focused test. See
`packages/combinator/.github/documentation/internal/EXCLUSIONS.md` ("Slot-class
dependencies") for the current mappings.

## Unsupported components

Use `unsupported_components.json` only for components that cannot produce a
useful or stable Combinator preview without extra fixture work. Remove entries
when the component becomes viable, and keep the reason short and user-facing.

## Review checks

- Variant file exists when a component needs presets, defaults, exclusions, token
  metadata, or search keywords.
- Variant file is registered in `variants.js`.
- Components that should stay unavailable are listed in
  `unsupported_components.json` with a reason.
- `default` renders a useful component-wall thumbnail, or an override exists.
- Presets cover common states without becoming a storybook replacement.
- Existing preset names stay stable, and shipped slugs are nonempty and unique within each bank.
- Exclusions prevent known invalid combinations.
- Names match component docgen output.
- Token-numbered values stay strings.
- Child parts pass the [shared part review checks](../../.agents/resources/rules/combinator-variants.md#review-checks).

For generated lookup presets, follow the [shared materialization and delivery lifecycle](../../.agents/resources/documentation-examples.md#combinator-presets). Registry curation drives retrieval without another publishing list. Regenerate accounting after additions, edits, renames, removals or API/support changes; revalidate affected payloads. Source delivery does not imply consumer or full-portfolio qualification.
