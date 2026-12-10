/**
 * Maps a character offset in an element's text to a position in one of its text nodes. An offset at the
 * boundary between two nodes lands at the end of the first.
 *
 * @param {Element} element - The element.
 * @param {number} offset - The character offset in the element's text.
 * @returns {{ node: Text, offset: number }|null} The position, or null past the end.
 */
export function textPosition (element, offset) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let passed = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (passed + node.length >= offset) return { node, offset: offset - passed };
    passed += node.length;
  }
  return null;
}
