// A minimal browser global set so @dialpad/dialtone/vue can be imported and rendered on the server.
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const g = globalThis;
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'getComputedStyle', 'MutationObserver', 'customElements', 'DOMParser', 'Event', 'CustomEvent', 'KeyboardEvent', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage', 'sessionStorage', 'matchMedia']) {
  if (!(k in g) || k === 'navigator') {
    try {
      Object.defineProperty(g, k, {
        value: dom.window[k] ?? (k === 'matchMedia'
          ? () => ({ matches: false, addEventListener () {}, removeEventListener () {} })
          : undefined),
        configurable: true,
        writable: true,
      });
    } catch { /* read-only globals stay as they are */ }
  }
}
g.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} };
g.IntersectionObserver ??= class { observe () {} unobserve () {} disconnect () {} };
