# Option bar

The option bar lets users edit the props, slots, and class members of the target
component or, on a child part's tab, of the picked instance (see
[PARTS](PARTS.md)). `DtcCombinator` mounts it unless `blueprint` mode is on.

## Mounted layout

`DtcOptionBar` renders a `DtTabGroup` with up to three tabs:

- Props
- Slots
- Class

The Class tab contains the native `class` attribute and props whose names end in
`Class`. The option bar separates class props from the main Props tab.

`DtcCombinator` mounts one option bar per part tab that has something to edit,
and keeps each mounted, so
each part keeps its own Props, Slots or Class selection. The `idPrefix` prop
gives each option bar's tabs and panels their own IDs.

The option bar also has a search toggle. Its open state and query are
`v-model:search-open` and `v-model:search-query`; `DtcCombinator` binds them so
one search applies on every part tab. Search normalizes member names,
variant `searchKeywords`, and logical aliases, so physical terms such as
`left`, `right`, `top`, and `bottom` can find logical names such as
`inlineStart` and `blockEnd`.
When search filters out the current tab, the selected panel follows the first
visible tab so the controls area does not point at a removed panel.

The option bar includes a settings icon button that opens
`DtcOptionBarSettings`. The popover edits persisted control-display settings:

- `Hide Deprecated`, on by default;
- `Hide Disabled`, off by default.

During normal browsing, those settings can hide deprecated or disabled controls.
During active search, matching controls hidden only by those display settings are
surfaced again. The controls keep their original state: deprecated controls keep
their badge, and disabled controls remain disabled.

## Presets

`DtcCombinator` owns the preset picker and Reset, not `DtcOptionBar`. Each
part's rail shows the picker above the option bar, filling its row, when the
`variants` prop has more than one selectable preset. The picker does not show
`defaults` and `exclusions` as preset options. Its menu is as wide as the button
and up to `--dt-layout-550` (352px) tall, with the Dialtone scrollbar; each
preset is one radio row ending in an ellipsis, with its full name in `title`.
A child rail's instance menu has the same width, height and scrollbar (see
[PARTS](PARTS.md)). The picker keeps size 300 in fullscreen. The rail's Reset button is
commented out for now, since choosing the preset again does the same; its logic
(`resetOptions`, `canReset`) stays for when it comes back. The header keeps
Reset where there's no rail: the spec sheet for banks with `previewIdentity`,
and `blueprint` mode, which shows the picker there too.

The preset list covers the whole composition, child parts included, and is the
same on every part tab. Selecting a preset resets `options` from the active
variant metadata, and Reset, where it shows, returns everything to the initial
preset whichever tab is open. Manual edits clear the selected preset label and show the state as custom.

## Member groups

Each tab renders `DtcOptionBarMemberGroup` for the relevant member list. Member
groups receive:

- members from `info`;
- current values from `options`;
- exclusion rules from `info.exclusions`;
- current prop values;
- current slot values;
- a control selector function.

The member group sorts controls so common props and slots appear first. It also
groups inferred dependent props after their parent, except class props stay in
the trailing class tier.

## Control selection

Props and attributes use `getBindingControls(...)`, which maps member types and
valid values to controls through `src/lib/control.js`.

Slots use:

- `icon-slot` when `isIconSlot(member)` is true;
- `slot` for all other slots.

See [CONTROLS](CONTROLS.md).

## Exclusions and dependencies

The option bar reads exclusion rules through `src/lib/exclusion_rules.js`.
Rules can disable a control, hide a control through the compatibility path,
clear a value, or disable specific enum values.

`src/lib/prop_dependencies.js` infers prop dependencies separately.
When a child prop depends on a falsy parent prop, the option bar disables the
child control.

The option bar disables slot-class props when their matching slot is empty.
`shouldDisableSlotClassProp(...)` defines the mapping.

See [EXCLUSIONS](EXCLUSIONS.md).

Deprecated controls are detected from the component documentation generated from
JSDoc tags. Variant metadata should not mark a member deprecated.

## Option bar control

`DtcOptionBarControl` wraps the underlying control component and adds the label,
badges, lock icon, RAW toggle for object/array controls, and tooltip from
member descriptions.

It only binds args that exist as props on the selected control component. Common
args include:

- `defaultValue`
- `validValues`
- `validTypes`
- `tags`
- `bindings`
- `tokenCategory`
- `propValues`
- `disabledValues`
- `clearable`
- `newItem` (array control)

## Updates

Member value updates emit `update:member` from `DtcOptionBarMemberGroup`, then
`DtcOptionBar` writes into the correct `options` group through the root
`update:options` function.

## Slider property controls

`getControlByMemberType` selects `slider` for a scalar number with validated
per-property `slider` metadata; absent or malformed settings retain existing
controls. The selected control remains stable when a parent value is invalid.
The member group forwards `sliderConfig` and the target validator through the
wrapper's declared arguments. Existing options, preview, generated examples,
presets, Reset, labels, and disabled/locked behavior use the same paths. See
[CONTROLS](CONTROLS.md#explicit-slider-opt-in) for eligibility and editor
behavior.
