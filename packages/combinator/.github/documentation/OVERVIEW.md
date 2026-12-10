# Overview

Dialtone Combinator is a Vue playground for Dialtone Vue components. It takes
component documentation, a target component, optional library components, and
optional variant presets, then renders:

- a tablist of the component's parts: the component, then any child components its
  variant bank names;
- a live component preview;
- an option bar for editable props, slots, and classes, one per part;
- a code panel that generates Vue template text from the current state.

For consumer integration, see [USAGE](USAGE.md).

## Documentation

### Package workflow

- [README](../../README.md)
- [CONTRIBUTING](CONTRIBUTING.md)
- [RELEASING](RELEASING.md)
- [COMMIT_CONVENTION](COMMIT_CONVENTION.md)
- [FUTURE_ADDITIONS](FUTURE_ADDITIONS.md)
- [KNOWN_ISSUES](KNOWN_ISSUES.md)

### Internal architecture

- [SYSTEM](internal/SYSTEM.md)
- [RENDERER](internal/RENDERER.md)
- [OPTION_BAR](internal/OPTION_BAR.md)
- [CODE_PANEL](internal/CODE_PANEL.md)
- [CONTROLS](internal/CONTROLS.md)
- [PARTS](internal/PARTS.md)
- [EXCLUSIONS](internal/EXCLUSIONS.md)
- [SETTINGS](internal/SETTINGS.md)
- [TESTING](internal/TESTING.md)

### Consumer usage

- [USAGE](USAGE.md)

## Terminology

- Root: `DtcCombinator`, the root playground component in
  `src/components/combinator.vue`.
- Target component: the Dialtone Vue component that the playground renders.
- Documentation: the raw component metadata from
  `@dialpad/dialtone-vue/component-documentation.json`.
- Info: the processed, immutable component metadata that child components use.
- Options: the reactive value map for props, attributes, slots, and bindings.
- Member: one prop, attribute, slot, or event in the component metadata.
- Binding: a prop or attribute passed to the target component with `v-bind`.
- Variant: a preset object that overrides member metadata and initial values for
  one target component.
- Defaults: variant metadata that applies before the selected preset.
- Exclusions: variant rules that hide, disable, clear, or disable values for
  members under specific prop or slot conditions.
- Disabled member: a member that exclusions, prop dependencies, or empty
  slot-class dependencies suppress.

## Folder structure

```text
packages/combinator/
  .github/documentation/      Package docs and internal maintainer docs
  dist/                       Vite package build output
  src/
    assets/                   Less themes, schemes, and transitions
    components/
      code_editor/            Generated template display and editing
      code_example/           Latent docs-site code example experiment
      code_panel/             Mounted code panel wrapper
      controls/               Reusable value controls
      event_console/          Latent event console components
      header/                 Latent header component
      option_bar/             Mounted prop, slot, class, and search UI
      renderer/               Mounted renderer plus latent renderer menu files
      settings_menu/          Latent settings popover
      tools/                  Shared UI helpers such as node and overlay
    lib/                      Plain JavaScript processing and utilities
    variants/                 Component variant files and variant registry
    App.vue                   Standalone playground app
    settings.json             Default settings
    unsupported_components.json Unsupported component reasons
```

Latent components are present in the tree, but the live app does not mount them.
Do not describe them as reachable UI. DLT-3498 tracks the rewire-or-remove
follow-up.

## Root system

`DtcCombinator` owns the main state:

- `info`, derived from Dialtone Vue documentation and variant metadata;
- `options`, a reactive value map initialized from `info`;
- `settings`, a localStorage-backed settings model for code display and
  option-bar control display;
- `disabledMembers`, a computed set from exclusions, prop dependencies, and
  slot-class dependencies.

The mounted UI has these areas:

- The header row (the root's own markup, not the latent `header/` component): a
  `DtTabGroup` named "Playground components" with one tab per part (a child
  part's tab carries a count of its instances, when it has any), and at the
  inline end a `DtSegmentedControl` named "View" (Playground or Spec sheet) and
  the fullscreen button. Reset is there too for `previewIdentity` banks in the
  spec sheet, and the picker and Reset in `blueprint` mode. A component without
  child parts shows one tab.
- `DtcRenderer` renders the target component.
- The rail: one panel per part tab, each with the preset picker (when there's
  more than one preset) above its `DtcOptionBar`, which edits props, slots, and
  classes. Blueprint mode has no rail. A child part's rail adds the instance bar
  under the picker, or says why it has no controls.
- `DtcCodePanel` shows generated Vue template code.

See [SYSTEM](internal/SYSTEM.md) and, for child part tabs, [PARTS](internal/PARTS.md).

## Component support

`src/unsupported_components.json` is the short list of Dialtone Vue exports that
should not be offered in the standalone app. Each entry stores the reason the
component is unavailable. Components with generated documentation are otherwise
treated as supported.

When enabling a previously unsupported component, remove it from
`unsupported_components.json`, add or update its variant file under
`src/variants/`, register the variant in `src/variants/variants.js`, and run the
package tests.

## Docgen

Combinator consumes Dialtone Vue's generated component documentation through the
package export:

```js
import documentation from '@dialpad/dialtone-vue/component-documentation.json';
```

`src/lib/info.js` and `src/lib/info_extend.js` process the raw data.
Current processing includes:

- model prop rename handling from `@model` tags;
- custom HTML attributes from `@property ... attribute` tags;
- native `class` attribute injection for components that support root classes;
- type normalization;
- default value lookup from component props;
- boolean enum normalization for mixed-state controls.

The Combinator depends on accurate component comments and `@values` tags. If
docgen data is incomplete, the option bar may fall back to a generic control.
