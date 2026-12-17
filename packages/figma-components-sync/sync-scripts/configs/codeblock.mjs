/**
 * DtCodeblock: a block of code text. Its content is a `text` PROP, not a slot, so the sample text is injected and is a
 * TEXT property of the set. Axes are the prop API: `size` (the font size and padding follow the size modifier) and
 * `bordered` (a styled container block, with a border and a different box).
 *
 * The sample is two lines, one long enough to exceed the narrow sizes: a short single line would make every size hug to
 * the same width and say nothing about the sizes.
 */
const SAMPLE = 'const tokens = await build();\nexport default tokens;';

export default {
  component: 'DtCodeblock', label: '', page: 'Codeblock', family: 'Content',
  snapTokens: true,
  // The code block is an auto-layout that hugs its text on both axes: a text-only block hugs its width and its lines
  // (`flexLayout`, `hugTextHeight`), and the box around it stacks that one child (`blockLayout`). Pinned, longer code
  // ran out of the box.
  flexLayout: true,
  hugTextHeight: true,
  blockLayout: true,

  // How the set reads in Dev Mode (see code-connect.mjs).
  codeConnect: {
    source: 'packages/dialtone-vue/components/Codeblock/Codeblock.vue',
    selfClosing: true,
  },

  axes: {
    size: [100, 200, 300, 400],
    bordered: [false, true],
  },
  variantName: c => `size=${c.size}, bordered=${c.bordered}`,
  props: c => ({ text: SAMPLE, size: Number(c.size), bordered: c.bordered }),
  slots: () => [],
};
