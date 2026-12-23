/**
 * Whether focus is inside a document or shadow root. Each root keeps its own `activeElement`, so an iframe
 * document still reports one (its body, or the last element focused there) while focus is on the page around it.
 *
 * @param {Document|ShadowRoot} root
 * @returns {boolean}
 */
export function isFocusInRoot (root) {
  // Only read host from a shadow root: an iframe named "host" makes document.host return its window.
  const container = root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root.host : root.defaultView?.frameElement;
  if (!container) return true;
  const containerRoot = container.getRootNode();
  return containerRoot.activeElement === container && isFocusInRoot(containerRoot);
}

/**
 * The focused element as seen from a document or shadow root, looking inside the shadow roots of web components.
 *
 * @param {Document|ShadowRoot} root
 * @returns {Element|null}
 */
export function getDeepActiveElement (root) {
  let { activeElement } = root;
  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement;
  }
  return activeElement;
}
