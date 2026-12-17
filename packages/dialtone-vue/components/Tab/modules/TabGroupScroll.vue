<template>
  <div
    ref="rootEl"
    :class="[
      'd-tablist__scroll',
      hostClass,
      {
        'd-tablist__scroll--overlay': overlay,
        'd-tablist__scroll--vertical': isVertical,
        'd-tablist__scroll--fade-start': fade.start,
        'd-tablist__scroll--fade-end': fade.end,
      },
    ]"
    data-qa="dt-tab-group-scroll"
    @pointerenter="startScrollbar"
  >
    <!-- The scrollbar's host keeps a static class: v-dt-scrollbar adds its own class to it, which a class
         binding here would remove on every update. -->
    <div
      ref="hostEl"
      class="d-tablist__scroll-host"
      data-qa="dt-tab-group-scroll-host"
    >
      <div
        ref="viewportEl"
        class="d-tablist__scroll-viewport"
        data-qa="dt-tab-group-scroll-viewport"
        @scroll.passive="onScroll"
      >
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

// Internal to DtTabGroup: rendered only when `overflow` is `scroll`. The scrollbar's host wraps a viewport, which wraps
// the tablist, so nothing of the scrollbar sits inside role="tablist", and the selection indicator scrolls with the tabs.
defineOptions({ name: 'DtTabGroupScroll' });

const props = defineProps({
  // 'horizontal' or 'vertical'
  orientation: {
    type: String,
    default: 'horizontal',
  },

  // Returns the selected tab's element, or nothing when no tab is selected.
  selectedTab: {
    type: Function,
    required: true,
  },

  // What a tab is, for finding the focused one: a navigation group's tabs are links, with no tab role.
  tabSelector: {
    type: String,
    default: '[role="tab"]',
  },

  // Modifier classes for the host, from the group (inverted, borderless).
  hostClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const rootEl = ref(null);
const hostEl = ref(null);
const viewportEl = ref(null);
const fade = reactive({ start: false, end: false });
const isVertical = computed(() => props.orientation === 'vertical');

// The app's v-dt-scrollbar, if it installed the plugin. Read from the app instead of resolving the directive, which
// would warn in an app without it; without it the viewport keeps a thin native scrollbar.
const scrollbarDirective = getCurrentInstance()?.appContext.directives['dt-scrollbar'];
// Read once at setup: a plugin installed after the group mounts isn't picked up.
const hasScrollbar = typeof scrollbarDirective?.mounted === 'function';
const scrollbarBinding = { value: { showScrollbar: 'move' }, oldValue: null, arg: undefined, modifiers: {} };
// The native scrollbar stays hidden for the overlay one, until the overlay fails to start.
const overlay = ref(hasScrollbar);

let resizeObserver = null;
let selectedWasInView = true;
let scrollbarStarted = false;
// Whether the reader has scrolled the row since the group last placed it. A scroll without them is the page's layout
// moving the row: a container setting up its own scrollbar (DtBox's scrollbar) shrinks it for a moment, which pulls
// the position back to the start.
let readerScrolled = false;
// The tab the group last placed (the selected tab on arrival, the focused tab after a move), whether it was whole in
// view, and the scroll position that left: the group's own scroll isn't the page moving the row.
let placed = null;
let placedWasInView = true;
let ownPosition = null;
// The tab that had focus when the group last looked, and whether it was whole in view: a resize keeps it whole only
// then, so the reader's scroll away from it stays.
let focused = null;
let focusedWasInView = false;
// The viewport's and the tablist's sizes when the group last looked: a scroll that comes with a size change is the
// layout moving the row; one without is deliberate (page code, find in page, a screen reader's cursor) and stays.
// Before the row's first measurement any scroll is layout: a container setting up its own scrollbar (DtBox's) moves
// the row into its wrapper, which resets the position, ahead of the observer's first delivery.
let lastSize = '';
let measured = false;

function rowSize () {
  const viewport = viewportEl.value;
  const tablist = viewport?.firstElementChild;
  return viewport ? `${viewport.clientWidth}x${viewport.clientHeight}|${tablist?.offsetWidth}x${tablist?.offsetHeight}` : '';
}

/** Scroll the viewport, never the page, so the tab sits clear of the edge fades; see `reveal`. */
function scrollViewportBy (delta) {
  if (Math.abs(delta) < 0.5) return;
  viewportEl.value?.scrollBy?.(isVertical.value ? { top: delta, behavior: 'instant' } : { left: delta, behavior: 'instant' });
}

function scrollPosition () {
  const viewport = viewportEl.value;
  return isVertical.value ? viewport.scrollTop : viewport.scrollLeft;
}

/**
 * Bring a tab into view with the smallest scroll that clears the scroll padding (the fade plus a peek).
 * A tab too wide for the padded box is centered, and one wider than the viewport aligns to its start.
 */
function reveal (tabEl) {
  readerScrolled = false;
  if (tabEl) placed = tabEl;
  const viewport = viewportEl.value;
  if (viewport && tabEl) {
    const view = viewport.getBoundingClientRect();
    const tab = tabEl.getBoundingClientRect();
    const style = getComputedStyle(viewport);
    const vertical = isVertical.value;
    const [viewStart, viewEnd, tabStart, tabEnd] = vertical
      ? [view.top, view.bottom, tab.top, tab.bottom]
      : [view.left, view.right, tab.left, tab.right];
    const inset = parseFloat(vertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart) || 0;
    const viewSize = viewEnd - viewStart;
    const tabSize = tabEnd - tabStart;
    const rtl = !vertical && style.direction === 'rtl';

    if (tabSize >= viewSize) {
      scrollViewportBy(rtl ? tabEnd - viewEnd : tabStart - viewStart);
    } else if (tabSize > viewSize - 2 * inset) {
      scrollViewportBy((tabStart + tabEnd) / 2 - (viewStart + viewEnd) / 2);
    } else if (tabStart < viewStart + inset) {
      scrollViewportBy(tabStart - (viewStart + inset));
    } else if (tabEnd > viewEnd - inset) {
      scrollViewportBy(tabEnd - (viewEnd - inset));
    }
    ownPosition = scrollPosition();
  }
  updateState();
}

/** The fades follow the scroll position; also remembers whether the selected tab is fully in view. */
function updateState () {
  const viewport = viewportEl.value;
  if (!viewport) return;
  const vertical = isVertical.value;
  // Right to left, scrollLeft runs from 0 down to negative values.
  const position = Math.abs(scrollPosition());
  const max = vertical
    ? viewport.scrollHeight - viewport.clientHeight
    : viewport.scrollWidth - viewport.clientWidth;
  fade.start = position >= 1;
  fade.end = max - position >= 1;

  const selected = props.selectedTab();
  if (selected) selectedWasInView = inView(selected);
  if (placed?.isConnected) placedWasInView = inView(placed);
  recordFocus();
  lastSize = rowSize();
}

/** Whether a tab is whole in the viewport, within a pixel. */
function inView (el) {
  const view = viewportEl.value.getBoundingClientRect();
  const tab = el.getBoundingClientRect();
  return isVertical.value
    ? tab.top >= view.top - 1 && tab.bottom <= view.bottom + 1
    : tab.left >= view.left - 1 && tab.right <= view.right + 1;
}

// Which tab has focus, and whether it's whole in view: on every look, and when focus arrives without the group
// scrolling (page code, Shift+Tab back, a click on a disabled tab), so the next resize knows to keep it whole.
function recordFocus () {
  focused = viewportEl.value ? focusedTab() : null;
  focusedWasInView = Boolean(focused) && inView(focused);
}

// The tab that has focus, when focus is in the tablist.
function focusedTab () {
  const tablist = viewportEl.value?.firstElementChild;
  const active = tablist?.getRootNode?.().activeElement;
  return active && tablist.contains(active) ? active.closest(props.tabSelector) : null;
}

function onReaderInput () {
  readerScrolled = true;
}

// The group's own scroll, the reader's and any other deliberate scroll are left alone. A scroll that comes with a
// change in the row's size (the page's layout moving it) brings back the tab the group last placed, if it was in view.
function onScroll () {
  const own = ownPosition !== null && Math.abs(scrollPosition() - ownPosition) < 1;
  const layoutMoved = !measured || rowSize() !== lastSize;
  if (!own && !readerScrolled && layoutMoved && placedWasInView && placed?.isConnected) reveal(placed);
  else updateState();
}

// A resize keeps a focused tab that was whole in view whole, so the resize never puts focus under a fade. Otherwise it
// keeps a visible selected tab visible, and leaves one the reader scrolled away alone.
function onResize () {
  const tab = focusedTab();
  if (tab && tab === focused && focusedWasInView) reveal(tab);
  else if (selectedWasInView) reveal(props.selectedTab());
  else updateState();
  measured = true;
}

// The overlay scrollbar starts on the first pointer over the row: it shows itself when it starts on a row that's
// already scrolled, and starting it at mount would show it for every arrival on a tab far down the row. Until then the
// native scrollbar is hidden (d-tablist__scroll--overlay) and the edge fades say the row continues.
function startScrollbar (event) {
  if (scrollbarStarted || !overlay.value || event.pointerType === 'touch') return;
  try {
    scrollbarDirective.mounted(hostEl.value, scrollbarBinding);
    scrollbarStarted = true;
  } catch (error) {
    overlay.value = false;
    console.error('DtTabGroup: the scrollbar directive failed to start; the row keeps its native scrollbar.', error);
  }
}

// The reader's ways of scrolling the row, watched without handling them.
const READER_INPUTS = ['wheel', 'pointerdown', 'touchstart', 'keydown'];

function listenOnRoot () {
  const root = rootEl.value;
  for (const type of READER_INPUTS) root.addEventListener(type, onReaderInput, { passive: true, capture: true });
  // Not a reader input (focus isn't a scroll), and not the whole updateState, which would also take the row's size
  // that a pending layout scroll still compares against.
  root.addEventListener('focusin', recordFocus);
}

onMounted(() => {
  reveal(props.selectedTab());
  listenOnRoot();

  // Without ResizeObserver (as in the menu), nothing reports the first measurement: only a size change is layout.
  if (typeof ResizeObserver === 'undefined') {
    measured = true;
    return;
  }
  resizeObserver = new ResizeObserver(onResize);
  if (viewportEl.value) resizeObserver.observe(viewportEl.value);
  const tablist = viewportEl.value?.firstElementChild;
  if (tablist) resizeObserver.observe(tablist);
});

function stopListeningOnRoot () {
  const root = rootEl.value;
  for (const type of READER_INPUTS) root.removeEventListener(type, onReaderInput, { capture: true });
  root.removeEventListener('focusin', recordFocus);
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  stopListeningOnRoot();
  if (scrollbarStarted) scrollbarDirective.unmounted?.(hostEl.value, scrollbarBinding);
});

defineExpose({ reveal });
</script>
