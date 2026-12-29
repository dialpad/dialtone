// Only read host from a shadow root: an element named "host" makes document.host return it, or its window.
export function getShadowHost (root) {
  return root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root.host : null;
}
