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
      @keydown.capture="onRowKeydown"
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
        :max-height="menuProps.maxHeight ?? OVERFLOW_MENU_MAX_HEIGHT"
        :max-width="menuProps.maxWidth ?? OVERFLOW_MENU_MAX_WIDTH"
        :offset="menuOffset"
        :padding="menuProps.padding"
        :transition="menuProps.transition"
        :list-class="['d-tablist__menu', menuProps.listClass]"
        :scrollbar="scrollbar"
        :initial-highlight-id="initialHighlightId"
        forward-anchor-arrow-keys
        sticky="reference"
        @update:open="onUpdateOpen"
        @opened="onMenuOpened"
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
            :role="layout.collapsed && !navigation ? 'menuitemradio' : 'menuitem'"
            :checked="isSelectedTab(tab) && (!navigation || layout.collapsed)"
            :current="navigation ? isSelectedTab(tab) : undefined"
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
import { OVERFLOW_MENU_MAX_HEIGHT, OVERFLOW_MENU_MAX_WIDTH } from '@/common/composables/useOverflowMenu';
import { plainMessage, readVisibleText } from '@/common/composables/overflowRow';
import DtTabOverflowMenuRow, { rowId, tabDisabled, tabKey, tabName, tabRecord } from './TabOverflowMenuRow';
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
  // The group's selection, as tabKey names a tab.
  selectedKey: { type: String, default: '' },
  // DtTabGroup's navigation: the rows are links to pages, not choices.
  navigation: { type: Boolean, default: false },
  spread: { type: String, default: 'none' },
  size: { type: [String, Number], default: 300 },
  // DtTabGroup's maxVisible, validated. A new cap re-renders this component, which lays it out again (onUpdated).
  maxVisible: { type: Number, default: undefined },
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

const group = useOverflowGroup({
  container: headEl,
  trigger: moreEl,
  // The tablist.
  list: () => headEl.value?.firstElementChild,
  items: () => props.getTabs().map(tab => ({ id: tab.id, el: tab.$el, tab })),
  selectedId: records => selectedTabId(records.map(record => record.tab)),
  isVertical: () => isVertical.value,
  spread: () => (isVertical.value ? 'none' : props.spread),
  canTruncate: () => !isVertical.value,
  maxVisible: () => props.maxVisible,
  // A pick reflows the row while the menu fades: its rows stay put.
  keepsMenuWhileClosing: true,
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
    appendToProp: 'overflowMenuProps.appendTo',
    isRow,
    rowItemId: el => el.dataset.tabId,
    rowId,
    focusItem: id => props.focusTab(tabsById().get(id)),
    hasItem: id => tabsById().has(id),
    selectedId: () => selectedTabId(),
    // With every tab in More, the menu opens on the selected tab's row, not the first.
    openOnSelected: true,
    // More's arrows back into the row run as the row's own do (DtTabGroup's navigate): Home in the row, with its
    // activation; an arrow onto a tab, which DtTabGroup focuses and, with automatic activation, selects.
    onHome: () => emit('home'),
    onRove: id => emit('rove', id),
    onRowKey,
    onRowAuxclick,
  },
  onLayout: ({ records, selected, changed, order, result }) => {
    syncTrigger(records.map(record => record.tab), selected);
    if (changed) emit('layout', { order, visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
  },
});
// refresh: for changes the observer doesn't see (the selection, the tab set or order, spread, orientation).
const { layout, pending, menu, lockStyle, refresh, onMenuOpened } = group;
const {
  open, inBody, menuMode, initialHighlightId, menuEl, focusTrigger, canFocusTrigger, onUpdateOpen,
  onMenuKeydown, onWrapperFocusout, onRowKeydown,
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
// The group's version, bumped by DtTabGroup when a tab joins or leaves (registryChanged; DtTabGroup refreshes on its
// own). Read only by the rows and hiddenTabs, which render in DtDropdown's slots: a bump re-renders them, never the
// tablist, so the tabs aren't re-created by it.
function registryChanged () {
  group.rowsChanging();
  group.version.value += 1;
}
const menuTabs = computed(() => group.menuRecords.value.map(record => record.tab));
// While More is hidden it's measured for its reserve: like the count, the hidden tabs are then every tab, so a trigger
// that shows something about them is measured at its widest.
// The layout's menu, not menuTabs: a closing menu keeps its rows, while the trigger's count and these don't wait.
const hiddenTabs = computed(() => {
  void group.version.value;
  const byId = tabsById();
  const mounted = ids => ids.map(id => byId.get(id)).filter(Boolean);
  if (layout.overflow) return mounted(layout.menu).map(tabRecord);
  return (layout.order.length ? mounted(layout.order) : props.getTabs()).map(tabRecord);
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
  return tabs.find(isSelectedTab)?.id ?? null;
}

function isSelectedTab (tab) {
  return tabKey(tab, props.navigation) === props.selectedKey;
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

// The cap unset in a column (overflow="menu" stays): the column is measured again with every tab in it, as it was
// capped, and with no set height it may have shrunk to the cap's tabs.
watch(() => props.maxVisible, (value, previous) => {
  if (!isVertical.value || value !== undefined || previous === undefined) return;
  group.restart();
  showEveryTab();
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

  // Rows can change while the menu is open: the highlight stays on the same row.
  menu.resyncHighlight();
});

// ------------------------------------------------------------------ picking a row

const isLinkRow = row => row?.tagName === 'A' && row.hasAttribute('href');
const hasModifier = event => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

function afterPick (id, key) {
  // A change handler can remove the picked tab: focus then stays with the group, on More. In a navigation group the
  // pick doesn't select the tab (the route does, if the navigation goes ahead), so it's still in the menu: More too.
  menu.afterPick(key, () => {
    const tab = tabsById().get(id);
    if (props.navigation || layout.collapsed || !tab) focusTrigger();
    else props.focusTab(tab);
  });
}

// Enter and Space on a row (the engine's onRowKeydown, in capture, hands them here before DtListItem). Enter on a link
// row is the browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row
// (DLT-3997).
function onRowKey (event, row) {
  const consume = () => { event.preventDefault(); event.stopPropagation(); };
  // A closing menu's rows don't act again.
  if (!open.value || menu.closeIfInert()) return consume();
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
  if (!open.value || menu.closeIfInert()) {
    // A second click on a closing menu's row, or a pick in an inert group: the link goes nowhere either.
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
  // Made inert: the browser doesn't open the link either.
  if (menu.closeIfInert()) return event.preventDefault();
  open.value = false;
  focusTrigger();
}

// ------------------------------------------------------------------ lifecycle

onMounted(() => {
  const { style, measuring } = group.start();
  columnMenuOffset.value = parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET;
  // More is measured at the total count, its widest.
  if (measuring) trigger.count = layout.order.length;
});

onBeforeUnmount(() => {
  group.measure.stop();
  menu.stop();
});

// Whether More itself has focus (not a row of a menu kept beside it).
function triggerHasFocus () {
  const button = triggerButton();
  return Boolean(button) && button.getRootNode().activeElement === button;
}

defineExpose({ refresh, focusTrigger, canFocusTrigger, triggerHasFocus, layout, registryChanged });
</script>
