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
import { useOverflowGroup } from '@/common/composables/useOverflowGroup';
import DtTabOverflowMenuRow, {
  plainMessage, readVisibleText, rowId, tabDisabled, tabName, tabPanelId, tabRecord,
} from './TabOverflowMenuRow';
import { getUniqueString } from '@/common/utils';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. The shared overflow core (useOverflowGroup) measures
// the tabs and More, decides which tabs show, and runs the More menu; this component supplies the tabs, the trigger's
// state and the menu's rows. The group keeps selection, focus and events.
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
const columnMenuOffset = ref(FALLBACK_MENU_OFFSET);
const isVertical = computed(() => props.orientation === 'vertical');

// By class, not data-qa: a consumer's data-qa on DtTabOverflow replaces its own, while a class merges.
const triggerButton = () => moreEl.value?.querySelector('.d-tablist__more');
const isRow = el => el?.getAttribute?.('data-qa') === 'dt-tab-overflow-item';
// The core's item record for a tab.
const tabRecords = tabs => tabs.map(tab => ({ id: tab.id, el: tab.$el, tab }));

const group = useOverflowGroup({
  container: headEl,
  trigger: moreEl,
  // The tablist.
  list: () => headEl.value?.firstElementChild,
  items: () => tabRecords(props.getTabs()),
  selectedId: records => selectedTabId(records.map(record => record.tab)),
  isVertical: () => isVertical.value,
  spread: () => (isVertical.value ? 'none' : props.spread),
  canTruncate: () => !isVertical.value,
  contextKeys: () => [props.spread, props.orientation],
  // With spread, a tab's content can change size while its grown box doesn't.
  observesContent: () => props.spread !== 'none' && !isVertical.value,
  // A grown (spread) or shortened (the truncated selected tab) tab's box isn't its natural size.
  sizedByContent: () => {
    const truncatedId = group.layout.truncate ? selectedTabId() : null;
    return id => !isVertical.value && (props.spread !== 'none' || id === truncatedId);
  },
  tokens: { band: '--tablist-overflow-band', floor: '--tablist-overflow-floor' },
  rowLockPadding: 'var(--tablist-padding-bottom)',
  name: 'DtTabGroup',
  menu: {
    dropdown: dropdownRef,
    triggerButton,
    // overflowMenuProps.appendTo: TabGroup passes only 'parent' or 'body'.
    appendTo: () => props.menuProps.appendTo,
    name: 'DtTabGroup',
    isRow,
    rowItemId: el => el.dataset.tabId,
    rowId,
    focusItem: id => props.focusTab(tabsById().get(id)),
    hasItem: id => tabsById().has(id),
    selectedId: () => selectedTabId(),
    // More's arrows back into the row run as the row's own do (DtTabGroup's navigate): Home in the row, with its
    // activation; an arrow onto a tab, which DtTabGroup focuses and, with automatic activation, selects.
    onHome: () => emit('home'),
    onRove: id => emit('rove', id),
    rowListeners: { keydown: onRowKeydownCapture, auxclick: onRowAuxclick },
  },
  onLayout: ({ records, selected, changed, order, result }) => {
    syncTrigger(records.map(record => record.tab), selected);
    if (changed) emit('layout', { order, visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
  },
});
// refresh: for changes the observer doesn't see (the selection, the tab set or order, spread, orientation).
const { layout, pending, menu, lockStyle, refresh } = group;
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
  group.restart();
  trigger.count = props.getTabs().length;
  // A column is measured with every tab in it, as on mount, so its width lock is its width without overflow. So is a
  // row where only More shows: More alone takes the row, so it can't be measured for the new reserve until it's back.
  // And any group that changes orientation: its cached sizes are on the other axis.
  if (isVertical.value || layout.collapsed || orientation !== previousOrientation) showEveryTab();
});

function showEveryTab () {
  const order = group.showEveryItem();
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

// Enter and Space on a row reach the group before DtListItem, so each input has one path. Enter on a link row is the
// browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row (DLT-3997).
// Runs in capture, before DtDropdown opens the menu on a column's Up.
function onRowKeydownCapture (event) {
  if (menu.onTriggerArrow(event)) return;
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
  group.measure.readTokens(style);
  columnMenuOffset.value = parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET;
  if (typeof ResizeObserver === 'undefined') return;
  // More is measured hidden at the total count and every tab, its widest, before any decision uses it.
  layout.order = props.getTabs().map(tab => tab.id);
  trigger.count = layout.order.length;
  group.measure.start();
});

onBeforeUnmount(() => {
  group.measure.stop();
  menu.stop();
});

defineExpose({ refresh, focusTrigger, canFocusTrigger, layout, registryChanged });
</script>
