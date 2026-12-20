<template>
  <div
    v-if="isMenu"
    ref="headEl"
    :class="[overflowClasses, $attrs.class]"
    :style="$attrs.style"
    v-bind="boxAttrs($attrs)"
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
      v-bind="withKeydown(removeClassStyleAttrs($attrs))"
    >
      <slot />
    </dt-stack>
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      ref="moreEl"
      :class="['d-segmented-control__more', { 'd-segmented-control__more--hidden': !layout.overflow }]"
      data-qa="dt-segmented-control-more"
      @keydown.capture="onRowKeydown"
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
        :max-height="OVERFLOW_MENU_MAX_HEIGHT"
        :max-width="OVERFLOW_MENU_MAX_WIDTH"
        :scrollbar="menuScrollbar"
        :initial-highlight-id="initialHighlightId"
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
            :fallback-placements="MORE_TOOLTIP_FALLBACKS"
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
                <!-- A chevron in a row; "More" and a chevron toward the menu (the inline end) in a column. -->
                <template
                  v-if="!isVertical"
                  #startIcon="{ iconSize }"
                >
                  <dt-icon-chevron-down :size="iconSize" />
                </template>
                <template v-if="isVertical">
                  {{ moreText }}
                </template>
                <template
                  v-if="isVertical"
                  #endIcon="{ iconSize }"
                >
                  <dt-icon-chevron-right
                    class="d-segmented-control__more-chevron"
                    :size="iconSize"
                  />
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
    v-bind="withKeydown($attrs)"
  >
    <!-- @slot DtSegmentedControlItem children -->
    <slot />
  </dt-stack>
</template>

<script setup>
import {
  ref, computed, reactive, watchEffect, watch, provide, inject, onMounted, onBeforeUnmount, onUpdated, nextTick, warn,
  mergeProps,
} from 'vue';
import { DtIconChevronDown, DtIconChevronRight } from '@dialpad/dialtone-icons/vue';
import { getUniqueString, removeClassStyleAttrs } from '@/common/utils';
import { DtStack } from '@/components/Stack';
import { DtButton } from '@/components/Button';
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '@/components/Dropdown';
import { resolveMenuScrollbar } from '@/components/Dropdown/dropdown_scrollbar_default';
import { DtTooltip } from '@/components/Tooltip';
import { DialtoneLocalization } from '@/localization';
import { useIndicatorAnimation } from '@/common/composables/useIndicatorAnimation';
import { createOverflowRegistry } from '@/common/composables/overflowRegistry';
import { useOverflowGroup } from '@/common/composables/useOverflowGroup';
import { OVERFLOW_MENU_MAX_HEIGHT, OVERFLOW_MENU_MAX_WIDTH } from '@/common/composables/useOverflowMenu';
import { plainMessage, readVisibleText } from '@/common/composables/overflowRow';
import { ordinalSizeValidator } from '@/common/validators';
import DtSegmentedControlMenuRow from './modules/SegmentedControlMenuRow';
import { itemName } from './modules/SegmentedControlItemName';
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
// that holds the radiogroup and More takes the consumer's class and style, and the attributes that apply to the whole
// control (boxAttrs), so More follows them too. Every attribute and listener but class and style goes to the
// radiogroup, as it does without overflow.
defineOptions({ name: 'DtSegmentedControl', inheritAttrs: false });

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
   * What happens when the items don't fit. Unset, the control works as it always has, unless `maxVisible` is set,
   * which turns on `menu`. `menu` moves the items that don't fit into a More menu at the end of the row (or column);
   * the selected item always stays in the row.
   * @values menu
   */
  overflow: {
    type: String,
    default: undefined,
    validator: (v) => SEGMENTED_CONTROL_OVERFLOWS.includes(v),
  },

  /**
   * The most items the row (or column) shows; the rest go to the More menu. Set, it turns on `overflow="menu"` by
   * itself. A whole number, at least 1; it counts items, not More, and the selected item counts inside it. The row
   * still shows fewer when fewer fit; in a column with no set height, only the cap decides. Unset, there's no cap:
   * with `overflow="menu"`, only the room decides.
   */
  maxVisible: {
    type: Number,
    default: undefined,
    validator: (v) => Number.isInteger(v) && v >= 1,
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
// The items' select, a public key: a promise, as it always was, settled once the indicator animation has started.
provide(SEGMENTED_CONTROL_SELECT_KEY, async (value, options) => { await selectValue(value, options); });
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

// Returns false when the control is disabled or before-change canceled it. Otherwise the value is selected now: true,
// or while the indicator moves, a promise that settles once its animation has started.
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

  return old ? animateIndicator(value, old) : true;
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

// The radiogroup's attributes and listeners: the control's own keydown first, then the consumer's, as when they fell
// through to the root.
function withKeydown (attrs) {
  return mergeProps({ onKeydown: handleKeyDown }, attrs);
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

const i18n = new DialtoneLocalization();
// A cap the validator rejects (0, 2.5) is no cap.
const maxVisible = computed(() => (Number.isInteger(props.maxVisible) && props.maxVisible >= 1
  ? props.maxVisible
  : undefined));
// maxVisible turns the menu on by itself. A new cap re-renders the control, which lays it out again (onUpdated).
const isMenu = computed(() => props.overflow === 'menu' || maxVisible.value !== undefined);
// The attributes that apply to the whole control, given to the box that holds the radiogroup and More as well: a
// direction, and inert, hidden or aria-hidden, which would otherwise leave More out.
const WHOLE_CONTROL_ATTRS = ['dir', 'inert', 'hidden', 'aria-hidden'];
const boxAttrs = attrs => Object.fromEntries(WHOLE_CONTROL_ATTRS.filter(name => name in attrs)
  .map(name => [name, attrs[name]]));
const isVertical = computed(() => props.orientation === 'vertical');
const headEl = ref(null);
const moreEl = ref(null);
const dropdownRef = ref(null);
// From the control's id, not a new unique string: without overflow, the control generates no more ids than before.
const menuId = `${props.id}-more-menu`;
const groupEl = () => container.value?.$el || container.value;

// With overflow="menu", the items register with the control (DtSegmentedControlItem), read in written order. Not
// reactive: the menu's rows follow the group's version instead.
const registry = createOverflowRegistry();
provide(SEGMENTED_CONTROL_REGISTRY_KEY, {
  register (item) {
    registry.register(item);
    group.itemsChanged();
  },
  unregister (item) {
    if (registry.unregister(item) && isMenu.value) group.itemsChanged();
  },
});
const registeredItems = () => registry.items(groupEl(), el => el.getAttribute('role') === 'radio');
const findItem = value => registry.all().find(item => item.value === value);

// The control's direction, read when it's needed (a key): it can come from any ancestor and change at any time. By
// :dir(rtl), the rule More's chevron mirrors by (the dir attribute, as HTML sets direction), so the opening key always
// points where the chevron does.
const isRtl = () => Boolean(headEl.value?.matches(':dir(rtl)'));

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
  canCollapse: false,
  maxVisible: () => maxVisible.value,
  holdsRow: true,
  keepsMenuWhileClosing: true,
  // A value can be '' (an "Any" option, say).
  idsMayBeEmpty: true,
  contextKeys: () => [props.spread, props.orientation],
  // In a row, items grow to fill it: their boxes aren't their natural sizes, and their content can change size while
  // a grown box doesn't.
  observesContent: () => !isVertical.value,
  sizedByContent: () => () => !isVertical.value,
  tokens: { band: '--segmented-control-overflow-band', floor: '--segmented-control-overflow-floor' },
  // An item's id is its value: a segment given a new value on the same element relays the list.
  observedAttributes: ['aria-label', SEGMENTED_CONTROL_DATA_VALUE_ATTR],
  name: 'DtSegmentedControl',
  menu: {
    dropdown: dropdownRef,
    triggerButton: () => moreEl.value?.querySelector('.d-segmented-control__more-trigger'),
    // In the body, except inside a shadow root.
    appendTo: () => undefined,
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
    hasItem: value => Boolean(findItem(value)),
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
    onRowKey,
    // In a column the axis arrows move between More and the items (Down to the first, Up to the last), and the arrow
    // toward the chevron opens the menu: Right, or Left in right to left, where the chevron and the menu mirror.
    downToFirstInColumn: true,
    openKeys: () => (isVertical.value ? [isRtl() ? 'ArrowLeft' : 'ArrowRight'] : undefined),
  },
  onLayout: ({ records, changed }) => {
    if (!changed) return;
    // The item with the fallback tab stop can move to the menu.
    ensureTabbable();
    if (process.env.NODE_ENV !== 'production') warnUnnamedItems(records);
  },
});
const { layout, menu, lockStyle, onMenuOpened } = group;
const {
  open, inBody, menuMode, initialHighlightId, onUpdateOpen, onMenuKeydown, onWrapperFocusout, onRowKeydown,
} = menu;

// Where the layout puts each item, read by DtSegmentedControlItem. menu follows overflow: the items register only with
// overflow="menu".
provide(SEGMENTED_CONTROL_OVERFLOW_KEY, reactive({ menu: isMenu, layout }));

const overflowClasses = computed(() => [
  ...containerClasses.value,
  'd-segmented-control--overflow-menu',
  { 'd-segmented-control--overflow-pending': group.pending.value },
]);

const menuItems = computed(() => group.menuRecords.value.map(record => record.item));
const moreName = computed(() => plainMessage(
  i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TRIGGER_NAME', { count: layout.menu.length }),
));
const tooltipText = computed(() => props.overflowTooltip ?? i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TOOLTIP'));
// More's visible text in a column. Its accessible name ("More, N options") starts with it.
const moreText = computed(() => i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TRIGGER_TEXT'));
// More's tooltip opens above it, or below when there's no room above; never to a side, over the row's segments.
const MORE_TOOLTIP_FALLBACKS = ['bottom'];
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

// Every item needs a text name for its menu row: visible text, or an aria-label for an icon-only item. (Development only.)
const warnedUnnamed = new Set();
function warnUnnamedItems (records) {
  for (const { id, el, item } of records) {
    if (warnedUnnamed.has(id) || itemName(item) || readVisibleText(el)) continue;
    warnedUnnamed.add(id);
    warn('DtSegmentedControl: with overflow="menu", every item needs a text name for its More menu row. ' +
      `Give the item "${id}" visible text or an aria-label.`);
  }
}

// ------------------------------------------------------------------ picking a row

// Picks an item from the menu: runs before-change and the selection, closes the menu, and focuses the picked item,
// which the layout puts in the row.
function pick (value, key) {
  const item = findItem(value);
  if (!open.value || !item || props.disabled || item.disabled) return false;
  // Made inert (or inside an inert section) while the menu is open: the menu renders in the body, outside that lock,
  // so it doesn't block the pick itself. The pick doesn't go through, and the menu closes.
  if (headEl.value?.closest('[inert]')) {
    open.value = false;
    return false;
  }
  if (!selectValue(value, { animate: false })) return false;
  menu.afterPick(key, () => {
    const el = item.$el;
    if (el?.isConnected && !layout.menu.includes(value)) el.focus({ preventScroll: true });
    else menu.focusTrigger();
  });
  return true;
}

function onRowClick (value, event) {
  if (!open.value) event.preventDefault();
  else pick(value, null);
}

// Enter and Space on a row (the engine's onRowKeydown hands them here, before DtListItem). Consumed whether or not the
// pick goes through: a disabled row or a canceled pick doesn't scroll the page.
function onRowKey (event, row) {
  event.stopPropagation();
  event.preventDefault();
  if (open.value && !event.repeat) pick(row.dataset.value, event.key);
}

// ------------------------------------------------------------------ lifecycle

onMounted(() => {
  if (isMenu.value) group.start();
});

// overflow set or unset after mount: the control renders the other way, measured or not.
// The items render again either way, without the tab stop ensureTabbable gave one of them.
watch(isMenu, value => {
  if (value) {
    group.start();
  } else {
    open.value = false;
    group.stop();
  }
  ensureTabbable();
}, { flush: 'post' });

watch(() => props.disabled, value => {
  if (value) open.value = false;
});

// While the menu is open, it closes once the control (or a section around it) is made inert: it renders in the body,
// outside that lock. inert comes from the attribute (the property reflects to it); a modal dialog makes the menu
// inert too. Watched only while the menu is open.
let inertObserver = null;
function stopWatchingInert () {
  inertObserver?.disconnect();
  inertObserver = null;
}
watch(open, value => {
  stopWatchingInert();
  if (!value || !headEl.value || typeof MutationObserver === 'undefined') return;
  inertObserver = new MutationObserver(() => {
    if (headEl.value?.closest('[inert]')) open.value = false;
  });
  inertObserver.observe(headEl.value.ownerDocument.documentElement, {
    subtree: true, attributes: true, attributeFilter: ['inert'],
  });
});

// The cap unset in a column with overflow="menu": the column is measured again with every item in it, as it was
// capped, and with no set height it may have shrunk to the cap's items.
watch(maxVisible, (value, previous) => {
  if (!isMenu.value || !isVertical.value || value !== undefined || previous === undefined) return;
  group.restart();
  group.showEveryItem();
});

// More's reserve holds within one size and orientation; a new one measures again.
watch(() => [props.size, props.orientation], ([, orientation], [, previousOrientation]) => {
  if (!isMenu.value) return;
  group.restart();
  // Every item in the row until it's measured again.
  if (isVertical.value || orientation !== previousOrientation) group.showEveryItem();
});

onUpdated(() => {
  // The items render in this component's slot, and a new selection re-renders it too: a keyed reorder, a new item set
  // or a new selection updates it. The menu's highlight stays on the same row.
  if (!isMenu.value) return;
  group.refresh();
  menu.resyncHighlight();
});

onBeforeUnmount(() => {
  stopWatchingInert();
  group.stop();
});
</script>
