---
type: reference
category: reference
keywords: [accessibility, a11y, wcag, aria, focus-management, keyboard-navigation, screen-reader, data-qa, focus-visible, reduced-motion, forced-colors]
ai_summary: Accessibility checklist for Dialtone components — ARIA patterns, focus management, keyboard navigation, and CSS utilities.
last_updated: 2026-12-30
related_packages: [dialtone-vue, dialtone-css]
---

# Accessibility Checklist

Dialtone targets **WCAG 2.1 AA** compliance. This checklist covers the accessibility patterns implemented across Dialtone components and the utilities available for custom work.

For the full accessibility guide with P.O.U.R. principles and role-specific responsibilities, see `apps/dialtone-documentation/docs/guides/accessibility/index.md`.

## ARIA Patterns by Component Type

### Dialogs (DtModal)

- `role="dialog"` and `aria-modal="true"` on the dialog container
- `aria-labelledby` pointing to the title element ID
- `aria-describedby` pointing to the body content ID
- `aria-hidden="true"` on the backdrop overlay
- Screen-reader-only close button (`SrOnlyCloseButton` component) always present

### Tooltips and Popovers (DtTooltip, DtPopover)

- `aria-expanded` on the anchor element reflecting open state
- `aria-controls` linking anchor to the floating content ID
- `aria-haspopup` on popover anchors
- Keyboard dismiss via `Escape` key

### Form Inputs (DtInput, DtCheckbox, DtRadio, DtToggle)

- Native semantic elements (`<input>`, `<label>`) used wherever possible
- `aria-details` links DtInput to its description element
- DtCheckbox and DtRadio put their description's id in `aria-describedby`, ahead of the validation messages' id
- `aria-checked` as string on DtToggle (supports `'mixed'` for indeterminate)
- `aria-disabled` as string attribute (not just the `disabled` HTML prop)
- Validation messages connected via `aria-describedby`
- A DtInput textarea's Dialtone scrollbar (in apps that set up `v-dt-scrollbar` and its stylesheet) shows on hover with a mouse and while scrolling on touch; its two bars are `aria-hidden` and not focusable, the textarea keeps its own scrolling, focus and place in the Tab order, and the handle draws in `CanvasText` under forced colors

### Sliders (DtSlider)

- Each thumb is a native `<input type="range">` (implicit `role="slider"`, native `aria-valuemin`/`aria-valuemax`/`aria-valuenow`) — range mode renders two native inputs, not a single custom control
- `aria-labelledby` points at the internal label element when a visible `label` prop or non-empty `#label` slot is present; otherwise a consumer-supplied `aria-labelledby` (`$attrs['aria-labelledby']`) is forwarded instead, falling back to a consumer `aria-label` (`$attrs['aria-label']`) only when neither of those is set — never more than one of the three at once; a dev-only `console.info` warns when none of them resolves to an accessible name
- `aria-valuetext` is set dynamically per thumb via `getValueText(value, index)` when provided (falls back to `prefix`/`suffix`) — required in range mode to give each thumb a distinct description; warned via `console.info` when absent
- `aria-orientation="vertical"` mirrors the `orientation` prop; horizontal is the implicit native default
- Positioning uses CSS logical properties (`inset-inline-start`, not `left`) so the track/thumb/indicator mirror automatically under `dir="rtl"`; pointer-to-value mapping and the Shift+Arrow/Page Up/Page Down handlers are also direction-aware to match the native `<input>`'s own RTL-flipped Arrow key behavior — plain Arrow/Home/End are handled natively (already RTL-aware) and never intercepted in JS
- Keyboard-focus-ring visibility is tracked via a synchronous pointer-vs-keyboard modality flag rather than `:focus-visible` alone, since browsers treat range inputs as always focus-visible on click

### Combobox (DtCombobox)

- `role="combobox"` on the input
- `aria-expanded` reflecting list visibility
- `aria-owns` and `aria-controls` pointing to the listbox ID
- `aria-haspopup="listbox"`
- `aria-activedescendant` tracking the highlighted option ID

### Dropdowns (DtDropdown)

- `role="menu"` on the positioned surface; the `ul` list wrapper has `role="none"` so it does not interrupt the menu context
- `role="menuitem"` on action items
- Explicit `role="menuitemradio"` for persistent mutually exclusive menu choices; consumer-owned `selected` sets `aria-checked` independently of focus/highlight
- Explicit `role="menuitemcheckbox"` for persistent on/off menu choices; same `selected` and `aria-checked` contract, Enter and Space toggle once, and the menu stays open unless the handler calls `close()`
- ListItem still defaults to `listitem` for ordinary lists; listbox rows remain `option`. A checkmark never infers a radio role
- `aria-expanded` on the trigger
- With DtDropdown's or DtPopover's `scrollbar` prop (v-dt-scrollbar's self-viewport mode), the two bars are `aria-hidden` and not focusable, the `ul` and its rows are unchanged, and the handle draws in `CanvasText` under forced colors. These apply to that mode and DtInput's textarea only: in the wrapper mode (`v-dt-scrollbar` on a wrapper element, as DtBox's `scrollbar` uses), the bars aren't `aria-hidden` and the forced-colors rule doesn't apply

## Focus Management

### Focus Trapping (Modal Mixin)

DtModal, DtImageViewer, DtBanner (when `important`) and DtPopover (when `modal`, the default, or `focustrap`) trap Tab with the `v-dt-focustrap` directive, which the app registers with `app.use(DtFocustrapDirective)`, not with this mixin. `packages/dialtone-vue/common/mixins/modal.js` keeps the older focus trap methods (DtPopover still uses `_getFocusableElements()` for initial focus, passing `true` to include `tabindex="-1"` elements):

- `focusFirstElement()` — moves focus into the trapped region on open
- `focusTrappedTabPress(event, element)` — intercepts Tab/Shift+Tab to cycle within the region
- `_getFocusableElements()` — finds all focusable children, excluding `disabled`, `aria-disabled="true"`, `role="presentation"`, and `tabindex="-1"` elements
- Also checks computed styles for `display: none` and `visibility: hidden`

Focusable selector used: `button, [href], input, select, textarea, details, [tabindex]`

### Keyboard List Navigation

`packages/dialtone-vue/common/mixins/keyboard_list_navigation.js` provides arrow-key navigation for dropdowns and selects:

- Up/Down arrow keys move highlight through list items
- `listItemRole` accepts a string or array of roles (defaults to `'option'`); Dropdown uses `menuitem`, `menuitemradio` and `menuitemcheckbox` in document order
- Built-in ListItem IDs are stable; hand-authored `menuitemradio` and `menuitemcheckbox` rows require a nonempty unique ID to participate in keyboard/mouse navigation
- Headings and separators stay outside the navigable collection
- `focusOnKeyboardNavigation` flag controls whether items receive DOM focus on arrow
- `scrollToOnHighlight` scrolls the active item into view

### Standard Keyboard Events

Components use `EVENT_KEYNAMES` from `packages/dialtone-vue/common/constants/index.js`:

| Key | Constant | Used for |
|-----|----------|----------|
| Escape | `EVENT_KEYNAMES.escape` | Dismiss modals, tooltips, popovers, dropdowns |
| Tab | `EVENT_KEYNAMES.tab` | Focus trap cycling in modals |
| Enter | `EVENT_KEYNAMES.enter` | Activate buttons, select items |
| Space | `EVENT_KEYNAMES.space` | Toggle checkboxes, activate buttons |
| ArrowUp/Down | `EVENT_KEYNAMES.arrowup/arrowdown` | List navigation |
| Home/End | `EVENT_KEYNAMES.home/end` | Jump to first/last item |

Match Enter on `event.key`: the number keypad sends `code: NumpadEnter`.

## CSS Accessibility Utilities

### Screen Reader Only

`.d-vi-visible-sr` — visually hidden but announced by screen readers. Uses clipping technique with `width: 1px`, `height: 1px`, `overflow: hidden`, `position: absolute`.

Keyboard shortcuts use `.d-keyboard-shortcut--sr-only:not(:focus, :active)` for screen-reader-only text that becomes visible on focus.

### Focus Visible

Dialtone uses `:focus-visible` (not `:focus`) for keyboard focus indicators. This means mouse clicks do not show focus rings, but Tab navigation does.

Applied on: buttons (`.d-btn:focus-visible`), links (`.d-link:focus-visible`), checkboxes, radio buttons, tabs, list items, dropdowns.

A choice card shows keyboard focus on the whole card, through `.d-choice-card:has(> .d-choice-card__control > .d-choice-card__input:focus-visible)`: its border takes DtInput's focus colour and a 1px inset ring, 2px in all, drawn inside the card, and the small control's own ring is hidden. Selection only recolours the 1px border, so focus differs from it by width as well as colour, including on a selected card, whose filled control still shows it's selected. In forced colours, where both use `Highlight`, they differ by shape instead: selection is a thicker `Highlight` border and focus a `Highlight` outline. Where `:has()` isn't supported, the control keeps its own ring (`choice-card.less`).

### Reduced Motion

`@media (prefers-reduced-motion)` is applied to disable animations for users with motion sensitivity. This affects transitions on tooltips, modals, and other animated components.

Indeterminate indicators keep a cue that work is in progress. Under `prefers-reduced-motion: reduce`, `DtLoader` stops the dots' orbit and scale (default `kind`) or the spinner's rotation (`kind="spinner"`) and pulses opacity instead (`d-loader-pulse` in `packages/dialtone-css/lib/build/less/components/loader.less`). `DtProgressBar` and `DtProgressCircle` pulse with the same `d-loader-pulse`: the bar's indeterminate segment stops sweeping and pulses in the middle of the track, the circle's arc stops spinning and pulses centered on 12 o'clock, and neither animates between values (`progress_bar.less` and `progress_circle.less`, in the same folder).

A choice card's `details` region grows and shrinks only under `prefers-reduced-motion: no-preference`; with reduced motion it appears and disappears in one frame (`choice-card.less`).

## Component Accessibility Checklist

When building or modifying a Dialtone component, verify:

### Semantic HTML
- [ ] Uses native elements where possible (`<button>`, `<input>`, `<label>`, `<nav>`)
- [ ] Does not use `<div>` or `<span>` for interactive elements
- [ ] Heading levels follow document hierarchy (no skipping levels)

### ARIA
- [ ] Interactive elements have accessible names (visible label, `aria-label`, or `aria-labelledby`)
- [ ] A prop whose only job is an accessible name is named after its ARIA attribute (`ariaLabel`, `ariaLabelledby`), not `label` (see [Accessible Name Props](reference-component-api-patterns.md#accessible-name-props))
- [ ] Related elements are linked (`aria-describedby`, `aria-details`, `aria-controls`)
- [ ] Dynamic state is reflected (`aria-expanded`, `aria-checked`, `aria-disabled`, `aria-hidden`)
- [ ] Roles are correct for non-native patterns (`role="dialog"`, `role="menu"`, `role="combobox"`)

### Keyboard
- [ ] All interactive elements are reachable via Tab
- [ ] `Escape` dismisses overlays (modals, tooltips, dropdowns)
- [ ] Arrow keys work for list-type navigation
- [ ] Enter/Space activates buttons and toggles
- [ ] Focus is trapped inside modals while open
- [ ] Focus returns to trigger element when overlay closes

### Visual
- [ ] Color contrast meets 4.5:1 minimum ratio (WCAG AA)
- [ ] Focus indicator is visible via `:focus-visible`
- [ ] Information is not conveyed by color alone
- [ ] Animations respect `prefers-reduced-motion`

### Testing
- [ ] `data-qa` attributes present on root and key child elements
- [ ] Dedicated `describe('Accessibility Tests')` block in test file
- [ ] Tests verify ARIA attributes reflect component state
- [ ] Tests verify keyboard interactions work
