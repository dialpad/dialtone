/**
 * DtFilterPill: a pill that opens a filter popover. Axes are the prop API. The pill is a DtButton wearing
 * `.d-filter-pill__primary` at outlined importance, so the styled and focusable element is that button, not the root.
 *
 * Only the CLOSED pill is a set: an open dropdown or popover mounts in a portal outside `#root`, where the harness
 * roots its walk, and the tooltips are portals too. So `useDropdown` is pinned false, and `startTooltipText`,
 * `endTooltipText`, the `popover*` props and `deferSelection` (behaviour on interaction) are not axes.
 *
 * `readOnly` is separate from `disabled`: it sets aria-disabled without the native attribute, a different selector and
 * potentially a different paint. `modelValue` is an ARRAY of the selected filters; empty or not is what drives the
 * selected look, so `selected` stands for that.
 */
export default {
  component: 'DtFilterPill', label: '', page: 'FilterPill', family: 'Menus & pickers',
  snapTokens: true,
  // The pill is `align-items: stretch`: the clear button is as tall as the label button, not shorter.
  flexLayout: true,
  // The `=` before the active filter has a `margin-inline-end` of spacing-50, folded into its padding (see the audit).
  foldedMargins: ['spacing/50'],

  // How the set reads in Dev Mode (see code-connect.mjs). `selected` is the model, not a prop.
  codeConnect: {
    source: 'packages/dialtone-vue/components/FilterPill/FilterPill.vue',
    selfClosing: true,
    skipProps: ['modelValue', 'useDropdown'],
  },

  axes: {
    disabled: [false, true],
    readOnly: [false, true],
    showClear: [true, false],
    selected: [false, true],
    state: ['default', 'hover', 'focus'],
  },
  // A disabled button is not hoverable and cannot take focus.
  invalid: c => c.disabled && c.state !== 'default',
  variantName: c => `disabled=${c.disabled}, readOnly=${c.readOnly}, showClear=${c.showClear}, selected=${c.selected}, `
    + `state=${c.state}`,
  props: c => ({
    label: 'Filter',
    useDropdown: false,
    disabled: c.disabled,
    readOnly: c.readOnly,
    showClear: c.showClear,
    // The filters the pill offers: `{ name, active }`. The pill looks selected (tinted, with `= Option 1` and the clear
    // button) when one is active; it was given `{ label, value }` objects, which the component never reads as active.
    modelValue: [{ name: 'Option 1', active: c.selected }, { name: 'Option 2', active: false }],
  }),
  slots: () => [],
  // The label and the active filter's name are injected text, so each is a TEXT property.
  textProps: { Filter: 'Label', 'Option 1': 'Value' },

  // The button sits inside the popover's wrapper elements, each with no box and offset from the pill: as frames they put
  // the button outside the pill's own frame. Their children belong to the pill.
  flattenZeroBoxes: true,
  // The pill copies its `modelValue` into its own data when it mounts, so each variant needs a fresh mount: reused, every
  // variant kept the first one's (unselected) filters and none ever looked selected.
  remount: true,

  stateTarget: '.d-filter-pill__primary',
  pseudo: c => (c.state === 'hover' ? ['hover'] : c.state === 'focus' ? ['focus', 'focus-visible'] : []),
};
