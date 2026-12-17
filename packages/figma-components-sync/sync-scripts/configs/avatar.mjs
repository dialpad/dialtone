/**
 * DtAvatar. Axes are the prop API (Avatar.vue's props block), not AvatarConstants.js: those are CSS modifier maps, and
 * the avatar's "kind" has no prop behind it, it follows which content is supplied.
 *
 * Decided with the design team, so not axes or not drawn:
 *   - COLOUR is one fixed family and variant (`ANCHOR`), not a 12 x 10 grid. With no `seed` the component picks a
 *     colour with Math.random(), so the build pins one; a designer overrides the fill. `family`, `variant` and `seed`
 *     are not axes.
 *   - IMAGE is not a content value: a designer drops their own image into the canvas fill.
 *   - The notch the presence dot and the group count are cut out of the canvas with (`mask-image`) and the
 *     `deactivated` look (`filter: saturate(0)`) are NOT reproduced: the harness reads neither. Presence and group are
 *     drawn without the notch, and `deactivated` is left out. The checks do not see either.
 *
 * The group count is a TEXT property (`Count`) on the badge, not three axis values: the badge shows whatever is typed and
 * grows with it. The component caps the count by size (two digits below size 300, "99+" from 300), which is not modelled.
 *
 * Measured earlier, kept here as rules (see `invalid`): presence is drawn only for sizes 100 to 500 and not with a
 * group; the group count needs a size of 500 or less; at size 100 a group hides the canvas; `interactive` changes nothing at rest, so it is forced on only for the focus ring; there is no hover rule.
 * Presence is built natively inside the avatar (its size and border come from the avatar's own CSS variables, so an
 * instance of DtPresence would not scale).
 */
// The count the badge shows. It is a TEXT property of the set (any number or text can be typed), not an axis: the badge
// grows with it, so one value stands for every width.
const GROUP_COUNT = 42;
const ANCHOR = { family: 8, variant: 4 };

export default {
  component: 'DtAvatar', label: 'Avatar', page: 'Avatar', family: 'Identity & status',
  snapTokens: true,
  // The group count is pinned to the avatar's end edge (`inset-inline-end: -1px`): it keeps its distance from it when
  // its text comes out wider in Figma, instead of hanging out by the difference.
  stretchInside: true,
  // The count badge hugs its text and grows toward the start from the avatar's end-bottom corner, so any number of digits fits:
  // it is held by an auto-layout on that corner (see the builder).
  cornerAnchor: ['d-avatar__count'],
  // The overlay text is centred in a block as wide as the avatar (`text-align: center`): it sat at the start edge.
  centerText: ['d-avatar__overlay-text'],
  // The count's minimum width is a spacing token (12 at most sizes, 12.16 at size 150), not a value on the layout scale
  // the snapping uses, which moved it to 16: left exact.
  noSnap: ['minWidth'],

  // How the set reads in Dev Mode (see code-connect.mjs). The colour is the designer's: no `family` or `variant` is
  // written.
  codeConnect: {
    source: 'packages/dialtone-vue/components/Avatar/Avatar.vue',
    label: false,
    slots: [
      { figma: 'Icon (Slot)', vue: 'icon', when: 'content' },
      { figma: 'Overlay Icon (Slot)', vue: 'overlayIcon', when: 'content' },
    ],
    // The count is a text property, so Dev Mode cannot write it as a number: `group` is left out.
    skipProps: ['family', 'variant', 'group'],
  },

  axes: {
    // Numeric scale only: the t-shirt sizes are deprecated aliases of these.
    size: [100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900],
    // No single prop: the canvas paints the initials, or the `icon` slot, and `iconOnly` strips the canvas colour so
    // a bare glyph shows (it only ships with the icon slot, so it is a value here, not a boolean).
    content: ['initials', 'icon', 'iconOnly'],
    presence: ['', 'busy', 'away', 'offline', 'active', 'dnd'],
    // Whether the count badge is drawn; its text is the `Count` property, 42 until a designer types another.
    group: [false, true],
    // The overlay slot with an icon wins over `overlayText`, so one axis.
    overlay: ['none', 'text', 'icon'],
    // No hover (no rule), and `active` is the same block as `focus-visible`.
    state: ['default', 'focus'],
  },

  invalid: (c) => {
    const size = Number(c.size);
    // DtPresence is drawn only where AVATAR_PRESENCE_SIZE_MODIFIERS has the size (100 to 500), and a group hides it.
    if (c.presence !== '' && (size > 500 || c.group)) return true;
    // The count sits in a notch masked by a variable defined for 100 to 500 only; above it the badge overlaps the art.
    if (c.group && size > 500) return true;
    // At size 100 a group's canvas is `display: none`: only the count is left, whatever the content.
    if (c.group && size === 100 && c.content !== 'initials') return true;
    // The scrim covers the canvas edge to edge; swept once over a plain avatar.
    if (c.overlay !== 'none' && (c.content !== 'initials' || c.presence !== '' || c.group || c.state !== 'default')) return true;
    // The focus ring is a box-shadow on the root, the same for every content.
    if (c.state === 'focus' && c.content !== 'initials') return true;
    return false;
  },

  variantName: c => `size=${c.size}, content=${c.content}, presence=${c.presence || 'none'}, `
    + `group=${c.group}, overlay=${c.overlay}, state=${c.state}`,

  props: (c) => {
    const p = { size: Number(c.size), ...ANCHOR, presence: c.presence };
    if (c.content === 'initials') p.fullName = 'Person Avatar';
    if (c.content === 'iconOnly') p.iconOnly = true;
    if (c.group) p.group = GROUP_COUNT;
    if (c.overlay === 'text') p.overlayText = '+3';
    // Reachable only on a focusable avatar.
    if (c.state === 'focus') p.interactive = true;
    return p;
  },

  // The overlay icon is the designer's, and the docs' own examples size it with the avatar (a 500 icon on a 500 avatar): the default one
  // is the largest icon size that is no bigger than the avatar, to 500, so it fits at every size.
  slotContent: c => ({
    overlayIcon: { iconSize: String([100, 200, 300, 400, 500].filter(i => i <= Number(c.size)).pop() || 100) },
  }),
  slots: c => [
    ...(c.content === 'icon' || c.content === 'iconOnly' ? ['icon'] : []),
    ...(c.overlay === 'icon' ? ['overlayIcon'] : []),
  ],
  // Free-form content a designer swaps, so native slots holding the default icon.
  nativeSlots: ['icon', 'overlayIcon'],
  // The count badge's text is a TEXT property, so any count can be typed and the badge grows with it.
  textProps: { [GROUP_COUNT]: 'Count', '+3': 'Overlay Text' },
  pseudo: c => (c.state === 'focus' ? ['focus-visible'] : []),

  // `.d-avatar` is `display: flex` with no width of its own, so alone it stretches to the page: every shipped use is
  // inside a flex row, where it hugs its canvas.
  rootClass: 'd-w-fit-content',
};
