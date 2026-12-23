import { OverlayScrollbars, ClickScrollPlugin } from 'overlayscrollbars';
import {
  createSelfViewportScrollbar, createTextareaScrollbar, hasScrollbarStylesheet, registerScrollPercentProperty,
} from './scrollbar_self_viewport.js';
import { SCROLLBAR_ADAPTER_KEY } from './scrollbar_adapter_key.js';

const VALID_SHOW_SCROLLBAR = new Set(['always', 'enter', 'scroll', 'move']);
const VALID_VIEWPORT = new Set(['child', 'self']);

// `child` (the default): the element's first child scrolls, as always. `self`: the element itself scrolls, with no
// wrapper; the bars become its last children.
function resolveViewport (value) {
  const viewport = value?.viewport ?? 'child';
  if (VALID_VIEWPORT.has(viewport)) return viewport;
  console.info(`[v-dt-scrollbar] Unknown viewport value "${viewport}". Valid values: ${[...VALID_VIEWPORT].join(', ')}. Falling back to "child".`);
  return 'child';
}

function resolveShowScrollbar (value, arg) {
  const mode = value?.showScrollbar ?? arg ?? 'enter';
  if (!VALID_SHOW_SCROLLBAR.has(mode)) {
    console.info(`[v-dt-scrollbar] Unknown showScrollbar value "${mode}". Valid values: ${[...VALID_SHOW_SCROLLBAR].join(', ')}. Falling back to "enter".`);
    return 'leave'; // 'enter' resolved
  }
  // 'always' → OS 'never' (always visible); 'enter' → OS 'leave' (show on enter, hide on leave)
  if (mode === 'always') return 'never';
  if (mode === 'enter') return 'leave';
  return mode;
}

const OFFSET_SIDES = ['block-start', 'block-end', 'inline-start', 'inline-end'];

function toCssLength (val) {
  return typeof val === 'number' ? `${val}px` : val;
}

function setProp (el, prop, val) {
  val != null ? el.style.setProperty(prop, toCssLength(val)) : el.style.removeProperty(prop);
}

function applyOffset (el, offset) {
  if (!offset) {
    for (const s of OFFSET_SIDES) el.style.removeProperty(`--dt-scrollbar-offset-${s}`);
    return;
  }
  setProp(el, '--dt-scrollbar-offset-block-start', offset.blockStart ?? offset.block);
  setProp(el, '--dt-scrollbar-offset-block-end', offset.blockEnd ?? offset.block);
  setProp(el, '--dt-scrollbar-offset-inline-start', offset.inlineStart ?? offset.inline);
  setProp(el, '--dt-scrollbar-offset-inline-end', offset.inlineEnd ?? offset.inline);
}

function applyScrollbarClasses (os, value, prev) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  if (prev?.blockClasses) scrollbarVertical.scrollbar.classList.remove(...prev.blockClasses.split(' ').filter(Boolean));
  if (prev?.inlineClasses) scrollbarHorizontal.scrollbar.classList.remove(...prev.inlineClasses.split(' ').filter(Boolean));
  if (value?.blockClasses) scrollbarVertical.scrollbar.classList.add(...value.blockClasses.split(' ').filter(Boolean));
  if (value?.inlineClasses) scrollbarHorizontal.scrollbar.classList.add(...value.inlineClasses.split(' ').filter(Boolean));
}

export const DtScrollbarDirective = {
  name: 'dt-scrollbar-directive',
  install (app) {
    OverlayScrollbars.plugin(ClickScrollPlugin);
    const instances = new WeakMap();
    const selfViewports = new WeakMap();
    let stylesheetNoted = false;
    // DtPopover's `scrollbar` prop and DtInput's textarea create the scrollbar through this, so components never
    // import OverlayScrollbars.
    app.provide(SCROLLBAR_ADAPTER_KEY, {
      create: createSelfViewportScrollbar,
      createTextarea: createTextareaScrollbar,
      hasStylesheet: hasScrollbarStylesheet,
    });
    app.directive('dt-scrollbar', {
      mounted (el, binding) {
        const autoHide = resolveShowScrollbar(binding.value, binding.arg);
        const noDelay = autoHide === 'never' || autoHide === 'leave'; // OS values, already resolved

        if (resolveViewport(binding.value) === 'self') {
          // Unsupported browsers (no scroll-driven animations) keep the native scrollbar, without a note.
          if (typeof ScrollTimeline === 'undefined') return;
          // Creating it moves the element's children; without the stylesheet the bars would be static blocks.
          if (!hasScrollbarStylesheet(el)) {
            if (!stylesheetNoted) console.info('[v-dt-scrollbar] viewport "self" needs the overlayscrollbars/overlayscrollbars.css stylesheet. Keeping the native scrollbar.');
            stylesheetNoted = true;
            return;
          }
          const scrollbar = createSelfViewportScrollbar(el, { autoHide });
          if (!scrollbar) return;
          el.setAttribute('data-overlayscrollbars-initialize', true);
          el.classList.add('d-scrollbar');
          applyOffset(el, binding.value?.offset);
          applyScrollbarClasses(scrollbar.instance, binding.value);
          selfViewports.set(el, scrollbar);
          instances.set(el, scrollbar.instance);
          return;
        }

        // @property inside a shadow DOM stylesheet doesn't register globally.
        // Without global registration Chrome's WAAPI can't interpolate
        // --os-scroll-percent as a number and the scrollbar thumb never moves.
        registerScrollPercentProperty();

        const os = OverlayScrollbars({
          target: el,
          elements: {
            viewport: el.children[0],
          },
        }, {
          scrollbars: {
            autoHide,
            clickScroll: true,
            autoHideDelay: noDelay ? 0 : 1300,
          },
        });
        el.setAttribute('data-overlayscrollbars-initialize', true);
        el.classList.add('d-scrollbar');
        applyOffset(el, binding.value?.offset);
        applyScrollbarClasses(os, binding.value);
        instances.set(el, os);
      },
      updated (el, binding) {
        const os = instances.get(el);
        if (!os) return;
        const autoHide = resolveShowScrollbar(binding.value, binding.arg);
        const noDelay = autoHide === 'never' || autoHide === 'leave'; // OS values, already resolved
        os.options({
          scrollbars: {
            autoHide,
            autoHideDelay: noDelay ? 0 : 1300,
          },
        });
        applyOffset(el, binding.value?.offset);
        applyScrollbarClasses(os, binding.value, binding.oldValue);
      },
      unmounted (el) {
        const selfViewport = selfViewports.get(el);
        if (selfViewport) selfViewport.destroy();
        else instances.get(el)?.destroy();
        instances.delete(el);
        selfViewports.delete(el);
      },
    });
  },
};

export default DtScrollbarDirective;
