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
    :style="lockStyle"
    data-qa="dt-tab-group-menu"
  >
    <!-- The tablist. The head's block size is locked to the tallest tab, so hiding a tall tab can't change it. -->
    <slot :collapsed="layout.collapsed" />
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
        :append-to="inBody ? 'body' : (moreEl || 'parent')"
        :content-mode="menuMode"
        :placement="placement"
        :fallback-placements="fallbackPlacements"
        :max-height="menuProps.maxHeight ?? DEFAULT_MAX_HEIGHT"
        :max-width="menuProps.maxWidth ?? DEFAULT_MAX_WIDTH"
        :offset="menuOffset"
        :padding="menuProps.padding"
        :transition="menuProps.transition"
        :list-class="['d-tablist__menu', menuProps.listClass]"
        :scrollbar="scrollbar"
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
            :checked="tabPanelId(tab) === selectedPanelId"
            :item-slot="$slots.item"
            :item-class="itemClass"
            @select="event => onRowClick(tab.id, event)"
          />
        </template>
      </dt-dropdown>
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, inject, markRaw, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, reactive, ref, warn, watch } from 'vue';
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '../../Dropdown';
import { resolveMenuScrollbar } from '../../Dropdown/dropdown_scrollbar_default';
import { DialtoneLocalization } from '@/localization';
import { layoutOverflow } from '@/common/composables/overflowLayout';
import DtTabOverflowMenuRow, {
  plainMessage, readVisibleText, rowId, tabDisabled, tabName, tabPanelId, tabRecord,
} from './TabOverflowMenuRow';
import { getUniqueString } from '@/common/utils';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. It measures the tabs and More, decides which tabs
// show (overflowLayout), and owns the More menu. The group keeps selection, focus and events.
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

const emit = defineEmits(['layout', 'home', 'rove']);

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
const DEFAULT_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
const DEFAULT_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';
// Read from the tokens at mount, with these fallbacks where styles aren't loaded (tests, server render).
const FALLBACK_BAND = 16;
const FALLBACK_FLOOR = 64;
const FALLBACK_MENU_OFFSET = 13;

const i18n = new DialtoneLocalization();
const headEl = ref(null);
const moreEl = ref(null);
const dropdownRef = ref(null);
const menuId = getUniqueString('dt-tab-overflow-menu-');
const open = ref(false);
const pending = ref(true);
const rowLock = ref(0);
const columnLock = ref(0);
const isRtl = ref(false);
const columnMenuOffset = ref(FALLBACK_MENU_OFFSET);
const layout = reactive({
  order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
});
const isVertical = computed(() => props.orientation === 'vertical');

// What DtTabOverflow reads.
const trigger = reactive({
  count: 0,
  open: false,
  size: props.size,
  disabled: props.disabled,
  controls: menuId,
  collapsedName: '',
  // When only More shows, the default trigger shows the selected tab's label.
  collapsedText: '',
  // ...and the selected tab itself, whose start icon the default trigger shows too.
  collapsedTab: null,
  pending: true,
  toggle: () => { if (!props.disabled) open.value = !open.value; },
});
provide('tabOverflowTrigger', trigger);

// Non-reactive measurement caches.
const sizes = new Map();
const blockSizes = new Map();
// Each observed element: the tab it measures, and that tab's root.
const observedEls = new Map();
let mutationObserver = null;
let resizeObserver = null;
let available = 0;
let reserve = 0;
// Set when the size or orientation changes: More's next measurement replaces the reserve instead of growing it.
let reserveStale = false;
let gap = 0;
let band = FALLBACK_BAND;
let floor = FALLBACK_FLOOR;
let memo = null;
// Focus went from the menu to More as a new size or orientation closed it. More can be hidden while the group
// remeasures, which drops focus: the next layout puts it back (on More, or with no overflow on a tab).
let refocusTrigger = false;
let openedWithUp = false;
let heldKey = null;
// Enter was pressed on a link row: the browser's click that follows is a keyboard pick.
let enterOnLinkRow = false;

// The registry isn't reactive: a parent that re-creates the tabs on each render would re-render the group on every
// registration, and loop. A row acting (click, Enter, Space, the focus after a pick) reads its tab here, from the tabs
// mounted now.
const tabsById = () => new Map(props.getTabs().map(tab => [tab.id, tab]));
// Bumped by the group when a tab joins or leaves (registryChanged). Read only by the rows and hiddenTabs, which render
// in DtDropdown's slots: a bump re-renders them, never the tablist, so the tabs aren't re-created by it.
const registryVersion = ref(0);
function registryChanged () {
  registryVersion.value += 1;
}
const menuTabs = computed(() => {
  void registryVersion.value;
  const byId = tabsById();
  return layout.menu.map(id => byId.get(id)).filter(Boolean);
});
// While More is hidden it's measured for its reserve: like the count, the hidden tabs are then every tab, so a trigger
// that shows something about them is measured at its widest.
const hiddenTabs = computed(() => {
  if (layout.overflow) return menuTabs.value.map(tabRecord);
  void registryVersion.value;
  const byId = tabsById();
  const tabs = layout.order.length ? layout.order.map(id => byId.get(id)).filter(Boolean) : props.getTabs();
  return tabs.map(tabRecord);
});
// The row's height lock: the tallest tab measured, so a tall tab moving into More doesn't make the row jump. It's
// measured, not a per-size value: tab heights vary with icons, slot content and zoom.
// A column's width lock, while tabs are in the menu: the column's width when every tab was in it, as without overflow.
// Otherwise hiding a tab narrows the column, which resizes the hidden tabs measured at its width, and the observer
// loops. Exact, not rounded: a fraction of a pixel's change inside the observer's callback is a loop too. With More
// alone the column holds that width, so More's label ends in an ellipsis instead of widening the column.
const lockStyle = computed(() => {
  if (isVertical.value) {
    if (!layout.overflow || !columnLock.value) return undefined;
    const width = `${columnLock.value}px`;
    return layout.collapsed ? { inlineSize: width, minInlineSize: width } : { minInlineSize: width };
  }
  return rowLock.value ? { minBlockSize: `calc(${rowLock.value}px + var(--tablist-padding-bottom))` } : undefined;
});

// The Dialtone scrollbar on the menu: the group's overflowMenuProps.scrollbar, else the app's dropdown switch when
// it's provided as true or false, else on, as for the other components' own menus.
const appScrollbar = inject(DROPDOWN_SCROLLBAR_DEFAULT_KEY, undefined);
const scrollbar = computed(() => resolveMenuScrollbar(props.menuProps.scrollbar, appScrollbar));

const placement = computed(() => {
  if (props.menuProps.placement) return props.menuProps.placement;
  if (isVertical.value) return isRtl.value ? 'left-end' : 'right-end';
  return isRtl.value ? 'bottom-start' : 'bottom-end';
});
// In a column the menu clears the divider (tabs.less); in a row, DtPopover's own offset.
const menuOffset = computed(() => (isVertical.value && !props.menuProps.placement
  ? [0, columnMenuOffset.value]
  : undefined));
const fallbackPlacements = computed(() => {
  if (props.menuProps.fallbackPlacements) return props.menuProps.fallbackPlacements;
  if (isVertical.value) return isRtl.value ? ['left-start', 'top'] : ['right-start', 'top'];
  return isRtl.value ? ['top-start'] : ['top-end'];
});

// ------------------------------------------------------------------ measuring

const axisSize = box => (isVertical.value ? box.blockSize : box.inlineSize);

function readTokens () {
  const style = getComputedStyle(headEl.value);
  band = parseFloat(style.getPropertyValue('--tablist-overflow-band')) || FALLBACK_BAND;
  floor = parseFloat(style.getPropertyValue('--tablist-overflow-floor')) || FALLBACK_FLOOR;
  columnMenuOffset.value = parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET;
}

// Observes each tab's root, and with spread its content too, whose size can change while a grown tab's box doesn't.
// A tab renamed under the same element keeps its measurement, under its new id. The renames read the sizes as they
// were before any of them: two tabs that swap ids each keep their own.
function observeTabs (tabs = props.getTabs()) {
  if (!resizeObserver) return;
  const current = new Map();
  for (const tab of tabs) {
    const el = tab.$el;
    const targets = props.spread !== 'none' && !isVertical.value ? [el, ...el.children] : [el];
    for (const target of targets) current.set(target, { id: tab.id, tabEl: el });
  }
  const sizesBefore = new Map(sizes);
  const blockSizesBefore = new Map(blockSizes);
  for (const [target, { id }] of observedEls) {
    const now = current.get(target);
    if (!now) {
      resizeObserver.unobserve(target);
      observedEls.delete(target);
    } else if (now.id !== id && target === now.tabEl && sizesBefore.has(id)) {
      sizes.set(now.id, sizesBefore.get(id));
      blockSizes.set(now.id, blockSizesBefore.get(id));
    }
  }
  for (const [target, record] of current) {
    if (!observedEls.has(target)) resizeObserver.observe(target, { box: 'border-box' });
    observedEls.set(target, record);
  }
  // Forget the sizes of tabs that are gone, and let the row's height lock follow.
  const ids = new Set([...current.values()].map(record => record.id));
  for (const id of [...sizes.keys()]) {
    if (!ids.has(id)) {
      sizes.delete(id);
      blockSizes.delete(id);
    }
  }
  updateRowLock();
}

// A tab's natural size from its content: a grown (spread) or shortened (pinned) tab's box isn't it. Side by side, the
// content adds up; stacked (block icons), the widest piece counts.
function naturalSize (el) {
  const style = getComputedStyle(el);
  const range = document.createRange();
  const kids = [...el.children].map(kid => [kid, getComputedStyle(kid)]).filter(([, kidStyle]) => kidStyle.display !== 'none');
  const widths = kids.map(([kid, kidStyle]) => {
    range.selectNodeContents(kid);
    // The child's margins count too: DtButton pulls its leading and trailing regions into its padding.
    return range.getBoundingClientRect().width +
      parseFloat(kidStyle.paddingInlineStart) + parseFloat(kidStyle.paddingInlineEnd) +
      (parseFloat(kidStyle.marginInlineStart) || 0) + (parseFloat(kidStyle.marginInlineEnd) || 0);
  });
  const stacked = style.flexDirection.startsWith('column');
  const content = stacked
    ? Math.max(0, ...widths)
    : widths.reduce((sum, width) => sum + width, 0) + (parseFloat(style.columnGap) || 0) * Math.max(0, kids.length - 1);
  return content + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd) +
    parseFloat(style.borderInlineStartWidth) + parseFloat(style.borderInlineEndWidth);
}

function updateRowLock () {
  const tallest = Math.max(0, ...blockSizes.values());
  if (tallest !== rowLock.value) rowLock.value = tallest;
}

function onResize (entries) {
  const truncatedId = layout.truncate ? selectedTabId() : null;
  for (const entry of entries) {
    const box = entry.borderBoxSize?.[0];
    if (entry.target === headEl.value) {
      const content = entry.contentBoxSize?.[0];
      available = content ? axisSize(content) : (isVertical.value ? entry.contentRect.height : entry.contentRect.width);
      if (isVertical.value && !layout.overflow) {
        columnLock.value = content ? content.inlineSize : entry.contentRect.width;
      }
      continue;
    }
    if (!box) continue;
    if (entry.target === moreEl.value) {
      // The reserve only grows: measured hidden at the total count, then live. Alone, More shows the selected tab's
      // label and takes the row, so its size then says nothing about the reserve.
      if (layout.collapsed) continue;
      const size = axisSize(box);
      if (reserveStale) {
        reserve = size;
        reserveStale = false;
      } else if (size > reserve) {
        if (reserve && layout.overflow) {
          warn('DtTabGroup: the More trigger grew past its reserved size; give its content a fixed size.');
        }
        reserve = size;
      }
      continue;
    }
    const record = observedEls.get(entry.target);
    if (!record) continue;
    const tabBox = record.tabEl === entry.target ? box : null;
    // A tab with no box (hidden by the consumer, or the whole group hidden) is left out of the layout until it has one.
    if (tabBox && axisSize(tabBox) === 0) {
      sizes.set(record.id, 0);
      blockSizes.delete(record.id);
      continue;
    }
    if (!tabBox && sizes.get(record.id) === 0) continue;
    const grownOrShortened = !isVertical.value && (props.spread !== 'none' || record.id === truncatedId);
    if (grownOrShortened) sizes.set(record.id, naturalSize(record.tabEl));
    else if (tabBox) sizes.set(record.id, axisSize(tabBox));
    if (tabBox) blockSizes.set(record.id, tabBox.blockSize);
  }
  updateRowLock();
  apply();
}

// ------------------------------------------------------------------ the layout

function selectedTabId (tabs = props.getTabs()) {
  return tabs.find(tab => tabPanelId(tab) === props.selectedPanelId)?.id ?? null;
}

/** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
function apply (allTabs = props.getTabs()) {
  if (!(available > 0) || allTabs.some(tab => !sizes.has(tab.id))) return;
  // The tabs with a box: one the consumer hides is neither in the row nor in the menu.
  const tabs = allTabs.filter(tab => sizes.get(tab.id) > 0);
  const order = tabs.map(tab => tab.id);
  const tablist = headEl.value?.firstElementChild;
  gap = tablist ? parseFloat(getComputedStyle(tablist)[isVertical.value ? 'rowGap' : 'columnGap']) || 0 : 0;

  const selected = selectedTabId(tabs);
  const result = layoutOverflow({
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
    // Everything but the available size: the band only holds while none of it changes.
    context: [selected, order.map(id => `${id}:${sizes.get(id)}`).join(), props.spread, props.orientation, reserve, gap]
      .join('|'),
  });
  memo = result.memo;

  // Only while nothing else took focus meanwhile: focus moved elsewhere by the user stays there.
  const active = activeElement();
  const refocus = refocusTrigger && (!active || active === active.ownerDocument.body || moreEl.value?.contains(active));
  const focus = refocus ? { trigger: true, refocus: true } : whereFocusIs(tabs);
  refocusTrigger = false;
  const next = {
    order,
    visible: result.visible,
    menu: result.menu,
    overflow: result.overflow,
    pinned: result.pinned,
    collapsed: result.collapsed,
    truncate: result.truncate,
  };
  // The order is part of it: a reorder that keeps the same arrangement still moves the tabs' places in the set.
  const changed = JSON.stringify(next) !== JSON.stringify(layout);
  if (changed) Object.assign(layout, next);
  pending.value = false;
  syncTrigger(tabs, selected);
  if (changed) emit('layout', { order, visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
  if (focus.tab || focus.row || focus.trigger || (open.value && !result.overflow)) {
    nextTick(() => followFocus(focus, result));
  }
}

// Changes the observer doesn't see: the selection, the tab set or order, spread, orientation.
function refresh () {
  const tabs = props.getTabs();
  observeTabs(tabs);
  apply(tabs);
}

function syncTrigger (tabs, selected) {
  trigger.count = layout.overflow ? layout.menu.length : tabs.length;
  trigger.pending = pending.value;
  trigger.open = open.value;
  if (layout.collapsed) {
    const selectedTab = tabs.find(tab => tab.id === selected);
    const text = selectedTab
      ? (tabName(selectedTab) || readVisibleText(selectedTab.$el.querySelector('.d-btn__label') ?? selectedTab.$el))
      : i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_TEXT');
    // A group with no label gets the name without it, not an empty field.
    const key = props.groupLabel ? 'DIALTONE_TAB_OVERFLOW_COLLAPSED_NAME' : 'DIALTONE_TAB_OVERFLOW_COLLAPSED_NAME_UNLABELED';
    trigger.collapsedName = plainMessage(i18n.$t(key, { text, groupLabel: props.groupLabel, count: tabs.length }));
    trigger.collapsedText = selectedTab ? text : '';
    trigger.collapsedTab = selectedTab ? markRaw(selectedTab) : null;
  } else {
    trigger.collapsedName = '';
    trigger.collapsedText = '';
    trigger.collapsedTab = null;
  }
}

// ------------------------------------------------------------------ focus follows the item

// By class, not data-qa: a consumer's data-qa on DtTabOverflow replaces its own, while a class merges.
const triggerButton = () => moreEl.value?.querySelector('.d-tablist__more');
// More shows and can take focus: a disabled group's More is a disabled button.
function canFocusTrigger () {
  const button = triggerButton();
  return Boolean(layout.overflow && button && !button.disabled);
}
// The menu renders in the body by default; overflowMenuProps.appendTo 'parent' keeps it in More's wrapper. (TabGroup
// passes no other value.) Inside a shadow root it's always the wrapper: DtPopover's body is then the document's, outside
// the group's tree, where the shadow tree's tab order, focus and styles don't reach. Decided as the menu opens
// (placeMenu, from the watch on open), so a group moved into or out of a shadow root after mount follows its new tree.
// DtPopover places the menu only as it opens, so the handlers read the same decision until the next open, whatever
// appendTo does meanwhile.
const inBody = ref(true);
// By shape rather than instanceof ShadowRoot, so a group rendered into another window's document (an iframe's) is seen.
const isShadowRoot = root => root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root;
let warnedBodyInShadow = false;
// In the body the menu is outside the group's tree, so it doesn't inherit the color mode of a section around the group
// (v-dt-mode, DtModeIsland): it's given that section's mode. The page's own mode it inherits.
const menuMode = ref(null);
function sectionMode () {
  const section = headEl.value?.closest('[data-dt-mode]');
  // The group's own document root (in an iframe, the iframe's) is the page's mode, which the menu inherits there.
  const mode = section && section !== section.ownerDocument.documentElement ? section.getAttribute('data-dt-mode') : null;
  return mode === 'light' || mode === 'dark' ? mode : null;
}
function placeMenu () {
  const inShadowRoot = isShadowRoot(headEl.value?.getRootNode?.());
  inBody.value = !inShadowRoot && props.menuProps.appendTo !== 'parent';
  menuMode.value = inBody.value ? sectionMode() : null;
  if (inShadowRoot && props.menuProps.appendTo === 'body' && !warnedBodyInShadow) {
    warnedBodyInShadow = true;
    warn('DtTabGroup: inside a shadow root the More menu stays next to More; overflowMenuProps.appendTo \'body\' is ignored.');
  }
}
// Nor does it inherit a direction set on an element around the group: it's given the group's.
function setMenuDirection () {
  const menu = menuEl();
  if (!menu) return;
  if (inBody.value) menu.setAttribute('dir', isRtl.value ? 'rtl' : 'ltr');
  else menu.removeAttribute('dir');
}
// The menu (role menu), in More's wrapper or in the body. Through DtPopover's content element (as DtDropdown reads it),
// not by id: on a server-rendered page, hydration keeps the server's generated id, which differs from menuId.
const menuEl = () => dropdownRef.value?.$refs.popover?.popoverContentEl ?? null;
const isRow = el => el?.getAttribute?.('data-qa') === 'dt-tab-overflow-item';
// The focused element as the group's own root sees it, so a group in a shadow root finds its focused tab. Focus in a
// menu appended to the body is outside that root: then the document's.
function activeElement () {
  if (typeof document === 'undefined') return null;
  return headEl.value?.getRootNode?.().activeElement ?? document.activeElement;
}

function whereFocusIs (tabs) {
  const active = activeElement();
  if (!active || (!headEl.value?.contains(active) && !menuEl()?.contains(active))) return {};
  if (isRow(active) && !open.value) return { trigger: true };
  if (isRow(active)) return { row: active.dataset.tabId, rowIndex: layout.menu.indexOf(active.dataset.tabId) };
  if (moreEl.value?.contains(active)) return { trigger: true };
  return { tab: tabs.find(tab => tab.$el === active)?.id };
}

function focusTrigger () {
  triggerButton()?.focus({ preventScroll: true });
}

// Focus and DtDropdown's highlight move together, so the arrow keys continue from the focused row.
function focusRow (id) {
  const row = menuEl()?.querySelector(`#${CSS.escape(rowId(id))}`);
  if (!row) return;
  dropdownRef.value.setHighlightId(row.id);
  row.focus({ preventScroll: true });
  row.scrollIntoView?.({ block: 'nearest' });
}

function followFocus (focus, result) {
  const visible = new Set(result.visible);
  const byId = tabsById();
  const focusSelectedOrFirst = () => {
    const selected = selectedTabId();
    props.focusTab(byId.get(visible.has(selected) ? selected : result.visible[0]));
  };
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
    } else if (result.overflow) {
      focusTrigger();
    } else {
      // No overflow: More is hidden, so focus goes to the selected tab, else the first.
      focusSelectedOrFirst();
    }
    return;
  }
  if (focus.tab && !visible.has(focus.tab) && result.overflow) {
    focusTrigger();
    return;
  }
  if (focus.trigger && !result.overflow) focusSelectedOrFirst();
  else if (focus.refocus) focusTrigger();
}

// ------------------------------------------------------------------ the menu

// Pre-flush (the default): before the render that passes open down, so DtPopover builds its tippy instance with the
// placement decided here.
watch(open, value => {
  if (value) placeMenu();
  trigger.open = value;
  if (!value) return;
  // aria-controls names the menu by the id it has, the server's after hydration.
  trigger.controls = menuEl()?.id || menuId;
  if (headEl.value) isRtl.value = getComputedStyle(headEl.value).direction === 'rtl';
  setMenuDirection();
});
watch(() => props.disabled, value => {
  trigger.disabled = value;
  if (value) open.value = false;
});
watch(() => props.size, value => { trigger.size = value; });
// More's reserve holds within one size and orientation; a new one measures More afresh, at the total count.
watch(() => [props.size, props.orientation], ([, orientation], [, previousOrientation]) => {
  // The menu's rows can go while the group remeasures (a column shows every tab): it closes.
  if (open.value) {
    if (menuEl()?.contains(activeElement())) {
      focusTrigger();
      refocusTrigger = true;
    }
    open.value = false;
  }
  reserveStale = true;
  memo = null;
  trigger.count = props.getTabs().length;
  // A column is measured with every tab in it, as on mount, so its width lock is its width without overflow. So is a
  // row where only More shows: More alone takes the row, so it can't be measured for the new reserve until it's back.
  // And any group that changes orientation: its cached sizes are on the other axis.
  if (isVertical.value || layout.collapsed || orientation !== previousOrientation) showEveryTab();
});

// As on mount: every tab in the row (or column), and no layout until the observer measures it again. The cached sizes
// are for the old size or orientation, so a layout from them (on the next update) would hide tabs again at once.
function showEveryTab () {
  const order = props.getTabs().map(tab => tab.id);
  sizes.clear();
  blockSizes.clear();
  available = 0;
  // The observer reports only sizes that change: observed again, every element is reported, changed or not.
  if (resizeObserver) {
    const targets = [[headEl.value, 'content-box'], [moreEl.value, 'border-box'],
      ...[...observedEls.keys()].map(el => [el, 'border-box'])];
    for (const [target, box] of targets) {
      resizeObserver.unobserve(target);
      resizeObserver.observe(target, { box });
    }
  }
  Object.assign(layout, {
    order, visible: order, menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
  });
  // More follows the layout: from More alone, it's measured again as More, not at the selected tab's label.
  const tabs = props.getTabs();
  syncTrigger(tabs, selectedTabId(tabs));
  emit('layout', { order, visible: order, menu: [], truncate: 0, selected: selectedTabId(tabs) });
}

function onUpdateOpen (value) {
  open.value = value;
}

function onOpened (isOpen) {
  if (isOpen && openedWithUp) {
    // Up opens on the last row (APG menu button), after DtDropdown has highlighted the first.
    nextTick(() => dropdownRef.value?.onEndKey());
  }
  openedWithUp = false;
  if (!isOpen && menuEl()?.contains(activeElement())) focusTrigger();
}

function onMenuKeydown (event) {
  const inMenu = event.target.closest?.('[role="menu"]');
  if (!open.value && !inMenu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault();
    openedWithUp = event.key === 'ArrowUp';
    open.value = true;
    return;
  }
  if (!open.value) return;
  if (event.key === 'Escape') {
    focusTrigger();
    open.value = false;
  } else if (event.key === 'Tab') {
    open.value = false;
    if (!inMenu) return;
    // Shift+Tab goes to More wherever the menu renders. In More's wrapper a menu that scrolls is itself a keyboard
    // stop in Chromium, so the browser's Shift+Tab would land on the closing menu and lose focus.
    if (event.shiftKey) {
      event.preventDefault();
      focusTrigger();
      return;
    }
    // Non-modal: in More's wrapper focus moves on by itself. In the body, the page's next stop would follow the
    // menu at the end of the page: Tab goes on from More, as in the wrapper.
    if (!inBody.value) return;
    event.preventDefault();
    focusAfterMore();
  }
}

// The first element after More in the page's tab order that takes focus (one that's hidden doesn't).
const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), summary, [contenteditable]:not([contenteditable="false"]), audio[controls], ' +
  'video[controls], iframe, [tabindex]:not([tabindex="-1"])';
// An element and what renders inside it, in the composed tree's order, as the browser's focus order walks it: an open
// shadow root (a web component after the group) stands in for its host's children, and a slot for the elements
// assigned to it, or for its own fallback content when nothing is.
function* composedTree (el) {
  yield el;
  const assigned = el.localName === 'slot' ? el.assignedElements?.({ flatten: true }) ?? [] : [];
  const children = assigned.length ? assigned : (el.shadowRoot ?? el).children;
  for (const child of children) yield* composedTree(child);
}

function* composedElements (root) {
  for (const el of root.children) yield* composedTree(el);
}

function focusAfterMore () {
  const more = moreEl.value;
  const menu = menuEl();
  let afterMore = false;
  for (const el of more ? composedElements(document) : []) {
    if (!afterMore) {
      afterMore = el === more;
      continue;
    }
    // An explicit negative tabindex is no Tab stop. Without one, tabIndex can read -1 for an element that takes focus
    // (editable text; media with controls in WebKit): the focus check below decides.
    if (more.contains(el) || menu?.contains(el) || !el.matches(TABBABLE) ||
      (el.hasAttribute('tabindex') && el.tabIndex < 0)) continue;
    el.focus();
    if (el.getRootNode().activeElement === el) return;
  }
  focusTrigger();
}

function onMoreFocusout (event) {
  const to = event.relatedTarget;
  if (open.value && to && !moreEl.value?.contains(to) && !menuEl()?.contains(to)) open.value = false;
}

// In the body, the menu's rows are outside More's wrapper, whose listeners handle them otherwise: the menu gets them.
let listenedMenu = null;
function listenOnMenu () {
  const menu = inBody.value ? menuEl() : null;
  if (menu === listenedMenu) return;
  stopListeningOnMenu();
  if (!menu) return;
  menu.addEventListener('keydown', onRowKeydownCapture, true);
  menu.addEventListener('auxclick', onRowAuxclick);
  menu.addEventListener('focusout', onMoreFocusout);
  listenedMenu = menu;
}
function stopListeningOnMenu () {
  listenedMenu?.removeEventListener('keydown', onRowKeydownCapture, true);
  listenedMenu?.removeEventListener('auxclick', onRowAuxclick);
  listenedMenu?.removeEventListener('focusout', onMoreFocusout);
  listenedMenu = null;
}
watch([open, inBody], () => nextTick(listenOnMenu), { flush: 'post' });

onUpdated(() => {
  // The tabs slot renders here, so a keyed reorder or a new tab set updates this component, not the group.
  refresh();

  // Rows can change while the menu is open: keep the highlight on the same row, by id. _getItemIndex is DtDropdown's
  // private method (DLT-4014 moves this into DtDropdown): if it's gone, skip the re-sync rather than throw.
  const dropdown = dropdownRef.value;
  if (!open.value || !dropdown?.highlightId || typeof dropdown._getItemIndex !== 'function') return;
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
  window.addEventListener('keydown', onKeydown, true);
  window.addEventListener('keyup', release, true);
  window.addEventListener('blur', release);
}

function releaseHeldKey () {
  if (!heldKey) return;
  window.removeEventListener('keydown', heldKey.onKeydown, true);
  window.removeEventListener('keyup', heldKey.release, true);
  window.removeEventListener('blur', heldKey.release);
  heldKey = null;
}

function afterPick (id, key) {
  open.value = false;
  if (key) swallowRepeats(key);
  // A change handler can remove the picked tab: focus then stays with the group, on More.
  nextTick(() => {
    const tab = tabsById().get(id);
    if (layout.collapsed || !tab) focusTrigger();
    else props.focusTab(tab);
  });
}

// Enter and Space on a row reach the group before DtListItem, so each input has one path. Enter on a link row is the
// browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row (DLT-3997).
// More is the end of the row's arrow cycle (DtTabGroup's navigate): on More, the next arrow (Right) goes to the row's
// first tab, the previous one (Left; Up in a column) to its last. In written order, as the row's own arrows go, in
// RTL too. Runs in capture, before DtDropdown opens the menu on a column's Up. Returns true when it handled the key.
// Home on More is Home in the row (DtTabGroup's, with its activation); End stays on More, the cycle's end. The arrows
// move as the row's arrows do too ('rove': DtTabGroup focuses the tab, and with automatic activation selects it).
function onTriggerArrow (event) {
  if (open.value || !layout.overflow || layout.collapsed || !triggerButton()?.contains(event.target)) return false;
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Home') emit('home');
    return true;
  }
  const previous = isVertical.value ? 'ArrowUp' : 'ArrowLeft';
  const next = isVertical.value ? null : 'ArrowRight';
  if (event.key !== previous && event.key !== next) return false;
  const visible = new Set(layout.visible);
  const row = layout.order.filter(id => visible.has(id));
  const id = event.key === next ? row[0] : row.at(-1);
  if (!tabsById().has(id)) return false;
  event.preventDefault();
  event.stopPropagation();
  emit('rove', id);
  return true;
}

function onRowKeydownCapture (event) {
  if (onTriggerArrow(event)) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target;
  if (!isRow(row)) return;
  const consume = () => { event.preventDefault(); event.stopPropagation(); };
  // A closing menu's rows don't act again.
  if (!open.value) return consume();
  const tab = tabsById().get(row.dataset.tabId);
  if (!tab || event.repeat || tabDisabled(tab) || event.defaultPrevented) return consume();
  if (isLinkRow(row)) {
    if (event.key === ' ') consume();
    // Enter comes back as the link's click: its repeats are swallowed from there.
    else {
      enterOnLinkRow = true;
      // The browser's click follows this keydown at once; if it doesn't come (a canceled default), forget the Enter.
      setTimeout(() => { enterOnLinkRow = false; });
    }
    return;
  }
  event.stopPropagation();
  if (!props.pick(tab, event)) return;
  event.preventDefault();
  afterPick(tab.id, event.key);
}

function onRowClick (id, event) {
  const tab = tabsById().get(id);
  const row = event.currentTarget;
  const fromEnter = enterOnLinkRow;
  enterOnLinkRow = false;
  if (!open.value) {
    // A second click on a closing menu's row.
    event.preventDefault();
    return;
  }
  if (!tab || tabDisabled(tab)) return;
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
  afterPick(id, fromEnter ? 'Enter' : null);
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
  // More is measured hidden at the total count and every tab, its widest, before any decision uses it.
  layout.order = props.getTabs().map(tab => tab.id);
  trigger.count = layout.order.length;
  resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(headEl.value, { box: 'content-box' });
  resizeObserver.observe(moreEl.value, { box: 'border-box' });
  observeTabs();
  // A wrapper inside the tabs slot can reorder or add tabs, or change a label, without updating this component or
  // the group.
  const tablist = headEl.value.firstElementChild;
  if (tablist && typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(() => refresh());
    // Text and aria-label changes too: More alone shows and names the selected tab by its label. And id changes: a
    // tab renamed on the same element keeps its measurement under its new id.
    mutationObserver.observe(tablist, {
      childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'id'],
    });
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
  releaseHeldKey();
  stopListeningOnMenu();
});

defineExpose({ refresh, focusTrigger, canFocusTrigger, layout, registryChanged });
</script>
