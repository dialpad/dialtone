/**
 * DtDatepicker: a month header (previous, month and year, next) over a calendar grid of weekday labels and days.
 * The one axis is `weekStartsOn` (Sunday or Monday: the weekday labels and the grid's offset, five weeks from Sunday and
 * six from Monday).
 *
 * The date is FIXED, not "today", or every measurement would drift: `selectedDate` is 15 March 2026, with `minDate` and
 * `maxDate` the 2nd and the 29th so the days outside them are drawn disabled. Passed as `$date:` strings, which the
 * harness turns into Dates. What a designer edits is not a variant but the content: the heading's month is a TEXT
 * property, and each day is an instance of the DatepickerDay set in its week's "Week N" slot, so the selected day, a
 * disabled day or a day's number is changed on the instance.
 *
 * Left out: the month and year dropdown behaviour, and the weekday labels' own text (they follow `weekStartsOn`).
 */
// The weeks a month can take (six from Monday at most), and the kinds of day with the element each is and the most of
// them a week can hold: the calendar's day is a button inside a cell, and its class says which kind it is.
const WEEKS = [1, 2, 3, 4, 5, 6];
const range = n => Array.from({ length: n }, (_, i) => i);
const KINDS = [
  ['n', '.d-datepicker__day:not(.d-datepicker__day--selected):not(.d-datepicker__day--disabled)', 7, 'default'],
  ['s', '.d-datepicker__day--selected', 1, 'selected'],
  ['d', '.d-datepicker__day--disabled', 7, 'disabled'],
];

export default {
  component: 'DtDatepicker', label: '', page: 'Datepicker', family: 'Menus & pickers',
  snapTokens: true,
  // The month header focuses its first button on mount; without this the first render is measured with a focus ring.
  blurFocus: true,

  codeConnect: {
    source: 'packages/dialtone-vue/components/Datepicker/Datepicker.vue',
    selfClosing: true,
    skipProps: ['selectedDate', 'minDate', 'maxDate'],
  },

  // `weekStartsOn` is the one axis: it orders the weekday labels and decides how many weeks the month takes (five from
  // Sunday, six from Monday). The date limits are not an axis any more: which days are disabled is set on the days.
  axes: {
    weekStartsOn: [0, 1],
  },
  variantName: c => `weekStartsOn=${c.weekStartsOn}`,
  props: c => ({
    selectedDate: '$date:2026-03-15T12:00:00',
    weekStartsOn: Number(c.weekStartsOn),
    // The days outside the allowed range are drawn disabled, as they are for a real `minDate` and `maxDate`.
    minDate: '$date:2026-03-02T00:00:00',
    maxDate: '$date:2026-03-29T23:59:59',
  }),
  slots: () => [],
  // The month and the year are the heading's text: a TEXT property, so any month can be typed.
  textProps: { 'March 2026': 'Month' },

  // The calendar draws every day itself (it has no slot), so after the render each day is MARKED as a slot exemplar, by
  // week and by kind: the ordinary days, the selected one and the disabled ones. A week's days share ONE slot, in the order
  // the calendar draws them, so a designer changes the selected day, or a day's number, by switching or retyping the
  // instance. Each is an instance of the DatepickerDay set (build it first: its variant ids are what these point at).
  markSlots: WEEKS.flatMap(k => KINDS.map(([code, selector]) => ({
    selector: `.d-datepicker__calendar tbody tr:nth-child(${k}) td:has(> ${selector})`, prefix: `w${k}${code}.`,
  }))),
  nativeSlots: WEEKS.flatMap(k => KINDS.flatMap(([code, , max]) => range(max).map(i => `w${k}${code}.${i}`))),
  slotGroups: Object.fromEntries(WEEKS.flatMap(k => KINDS.flatMap(([code, , max]) => range(max).map(i => [`w${k}${code}.${i}`, `week${k}`])))),
  slotLabels: Object.fromEntries(WEEKS.map(k => [`week${k}`, `Week ${k}`])),
  slotContent: () => Object.fromEntries(WEEKS.flatMap(k => KINDS.map(([code, , max, kind]) => [`w${k}${code}`, range(max).map(() => ({
    component: 'DtButton', props: {}, text: '1',
    swapTo: { component: 'datepicker_day', name: 'Day', variant: { kind, state: 'default' } },
  }))]))),
};
