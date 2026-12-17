/**
 * DtSlider: a track with a filled indicator and one thumb, or two in range mode, with an optional label, tick marks,
 * value marks under the track and a value readout. The axes are Dialtone's own props, under their own names and values:
 *
 *   orientation  horizontal or vertical
 *   range        the one that is not a prop: `modelValue` is a number, or an array of two, which is what makes the second
 *                thumb and the filled span between them. Named for what the array is
 *   fillOrigin   `start` or `end` (a number, which fills out from that value, is not built). Ignored in range mode
 *   showTicks    a tick at every step (`true`; a number, an interval, is not built)
 *   showMarks    the min and max labelled under the track (`true`; an array of marks is not built)
 *   readout      `tooltip` (the default: a bubble above the thumb that has focus), `always` (the value under the thumb) or
 *                `never`
 *   showLabel, disabled
 *
 * The value is fixed (40, or 30 to 70) on a 0 to 100 scale in steps of 10: it is what the fill and the thumb positions
 * measure. A designer moves the thumb by editing the layers.
 *
 * THE TOOLTIP IS SHOWN BY FOCUSING THE FIRST THUMB: the component opens it for a thumb that is hovered, dragged or focused
 * (`focusSelector`), as a native popover placed by script above the thumb. So that variant also has the thumb drawn focused,
 * and in range mode only the first thumb's bubble. A disabled slider shows no tooltip, so that combination is not a variant.
 *
 * Left out: the thumb's own hover and drag states, the `start` and `end` slots, a numeric `fillOrigin` or `showTicks`, an
 * array `showMarks`, `snapPoints`, `minGapSteps`, `prefix`, `suffix`, `getValueText`.
 */
export default {
  component: 'DtSlider', label: '', page: 'Slider', family: 'Selection controls',
  snapTokens: true,
  // The native range input(s) sit over the painted thumb at opacity 0 and take the pointer: behaviour, not design.
  omitClasses: ['d-slider__thumb'],

  codeConnect: {
    source: 'packages/dialtone-vue/components/Slider/Slider.vue',
    selfClosing: true,
    skipProps: ['modelValue', 'min', 'max', 'step'],
  },

  axes: {
    orientation: ['horizontal', 'vertical'],
    range: [false, true],
    fillOrigin: ['start', 'end'],
    showTicks: [false, true],
    showMarks: [false, true],
    readout: ['tooltip', 'always', 'never'],
    showLabel: [true, false],
    disabled: [false, true],
  },
  invalid: (c) => {
    // A range fills between its thumbs: the fill origin is ignored, so one value stands for both.
    if (c.range && c.fillOrigin !== 'start') return true;
    // A disabled slider never opens its tooltip: the same as `never`.
    if (c.disabled && c.readout === 'tooltip') return true;
    return false;
  },
  variantName: c => `orientation=${c.orientation}, range=${c.range}, fillOrigin=${c.fillOrigin}, showTicks=${c.showTicks}, `
    + `showMarks=${c.showMarks}, readout=${c.readout}, showLabel=${c.showLabel}, disabled=${c.disabled}`,
  props: c => ({
    modelValue: c.range ? [30, 70] : 40,
    min: 0,
    max: 100,
    step: 10,
    label: 'Label',
    showLabel: c.showLabel,
    orientation: c.orientation,
    fillOrigin: c.fillOrigin,
    showTicks: c.showTicks,
    showMarks: c.showMarks,
    readout: c.readout,
    disabled: c.disabled,
  }),
  slots: () => [],
  textProps: { Label: 'Label' },

  // The tooltip opens for the thumb that has focus.
  focusSelector: c => (c.readout === 'tooltip' ? '.d-slider__thumb' : null),

  // The horizontal slider fills its container; the vertical one has its own length. The tooltip opens above a horizontal
  // slider (to the side of a vertical one), so it needs room above the slider, or the script that places it flips it below.
  containerClass: c => [
    c.orientation === 'horizontal' ? 'dt-harness-width-240' : '',
    c.readout === 'tooltip' ? 'dt-harness-room-above' : '',
  ].filter(Boolean).join(' '),
};
