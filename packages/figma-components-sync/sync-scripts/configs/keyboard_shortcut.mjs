/**
 * DtKeyboardShortcut: a row of key caps. The one design axis is `shortcut`.
 *
 * `shortcut` is a STRING, parsed by the component into one cap per key, and a `{token}` (`{cmd}`, `{opt}`, the
 * arrows, `{plus}`) renders an ICON where a plain key renders text. So its value changes the anatomy: a short
 * form, a modifier icon and a longer chord are all swept, written WITH braces (`cmd+K` without them is just
 * the text "cmd"). A TEXT property cannot add keys or swap glyphs, which is why it is an axis.
 *
 * Left out: `inverted` (deprecated; a dark surface is a mode, not a prop) and `screenReaderText` (paints nothing).
 */
// The kinds of item the component draws, with the element each is: a key is text, the rest are icons named in their class.
const ITEM_TYPES = [
  ['key', '.d-keyboard-shortcut__item'],
  ['plus', '.d-icon--plus'],
  ['cmd', '.d-icon--command'],
  ['opt', '.d-icon--option'],
  ['win', '.d-icon--layout-grid'],
  ['arrow-up', '.d-icon--arrow-up'],
  ['arrow-down', '.d-icon--arrow-down'],
  ['arrow-left', '.d-icon--arrow-left'],
  ['arrow-right', '.d-icon--arrow-right'],
];

export default {
  component: 'DtKeyboardShortcut', label: '', page: 'KeyboardShortcut', family: 'Content',
  snapTokens: true,
  // Each key's text sits in an inline <span> that measures its 17px content area inside a 22.4px line: centre the
  // text on that frame, as the browser's half-leading does, or it hangs 2.7px low.
  inlineLineBox: true,

  // How the set reads in Dev Mode (see code-connect.mjs). The shortcut string is the whole content.
  codeConnect: {
    source: 'packages/dialtone-vue/components/KeyboardShortcut/KeyboardShortcut.vue',
    alwaysAxes: ['shortcut'],
    selfClosing: true,
  },

  axes: {
    shortcut: ['K', '{cmd}+K', '{cmd}+Shift+K', '{opt}+{arrow-up}'],
  },
  variantName: c => `shortcut=${c.shortcut}`,
  props: c => ({ shortcut: c.shortcut }),
  slots: () => [],

  // The component draws every item itself (it has no slot), so after the render each is MARKED as a slot exemplar, by
  // kind: the keys, the plus signs between them, and the glyphs. All share ONE slot, "Items", in the order they are
  // drawn, so a designer adds, removes and reorders keys freely, and each plus is an item they place themselves.
  // Each is an instance of the KeyboardShortcutItem set (build it first: its variant ids are what these point at).
  markSlots: ITEM_TYPES.map(([type, selector]) => ({ selector: `.d-keyboard-shortcut > ${selector}`, prefix: `${type}.` })),
  nativeSlots: ITEM_TYPES.flatMap(([type]) => [0, 1, 2, 3].map(i => `${type}.${i}`)),
  slotGroups: Object.fromEntries(ITEM_TYPES.flatMap(([type]) => [0, 1, 2, 3].map(i => [`${type}.${i}`, 'items']))),
  slotLabels: { items: 'Items' },
  slotContent: () => Object.fromEntries(ITEM_TYPES.map(([type]) => [type, [0, 1, 2, 3].map(() => ({
    component: 'DtText', props: {}, text: '',
    swapTo: { component: 'keyboard_shortcut_item', name: type === 'key' ? 'Key' : type, variant: { type } },
  }))])),
};
