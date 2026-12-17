/**
 * DtEmptyState: a headline, optional body text and an optional icon or illustration above them. Axes are the prop API:
 * `size` (200, 300, 400: type scale and spacing follow it) and `bodyText` (a prop: present or not).
 *
 * `leading` has no prop behind it: the `icon` slot shows or not, so it is an axis, like Chip's. The `illustration`
 * slot is left out: it takes an illustration from the asset catalog (an asset, not styling), and at size 200 it is
 * never drawn anyway. A designer drops one into the icon slot's place.
 */
export default {
  component: 'DtEmptyState', label: '', page: 'EmptyState', family: 'Feedback',
  snapTokens: true,

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/EmptyState/EmptyState.vue',
    slots: [{ figma: 'Icon (Slot)', vue: 'icon', when: 'content' }],
  },

  axes: {
    size: [400, 300, 200],
    leading: ['icon', 'none'],
    showBody: [true, false],
  },
  variantName: c => `size=${c.size}, leading=${c.leading}, showBody=${c.showBody}`,
  props: c => ({
    size: Number(c.size),
    headerText: 'Nothing here yet',
    // Without any body the component logs an error; a body slot would also be content, so the prop is the one axis.
    bodyText: c.showBody ? 'Items you add will show up here.' : null,
  }),
  textProps: { 'Nothing here yet': 'Header', 'Items you add will show up here.': 'Body' },

  slots: c => (c.leading === 'icon' ? ['icon'] : []),
  nativeSlots: ['icon'],

  // A column that fills its container; alone the harness root has no width, so it is given one.
  containerClass: () => 'dt-harness-width-480',
};
