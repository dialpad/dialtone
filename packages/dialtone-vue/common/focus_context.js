/**
 * Whether focus is inside a document or shadow root. Each root keeps its own `activeElement`, so an iframe
 * document still reports one (its body, or the last element focused there) while focus is on the page around it.
 *
 * @param {Document|ShadowRoot} root
 * @returns {boolean}
 */
export function isFocusInRoot (root) {
  const container = root.host ?? root.defaultView?.frameElement;
  if (!container) return true;
  const containerRoot = container.getRootNode();
  return containerRoot.activeElement === container && isFocusInRoot(containerRoot);
}
