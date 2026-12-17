/**
 * DtKeyboardShortcutItem: one item of a DtKeyboardShortcut (a key, a modifier or arrow glyph, or the plus between two
 * of them), as its own set so the group can hold any number of instances of it, in any order.
 *
 * A DtKeyboardShortcut is ONE bordered cap holding every item inline, and what it renders is parsed from a string:
 * `{cmd}+K` is a command icon, a plus icon and the text "K". The component has no slot, so the items are not
 * parts a designer can place. Here each kind of item is its own variant (`type`), mounted the way the component
 * mounts it: a shortcut of just that item, with the cap's border and padding taken off (see
 * verify-harness/keyboard-shortcut-item.css), because the cap belongs to the group.
 *
 * `key` is text, a TEXT property, so any key can be typed. The glyphs are the ones the component knows: `{cmd}`, `{opt}`,
 * `{win}` and the four arrows, and `{plus}`, the sign it draws between keys.
 *
 * There is no component called DtKeyboardShortcutItem in the code, so this set has no Code Connect hints.
 */
const TYPES = {
  key: 'K',
  plus: '{plus}',
  cmd: '{cmd}',
  opt: '{opt}',
  win: '{win}',
  'arrow-up': '{arrow-up}',
  'arrow-down': '{arrow-down}',
  'arrow-left': '{arrow-left}',
  'arrow-right': '{arrow-right}',
};

export default {
  component: 'DtKeyboardShortcut', label: '', page: 'KeyboardShortcutItem', family: 'Content',
  snapTokens: true,
  // Each key's text sits in an inline <span> that measures its 17px content area inside a 22.4px line.
  inlineLineBox: true,
  // A key is as wide as its text: a block that hugs the line the text sits in (`flexLayout`, `hugTextHeight`), stacked in its box
  // (`blockLayout`). Pinned at the width of "K", a longer key ("Shift") ran out of its cap.
  flexLayout: true,
  hugTextHeight: true,
  blockLayout: true,

  axes: {
    type: Object.keys(TYPES),
  },
  variantName: c => `type=${c.type}`,
  props: c => ({ shortcut: TYPES[c.type] }),
  slots: () => [],
  textProps: { K: 'Key' },

  containerClass: () => 'dt-harness-key-item',
};
