// The Dialtone scrollbar on DtInput's textarea, a progressive enhancement: it needs app.use(DtScrollbarDirective),
// whose install provides the adapter bound here, and the overlayscrollbars/overlayscrollbars.css stylesheet.
// Without either, the textarea keeps the browser's scrollbar and nothing is logged. This module never imports
// OverlayScrollbars, so apps that don't install the directive don't bundle it.
//
// It's created the first time the text overflows, then kept. A field that never scrolls gets no scrollbar and stays
// exactly native: hiding the browser's scrollbar would make it narrower where its parent sizes to its content.

const scrollbars = new WeakMap();

function overflows (el) {
  return el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
}

// The app can turn a textarea's scrolling off, which the scrollbar would turn back on.
function canScroll (el) {
  return !['hidden', 'clip'].includes(getComputedStyle(el).overflowY);
}

function createOnOverflow (textarea, slot, adapter) {
  let scrollbar = null;
  let frame = 0;

  const check = () => {
    // Keeps watching until all three hold: the stylesheet can load late.
    if (!overflows(textarea) || !canScroll(textarea) || !adapter.hasStylesheet(textarea)) return;
    stopWatching();
    scrollbar = adapter.createTextarea(textarea, slot);
  };
  // A frame later: creating it inside the callback starts another observer on the same element, which the browser
  // reports as a ResizeObserver loop error.
  const resize = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    })
    : null;
  const stopWatching = () => {
    cancelAnimationFrame(frame);
    resize?.disconnect();
    textarea.removeEventListener('input', check);
  };

  resize?.observe(textarea);
  textarea.addEventListener('input', check);
  return {
    update: () => (scrollbar ? scrollbar.update() : check()),
    destroy: () => {
      stopWatching();
      scrollbar?.destroy();
    },
  };
}

// A local directive on the element around the textarea, so the scrollbar comes and goes with it when `type` changes.
export const textareaScrollbar = {
  mounted (el, { value: adapter }) {
    // An app can install the directive from an older copy of Dialtone, whose adapter has no textarea scrollbar.
    if (!adapter?.createTextarea) return;
    const textarea = el.firstElementChild;
    scrollbars.set(textarea, createOnOverflow(textarea, el, adapter));
  },
  unmounted (el) {
    scrollbars.get(el.firstElementChild)?.destroy();
  },
};

/**
 * Tells the scrollbar that the textarea's value was set from code, which fires no event.
 * @param {HTMLElement} textarea
 */
export function updateTextareaScrollbar (textarea) {
  scrollbars.get(textarea)?.update();
}
