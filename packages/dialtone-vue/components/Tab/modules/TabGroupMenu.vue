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
      @focusout="onWrapperFocusout"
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
import { computed, inject, markRaw, onBeforeUnmount, onMounted, onUpdated, provide, reactive, ref, watch } from 'vue';
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '../../Dropdown';
import { resolveMenuScrollbar } from '../../Dropdown/dropdown_scrollbar_default';
import { DialtoneLocalization } from '@/localization';
import { layoutOverflow } from '@/common/composables/overflowLayout';
import { useOverflowMeasure } from '@/common/composables/useOverflowMeasure';
import { useOverflowMenu } from '@/common/composables/useOverflowMenu';
import DtTabOverflowMenuRow, {
  plainMessage, readVisibleText, rowId, tabDisabled, tabName, tabPanelId, tabRecord,
} from './TabOverflowMenuRow';
import { getUniqueString } from '@/common/utils';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. It measures the tabs and More (useOverflowMeasure),
// decides which tabs show (overflowLayout), and owns the More menu (useOverflowMenu). The group keeps selection, focus
// and events.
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
// Read from the tokens at mount, with this fallback where styles aren't loaded (tests, server render).
const FALLBACK_MENU_OFFSET = 13;

const i18n = new DialtoneLocalization();
const headEl = ref(null);
const moreEl = ref(null);
const dropdownRef = ref(null);
const menuId = getUniqueString('dt-tab-overflow-menu-');
const pending = ref(true);
const columnMenuOffset = ref(FALLBACK_MENU_OFFSET);
const layout = reactive({
  order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
});
const isVertical = computed(() => props.orientation === 'vertical');

// By class, not data-qa: a consumer's data-qa on DtTabOverflow replaces its own, while a class merges.
const triggerButton = () => moreEl.value?.querySelector('.d-tablist__more');
const isRow = el => el?.getAttribute?.('data-qa') === 'dt-tab-overflow-item';

const menu = useOverflowMenu({
  container: headEl,
  wrapper: moreEl,
  dropdown: dropdownRef,
  layout,
  triggerButton,
  isVertical: () => isVertical.value,
  // overflowMenuProps.appendTo: TabGroup passes only 'parent' or 'body'.
  appendTo: () => props.menuProps.appendTo,
  name: 'DtTabGroup',
  rowItemId: el => (isRow(el) ? el.dataset.tabId : null),
  rowId,
  focusItem: id => props.focusTab(tabsById().get(id)),
  selectedId: () => selectedTabId(),
  rowListeners: { keydown: onRowKeydownCapture, auxclick: onRowAuxclick },
});
const {
  open, inBody, menuMode, menuEl, focusTrigger, canFocusTrigger, onUpdateOpen, onOpened, onMenuKeydown,
  onWrapperFocusout,
} = menu;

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

const measuredItems = tabs => tabs.map(tab => ({ id: tab.id, el: tab.$el }));
const measure = useOverflowMeasure({
  container: headEl,
  trigger: moreEl,
  // The tablist.
  list: () => headEl.value?.firstElementChild,
  items: () => measuredItems(props.getTabs()),
  isVertical: () => isVertical.value,
  isOverflowing: () => layout.overflow,
  isCollapsed: () => layout.collapsed,
  // With spread, a tab's content can change size while its grown box doesn't.
  observesContent: () => props.spread !== 'none' && !isVertical.value,
  // A grown (spread) or shortened (the truncated selected tab) tab's box isn't its natural size.
  sizedByContent: () => {
    const truncatedId = layout.truncate ? selectedTabId() : null;
    return id => !isVertical.value && (props.spread !== 'none' || id === truncatedId);
  },
  tokens: { band: '--tablist-overflow-band', floor: '--tablist-overflow-floor' },
  name: 'DtTabGroup',
  onMeasured: () => apply(),
  onListChange: () => refresh(),
});
const { rowLock, columnLock } = measure;
let gap = 0;
let memo = null;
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

const placement = computed(() => props.menuProps.placement || menu.defaultPlacement.value);
// In a column the menu clears the divider (tabs.less); in a row, DtPopover's own offset.
const menuOffset = computed(() => (isVertical.value && !props.menuProps.placement
  ? [0, columnMenuOffset.value]
  : undefined));
const fallbackPlacements = computed(() => props.menuProps.fallbackPlacements || menu.defaultFallbackPlacements.value);

// ------------------------------------------------------------------ the layout

function selectedTabId (tabs = props.getTabs()) {
  return tabs.find(tab => tabPanelId(tab) === props.selectedPanelId)?.id ?? null;
}

/** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
function apply (allTabs = props.getTabs()) {
  if (!measure.isMeasured(allTabs.map(tab => tab.id))) return;
  const { sizes, reserve } = measure;
  // The tabs with a box: one the consumer hides is neither in the row nor in the menu.
  const tabs = allTabs.filter(tab => sizes.get(tab.id) > 0);
  const order = tabs.map(tab => tab.id);
  const tablist = headEl.value?.firstElementChild;
  gap = tablist ? parseFloat(getComputedStyle(tablist)[isVertical.value ? 'rowGap' : 'columnGap']) || 0 : 0;

  const selected = selectedTabId(tabs);
  const result = layoutOverflow({
    order,
    sizes,
    available: measure.available,
    gap,
    reserve,
    band: measure.band,
    floor: measure.floor,
    selected,
    spread: isVertical.value ? 'none' : props.spread,
    canTruncate: !isVertical.value,
    previous: memo,
    // Everything but the available size: the band only holds while none of it changes.
    context: [selected, order.map(id => `${id}:${sizes.get(id)}`).join(), props.spread, props.orientation, reserve, gap]
      .join('|'),
  });
  memo = result.memo;

  const focus = menu.captureFocus(el => tabs.find(tab => tab.$el === el)?.id);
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
  menu.followFocus(focus, result);
}

// Changes the observer doesn't see: the selection, the tab set or order, spread, orientation.
function refresh () {
  const tabs = props.getTabs();
  measure.observe(measuredItems(tabs));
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

// ------------------------------------------------------------------ the menu

// Pre-flush, after the engine's own watch on open, which places the menu.
watch(open, value => {
  trigger.open = value;
  // aria-controls names the menu by the id it has, the server's after hydration.
  if (value) trigger.controls = menuEl()?.id || menuId;
});
watch(() => props.disabled, value => {
  trigger.disabled = value;
  if (value) open.value = false;
});
watch(() => props.size, value => { trigger.size = value; });
// More's reserve holds within one size and orientation; a new one measures More afresh, at the total count.
watch(() => [props.size, props.orientation], ([, orientation], [, previousOrientation]) => {
  // The menu's rows can go while the group remeasures (a column shows every tab): it closes.
  menu.closeForRemeasure();
  measure.replaceReserve();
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
  measure.remeasure();
  Object.assign(layout, {
    order, visible: order, menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
  });
  // More follows the layout: from More alone, it's measured again as More, not at the selected tab's label.
  const tabs = props.getTabs();
  syncTrigger(tabs, selectedTabId(tabs));
  emit('layout', { order, visible: order, menu: [], truncate: 0, selected: selectedTabId(tabs) });
}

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

function afterPick (id, key) {
  // A change handler can remove the picked tab: focus then stays with the group, on More.
  menu.afterPick(key, () => {
    const tab = tabsById().get(id);
    if (layout.collapsed || !tab) focusTrigger();
    else props.focusTab(tab);
  });
}

// More's arrows back into the row run as the row's own do (DtTabGroup's navigate): Home in the row, with its
// activation; an arrow onto a tab, which DtTabGroup focuses and, with automatic activation, selects.
const rowCycle = {
  hasItem: id => tabsById().has(id),
  onHome: () => emit('home'),
  onRove: id => emit('rove', id),
};

// Enter and Space on a row reach the group before DtListItem, so each input has one path. Enter on a link row is the
// browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row (DLT-3997).
// Runs in capture, before DtDropdown opens the menu on a column's Up.
function onRowKeydownCapture (event) {
  if (menu.onTriggerArrow(event, rowCycle)) return;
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
  const style = getComputedStyle(headEl.value);
  measure.readTokens(style);
  columnMenuOffset.value = parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET;
  if (typeof ResizeObserver === 'undefined') return;
  // More is measured hidden at the total count and every tab, its widest, before any decision uses it.
  layout.order = props.getTabs().map(tab => tab.id);
  trigger.count = layout.order.length;
  measure.start();
});

onBeforeUnmount(() => {
  measure.stop();
  menu.stop();
});

defineExpose({ refresh, focusTrigger, canFocusTrigger, layout, registryChanged });
</script>
