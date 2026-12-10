# Combinator Variant Rules

Apply when reviewing or editing `packages/combinator/src/variants/**`, and when a Dialtone Vue component API change affects props, slots, values, or supported states.

Combinator variants are part of the Dialtone Vue component contract. For a component API change, check:

```text
packages/combinator/src/variants/variants_<component>.js
```

Register new variant files in `packages/combinator/src/variants/variants.js`.

This checked-in rule supersedes any personal, repo-external `me_dialtone-variant` guidance. Do not rely on private skill copies for shared component work.

## Why variants matter

Variant files drive:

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

Set `defaults.metadata.initialPreset` to an existing preset name only when the UI should initially show and Reset to that preset. The preference also supplies the edit-comparison baseline; it does not rename the `default` preset or its lookup ID. Banks without this metadata keep their existing behavior.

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

- Use `initialValue` for values a preset applies to a prop, attribute, or slot.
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

`defaults.metadata` holds bank policy separately from component members. A named
preset may override individual metadata fields. Metadata is never bound as a
component prop or exposed as a slot scope.

Use `previewIdentity(bindings)` only when a component keeps state that ordinary
prop patching cannot replace. Return an array of identity factors: primitives
compare by value, while arrays and objects compare by reference. This policy
opts the bank into cloning initial values and into remounting on explicit preset
selection or Reset. All banks isolate plain initial arrays and objects from live
edits. Banks without this policy retain their existing preview instances;
non-plain initial values keep their identity. Existing slot and slider keys still apply.

Include only changes that require a new instance. For example, Filter Pill keys
the legacy/controlled contract, controlled single/multiple pattern, and legacy
model array reference. Controlled selected values, option replacements, labels
and counts must remain ordinary updates so an open overlay keeps its focus.
Keep pattern selectors locked where changing one alone would invalidate a
selection's scalar/array shape; provide correctly shaped presets instead.

An optional string `copyNotice` explains setup responsibilities for a copied
configuration snapshot. It appears in the code panel, a template comment in
copied/delivered markup, and the copied preset's metadata. Link the full public
example when interaction requires state or handlers absent from the snapshot.
Do not claim a static snapshot is an interactive example. Leave banks without
a notice unchanged.

## Child part tabs

Every playground shows a tablist of its parts. A bank adds a tab for a child
component by listing it under `defaults.metadata.parts`, in the order the page's
Vue API sections use:

```js
defaults: {
  metadata: {
    parts: [
      {
        component: 'DtSegmentedControlItem',
        slot: 'default',
        inherited: {
          disabled: { from: 'disabled', resolve: 'either' },
          labelClass: { from: 'labelClass', resolve: 'own-first' },
        },
        defaults: pairedMembers({ value: 'model-value on DtSegmentedControl' }),
      },
    ],
  },
},
```

(`pairedMembers` comes from `@/src/lib/parts`.)

Add a part only for a child the parent's page documents in its Vue API section and that the parent
renders from its slot or an array prop. Don't add one for a component that merely appears in a slot
(an icon, a button), or for a child with its own page and playground. DtRadio and DtCheckbox in their
groups are decided with those page merges.

- `component` is the child's export name. Its instances are found in the parent's `slot` markup.
- The slot markup stays the only state. The child tab parses it and patches one attribute, or one
  slot's content, of the picked instance, so presets, Reset, `?preset=` links, copied code,
  thumbnails and generated preset examples keep reading the same string. What a patch can't change
  safely stays read-only with a note, and every other slot edit is checked before it's written and
  refused with a note when it fails; see
  [PARTS](../../../packages/combinator/.github/documentation/internal/PARTS.md#state).
- A parent that renders the child from an array prop (DtBreadcrumbs' `breadcrumbs`) names the prop
  instead of a slot: `{ component: 'DtBreadcrumbItem', prop: 'breadcrumbs' }`. Each entry is an
  instance, its keys are the child's props and attributes, and the tab has no Slots. When the parent
  renders a slot in place of the array, name it in `shadowedBy` (`'default'` for DtBreadcrumbs): while
  that slot has content, the tab says so instead of offering controls.
- `defaults` holds control metadata for the child (`tokenCategory`, `lockControl`, and a `note` shown
  under the control). Values come from the markup, so `initialValue` doesn't apply here. `from` names
  the parent prop as docgen lists it (`labelClass`, not `label-class`).
- `inherited` declares how the child resolves a member with a parent prop, copied from the child's
  source: `either` (on when either is on, the control locks while the parent is on), `own-first`
  (the child's own value wins; the parent's applies when it's null or unset, as `??` does) or
  `entry-first` (an array entry spread over the parent's value wins whenever it has the key, so an edit
  keeps the key when its value differs from the parent's). In
  `packages/combinator/src/lib/parts_inheritance.test.js`, add a reader for each rule (`READERS`) and,
  for a new parent, the props one parent and child need to render (`FIXTURES`). For each `requires`
  member, add its `REQUIRED` entry. The test mounts the real components through each resolver's inputs
  and fails when a declared rule has no reader, requirement or fixture, or no longer matches what
  renders. It covers the rules a bank declares, so a rule the bank leaves out goes untested. Its
  `own-first` inputs are strings: an `own-first` rule on a member of another type needs inputs of
  that type there. Run it with `pnpm nx run dialtone-combinator:test`, which builds dialtone-vue
  first, or after building dialtone-vue with
  `pnpm --dir packages/combinator exec vitest run src/lib/parts_inheritance.test.js`.
- Child props that must match another prop, on the parent or a sibling part (a DtTab's `panelId` and its
  DtTabPanel's `id`), are read-only: `defaults: pairedMembers({ panelId: 'the id of its DtTabPanel' })`
  locks each one with a note naming its partner.
- A parent can have several child parts, each in its own slot (DtTabGroup: DtTabPanel in `default`, DtTab
  in `tabs`). Instances are found at any depth in the slot, but not inside another instance of the same part.
- `requires` lists child props that apply only with one parent value, such as DtTextListItem's `value`
  on an ordered list: `{ value: { from: 'type', is: 'ordered' } }`. Otherwise the control is read-only
  with a note. The same test file checks each one against the rendered components.
- `metadata.partTargets` names the instance a child tab opens on, by index (`{ DtSegmentedControlItem: 1 }`);
  a negative index counts from the end (`-1`, the last); otherwise the first. Set it in `defaults.metadata`
  for every preset, or on one preset, whose map then replaces the default's.

A child part appears only when the host passes its docgen record in `componentsDocumentation` and
the `library` includes it.

`defaults.metadata.inertLinks: true` keeps links in the preview from navigating the page, for a demo
made of links (DtBreadcrumbs).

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

New props and slots use logical names. When you add a new logical axis, the option-bar search needs its alias map updated so physical-term searches still find the prop or slot. See `.agents/resources/rules/logical-naming.md` for the alias map and how to extend it.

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
- Child parts (`defaults.metadata.parts`) name a child the page documents in its Vue API section, with
  its `slot` or array `prop`, in the page's order.
- Each `inherited` and `requires` rule matches the child's source and has its entries in
  `parts_inheritance.test.js`.
- Props that pair with another prop are locked with `pairedMembers`, and `partTargets` names an existing
  part and instance.

For generated lookup presets, follow the [shared materialization and delivery lifecycle](../documentation-examples.md#combinator-presets). Registry curation drives retrieval without another publishing list. Regenerate accounting after additions, edits, renames, removals or API/support changes; revalidate affected payloads. Source delivery does not imply consumer or full-portfolio qualification.

A preset's optional `metadata.lookupExclude` contains a nonempty `reason` and `owner` for withholding generated lookup delivery while keeping its preview. Use it for sources that bounded lookup cannot deliver, not for an API newer than the last published package: release qualification targets the packages released with the tools. Remove it once the stated condition is met. See the shared lifecycle above. The generator validates the annotation and reports an owned `policy-excluded` disposition.
