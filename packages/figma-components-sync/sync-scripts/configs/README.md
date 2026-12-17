# Component configs

One file per component, default-exporting its config. Discovered automatically by
`component-axes.mjs`, so parallel agents never edit a shared file.

Required: `component` (the Dt* name), `label`, `page`, `axes`, `variantName`, `props`.
`page` names the set (`DtButtonLink`); `family` is the Figma page it lives on, shared with the related
sets ("Buttons", "Text fields", "Selection controls", "Menus & pickers", "Navigation", "Feedback",
"Overlays", "Identity & status", "Content", "Layout"). The Assets panel lists a library by page, so a
page per set put an extra click between the panel and every component. A config with no `family`
keeps a page of its own, named by `page`. A build replaces only its own set on the page, stacks the
page's sets by name, and removes the same set from an older one-set page, deleting that page once it is empty.
Optional: `invalid` (combos that cannot exist; leave it out when every combination is reachable), `pseudo`, `stateTarget`, `slots`, `slotPass`, `slotInvalid`, `slotContent`,
`slotDefaults`, `nativeSlots`, `textProps`, `textStyles`, `snapTokens`, `noSnap`, `flexLayout`, `blockLayout`,
`edgeSlots`, `rootClass`, `containerClass`, `effectiveDefaults`.
`effectiveDefaults: { axis: value }` names the rendered default of an axis that is not its prop
default (`open: true` for a collapsible whose `open` prop is `null`; `showAction: false` where the
flag is true but no slot content is supplied), read by `default-variant.mjs`. Set ids are not part of a config: `run-batch` records them in
`build-data/<target>/set-ids.json` and `component-axes.mjs` overlays them onto the config when it
loads, so do not add or edit `figmaSetId` or `figmaMergedSetId` in a config file. `nativeSlots` names slots that become Figma
`SLOT` nodes (see the Slots section of `../README.md`). `textProps` maps a text the harness
injected (`{ 'Notice title': 'Title' }`) to the TEXT property it becomes, besides the label.
`noSnap: ['minHeight']` lists fields a snapping config leaves exact, for a value that is not near any
token on that field's scale (a textarea's 40px minimum would otherwise become 48). It is passed to the
builder in the payload and read by the verifier, so both agree.
`snapTokens: true` builds the spacing, corners and minimum sizes the CSS COMPUTES at the nearest
Dialtone token and binds them (an 8px token that yields 7px is the 8px token); a circle is bound to
the pill token. See "What gets bound" in `../README.md`.
`blockLayout: true` builds a `display: block` frame that only stacks its children (one left edge,
each following the last with no gap or overlap) as a VERTICAL auto-layout instead of coordinates, as
the browser's block flow is a column. Its children fill the width where the parent has a width of its
own. Anything else (side by side, overlapping, spaced by margins) keeps coordinates; a grid that
stacks children in one cell (DtLoader's rings) is deliberately not auto-layout. Used by Banner and
Collapsible, whose outer frames were not auto-layout before.
`textStyles: false` keeps a component's text raw instead of applying the Dialtone library's text
styles (ButtonLink: its underline axis conflicts with a shared Label property, see the README).
`flexLayout: true` opts a component into four layout behaviours the builder otherwise leaves
out, so every other set stays as built: a flex child with `flex-grow` fills a row that has a fixed
width, `align-self: center` is built as a stretched frame with centred content (the verifier checks
the midpoint, not the height), a root with a finite `max-inline-size` hugs up to it, and the
children of a row with `align-items: stretch` fill its height (the payload's `st` on the row, `ns`
on a child that opts out with its own `align-self`). That last one is what keeps DtSplitButton's
end half as tall as its start half once the start half's padding snaps to a token; the verifier's
`stretchedHeight` check compares the siblings with each other, since each still matches the browser. Text-only
block frames hug their width and keep the measured height, so retyped text grows the component but
does not wrap: Figma has no equivalent of the CSS `text-box-trim`, and a hugging height would make
the component taller than Dialtone. Used by Notice, Banner, Input, InputTextarea and SplitButton.
`edgeSlots: { gap }` builds a Leading and a Trailing native slot that sit flush with the border, as
Button's `leading` / `trailing` do through negative margins Figma cannot hold. The root loses its
padding; a `content` wrapper carries the vertical padding, the gap and the existing children, and
each slot is empty but as wide as the padding minus the gap (its minimum width), with its content
centred on the height. Dropped-in content is flush at the edge with the code's gap after it, and
nothing has to be deleted. `gap` is the slot's own margin on the content side (2px, `spacing-25`).
The same flag holds a negative inline margin as an overhang: the frame is the box the layout sees
and its one child hangs over the outer edge (Button's icons, `-2px`), so the icon states match the
code. The checks fold the built shape back into the DOM's flat one (`edge-slots.mjs`) and check the
structure separately. Used by DtButton.
`codeConnect` is what `props()` cannot say about how the set reads in Dev Mode, and `code-connect.mjs`
generates the set's Code Connect template from it. `source` is the Vue file; `always` lists attributes
written for every variant (`circle`, `link`, `type="textarea"`); `icons` lists icon slots as
`{ vue, swap, toggle?, when? }` (the slot's Vue name, the Figma instance-swap property, a boolean
visibility property, and an axis condition such as `{ 'Block Icon': 'blockStart' }`); `slots` lists native
slots as `{ figma, vue, when }` where `when` is `'always'`, `'content'` (only if something was dropped in) or an
axis condition; `label: false` for a component with no text content; `selfClosing`; and `skipProps` for a prop an
axis does not really own (Notice's `showAction`). The attribute for each axis value is derived from `props()`:
what differs from the code's default variant is written, so a new axis value needs no change here.
`props()` may carry `__provide: { EXPORTED_KEY_NAME: value }`: context the component injects from a parent it is
never mounted inside (DtSegmentedControlItem reads its size and selected state from its group). The harness
takes it out of the props and provides it around the component without adding a DOM node. Pair it with
`containerClass` when the component's CSS also needs variables or classes its parent defines.
`slotContent` may hold a LIST for a slot (`default: [a, b, c]`); each member is named `default.0`, `default.1`…
and can declare its own `swapTo` (with a `name` for the layer, and its label text carried over).
`slotGroups: { 'default.0': 'items', … }` puts exemplars that are native slots (`nativeSlots`) into ONE slot, laid
out the way their parent laid them, so a designer can add or remove any number (DtSegmentedControl's items);
`slotLabels: { items: 'Items' }` names a slot or group in Figma instead of its key. The checks see a slot that
holds several children as those children. A slot's default content is per variant; as swap properties the same
exemplars would show ONE default across every variant.
`codeConnect` also takes `derive: [{ name, attr, from }]` (an attribute made from a text property, slugged: an
item's `value` from its label), `expose: [{ name, axis?, is? }]` (data handed to the parent's template in
`metadata.props`) and `pick: { attr, from, when }` (the parent writes `attr` from the child whose `when` is
true: a group's `model-value` from its selected item).
`inlineLineBox: true` centres a text that is taller than its no-layout frame (an inline `<span>` measures its
content area while the text sits in a taller line box): DtKeyboardShortcut's keys. Opt-in, since released sets
(Banner, Notice) have frames of the same shape.
`hugTextHeight: true` (with `flexLayout`) lets a text-only block hug its line instead of keeping the measured
height, for an inline `<span>` root whose measured box is shorter than its line (DtText).
`percentIsFill` may be a function of the combo (a group that hugs its items unless it spreads them), `blockLayout`
makes the root stack its children, `stretchInside: true` lets an absolute child inside the box that spans an axis
stretch with it, or stay at the end edge (a tab list's border), keeping its OFFSETS from the frame's edges, and
`unclipSlots: true` stops native slots clipping what they hold (a tab's selected line hangs outside its box).
`codeConnect.alwaysAxes: ['variant']` writes an axis's prop for every value, for a prop the code has no default
for (DtText's `variant`), where the default variant in Figma would otherwise read as the code's own.
`containerClass` (a string or a function of the combo) is the surface the component is mounted on,
outside the measured tree, for variants that only make sense on one (links for dark backgrounds). A rule on
`#root` (the harness's `max-content` surface) needs `#root.` in front of the class to outrank it.
`percentIsFill: true` reads a percentage width as "as wide as the parent", not a pin, so a lone item hugs its
content (DtTab's vertical `inline-size: 100%`); its group's slot fills it.
An absolutely positioned child outside the box (a tab's underline) stretches or stays at the end edge with
the frame, from its measured offsets; the checks allow for the growth the filled state adds.
`omitClasses: ['d-slider__thumb']` leaves nodes with those classes out of the measured tree, for the interaction
layer of a custom control (DtSlider's native range input sits at opacity 0 over the painted thumb). The harness drops
them, so the build and every check see the same tree.
`blurFocus: true` drops DOM focus after the render, for a component that focuses itself on mount (DtDatepicker's
month header): the first variant was otherwise measured with a focus ring. Forced `pseudo` states do not need it.
`unwrapSingleLine: true` builds a wrapping row WITHOUT wrap when its children all measured on one line. Figma's text
is a pixel or so wider, so a pinned-width wrapping row broke its last child onto a second line (DtComboboxMultiSelect's
chips). The check skips that row's cross-axis gap and records it. Trade-off: a designer who adds a chip gets no wrap.
`marginAsGap: true` is for a margin that collapses through a block parent and shows as the parent's gap, not as the
child's padding (DtCombobox's loading list). The geometry matches the browser, so the check records it as an allowance
instead of expecting a fold into the child.
`modeShadowLayers: true` keeps the shadow layers that are transparent in light and solid in dark (the `card`, `medium`
and `large` shadows add solid 0.5px edge layers), each bound to its own mode variable (`shadow/medium/2/color`), so the
effect follows the mode. Without it a layer that is transparent in the measured render is dropped, and dark mode in Figma
shows the light shadow. The check allows a built layer that is transparent in the mode it is looking at (DtCard, DtToast,
DtModal, DtPopover, DtTooltip). `zeroShadowLayers: true` skips the colour of a layer with no offset, blur or spread, which
paints nothing (DtToast's alternate `0 0 0 0 inset` ring); it is still counted.
A shadow's layer colours are read from the element's own `box-shadow` declaration when there is no composite token to
start from, so a shadow built in a component's custom property (`--toast-box-shadow`, a ring plus `var(--dt-shadow-medium)`)
binds each layer to its variable. Percentage tokens (`layout/100-percent`) have no Figma variable and are never bound.
A 3 or 4-value `padding` shorthand is read as sides (top, right, bottom, left) by the identity audit.
With `stretchInside`, an absolute child nearer the end edge than the start edge and within 12px of it is pinned to the
end (a dialog's close button, 8px in from the padding edge); the check measures its end offset from the DOM geometry, which
includes the parent's border. An `<svg>` that sets its own `fill` to something other than its text colour (tippy's arrow)
is painted with that fill, not with `color`.
Overlays (DtModal, DtPopover, DtTooltip) are drawn in the flow on a surface with `containerClass: () =>
'dt-harness-overlay-inline'` (see `verify-harness/overlay-inline.css`): the modal is a 720px block with the dialog pinned to
its used width, and a floating dialog sits directly under its anchor. Pin `open: true`, and `modal: false` / `appendTo:
'parent'` so no scrim or portal is created. Placement, offset and transitions are not axes.
A prop typed `Date` is written as a `$date:<ISO>` string (`selectedDate: '$date:2026-03-15T12:00:00'`); the harness
turns it into a Date. A `<select>` draws its selected option's label as a synthetic text node, like an input's value.
A stroke-drawn SVG (every shape has `fill="none"`, DtProgressCircle) is not compared for glyph colour: the element's own
`fill` is the CSS default, so there is nothing to compare. Its token bindings are still checked.
The harness spec is not re-measured when only `verify-harness/` CSS changes: delete `build-data/<name>-spec.json`.

See the built-in Button config at the top of `component-axes.mjs` and the configs in this
directory for worked examples —
in particular how axes come from the prop API, how `invalid` encodes reachability, and
how `stateTarget` names the element a pseudo-state actually lands on.

## Layout and sizing options

All opt-in. A set that does not name one is built exactly as before. The names are the keys of the config.

`flexLayout: true` builds flex items as the browser lays them out: `flex-grow` fills the row, `align-self: center` stretches the
child and centres its content, and a `max-inline-size` makes the frame hug up to it. `blockLayout: true` builds a block that only
stacks its children as a vertical auto-layout. `hugTextHeight: true` makes a block that holds only text hug its line instead of
keeping the measured height. `alignNormalStretches: true` makes the tallest child of a row set its height and the others stretch to it.

Sizing a frame that has to follow its content or its parent:

- `fillColumnWidth: true | 'min'` makes a child that spans its column fill it, so a hugging column follows the widest child. With
  `'min'` the measured width is also its floor (an input's twenty characters). `fillKeepsMin: true` is the same for a flex-grow child
  of a hugging row (a Notice's content).
- `hugColumnKids: ['d-text']` names the children of a column that hug while their siblings fill. A filling frame adds nothing to
  its parent's width, so a longer label ran out of the side; hugging, the text widens the column and the box under it stretches.
- `hugBlocks: ['name']` names blocks whose children are frames and that keep no measured height, so they hug it.
- `rootFixedWidth: true` holds the root at its measured width and makes its frame children fill it, so resizing carries what is at
  the end edge with it (Banner, Notice). A hugging root has no width for a filling child to take.
- `slotHugsMin: true` makes a native slot AND what it holds hug, with the measured width as the slot's floor. A filling child inside a
  hugging slot made the slot ignore a wider sibling (DtCollapsible).
- `wrapTextFill: ['d-text']` makes the text of a filled frame fill it and wrap, with the frame hugging the lines. The text is kept
  at one line by default (a floor of its natural width), and the root is widened by what Figma's wider shaping needs, plus a pixel.
  `wrapTextBlocks: ['name']` is the same for a cell that keeps its measured width (DtDescriptionList).
- `centerText: ['name']` centres the text of a no-layout block with `text-align: center` in it, at the block's width (an avatar's
  overlay text).

Margins and gaps:

- `blockLayoutMargins: true` folds a margin between blocks into the padding of the frame that has it. `blockStackGap: true` builds a
  stack with a uniform or negative gap as the stack's `itemSpacing` (a checkbox's description 2px under its label).
- `foldRootMargins: true` and `foldBlockMargins: true` fold the margins of the root, or of the children of a stacked block, into
  their own padding. An in-flow pseudo-element's margin is folded the same way.
- `stackFirstOnTop: true` makes the first child paint above the later ones, as `z-index` does (the modal's banner over its dialog).

Slots and exemplars:

- `markSlots: [{ selector, prefix }]` marks the elements a component renders itself (DtPagination's pages, a breadcrumb's items) as
  slot exemplars, named `<prefix><index>`, so they become instances in one slot. `slotGroups`, `nativeSlots` and `slotLabels` then
  gather them. A member with no exemplar of its own is the slot's own node.
- `exemplarNaturalHeight: true` makes an exemplar keep its own component's height and take the measured width. `exemplarNaturalSize: true`
  keeps both. The label of an exemplar is set on its set's only text property when it has no `Label`.
- `slotGap: { items: { value, token } }` is the gap of a slot group that the code holds as margins on its members.
- `centerSlotMembers: ['gap.']` names slot prefixes whose members hug their height and are centred in the row (pagination's ellipsis).
- `cornerAnchor: ['d-avatar__count']` holds a badge pinned to a corner in an auto-layout on that corner, so it hugs its text and grows
  toward the start. A badge that overhangs the edge makes the frame larger than its parent by the overhang.

Rendering the component for measuring:

- `remount: true` mounts the component fresh for each variant, for one that copies a prop into its own data (DtFilterPill), or one that
  keeps an attribute set after the render.
- `setAttributes: c => [{ selector, name, value }]` sets attributes after the render, for a state the component derives from something
  the variant must not change (pagination's disabled buttons on the first and last page).
- `focusSelector` (a selector, or a function of the combo) focuses an element after the render, for something shown only while a part
  has focus (DtSlider's readout).
- `flattenZeroBoxes: true` gives the children of an element with no box to its parent, root included (a popover's wrappers).
  `omitSelectors: [...]` leaves out the elements that match, such as a floating component's anchor. `isolate: 'selector'` keeps only that
  part of the render (the pagination's ellipsis, which is a `div` the component draws, with no component of its own).
- `bakeSvgTransform: true` hands over an `<svg>` turned by CSS turned (tippy's arrow). `bakeSvgStrokes: true` hands over an `<svg>` drawn
  with strokes the stylesheet styles as what it draws: each visible stretch of a dashed circle is written as its own arc with its colour,
  at the size it is drawn at (DtProgressCircle).

Colours and checks:

- A colour CSS computes, on an element or on a pseudo-element, has no token to bind. Its dark value is read from the dark render and a
  mode variable is made for it. The same goes for the stroke a transparent border takes from the background, and for the text of a
  pseudo-element that inherits its owner's colour.
- The checks record what these options change as allowances instead of findings: a frame that fills, a root widened for text shaping, a
  block that hugs, and an exemplar that is an instance a designer replaces.
