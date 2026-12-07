<template>
  <div
    ref="headEl"
    :class="[
      'd-tablist__head',
      {
        'd-tablist__head--vertical': isVertical,
        'd-tablist__head--pending': pending,
        'd-tablist__head--collapsed': layout.collapsed,
      },
    ]"
    data-qa="dt-tab-group-menu"
  >
    <!-- The tablist. Its block size is locked to the tallest tab, so hiding a tall tab can't change it. -->
    <slot
      :collapsed="layout.collapsed"
      :lock-style="lockStyle"
    />
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      ref="moreEl"
      :class="['d-tablist__head-more', { 'd-tablist__head-more--hidden': !layout.overflow }, overflowClass]"
      data-qa="dt-tab-group-more"
      @keydown.capture="onRowKeydownCapture"
      @auxclick="onRowAuxclick"
      @focusout="onMoreFocusout"
    >
      <dt-dropdown
        :id="menuId"
        ref="dropdownRef"
        :open="open"
        :modal="false"
        :append-to="moreEl || 'parent'"
        :placement="placement"
        :fallback-placements="fallbackPlacements"
        :max-height="menuProps.maxHeight ?? DEFAULT_MAX_HEIGHT"
        :max-width="menuProps.maxWidth ?? DEFAULT_MAX_WIDTH"
        :padding="menuProps.padding"
        :transition="menuProps.transition"
        :list-class="['d-tablist__menu', menuProps.listClass]"
        forward-anchor-arrow-keys
        sticky="reference"
        @update:open="onUpdateOpen"
        @opened="onOpened"
        @keydown="onMenuKeydown"
      >
        <template #anchor>
          <!-- @slot see DtTabGroup's #overflow -->
          <slot
            name="overflow"
            :count="trigger.count"
            :open="open"
            :hidden-tabs="hiddenTabs"
          />
        </template>
        <template #list>
          <dt-tab-overflow-menu-row
            v-for="tab in menuTabs"
            :key="tab.id"
            :tab="tab"
            :role="layout.collapsed ? 'menuitemradio' : 'menuitem'"
            :checked="tab.panelId === selectedPanelId"
            :item-slot="$slots.item"
            :item-class="itemClass"
            @select="event => onRowClick(tab, event)"
          />
        </template>
      </dt-dropdown>
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, reactive, ref, useId, warn, watch } from 'vue';
import { DtDropdown } from '../../Dropdown';
import { DialtoneLocalization } from '@/localization';
import { layoutTabs } from './TabOverflowLayout';
import DtTabOverflowMenuRow, { rowId, tabRecord } from './TabOverflowMenuRow';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. It measures the tabs and More, decides which tabs
// show (TabOverflowLayout), and owns the More menu. The group keeps selection, focus and events.
defineOptions({ name: 'DtTabGroupMenu' });

const props = defineProps({
  // 'horizontal' or 'vertical'
  orientation: { type: String, default: 'horizontal' },
  // The registered DtTab instances inside the tablist, in written order.
  getTabs: { type: Function, required: true },
  // The selected tab's panel id.
  selectedPanelId: { type: String, default: '' },
  spread: { type: String, default: 'none' },
  size: { type: [String, Number], default: 300 },
  disabled: { type: Boolean, default: false },
  // The group's label, for the collapsed trigger's name.
  groupLabel: { type: String, default: '' },
  // The allowlisted overflowMenuProps.
  menuProps: { type: Object, default: () => ({}) },
  itemClass: { type: [String, Array, Object], default: '' },
  overflowClass: { type: [String, Array, Object], default: '' },
  // Picks a tab from the menu: runs before-change and the selection. Returns false when before-change canceled it.
  pick: { type: Function, required: true },
  // Focuses a tab without scrolling the page.
  focusTab: { type: Function, required: true },
});

const emit = defineEmits(['layout']);

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
const DEFAULT_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
const DEFAULT_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';
// Read from the tokens at mount, with these fallbacks where styles aren't loaded (tests, server render).
const FALLBACK_BAND = 16;
const FALLBACK_FLOOR = 64;

const i18n = new DialtoneLocalization();
const headEl = ref(null);
const moreEl = ref(null);
const dropdownRef = ref(null);
// The same on the server and the client, so hydration matches.
const menuId = `dt-tab-overflow-menu${useId()}`;
const open = ref(false);
const pending = ref(true);
const rowLock = ref(0);
const isRtl = ref(false);
const layout = reactive({ visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0 });
const isVertical = computed(() => props.orientation === 'vertical');

// What DtTabOverflow reads.
const trigger = reactive({
  count: 0,
  open: false,
  size: props.size,
  disabled: props.disabled,
  controls: menuId,
  collapsedName: '',
  pending: true,
  toggle: () => { if (!props.disabled) open.value = !open.value; },
});
provide('tabOverflowTrigger', trigger);

// Non-reactive measurement caches.
const sizes = new Map();
const blockSizes = new Map();
const observedEls = new Map();
let resizeObserver = null;
let available = 0;
let reserve = 0;
let gap = 0;
let band = FALLBACK_BAND;
let floor = FALLBACK_FLOOR;
let memo = null;
let openedWithUp = false;
let heldKey = null;

const tabsById = () => new Map(props.getTabs().map(tab => [tab.id, tab]));
const menuTabs = computed(() => {
  const byId = tabsById();
  return layout.menu.map(id => byId.get(id)).filter(Boolean);
});
const hiddenTabs = computed(() => menuTabs.value.map(tabRecord));
const lockStyle = computed(() => (rowLock.value && !isVertical.value
  ? { minBlockSize: `calc(${rowLock.value}px + var(--tablist-padding-bottom))` }
  : undefined));

const placement = computed(() => {
  if (isVertical.value) return isRtl.value ? 'left-end' : 'right-end';
  return isRtl.value ? 'bottom-start' : 'bottom-end';
});
const fallbackPlacements = computed(() => {
  if (props.menuProps.fallbackPlacements) return props.menuProps.fallbackPlacements;
  if (isVertical.value) return isRtl.value ? ['left-start', 'top'] : ['right-start', 'top'];
  return isRtl.value ? ['top-start'] : ['top-end'];
});

// ------------------------------------------------------------------ measuring

const axisSize = box => (isVertical.value ? box.blockSize : box.inlineSize);

function readTokens () {
  const style = headEl.value && getComputedStyle(headEl.value);
  band = parseFloat(style?.getPropertyValue('--tablist-overflow-band')) || FALLBACK_BAND;
  floor = parseFloat(style?.getPropertyValue('--tablist-overflow-floor')) || FALLBACK_FLOOR;
}

function observeTabs () {
  if (!resizeObserver) return;
  const tabs = props.getTabs();
  const current = new Set();
  for (const tab of tabs) {
    const el = tab.$el;
    if (el?.nodeType !== Node.ELEMENT_NODE) continue;
    current.add(el);
    if (!observedEls.has(el)) {
      observedEls.set(el, tab.id);
      resizeObserver.observe(el, { box: 'border-box' });
    }
  }
  for (const [el, id] of observedEls) {
    if (!current.has(el)) {
      resizeObserver.unobserve(el);
      observedEls.delete(el);
      if (![...observedEls.values()].includes(id)) {
        sizes.delete(id);
        blockSizes.delete(id);
      }
    }
  }
}

// A grown tab's box isn't its natural size: with spread, read the size from the tab's own content.
function naturalSize (el) {
  const style = getComputedStyle(el);
  const range = document.createRange();
  const kids = [...el.children].filter(kid => getComputedStyle(kid).display !== 'none');
  const content = kids.reduce((sum, kid) => {
    range.selectNodeContents(kid);
    const kidStyle = getComputedStyle(kid);
    return sum + range.getBoundingClientRect().width +
      parseFloat(kidStyle.paddingInlineStart) + parseFloat(kidStyle.paddingInlineEnd);
  }, 0);
  return content + (parseFloat(style.columnGap) || 0) * Math.max(0, kids.length - 1) +
    parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd) +
    parseFloat(style.borderInlineStartWidth) + parseFloat(style.borderInlineEndWidth);
}

function onResize (entries) {
  for (const entry of entries) {
    const box = entry.borderBoxSize?.[0];
    if (entry.target === headEl.value) {
      const content = entry.contentBoxSize?.[0];
      available = content ? axisSize(content) : (isVertical.value ? entry.contentRect.height : entry.contentRect.width);
      continue;
    }
    if (!box) continue;
    if (entry.target === moreEl.value) {
      // The reserve only grows: measured hidden at the total count, then live.
      const size = axisSize(box);
      if (size > reserve) {
        if (reserve && layout.overflow) {
          warn('DtTabGroup: the More trigger grew past its reserved size; give its content a fixed size.');
        }
        reserve = size;
      }
      continue;
    }
    const id = observedEls.get(entry.target);
    if (!id || axisSize(box) === 0) continue; // a group mounted while hidden keeps its last real sizes
    if (layout.truncate && id === selectedTabId()) continue; // a shortened tab isn't its natural size
    const natural = props.spread !== 'none' && !isVertical.value ? naturalSize(entry.target) : axisSize(box);
    sizes.set(id, natural);
    blockSizes.set(id, box.blockSize);
  }
  if (headEl.value && props.getTabs().length) {
    const tablist = headEl.value.firstElementChild;
    gap = tablist ? parseFloat(getComputedStyle(tablist)[isVertical.value ? 'rowGap' : 'columnGap']) || 0 : 0;
  }
  const tallest = Math.max(0, ...blockSizes.values());
  if (tallest !== rowLock.value) rowLock.value = tallest;
  apply();
}

// ------------------------------------------------------------------ the layout

function selectedTabId () {
  return props.getTabs().find(tab => tab.panelId === props.selectedPanelId)?.id ?? null;
}

/** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
function apply () {
  const tabs = props.getTabs();
  const order = tabs.map(tab => tab.id);
  if (!(available > 0) || order.some(id => !sizes.has(id))) return;

  const selected = selectedTabId();
  const result = layoutTabs({
    order,
    sizes,
    available,
    gap,
    reserve,
    band,
    floor,
    selected,
    spread: isVertical.value ? 'none' : props.spread,
    canTruncate: !isVertical.value,
    previous: memo,
    context: [selected, order.join(), props.spread, props.orientation, reserve].join('|'),
  });
  memo = result.memo;

  const focus = whereFocusIs(tabs);
  const next = {
    visible: result.visible,
    menu: result.menu,
    overflow: result.overflow,
    pinned: result.pinned,
    collapsed: result.collapsed,
    truncate: result.truncate,
  };
  const changed = JSON.stringify(next) !== JSON.stringify({ ...layout });
  if (changed) Object.assign(layout, next);
  pending.value = false;
  syncTrigger(tabs, selected);
  if (changed) emit('layout', { visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
  if (focus.tab || focus.row || focus.trigger || (open.value && !result.overflow)) {
    nextTick(() => followFocus(focus, result, tabs));
  }
}

// Changes the observer doesn't see: the selection, the tab set or order, spread, orientation.
function refresh () {
  observeTabs();
  apply();
}

function syncTrigger (tabs, selected) {
  trigger.count = layout.overflow ? layout.menu.length : tabs.length;
  trigger.pending = pending.value;
  trigger.open = open.value;
  if (layout.collapsed) {
    const selectedTab = tabs.find(tab => tab.id === selected);
    const text = selectedTab
      ? (selectedTab.label || selectedTab.$el?.textContent?.trim() || '')
      : i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_TEXT');
    // Fluent wraps each placeholder in bidi isolation marks; the name is one plain run.
    trigger.collapsedName = i18n.$t('DIALTONE_TAB_OVERFLOW_COLLAPSED_NAME', {
      text, groupLabel: props.groupLabel, count: tabs.length,
    }).replace(/[\u2068\u2069]/g, '');
  } else {
    trigger.collapsedName = '';
  }
}

// ------------------------------------------------------------------ focus follows the item

const triggerButton = () => moreEl.value?.querySelector('[data-qa="dt-tab-overflow"]');
const isRow = el => el?.getAttribute?.('data-qa') === 'dt-tab-overflow-item';

function whereFocusIs (tabs) {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  if (!active || !headEl.value?.contains(active)) return {};
  if (isRow(active)) return { row: active.dataset.tabId, rowIndex: layout.menu.indexOf(active.dataset.tabId) };
  if (moreEl.value?.contains(active)) return { trigger: true };
  return { tab: tabs.find(tab => tab.$el === active)?.id };
}

function focusTrigger () {
  triggerButton()?.focus({ preventScroll: true });
}

function focusRow (id) {
  const row = document.getElementById(rowId(id));
  row?.focus({ preventScroll: true });
  row?.scrollIntoView?.({ block: 'nearest' });
}

function followFocus (focus, result, tabs) {
  const visible = new Set(result.visible);
  const byId = new Map(tabs.map(tab => [tab.id, tab]));
  if (open.value && !result.overflow) open.value = false;

  if (focus.row) {
    if (visible.has(focus.row)) {
      // The row's tab came back to the row: focus moves to it.
      open.value = false;
      props.focusTab(byId.get(focus.row));
    } else if (result.menu.includes(focus.row)) {
      focusRow(focus.row);
    } else if (result.menu.length) {
      // The row's tab is gone: the next row, else the previous one.
      focusRow(result.menu[Math.min(focus.rowIndex, result.menu.length - 1)]);
    } else {
      focusTrigger();
    }
    return;
  }
  if (focus.tab && !visible.has(focus.tab) && result.overflow) {
    focusTrigger();
    return;
  }
  if (focus.trigger && !result.overflow) {
    const selected = selectedTabId();
    props.focusTab(byId.get(visible.has(selected) ? selected : result.visible[0]));
  }
}

// ------------------------------------------------------------------ the menu

watch(open, value => {
  trigger.open = value;
  if (value && headEl.value) isRtl.value = getComputedStyle(headEl.value).direction === 'rtl';
});
watch(() => props.disabled, value => {
  trigger.disabled = value;
  if (value) open.value = false;
}, { immediate: true });
watch(() => props.size, value => { trigger.size = value; }, { immediate: true });

function onUpdateOpen (value) {
  open.value = value;
}

function onOpened (isOpen) {
  if (isOpen && openedWithUp) {
    // Up opens on the last row (APG menu button), after DtDropdown has highlighted the first.
    nextTick(() => dropdownRef.value?.onEndKey());
  }
  openedWithUp = false;
  if (!isOpen && headEl.value?.querySelector('[role="menu"]')?.contains(document.activeElement)) focusTrigger();
}

function onMenuKeydown (event) {
  const inMenu = event.target.closest?.('[role="menu"]');
  if (!open.value && !inMenu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    openedWithUp = event.key === 'ArrowUp';
    open.value = true;
    return;
  }
  if (!open.value) return;
  if (event.key === 'Escape') {
    focusTrigger();
    open.value = false;
  } else if (event.key === 'Tab') {
    // Non-modal: focus moves on by itself.
    open.value = false;
  }
}

function onMoreFocusout (event) {
  if (open.value && event.relatedTarget && !moreEl.value?.contains(event.relatedTarget)) open.value = false;
}

onUpdated(() => {
  // The tabs slot renders here, so a keyed reorder or a new tab set updates this component, not the group.
  refresh();

  // Rows can change while the menu is open: keep the highlight on the same row, by id.
  const dropdown = dropdownRef.value;
  if (!open.value || !dropdown?.highlightId) return;
  if (dropdown._getItemIndex(dropdown.highlightId) !== dropdown.highlightIndex) {
    dropdown.setHighlightId(dropdown.highlightId);
  }
});

// ------------------------------------------------------------------ picking a row

const isLinkRow = row => row?.tagName === 'A' && row.hasAttribute('href');
const hasModifier = event => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

// After a keyboard pick, focus leaves the menu with the key still down: its repeats would act again on the tab or
// More. They're swallowed until the key is released.
function swallowRepeats (key) {
  releaseHeldKey();
  const onKeydown = event => {
    if (event.key === key && event.repeat) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  const release = event => { if (!event || event.type === 'blur' || event.key === key) releaseHeldKey(); };
  heldKey = { onKeydown, release };
  document.addEventListener('keydown', onKeydown, true);
  document.addEventListener('keyup', release, true);
  window.addEventListener('blur', release);
}

function releaseHeldKey () {
  if (!heldKey) return;
  document.removeEventListener('keydown', heldKey.onKeydown, true);
  document.removeEventListener('keyup', heldKey.release, true);
  window.removeEventListener('blur', heldKey.release);
  heldKey = null;
}

function afterPick (tab, key) {
  open.value = false;
  if (key) swallowRepeats(key);
  nextTick(() => (layout.collapsed ? focusTrigger() : props.focusTab(tab)));
}

// Enter and Space on a row reach the group before DtListItem, so each input has one path. Enter on a link row is the
// browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row (DLT-3997).
function onRowKeydownCapture (event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target;
  if (!open.value || !isRow(row)) return;
  const tab = tabsById().get(row.dataset.tabId);
  const consume = () => { event.preventDefault(); event.stopPropagation(); };
  if (!tab || event.repeat || tab.isDisabled || event.defaultPrevented) return consume();
  if (isLinkRow(row)) {
    if (event.key === ' ') consume();
    return;
  }
  event.stopPropagation();
  if (!props.pick(tab, event)) return;
  event.preventDefault();
  afterPick(tab, event.key);
}

function onRowClick (tab, event) {
  const row = event.currentTarget;
  if (tab.isDisabled) return;
  if (isLinkRow(row) && hasModifier(event)) {
    // The browser opens the link elsewhere; nothing is selected here.
    open.value = false;
    focusTrigger();
    return;
  }
  if (!props.pick(tab, event)) {
    event.preventDefault(); // stops the link, native or router, too
    return;
  }
  // A click with no pointer (detail 0) is the browser's Enter on a link row.
  afterPick(tab, event.detail === 0 ? 'Enter' : null);
}

// A middle click opens a link row elsewhere; nothing is selected here.
function onRowAuxclick (event) {
  const row = event.target.closest?.('[data-qa="dt-tab-overflow-item"]');
  if (event.button !== 1 || !isLinkRow(row)) return;
  open.value = false;
  focusTrigger();
}

// ------------------------------------------------------------------ lifecycle

onMounted(() => {
  readTokens();
  if (typeof ResizeObserver === 'undefined') return;
  resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(headEl.value, { box: 'content-box' });
  resizeObserver.observe(moreEl.value, { box: 'border-box' });
  observeTabs();
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  releaseHeldKey();
});

defineExpose({ refresh, focusTrigger, layout });
</script>
