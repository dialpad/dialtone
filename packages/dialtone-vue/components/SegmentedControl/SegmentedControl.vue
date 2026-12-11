<template>
  <div
    v-if="isMenu"
    ref="headEl"
    :class="[overflowClasses, $attrs.class]"
    :style="$attrs.style"
    data-qa="dt-segmented-control-overflow"
  >
    <dt-stack
      :id="id"
      ref="container"
      align="stretch"
      class="d-segmented-control__group"
      :style="lockStyle"
      :direction="stackDirection"
      role="radiogroup"
      :aria-label="ariaLabel"
      :aria-orientation="orientation"
      data-qa="dt-segmented-control"
      v-bind="withoutClassAndStyle($attrs)"
      @keydown="handleKeyDown"
    >
      <slot />
    </dt-stack>
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      ref="moreEl"
      :class="['d-segmented-control__more', { 'd-segmented-control__more--hidden': !layout.overflow }]"
      data-qa="dt-segmented-control-more"
      @keydown.capture="onMoreKeydownCapture"
      @focusout="onWrapperFocusout"
    >
      <dt-dropdown
        :id="menuId"
        ref="dropdownRef"
        :open="open"
        :modal="false"
        :append-to="inBody ? 'body' : (moreEl || 'parent')"
        :content-mode="menuMode"
        :placement="menu.defaultPlacement.value"
        :fallback-placements="menu.defaultFallbackPlacements.value"
        :max-height="MENU_MAX_HEIGHT"
        :max-width="MENU_MAX_WIDTH"
        :scrollbar="menuScrollbar"
        forward-anchor-arrow-keys
        sticky="reference"
        @update:open="onUpdateOpen"
        @opened="onMenuOpened"
        @keydown="onMenuKeydown"
      >
        <template #anchor>
          <dt-tooltip
            :message="tooltipText"
            :enabled="!open"
            placement="top"
          >
            <template #anchor>
              <dt-button
                class="d-segmented-control__item d-segmented-control__more-trigger"
                kind="muted"
                importance="clear"
                :size="size"
                :active="open"
                :disabled="disabled"
                :aria-label="moreName"
                aria-haspopup="menu"
                :aria-expanded="String(open)"
                :aria-controls="open ? menuControls : undefined"
                data-qa="dt-segmented-control-more-trigger"
                @click="toggleMenu"
              >
                <template #startIcon="{ iconSize }">
                  <dt-icon-chevron-down :size="iconSize" />
                </template>
              </dt-button>
            </template>
          </dt-tooltip>
        </template>
        <template #list>
          <dt-segmented-control-menu-row
            v-for="item in menuItems"
            :key="item.value"
            :item="item"
            :row-id="rowId(item.value)"
            :disabled="disabled || item.disabled"
            @select="event => onRowClick(item.value, event)"
          />
        </template>
      </dt-dropdown>
    </div>
  </div>
  <dt-stack
    v-else
    :id="id"
    ref="container"
    align="stretch"
    :class="containerClasses"
    :direction="stackDirection"
    role="radiogroup"
    :aria-label="ariaLabel"
    :aria-orientation="orientation"
    data-qa="dt-segmented-control"
    v-bind="$attrs"
    @keydown="handleKeyDown"
  >
    <!-- @slot DtSegmentedControlItem children -->
    <slot />
  </dt-stack>
</template>

<script setup>
import {
  ref, computed, reactive, watchEffect, watch, provide, inject, onMounted, onBeforeUnmount, onUpdated, nextTick, warn,
} from 'vue';
import { DtIconChevronDown } from '@dialpad/dialtone-icons/vue';
import { getUniqueString } from '@/common/utils';
import { DtStack } from '@/components/Stack';
import { DtButton } from '@/components/Button';
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '@/components/Dropdown';
import { resolveMenuScrollbar } from '@/components/Dropdown/dropdown_scrollbar_default';
import { DtTooltip } from '@/components/Tooltip';
import { DialtoneLocalization } from '@/localization';
import { useIndicatorAnimation } from '@/common/composables/useIndicatorAnimation';
import { createOverflowRegistry } from '@/common/composables/overflowRegistry';
import { useOverflowGroup } from '@/common/composables/useOverflowGroup';
import { plainMessage, readVisibleText } from '@/common/composables/overflowRow';
import { ordinalSizeValidator } from '@/common/validators';
import DtSegmentedControlMenuRow from './modules/SegmentedControlMenuRow';
import {
  SEGMENTED_CONTROL_SIZES,
  SEGMENTED_CONTROL_SIZE_DEFAULT,
  SEGMENTED_CONTROL_SIZE_MODIFIERS,
  SEGMENTED_CONTROL_ORIENTATIONS,
  SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  SEGMENTED_CONTROL_ACTIVATION_MODES,
  SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  SEGMENTED_CONTROL_SPREADS,
  SEGMENTED_CONTROL_SPREAD_DEFAULT,
  SEGMENTED_CONTROL_OVERFLOWS,
  SEGMENTED_CONTROL_CONTEXT_KEY,
  SEGMENTED_CONTROL_SELECT_KEY,
  SEGMENTED_CONTROL_FOCUS_KEY,
  SEGMENTED_CONTROL_REGISTRY_KEY,
  SEGMENTED_CONTROL_OVERFLOW_KEY,
  SEGMENTED_CONTROL_ITEM_SELECTOR,
  SEGMENTED_CONTROL_DATA_VALUE_ATTR,
} from './SegmentedControlConstants.js';

// Attributes are bound by hand: without overflow on the radiogroup (the root, as before). With overflow="menu", the box
// that holds the radiogroup and More takes the consumer's class and style, and every other attribute and listener
// goes to the radiogroup, as it does without overflow.
defineOptions({ name: 'DtSegmentedControl', inheritAttrs: false });

function withoutClassAndStyle (attrs) {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'));
}

const props = defineProps({
  /**
   * Element ID for the radiogroup container.
   * Auto-generated if not provided.
   */
  id: {
    type: String,
    default () { return getUniqueString(); },
  },

  /**
   * The currently selected value (v-model).
   */
  modelValue: {
    type: String,
    required: true,
  },

  /**
   * Accessible label for the radiogroup.
   */
  ariaLabel: {
    type: String,
    default: undefined,
  },

  /**
   * Orientation of the segmented control.
   * Maps to DtStack direction: horizontal -> row, vertical -> column.
   * @values horizontal, vertical
   * @default 'horizontal'
   */
  orientation: {
    type: String,
    default: SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
    validator: (v) => SEGMENTED_CONTROL_ORIENTATIONS.includes(v),
  },

  /**
   * DtButton size for all items. Inherited by children via provide.
   * @values 100, 200, 300, 400, 500
   * @default 200
   */
  size: {
    type: [String, Number],
    default: SEGMENTED_CONTROL_SIZE_DEFAULT,
    validator: ordinalSizeValidator(SEGMENTED_CONTROL_SIZES),
  },

  /**
   * Controls whether items are selected on focus (auto) or on click/Space/Enter (manual).
   * @values auto, manual
   * @default 'auto'
   */
  activationMode: {
    type: String,
    default: SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
    validator: (v) => SEGMENTED_CONTROL_ACTIVATION_MODES.includes(v),
  },

  /**
   * Disables all items in the group.
   * Per-item disabled is set via the disabled prop on DtSegmentedControlItem.
   */
  disabled: {
    type: Boolean,
    default: false,
  },

  /**
   * Shows the dividers between items.
   */
  showDivider: {
    type: Boolean,
    default: true,
  },

  /**
   * Removes the border and padding from the container.
   */
  borderless: {
    type: Boolean,
    default: false,
  },

  /**
   * Controls how items distribute space.
   * 'grow' (default): items size to their content.
   * 'evenly': items share space equally.
   * @values grow, evenly
   * @default 'grow'
   */
  spread: {
    type: String,
    default: SEGMENTED_CONTROL_SPREAD_DEFAULT,
    validator: (v) => SEGMENTED_CONTROL_SPREADS.includes(v),
  },

  /**
   * Default label class for all items. Items can override with their own labelClass prop.
   */
  labelClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * If true, the selection indicator animates between items on click.
   * @values true, false
   */
  showIndicatorTransition: {
    type: Boolean,
    default: true,
  },

  /**
   * What happens when the items don't fit. Unset, the control works as it always has. `menu` moves the items that
   * don't fit into a More menu at the end of the row (or column); the selected item always stays in the row.
   * @values menu
   */
  overflow: {
    type: String,
    default: undefined,
    validator: (v) => SEGMENTED_CONTROL_OVERFLOWS.includes(v),
  },

  /**
   * The tooltip on More, with `overflow="menu"`. Unset, it's "More options", localized. More's accessible name stays
   * "More, N options".
   */
  overflowTooltip: {
    type: String,
    default: undefined,
  },
});

const emit = defineEmits([
  /**
   * v-model event. Emitted when the selected value changes.
   * @event update:modelValue
   * @type {String}
   */
  'update:modelValue',

  /**
   * Emitted when the user selects an item (click, Enter, Space, or arrow in auto mode).
   * Not emitted for programmatic modelValue changes.
   * @event change
   * @type {String}
   */
  'change',

  /**
   * Emitted before a selection change. Call event.preventDefault() to cancel the change.
   * @event before-change
   * @type {Event}
   */
  'before-change',
]);

const container = ref(null);
const focusedValue = ref(null);

const stackDirection = computed(() => props.orientation === 'vertical' ? 'column' : 'row');

const containerClasses = computed(() => [
  'd-segmented-control',
  SEGMENTED_CONTROL_SIZE_MODIFIERS[String(props.size)],
  !props.showDivider ? 'd-segmented-control--hide-divider' : null,
  props.borderless ? 'd-segmented-control--borderless' : null,
  props.orientation === 'vertical' ? 'd-segmented-control--vertical' : null,
  props.spread === 'evenly' && props.orientation === 'horizontal'
    ? 'd-segmented-control--spread-evenly'
    : null,
]);

// Reactive context provided to children
const groupContext = reactive({
  selected: props.modelValue,
  disabled: props.disabled,
  size: props.size,
  labelClass: props.labelClass,
});

watchEffect(() => {
  groupContext.selected = props.modelValue;
  groupContext.disabled = props.disabled;
  groupContext.size = props.size;
  groupContext.labelClass = props.labelClass;
});

provide(SEGMENTED_CONTROL_CONTEXT_KEY, groupContext);
provide(SEGMENTED_CONTROL_SELECT_KEY, selectValue);
provide(SEGMENTED_CONTROL_FOCUS_KEY, setFocus);

// Ensures at least one enabled item is tabbable (WAI-ARIA radiogroup requirement).
// Items set tabindex based on isSelected && !isDisabled. If the selected item is disabled
// or modelValue doesn't match any item, no item has tabindex="0". This fallback sets
// tabindex="0" on the first enabled item so keyboard users can reach the control.
function ensureTabbable () {
  const items = getItems();
  if (!items.length) return;
  const hasTabbable = items.some(el => el.getAttribute('tabindex') === '0');
  if (hasTabbable) return;
  const firstEnabled = items.find(el => !isItemDisabled(el));
  if (firstEnabled) firstEnabled.setAttribute('tabindex', '0');
}

const indicator = useIndicatorAnimation(
  container, '--segmented-indicator-duration', '--segmented-indicator-easing',
);

onMounted(ensureTabbable);

watch(() => [props.modelValue, props.disabled], ensureTabbable, { flush: 'post' });

// The items in the row. With overflow="menu", once laid out, only the ones the layout shows: not those in the More
// menu, nor one the consumer hides (no size).
function getItems () {
  const el = container.value?.$el || container.value;
  const items = el ? Array.from(el.querySelectorAll(SEGMENTED_CONTROL_ITEM_SELECTOR)) : [];
  if (!isMenu.value || group.pending.value) return items;
  const visible = new Set(layout.visible);
  return items.filter(item => visible.has(item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR)));
}

function setFocus (value) {
  focusedValue.value = value;
}

// Returns whether the value is selected now: false when the control is disabled or before-change canceled it.
function selectValue (value, { animate: shouldAnimate = true } = {}) {
  if (props.disabled) return false;
  if (value === props.modelValue) return true;
  const beforeChangeEvent = new Event('before-change', { cancelable: true });
  emit('before-change', beforeChangeEvent);
  if (beforeChangeEvent.defaultPrevented) return false;

  indicator.cancel();
  const shouldTransition = shouldAnimate && props.showIndicatorTransition;
  const old = shouldTransition ? indicator.snapshot('[aria-checked="true"]') : null;

  emit('update:modelValue', value);
  emit('change', value);

  if (old) animateIndicator(value, old);
  return true;
}

async function animateIndicator (value, old) {
  await nextTick();
  const newEl = (container.value?.$el || container.value)
    ?.querySelector(`[${SEGMENTED_CONTROL_DATA_VALUE_ATTR}="${CSS.escape(value)}"]`);
  if (!newEl) return;

  indicator.animate({
    oldRect: old.rect,
    newEl,
    orientation: props.orientation,
    hideProps: { backgroundColor: 'transparent' },
    indicatorExtra: { backgroundColor: 'var(--button-color-background)' },
    pseudoElement: '::after',
  });
}

function getFocusedIndex (items, event) {
  // First check event.target — the element that actually has focus
  if (event) {
    const target = event.target.closest(SEGMENTED_CONTROL_ITEM_SELECTOR);
    if (target) {
      const targetIdx = items.indexOf(target);
      if (targetIdx !== -1) return targetIdx;
    }
  }
  // Fall back to tracked focusedValue, then aria-checked
  const idx = items.findIndex(el => {
    const value = el.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR);
    return focusedValue.value ? value === focusedValue.value : el.getAttribute('aria-checked') === 'true';
  });
  return idx === -1 ? 0 : idx;
}

function activateItem (item) {
  if (isItemDisabled(item)) return;
  selectValue(item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR));
}

function isItemDisabled (item) {
  return item.getAttribute('aria-disabled') === 'true';
}

function findNextEnabled (items, fromIndex, direction) {
  const len = items.length;
  for (let i = 1; i <= len; i++) {
    const index = (fromIndex + i * direction + len) % len;
    if (!isItemDisabled(items[index])) return index;
  }
  return fromIndex;
}

function getNavigationIndex (key, currentIndex, items) {
  const isHorizontal = props.orientation === 'horizontal';
  const nextKey = isHorizontal ? 'ArrowRight' : 'ArrowDown';
  const prevKey = isHorizontal ? 'ArrowLeft' : 'ArrowUp';

  switch (key) {
    case nextKey: return findNextEnabled(items, currentIndex, 1);
    case prevKey: return findNextEnabled(items, currentIndex, -1);
    case 'Home': return findNextEnabled(items, items.length - 1, 1);
    case 'End': return findNextEnabled(items, 0, -1);
    default: return -1;
  }
}

// With More showing (overflow="menu"), the arrow cycle ends at More, as in DtTabGroup: past either end of the row,
// focus goes to More (selecting nothing), and More's own arrows come back (onTriggerArrow). End goes to More too.
// Disabled items are skipped, as they are without More. Returns true when focus went to More.
function navigateToMore (key, currentIndex, items) {
  if (!isMenu.value || !menu.canFocusTrigger()) return false;
  const isHorizontal = props.orientation === 'horizontal';
  const direction = { [isHorizontal ? 'ArrowRight' : 'ArrowDown']: 1, [isHorizontal ? 'ArrowLeft' : 'ArrowUp']: -1 }[key];
  const pastEnd = direction && !items.some((item, index) =>
    (direction === 1 ? index > currentIndex : index < currentIndex) && !isItemDisabled(item));
  if (key !== 'End' && !pastEnd) return false;
  menu.focusTrigger();
  return true;
}

function handleKeyDown (event) {
  const items = getItems();
  if (!items.length) return;

  const focusedIndex = getFocusedIndex(items, event);

  if (event.key === 'Enter' || event.key === ' ') {
    activateItem(items[focusedIndex]);
    event.preventDefault();
    event.stopPropagation();
    return;
  }

  if (navigateToMore(event.key, focusedIndex, items)) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }

  const newIndex = getNavigationIndex(event.key, focusedIndex, items);
  if (newIndex === -1) return;

  event.preventDefault();
  event.stopPropagation();
  moveFocusTo(items, newIndex);
}

// Focuses an item as the arrow keys do: with automatic activation, it's selected too.
function moveFocusTo (items, newIndex) {
  items[newIndex].focus();

  if (props.activationMode === 'auto') {
    indicator.cancel();
    const value = items[newIndex].getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR);
    if (!isItemDisabled(items[newIndex])) {
      selectValue(value, { animate: false });
    }
  }
}

// ------------------------------------------------------------------ overflow="menu"
// The shared overflow core, as DtTabGroup's overflow="menu" uses it: it measures the items and More, decides which
// items show, and runs the More menu. The selected item always stays in the row (canCollapse false), whole; while focus
// is in the control, a new selection already in the row keeps the row as it is until focus leaves (holdsRow).

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
const MENU_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
const MENU_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';

const i18n = new DialtoneLocalization();
const isMenu = computed(() => props.overflow === 'menu');
const isVertical = computed(() => props.orientation === 'vertical');
const headEl = ref(null);
const moreEl = ref(null);
const dropdownRef = ref(null);
// From the control's id, not a new unique string: without overflow, the control generates no more ids than before.
const menuId = `${props.id}-more-menu`;
const groupEl = () => container.value?.$el || container.value;

// The items register with the control (DtSegmentedControlItem), read in written order. Not reactive: the rows follow
// registryVersion instead, so a parent that re-creates its items doesn't re-render the control on each registration.
const registry = createOverflowRegistry();
const registryVersion = ref(0);
let refreshQueued = false;
function onRegistryChange () {
  if (!isMenu.value) return;
  registryVersion.value += 1;
  // One refresh for every item that registers or leaves before it runs.
  if (refreshQueued) return;
  refreshQueued = true;
  nextTick(() => {
    refreshQueued = false;
    if (isMenu.value) group.refresh();
  });
}
provide(SEGMENTED_CONTROL_REGISTRY_KEY, {
  register (item) {
    registry.register(item);
    onRegistryChange();
  },
  unregister (item) {
    if (registry.unregister(item)) onRegistryChange();
  },
});
const registeredItems = () => registry.items(groupEl(), el => el.getAttribute('role') === 'radio');
const itemsByValue = () => new Map(registeredItems().map(item => [item.value, item]));

// Where the layout puts each item, read by DtSegmentedControlItem. menu follows overflow: the items register only with
// overflow="menu".
const overflowContext = reactive({
  menu: isMenu, hidden: {}, positions: {}, last: null, pinned: null, beforePinned: null,
});
provide(SEGMENTED_CONTROL_OVERFLOW_KEY, overflowContext);

// Rows in their own namespace, apart from the menu's id whatever an item's value.
const rowId = value => `${props.id}-more-row-${value}`;
const isRow = el => el?.getAttribute?.('data-qa') === 'dt-segmented-control-overflow-item';

const group = useOverflowGroup({
  container: headEl,
  trigger: moreEl,
  list: groupEl,
  items: () => registeredItems().map(item => ({ id: item.value, el: item.$el, item })),
  selectedId: records => records.find(record => record.id === props.modelValue)?.id ?? null,
  isVertical: () => isVertical.value,
  // evenly: every item in the row as wide as the widest.
  spread: () => (!isVertical.value && props.spread === 'evenly' ? 'equal' : 'none'),
  canTruncate: () => false,
  canCollapse: () => false,
  holdsRow: () => true,
  keepsMenuWhileClosing: () => true,
  contextKeys: () => [props.spread, props.orientation],
  // In a row, items grow to fill it: their boxes aren't their natural sizes, and their content can change size while
  // a grown box doesn't.
  observesContent: () => !isVertical.value,
  sizedByContent: () => () => !isVertical.value,
  tokens: { band: '--segmented-control-overflow-band', floor: '--segmented-control-overflow-floor' },
  name: 'DtSegmentedControl',
  menu: {
    dropdown: dropdownRef,
    triggerButton: () => moreEl.value?.querySelector('.d-segmented-control__more-trigger'),
    // In the body, except inside a shadow root.
    appendTo: () => undefined,
    name: 'DtSegmentedControl',
    isRow,
    rowItemId: el => el.dataset.value,
    rowId,
    // A disabled item can't take focus: the row's first enabled one does instead.
    focusItem: value => {
      const items = getItems();
      const target = items.find(item => item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) === value);
      (target && !isItemDisabled(target) ? target : items.find(item => !isItemDisabled(item)))
        ?.focus({ preventScroll: true });
    },
    hasItem: value => itemsByValue().has(value),
    selectedId: () => props.modelValue,
    // More's arrows back into the row run as the row's own do: Home in the row, or an arrow onto an item, which is
    // focused and, with automatic activation, selected.
    onHome: () => {
      const items = getItems();
      if (items.length) moveFocusTo(items, findNextEnabled(items, items.length - 1, 1));
    },
    onRove: value => {
      const items = getItems();
      const index = items.findIndex(item => item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) === value);
      if (index === -1) return;
      // A disabled item at the end of the row: the nearest enabled one, inward.
      const target = isItemDisabled(items[index]) ? findNextEnabled(items, index, index === 0 ? 1 : -1) : index;
      if (!isItemDisabled(items[target])) moveFocusTo(items, target);
    },
    rowListeners: { keydown: onMoreKeydownCapture },
  },
  onLayout: ({ records, changed, order, result }) => {
    if (changed) syncOverflowContext(order, result);
    warnUnnamedItems(records);
  },
});
const { layout, menu, lockStyle } = group;
const {
  open, inBody, menuMode, onUpdateOpen, onMenuKeydown, onWrapperFocusout,
} = menu;
const { onMenuOpened } = group;

const overflowClasses = computed(() => [
  ...containerClasses.value,
  'd-segmented-control--overflow-menu',
  { 'd-segmented-control--overflow-pending': group.pending.value },
]);

const menuItems = computed(() => {
  void registryVersion.value;
  const byValue = itemsByValue();
  return group.menuIds.value.map(value => byValue.get(value)).filter(Boolean);
});
const moreName = computed(() => plainMessage(
  i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TRIGGER_NAME', { count: layout.menu.length }),
));
const tooltipText = computed(() => props.overflowTooltip ?? i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TOOLTIP'));
// The Dialtone scrollbar on the menu, as on the other components' own menus: the app's dropdown switch when it's
// provided as true or false, else on. (The control has no setting of its own.)
const appScrollbar = inject(DROPDOWN_SCROLLBAR_DEFAULT_KEY, undefined);
const menuScrollbar = computed(() => resolveMenuScrollbar(undefined, appScrollbar));
// aria-controls names the menu by the id it has, the server's after hydration.
const menuControls = ref(menuId);
watch(open, value => {
  if (value) menuControls.value = menu.menuEl()?.id || menuId;
});

function toggleMenu () {
  if (!props.disabled) open.value = !open.value;
}

function syncOverflowContext (order, result) {
  overflowContext.hidden = Object.fromEntries(result.menu.map(value => [value, true]));
  overflowContext.positions = Object.fromEntries(
    order.map((value, i) => [value, { posinset: i + 1, setsize: order.length }]),
  );
  overflowContext.last = result.overflow ? result.visible.at(-1) ?? null : null;
  overflowContext.pinned = result.pinned;
  // The row's last item before the pinned selection: hidden items sit between them in the DOM.
  overflowContext.beforePinned = result.pinned ? result.visible.at(-2) ?? null : null;
}

function resetOverflowContext () {
  Object.assign(overflowContext, { hidden: {}, positions: {}, last: null, pinned: null, beforePinned: null });
}

// Every item needs a text name for its menu row: visible text, or a label for an icon-only item.
const warnedUnnamed = new Set();
function warnUnnamedItems (records) {
  for (const { id, el, item } of records) {
    if (warnedUnnamed.has(id) || item.label || readVisibleText(el)) continue;
    warnedUnnamed.add(id);
    warn('DtSegmentedControl: with overflow="menu", every item needs a text name for its More menu row. ' +
      `Give the item "${id}" visible text or a label.`);
  }
}

// ------------------------------------------------------------------ picking a row

// Picks an item from the menu: runs before-change and the selection, closes the menu, and focuses the picked item,
// which the layout puts in the row.
function pick (value, key) {
  const item = itemsByValue().get(value);
  if (!open.value || !item || props.disabled || item.disabled) return false;
  if (!selectValue(value, { animate: false })) return false;
  menu.afterPick(key, () => {
    const el = itemsByValue().get(value)?.$el;
    if (el && !Object.hasOwn(overflowContext.hidden, value)) el.focus({ preventScroll: true });
    else menu.focusTrigger();
  });
  return true;
}

function onRowClick (value, event) {
  if (!open.value) event.preventDefault();
  else pick(value, null);
}

// More's arrow keys (the engine's), then Enter and Space on a row, before DtListItem: each input has one path.
function onMoreKeydownCapture (event) {
  if (menu.onTriggerArrow(event)) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  if (!isRow(event.target)) return;
  // Consumed whether or not the pick goes through: a disabled row or a canceled pick doesn't scroll the page.
  event.stopPropagation();
  event.preventDefault();
  if (open.value && !event.repeat) pick(event.target.dataset.value, event.key);
}

// ------------------------------------------------------------------ lifecycle

function startOverflow () {
  const style = getComputedStyle(headEl.value);
  group.measure.readTokens(style);
  if (typeof ResizeObserver === 'undefined') return;
  // More is measured hidden, before any decision uses it.
  layout.order = registeredItems().map(item => item.value);
  group.measure.start();
}

function stopOverflow () {
  open.value = false;
  group.stop();
  resetOverflowContext();
}

onMounted(() => {
  if (isMenu.value) startOverflow();
});

// overflow set or unset after mount: the control renders the other way, measured or not.
watch(isMenu, value => {
  if (value) startOverflow();
  else stopOverflow();
}, { flush: 'post' });

// A new selection, from a pick, the keyboard or outside: the layout follows it (or holds it, while focus is in).
watch(() => props.modelValue, () => {
  if (isMenu.value) group.refresh();
}, { flush: 'post' });

watch(() => props.disabled, value => {
  if (value) open.value = false;
});

// More's reserve holds within one size and orientation; a new one measures again.
watch(() => [props.size, props.orientation], ([, orientation], [, previousOrientation]) => {
  if (!isMenu.value) return;
  group.restart();
  if (isVertical.value || orientation !== previousOrientation) {
    // Every item in the row until it's measured again, with its place in the set.
    const order = group.showEveryItem();
    syncOverflowContext(order, { visible: order, menu: [], overflow: false, pinned: null });
  }
});

onUpdated(() => {
  // The items render in this component's slot: a keyed reorder or a new item set updates it.
  if (isMenu.value) group.refresh();
});

onBeforeUnmount(() => group.stop());
</script>
