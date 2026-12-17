/**
 * DtDatepickerDay: one day of a DtDatepicker's calendar, as its own set so the grid can hold instances of it: a designer
 * changes which day is selected by switching an instance's `kind`, and retypes the number.
 *
 * DtDatepicker draws a day as a DtButton (muted, clear, size 200) wearing `d-datepicker__day`, plus `--selected` for the
 * chosen day and `--disabled` (with the button's own `disabled`) for a day outside the allowed range or the month. So the
 * axes are `kind` and the button's states, and the set is that button, mounted the way the calendar mounts it. The size of
 * the cell comes from a variable the calendar defines, so the surface carries its class (`containerClass`).
 *
 * There is no component called DtDatepickerDay in the code: this set stands for the day button, which lives inside the
 * Calendar module's template, so it has no Code Connect hints.
 */
export default {
  component: 'DtButton', label: '15', page: 'DatepickerDay', family: 'Menus & pickers',
  snapTokens: true,

  axes: {
    kind: ['default', 'selected', 'disabled'],
    // Figma variant value is 'focus'; the CSS pseudo-class is ':focus-visible'
    state: ['default', 'hover', 'focus'],
  },
  // A disabled day cannot be hovered or focused.
  invalid: c => c.kind === 'disabled' && c.state !== 'default',
  variantName: c => `kind=${c.kind}, state=${c.state}`,
  props: c => ({
    size: 200,
    kind: 'muted',
    importance: 'clear',
    type: 'button',
    disabled: c.kind === 'disabled',
    class: ['d-datepicker__day', ...(c.kind === 'selected' ? ['d-datepicker__day--selected'] : []),
      ...(c.kind === 'disabled' ? ['d-datepicker__day--disabled'] : [])],
  }),
  slots: () => [],
  textProps: { 15: 'Day' },

  // The calendar defines the cell's size (`--datepicker-button-size`).
  containerClass: () => 'd-datepicker',
  pseudo: c => (c.state === 'hover' ? ['hover'] : c.state === 'focus' ? ['focus-visible'] : []),
};
