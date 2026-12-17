/**
 * DtProgressCircle: a circular progress indicator. Axes are the prop API: `progress`, `size` and `kind`.
 *
 * `progress` is sampled at four points (the arc's sweep is a continuous function of it): 0 and 100 are the empty and
 * full ends, 33 and 66 a partial arc in each half. `size` is every documented size (100 to 800) and `kind` every color.
 * Its whole appearance is a vector arc, so it exercises the imported-SVG path harder than a box with paint on it.
 *
 * Not an axis: `ariaLabel` (screen-reader only; sr-only nodes are dropped), passed as a constant so the component renders.
 */
export default {
  component: 'DtProgressCircle', label: '', page: 'ProgressCircle', family: 'Feedback',
  snapTokens: true,
  // The arcs are circles drawn by the stylesheet (colour, round caps, and a dash that shows only a fraction): each visible
  // stretch is handed over as an arc with its stroke, so the ring and its progress are real strokes, not black discs.
  bakeSvgStrokes: true,

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/ProgressCircle/ProgressCircle.vue',
    selfClosing: true,
  },

  axes: {
    progress: [0, 33, 66, 100],
    size: [100, 200, 300, 400, 500, 600, 700, 800],
    kind: ['default', 'brand', 'critical', 'positive', 'warning', 'info', 'ai'],
  },
  variantName: c => `progress=${c.progress}, size=${c.size}, kind=${c.kind}`,
  props: c => ({ ariaLabel: 'Progress', progress: Number(c.progress), size: Number(c.size), kind: c.kind }),
  slots: () => [],
};
