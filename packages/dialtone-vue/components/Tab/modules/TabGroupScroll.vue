<template>
  <div
    ref="rootEl"
    :class="[
      'd-tablist__scroll',
      hostClass,
      showArrows && ['d-tablist__scroll--arrows', sizeClass],
      {
        'd-tablist__scroll--overlay': overlay && !showArrows,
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
    <!-- Beside the scrollbar's host, so nothing of them sits inside role="tablist" or scrolls with it. CSS shows each
         one while the row can scroll its way. Rendered in the browser only: a server-rendered label would keep the
         server's language. -->
    <template v-if="showArrows && mounted">
      <div
        v-for="arrow in arrows"
        :key="arrow.edge"
        :class="['d-tablist__scroll-arrow', `d-tablist__scroll-arrow--${arrow.edge}`]"
        :data-qa="`dt-tab-group-scroll-arrow-${arrow.edge}`"
        @wheel="onArrowWheel"
        @pointerdown="holdSpot"
        @pointerleave="releaseSpot"
      >
        <!-- Not a Tab stop: the arrow keys already reach every tab. A mouse press never moves focus here. Muted, as
             unselected tabs are, in an inverted group too. -->
        <dt-button
          :size="buttonSize"
          kind="muted"
          importance="clear"
          tabindex="-1"
          :aria-label="arrow.label"
          @mousedown.prevent
          @click="page(arrow.direction)"
        >
          <template #startIcon="{ iconSize }">
            <component
              :is="arrow.icon"
              :size="iconSize"
            />
          </template>
        </dt-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import {
  DtIconChevronDown, DtIconChevronLeft, DtIconChevronRight, DtIconChevronUp,
} from '@dialpad/dialtone-icons/vue';
import { DtButton } from '../../Button';
import { TAB_LIST_SIZE_MODIFIERS } from '../TabsConstants';
import { DialtoneLocalization } from '@/localization';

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

  // Previous and next buttons over the row's ends, instead of a scrollbar. They take the group's size.
  showArrows: {
    type: Boolean,
    default: false,
  },

  size: {
    type: [String, Number],
    default: 300,
  },
});

// The tablist's size modifier, on the scroll host; 300, the default, has none.
const sizeClass = computed(() => TAB_LIST_SIZE_MODIFIERS[props.size]?.replace('d-tablist--', 'd-tablist__scroll--'));
// "default" is the tabs' legacy name for 300; DtButton has no such size.
const buttonSize = computed(() => (props.size === 'default' ? 300 : props.size));

// The scroll padding adds this peek (--dt-spacing-100 in tabs.less) to the arrow and the fade; a tab in it is whole.
const PEEK = 8;

const i18n = new DialtoneLocalization();
const arrows = computed(() => {
  const vertical = props.orientation === 'vertical';
  return [
    {
      edge: 'start',
      direction: -1,
      icon: vertical ? DtIconChevronUp : DtIconChevronLeft,
      label: i18n.$t('DIALTONE_TABS_SCROLL_PREVIOUS'),
    },
    {
      edge: 'end',
      direction: 1,
      icon: vertical ? DtIconChevronDown : DtIconChevronRight,
      label: i18n.$t('DIALTONE_TABS_SCROLL_NEXT'),
    },
  ];
});

const rootEl = ref(null);
const hostEl = ref(null);
const viewportEl = ref(null);
const mounted = ref(false);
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

/** Scroll the viewport, never the page: `reveal` clears the edge fades with it, and an arrow click pages with it. */
function scrollViewportBy (delta, behavior = 'instant') {
  if (Math.abs(delta) < 0.5) return;
  viewportEl.value?.scrollBy?.(isVertical.value ? { top: delta, behavior } : { left: delta, behavior });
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
  // The selected tab is the group's to show again, even when the row is too narrow for updateState to measure it.
  if (props.showArrows && tabEl && tabEl === props.selectedTab()) selectedWasInView = true;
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
  // Chromium's smooth scroll can stop a pixel short of a column's end, which would leave an arrow with nowhere to go.
  fade.end = props.showArrows ? max - position > 1 : max - position >= 1;

  const selected = props.selectedTab();
  // With arrows, a row too narrow to hold the tab hasn't had it scrolled away, so what was true before stands.
  if (selected && (!props.showArrows || fits(selected))) selectedWasInView = inView(selected);
  if (placed?.isConnected) placedWasInView = inView(placed);
  recordFocus();
  lastSize = rowSize();
}

/** Whether the viewport is big enough to hold the whole tab, within a pixel. */
function fits (el) {
  const view = viewportEl.value.getBoundingClientRect();
  const tab = el.getBoundingClientRect();
  return isVertical.value
    ? tab.bottom - tab.top <= view.bottom - view.top + 1
    : tab.right - tab.left <= view.right - view.left + 1;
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
  if (!own && !readerScrolled && layoutMoved && placedWasInView && placed?.isConnected) return reveal(placed);
  // In a row too narrow for the selected tab, any scroll by the reader takes it from there, even one that leaves part
  // of it in sight.
  const selected = !own && readerScrolled && !layoutMoved && props.showArrows && props.selectedTab();
  if (selected && !fits(selected)) selectedWasInView = false;
  updateState();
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
  if (scrollbarStarted || !overlay.value || props.showArrows || event.pointerType === 'touch') return;
  try {
    scrollbarDirective.mounted(hostEl.value, scrollbarBinding);
    scrollbarStarted = true;
  } catch (error) {
    overlay.value = false;
    console.error('DtTabGroup: the scrollbar directive failed to start; the row keeps its native scrollbar.', error);
  }
}

function stopScrollbar () {
  if (!scrollbarStarted) return;
  scrollbarDirective.unmounted?.(hostEl.value, scrollbarBinding);
  scrollbarStarted = false;
}

// A quick second click would land on the tab under an arrow the first one hid, so a press holds the spot (see
// tabs.less) until a mouse pointer leaves, or HOLD_MS after the arrow hides. Touch and pen send pointerleave before the
// click, so only the timer releases theirs.
const HOLD_MS = 500;
const holdTimers = {};

function holdSpot (event) {
  event.currentTarget.setAttribute('data-held', '');
}

function releaseSpot (event) {
  if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
  event.currentTarget.removeAttribute('data-held');
}

// The selected tab, or with none selected the tablist's Tab stop.
function focusATab () {
  const viewport = viewportEl.value;
  const tab = props.selectedTab()
    ?? viewport.querySelector(`${props.tabSelector}[tabindex="0"]`)
    ?? viewport.querySelector(props.tabSelector);
  tab?.focus({ preventScroll: true });
}

// An arrow hides by visibility, which would drop a screen reader's or script's focus to the page. Runs before the DOM
// updates, while the arrow still has it. The same change starts or cancels the hold's timer.
watch([() => fade.start, () => fade.end], () => {
  if (!props.showArrows) return;
  for (const edge of ['start', 'end']) {
    const arrow = rootEl.value?.querySelector(`.d-tablist__scroll-arrow--${edge}`);
    if (!arrow) continue;
    if (fade[edge]) {
      clearTimeout(holdTimers[edge]);
      holdTimers[edge] = undefined;
      continue;
    }
    if (arrow.contains(arrow.getRootNode().activeElement)) focusATab();
    holdTimers[edge] ??= setTimeout(() => {
      arrow.removeAttribute('data-held');
      holdTimers[edge] = undefined;
    }, HOLD_MS);
  }
});

/**
 * One click brings the first tab hidden on that side to the other side of the clear area (the box inside the scroll
 * padding, so clear of both arrows and fades). A tab wider than that area is brought to the far edge first, and moves
 * a page per click after that.
 */
function page (direction) {
  const viewport = viewportEl.value;
  if (!viewport) return;
  const style = getComputedStyle(viewport);
  const vertical = isVertical.value;
  const rtl = !vertical && style.direction === 'rtl';
  const inset = parseFloat(vertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart) || 0;
  // Coordinates that grow from the row's start toward its end, in either direction of text.
  const span = el => {
    const rect = el.getBoundingClientRect();
    if (vertical) return [rect.top, rect.bottom];
    return rtl ? [-rect.right, -rect.left] : [rect.left, rect.right];
  };
  const [viewStart, viewEnd] = span(viewport);
  const clearStart = viewStart + inset;
  const clearEnd = viewEnd - inset;
  // A hidden tab has no box, so it isn't a target.
  const tabs = [...viewport.querySelectorAll('.d-tablist__item')].map(span).filter(([start, end]) => end > start);

  let delta = 0;
  if (direction === 1) {
    const next = tabs.find(([, end]) => end > clearEnd + PEEK + 1);
    if (next) delta = next[0] - clearStart;
  } else {
    const previous = tabs.reverse().find(([start]) => start < clearStart - PEEK - 1);
    if (previous) delta = previous[1] - clearEnd;
  }
  if (delta * direction < 1) delta = direction * Math.max(clearEnd - clearStart, (viewEnd - viewStart) / 2);

  // The reader's scroll, even from a click that sent no pointerdown (a screen reader's, voice control's).
  readerScrolled = true;
  const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  scrollViewportBy(rtl ? -delta : delta, behavior);
}

// The arrows sit over the viewport without being inside it, so pass their wheel on: along the row or column only.
// A row keeps a sideways wheel to itself, as its overscroll does; a column lets the page take over at its ends.
function onArrowWheel (event) {
  if (event.ctrlKey) return;
  const vertical = isVertical.value;
  const delta = vertical ? event.deltaY : event.deltaX || (event.shiftKey ? event.deltaY : 0);
  // A mostly vertical swipe over a row is the page's, whatever it drifts sideways.
  if (!vertical && !event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) return;
  if (!delta || (vertical && !(delta < 0 ? fade.start : fade.end))) return;
  event.preventDefault();
  viewportEl.value?.scrollBy?.({ [vertical ? 'top' : 'left']: delta, behavior: 'instant' });
}

// Turned off while one has focus: move it to a tab before the arrows leave the DOM.
watch(() => props.showArrows, shown => {
  if (shown) return;
  const active = rootEl.value?.getRootNode().activeElement;
  if (rootEl.value?.contains(active) && active.closest('.d-tablist__scroll-arrow')) focusATab();
});

// Turned on after mount: the overlay scrollbar goes, and the wider scroll padding applies to a tab that was in view.
watch(() => props.showArrows, shown => {
  if (!shown) return;
  stopScrollbar();
  onResize();
}, { flush: 'post' });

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
  mounted.value = true;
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
  Object.values(holdTimers).forEach(clearTimeout);
  stopListeningOnRoot();
  stopScrollbar();
});

// A selection or a focus move made while an arrow's smooth scroll is running ends that scroll where it is, so it can't
// carry the revealed tab back out of view.
function stopPagingAndReveal (tabEl) {
  const viewport = viewportEl.value;
  if (props.showArrows && viewport) {
    const { scrollLeft: left, scrollTop: top } = viewport;
    // Firefox lets the smooth scroll run on after a scroll to where it already is, so step a pixel off and back.
    viewport.scrollTo?.({ left: left - (Math.sign(left) || -1), top: top - (Math.sign(top) || -1), behavior: 'instant' });
    viewport.scrollTo?.({ left, top, behavior: 'instant' });
  }
  reveal(tabEl);
}

defineExpose({ reveal: stopPagingAndReveal });
</script>
