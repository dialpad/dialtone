# Parts

A part is a component the playground has a tab for. Every playground has one
part, the target component. A variant bank adds child parts under
`defaults.metadata.parts`; see the
[bank authoring rule](../../../../../.agents/resources/rules/combinator-variants.md#child-part-tabs)
for the shape.

## Tabs

`DtcCombinator` renders the part tabs in a `DtTabGroup` named
"Playground components", with automatic activation, so the arrow keys move
between tabs and select them in one step. The tab group wraps only the tabs.
Each part's rail is a `role="tabpanel"` region with the ID `DtTab` points to,
so the preview and code panel sit outside any tab panel and a tab switch never
touches them. Tab and panel IDs come from `useId()`, per playground. The rails
share one grid cell and an inactive one is hidden with `visibility`, so the
playground stays as tall as the tallest rail and a switch doesn't move the
preview.

A child part gets a tab when the host's `library` has its component and
`componentsDocumentation` has its docgen record.

## State

The parent's slot markup is the only state. A child tab is a view over one
instance inside it:

- `readPartInstances` (`src/lib/parts.js`) parses the slot with Vue's compiler
  (`@vue/compiler-dom`) and lists each instance of the child with its source
  range, attributes and slot blocks.
- `buildPartView` reads the picked instance's values for the controls.
- A control edit goes through `patchPartMember`, which rewrites one attribute
  of that instance, or one slot's content, and leaves the rest of the string as
  written. A slot template's body changes in place, keeping how it's spelled,
  its directives (`v-if`, `v-else`) and its scope; one that declares no scope
  gets the one its new content uses, and a self-closing one opens up. Default
  content is replaced from its first child to its last, so comments around it
  stay. New content goes before the first child or after the last, at the
  parser's boundaries. The result goes through the same `update:options` path
  as a code panel edit.
- Every slot patch is checked before it's written (`checkSlotPatch`): the
  result must parse and compile (including building its render function, as
  the preview does, so a broken expression fails), keep the same instances,
  change nothing outside the edited slot of the edited instance (its other
  slots, attributes and the slot template's directives included), and read the
  slot back exactly as typed. It also refuses `<style>` and `<script>`, which
  Vue drops from a template; clearing a template in a `v-if` chain, which
  would change which branch renders; and content that uses a slot binding its
  declared scope doesn't name. Only the whitespace Vue condenses is trimmed, so
  a non-breaking space stays. A patch that fails isn't written (see below).
- What the check can't protect stays read-only with a note:
  - an attribute bound to an expression;
  - every prop and attribute of an instance with a `v-bind` object or a
    computed attribute name, either of which can set them;
  - a slot whose scope does more than name bindings (`{ iconSize: size }`,
    `slotProps`): content using a binding it doesn't declare still compiles,
    and renders without it;
  - default content on both sides of a slot template, which one range would
    take the template into;
  - every slot of an instance with a computed slot name, a slot declared twice
    (the demo's conditions pick which renders), or `v-slot` on its own tag
    (its content is that slot, not Default).

  Other slots, including markup and conditional templates, and props stay
  editable.

Presets, Reset, `?preset=` links, copied code, thumbnails and generated preset
examples read the same slot string as before, so they don't change.

A part rendered from an array prop (DtBreadcrumbs' `breadcrumbs`) works the
same way over the array: each entry is an instance, and an edit writes a new
array with that entry's key set or removed. An entry that isn't an object (the
empty entry Add appends when the member has no `newItem`) reads as having no keys. While the parent's
`shadowedBy` slot has content, the array isn't rendered and the tab says so.

A slot edit that fails the check isn't written. Markup typed into a slot field
doesn't parse until it's finished, for example. The code keeps the last markup
that worked, and the field keeps the typed text with a note saying why. Edits to
the instance's other members still land, and an edit tries only the fields it
changed, so refused text isn't tried again by another control's edit. The field
text belongs to that part and
instance, and each instance keeps its own; a code change from anywhere else, a
preset, Reset or new component drops it. `canReset` also counts that text as a
change; it's kept for the rail's Reset button, which is commented out for now
(see [OPTION_BAR](OPTION_BAR.md#presets)). When the slot doesn't parse for another reason, such as a
code panel edit, or the preset has no instance of the child, the child's rail
says so instead of showing controls.

## Instance bar

`DtcOptionBarInstanceBar`, under the preset picker in a child rail, picks the
instance the tab edits: Previous, the instance's name and place ("Favorites
2/3") with the target icon, and Next, joined into one control (size 200,
or 300 in fullscreen; the preset picker stays at 300 either way). Previous and Next stop at the ends and move focus to the
name. The name opens a menu as wide as the button and, like the preset menu, up
to `--dt-layout-550` (352px) tall with the Dialtone scrollbar: one `menuitemradio` row per
instance, the current one checked, each name ending in an ellipsis with the full
name in the row's `title`. After the name, in quiet secondary code text on the
same line, come the directives that decide whether it renders (`v-if`,
`v-else-if`, `v-else`, `v-show`, `v-for`); they take only the space the name
leaves, so they cut off first. While the menu is open,
the row under the pointer or keyboard outlines its instance in the preview
(`preview`).

Alt-click (Option-click on a Mac) on an instance in the preview picks it, and
the demo doesn't see the click; holding the key over an instance outlines it
and shows the arrow cursor first. Plain clicks go to the demo. The name
button's tooltip names the shortcut for the platform.

When the preview doesn't show the edited instance, a 12px note under the bar
says so: an unselected tab's panel ("Not shown in the preview", with Show it,
which clicks the control that names it in `aria-controls`, such as its tab; demo
state only, and not offered when that control is disabled), or rendered instances that don't match the markup (a `v-if` or
`v-for`).

A preset can name the default instance in `metadata.partTargets`; a preset
selection or Reset returns to it. Each child part tab with instances carries a
count badge of them in its trailing slot; screen readers hear it in the tab's name
("DtSegmentedControlItem, 3 items").

## Inherited and paired values

A part's `inherited` rules mirror how the child resolves a member with a parent
prop (`resolveInherited`). Under an `either` rule, when the parent decides the
value, the control shows the effective value, locks, and says so: "On, set by
DtSegmentedControl". Under `own-first` and `entry-first`, a Boolean switch shows
what renders and a text or select control shows the item's own value; both stay
editable, with a note naming what the parent supplies: `Inherits "critical" from
DtTextList`. The markup keeps the item's own value either way. Members
that must match a prop on the parent or a sibling part (a DtTab's `panelId` and
its DtTabPanel's `id`) are read-only with a note, through the part's `defaults`
(`pairedMembers`).
`requires` members apply only with one parent value (DtTextListItem's `value`
on an ordered list); otherwise they're read-only with a note.
`src/lib/parts_inheritance.test.js` mounts each declared pair through its
resolver's inputs (parent on or off, the item's own value unset, null, the same
or different) and each `requires` rule with its parent value and another, and
fails when a component's behavior changes. Paired members are locks, not
resolution, and aren't part of it. The test imports `@dialpad/dialtone-vue`
from its build: run it through `nx`, which builds dialtone-vue first, or build
dialtone-vue before a plain `vitest` run.

## Outline and code highlight

On a child tab, `DtcRendererPartOutline` draws a square, dashed 2px outline
flush with the edited instance's box, with a small tag on its top edge holding
the name (9 characters, then an ellipsis), and a 1px outline on the instance the
menu or an Alt-hover points at. It's positioned from outside the preview, in
physical coordinates as measured, so the demo's markup and state stay as they
are and RTL places it correctly. It finds the instance in the rendered vnode tree, in
render order, counting only instances that aren't inside another one (as the
markup is read), and draws nothing when the preview renders a different number of
instances than the markup has (a `v-if` or `v-for`), since render order can't
say which one is edited, or when the instance isn't shown (an unselected
DtTabPanel). The code panel highlights the instance's lines (see
[CODE_PANEL](CODE_PANEL.md)).
