# Renderer

The renderer displays the target component in its current `options` state.

## Mounted structure

`DtcRenderer` passes bindings, events, disabled members, and rendered slots into
`DtcRendererTarget`.

`DtcNode` renders slot template strings and can resolve components from the
`library` prop.

`DtcRendererTarget` keeps links in the demo from navigating the page when a bank
sets `metadata.inertLinks`, in the single view and the spec sheet. It exposes
the vnode it renders (`renderedVNode()`, forwarded by `DtcRenderer`).

On a child part's tab, `DtcCombinator` also mounts `DtcRendererPartOutline`
beside the renderer. It finds the edited instance in that vnode tree and draws
a dashed outline flush with it, plus a lighter one on a previewed instance,
re-measuring when the preview's DOM or size changes. It adds nothing to the
preview itself, and draws nothing when the rendered instances don't match the
markup one to one. It also tells which instance an element belongs to
(`instanceAt`, for Alt-click) and shows a hidden one (`reveal`). See
[PARTS](PARTS.md).

## Target rendering

`DtcRendererTarget` uses Vue's `h(...)` and `render(...)` APIs rather than a
normal template component. It does this so it can catch render errors from
invalid component combinations and replace them with a `DtNotice`.

The target vnode receives the current app context. This lets rendered target
components and nested slot nodes resolve globally registered components,
directives, and provides.

## Bindings

Bindings come from `options.bindings.get()`, which combines props and
attributes. Before rendering, `DtcRendererTarget` filters out any binding whose
member name is in `disabledMembers`.

## Events

The renderer converts `info.events` into Vue listeners named
`on${Capitalize(event)}`. When an event fires, the renderer emits `event` to
`DtcCombinator`.

`DtcCombinator` compares `update:<prop>` events for existing prop or attribute
members against a snapshot of their previous values. Unchanged echoes are ignored.
Changed values are written back into `options.props` or `options.attributes`
through the guarded options setter. Outside preset application, this switches a
named preset to custom and emits `update:preset` with an empty string.

See [USAGE](../USAGE.md#selecting-a-preset) for comparison semantics and
[SYSTEM](SYSTEM.md#options) for the options update paths.

## Slots

`DtcRenderer` filters empty slot values before rendering and passes each
non-empty slot to `DtcNode` with the current slot bindings as scope.

`DtcNode` compiles each slot template as a Vue component whose template names
resolve to the current slot bindings. An optional slot `scopeName` also exposes
the complete binding object under that name; existing top-level variables remain
available. Both the single preview and spec sheet use this behavior. See
[slot configuration](CODE_PANEL.md#slots).

### When slot content is rebuilt

An option-bar edit that changes a prop or attribute value rebuilds the slot
content, and so does every preset selection and Reset. `DtcCombinator`
counts these in a slot generation. `DtcRenderer` passes it to each `DtcNode`,
which keys its inner slot instance by it. `DtcNode` itself stays, so its last
valid render survives a rebuild while a slot draft doesn't compile.
`onControlEdit` compares the prop and attribute values from before and after
the edit, so an edit that changes none of them doesn't count. A slot-template
edit (from the option bar or the code panel) is one: `DtcNode` renders the new
template itself, and keeps the last valid render while a draft doesn't
compile. Re-picking the current value is another. `update:*` write-backs from
the demo don't count either. The spec sheet has no controls and passes no slot
generation, so its cells' slots always patch.

A re-render the demo causes itself patches the slot's existing elements instead,
so focus and component state inside the slot survive. Examples: a tab click, a
menu opening or closing, a changing count, a write-back. `DtcNode` keeps its
component definition while the compiled template and `library` object stay the
same, and re-renders the slot template with the current bindings each time. A
library component nested in the slot updates by Vue's normal rules, so it re-reads
a value only when its props or reactive data change. A write-back that changes
the bank's `previewIdentity`, the set of rendered slots or a slider bound still
replaces the whole target, slots included. See [SYSTEM](SYSTEM.md#info).

A new template, a new `library` object or a different set of scope keys also
renders a new instance. Each instance keeps its own copy of the bindings,
starting from the current scope.

## Latent renderer menu

`renderer_menu.vue` and `renderer_button_bar.vue` still exist, and `renderer.vue`
keeps the menu imports commented out. The current live app does not mount them.
DLT-3498 tracks whether to rewire or remove them.
