import {
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { isDevelopment, devWarn } from '../../common/dev';
import { useControllableState } from '../../common/hooks/useControllableState';
import { useI18n } from '../../common/localization';
import { createOverflowRegistry } from '../../common/overflow-registry';
import { plainMessage, readVisibleText } from '../../common/overflow-row';
import { useIndicatorAnimation } from '../../common/use-indicator-animation';
import { useOverflowGroup, type OverflowGroupLayoutUpdate } from '../../common/use-overflow-group';
import { OVERFLOW_MENU_MAX_HEIGHT, OVERFLOW_MENU_MAX_WIDTH, type OverflowKeyEvent } from '../../common/use-overflow-menu';
import { DtIconChevronDown, DtIconChevronRight } from '../../icons';
import { DtButton } from '../Button';
import { DropdownScrollbarDefaultContext, DtDropdown, type DtDropdownHandle } from '../Dropdown';
import { resolveMenuScrollbar } from '../Dropdown/dropdown_scrollbar_default';
import { DtStack } from '../Stack';
import { DtTooltip } from '../Tooltip';
import { itemName } from './modules/SegmentedControlItemName';
import { DtSegmentedControlMenuRow } from './modules/SegmentedControlMenuRow';
import {
  SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  SEGMENTED_CONTROL_CONTEXT_KEY,
  SEGMENTED_CONTROL_DATA_VALUE_ATTR,
  SEGMENTED_CONTROL_FOCUS_KEY,
  SEGMENTED_CONTROL_ITEM_SELECTOR,
  SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  SEGMENTED_CONTROL_OVERFLOW_KEY,
  SEGMENTED_CONTROL_REGISTRY_KEY,
  SEGMENTED_CONTROL_SELECT_KEY,
  SEGMENTED_CONTROL_SIZE_DEFAULT,
  SEGMENTED_CONTROL_SIZE_MODIFIERS,
  SEGMENTED_CONTROL_SPREAD_DEFAULT,
  type SegmentedControlActivationMode,
  type SegmentedControlGroupContext,
  type SegmentedControlItemRecord,
  type SegmentedControlOrientation,
  type SegmentedControlOverflow,
  type SegmentedControlOverflowState,
  type SegmentedControlRegistry,
  type SegmentedControlSelect,
  type SegmentedControlSize,
  type SegmentedControlSpread,
} from './SegmentedControlConstants';

interface DtSegmentedControlOwnProps {
  /**
   * Element ID for the radiogroup container.
   * Auto-generated if not provided.
   */
  id?: string;

  /** The currently selected value (controlled). Vue's v-model. */
  value?: string;

  /** The initially selected value, when `value` isn't controlled. */
  defaultValue?: string;

  /** Accessible label for the radiogroup. */
  ariaLabel?: string;

  /**
   * Orientation of the segmented control.
   * Maps to DtStack direction: horizontal -> row, vertical -> column.
   * @values horizontal, vertical
   * @default 'horizontal'
   */
  orientation?: SegmentedControlOrientation;

  /**
   * DtButton size for all items. Inherited by children via context.
   * @values 100, 200, 300, 400, 500
   * @default 200
   */
  size?: SegmentedControlSize;

  /**
   * Controls whether items are selected on focus (auto) or on click/Space/Enter (manual).
   * @values auto, manual
   * @default 'auto'
   */
  activationMode?: SegmentedControlActivationMode;

  /**
   * Disables all items in the group.
   * Per-item disabled is set via the disabled prop on DtSegmentedControlItem.
   */
  disabled?: boolean;

  /** Shows the dividers between items. */
  showDivider?: boolean;

  /** Removes the border and padding from the container. */
  borderless?: boolean;

  /**
   * Controls how items distribute space.
   * 'grow' (default): items size to their content.
   * 'evenly': items share space equally.
   * @values grow, evenly
   * @default 'grow'
   */
  spread?: SegmentedControlSpread;

  /** Default label class for all items. Items can override with their own labelClass prop. */
  labelClass?: ClassValue;

  /**
   * If true, the selection indicator animates between items on click.
   * @values true, false
   */
  showIndicatorTransition?: boolean;

  /**
   * What happens when the items don't fit. Unset, the control works as it always has, unless `maxVisible` is set,
   * which turns on `menu`. `menu` moves the items that don't fit into a More menu at the end of the row (or column);
   * the selected item always stays in the row.
   * @values menu
   */
  overflow?: SegmentedControlOverflow;

  /**
   * The most items the row (or column) shows; the rest go to the More menu. Set, it turns on `overflow="menu"` by
   * itself. A whole number, at least 1; it counts items, not More, and the selected item counts inside it. The row
   * still shows fewer when fewer fit; in a column with no set height, only the cap decides. Unset, there's no cap:
   * with `overflow="menu"`, only the room decides.
   */
  maxVisible?: number;

  /**
   * The tooltip on More, with `overflow="menu"`. Unset, it's "More options", localized. More's accessible name stays
   * "More, N options".
   */
  overflowTooltip?: string;

  /** DtSegmentedControlItem children */
  children?: ReactNode;

  /** Vue's `update:modelValue`: called with the new value when the user selects an item. */
  onValueChange?: (value: string) => void;

  /**
   * Called when the user selects an item (click, Enter, Space, or arrow in auto mode).
   * Not called for programmatic `value` changes.
   */
  onChange?: (value: string) => void;

  /** Called before a selection change. Call `event.preventDefault()` to cancel the change. */
  onBeforeChange?: (event: Event) => void;

  /** The radiogroup container. */
  ref?: Ref<HTMLDivElement>;
}

export type DtSegmentedControlProps = DtSegmentedControlOwnProps &
  Omit<HTMLAttributes<HTMLDivElement>, keyof DtSegmentedControlOwnProps>;

const modifierOf = (modifiers: Readonly<Record<string, string>>, key: string) =>
  (Object.hasOwn(modifiers, key) ? modifiers[key] : undefined);

// React 19 calls a ref callback's returned cleanup on detach instead of calling it with null, so the merged callback
// returns one: each ref gets its own cleanup if it returned one, and null otherwise, as React would do itself.
function mergeRefs<T> (...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') return ref(node);
      if (ref) ref.current = node;
      return undefined;
    });
    return () => {
      refs.forEach((ref, i) => {
        const cleanup = cleanups[i];
        if (typeof cleanup === 'function') cleanup();
        else if (typeof ref === 'function') ref(null);
        else if (ref) ref.current = null;
      });
    };
  };
}

// maxVisible's validator in Vue: a whole number, at least 1.
const isValidMaxVisible = (value: number | undefined): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1;

const isItemDisabled = (item: HTMLElement) => item.getAttribute('aria-disabled') === 'true';

function findNextEnabled (items: HTMLElement[], fromIndex: number, direction: 1 | -1) {
  const len = items.length;
  for (let i = 1; i <= len; i++) {
    const index = (fromIndex + i * direction + len) % len;
    if (!isItemDisabled(items[index])) return index;
  }
  return fromIndex;
}

// The attributes that apply to the whole control, given to the box that holds the radiogroup and More as well: a
// direction, and inert, hidden or aria-hidden, which would otherwise leave More out.
const WHOLE_CONTROL_ATTRS = ['dir', 'inert', 'hidden', 'aria-hidden'] as const;
const boxAttrs = (attrs: Record<string, unknown>) => Object.fromEntries(WHOLE_CONTROL_ATTRS
  .filter(name => attrs[name] !== undefined).map(name => [name, attrs[name]]));

const isRow = (el: Element | null | undefined) => el?.getAttribute?.('data-qa') === 'dt-segmented-control-overflow-item';
// More's tooltip opens above it, or below when there's no room above; never to a side, over the row's segments.
const MORE_TOOLTIP_FALLBACKS: ['bottom'] = ['bottom'];

/** An item as the overflow core reads it. */
interface SegmentedItemRecord {
  id: string;
  el: HTMLElement;
  item: SegmentedControlItemRecord;
}

/**
 * A segmented control lets users pick one option from a small set of mutually exclusive choices, shown as a row (or
 * column) of buttons.
 * @see https://dialtone.dialpad.com/components/segmented-control.html
 */
export function DtSegmentedControl ({
  id,
  value,
  defaultValue = '',
  ariaLabel,
  orientation = SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  size = SEGMENTED_CONTROL_SIZE_DEFAULT,
  activationMode = SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  disabled = false,
  showDivider = true,
  borderless = false,
  spread = SEGMENTED_CONTROL_SPREAD_DEFAULT,
  labelClass = '',
  showIndicatorTransition = true,
  overflow,
  maxVisible: maxVisibleProp,
  overflowTooltip,
  children,
  className,
  style,
  onValueChange,
  onChange,
  onBeforeChange,
  onKeyDown,
  ref,
  'aria-label': ariaLabelAttr,
  ...attrs
}: DtSegmentedControlProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const setContainerEl = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setContainer(el);
  }, []);
  const rootRef = useMemo(() => mergeRefs<HTMLDivElement>(setContainerEl, ref), [setContainerEl, ref]);
  const [selected, setSelected] = useControllableState({ value, defaultValue, onChange: onValueChange });
  // Not rendered: only keyboard navigation reads it, as Vue's `focusedValue` ref.
  const focusedValue = useRef<string | null>(null);
  // A cap the validator rejects (0, 2.5) is no cap.
  const maxVisible = isValidMaxVisible(maxVisibleProp) ? maxVisibleProp : undefined;
  // maxVisible turns the menu on by itself. A new cap re-renders the control, which lays it out again.
  const isMenu = overflow === 'menu' || maxVisible !== undefined;
  const isVertical = orientation === 'vertical';

  // Vue's prop validator: it warns when maxVisible changes to a value it rejects. The ref keeps StrictMode's second
  // mount from warning twice.
  const validatedMaxVisible = useRef<{ value: number | undefined } | null>(null);
  useEffect(() => {
    if (validatedMaxVisible.current && Object.is(validatedMaxVisible.current.value, maxVisibleProp)) return;
    validatedMaxVisible.current = { value: maxVisibleProp };
    if (maxVisibleProp != null && !isValidMaxVisible(maxVisibleProp)) {
      devWarn('Invalid prop: custom validator check failed for prop "maxVisible".');
    }
  }, [maxVisibleProp]);

  const indicator = useIndicatorAnimation(
    container, '--segmented-indicator-duration', '--segmented-indicator-easing',
  );

  // ------------------------------------------------------------------ overflow="menu"
  // The shared overflow core, as DtTabGroup's overflow="menu" uses it: it measures the items and More, decides which
  // items show, and runs the More menu. The selected item always stays in the row (canCollapse false), whole; while
  // focus is in the control, a new selection already in the row keeps the row as it is until focus leaves (holdsRow).

  const i18n = useI18n();
  const headRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [moreEl, setMoreEl] = useState<HTMLDivElement | null>(null);
  // A stable callback ref: an inline one is detached and attached on every render, and its state update loops.
  const setMoreWrapper = useCallback((el: HTMLDivElement | null) => {
    moreRef.current = el;
    setMoreEl(el);
  }, []);
  const dropdownRef = useRef<DtDropdownHandle | null>(null);
  // From the control's id, not a new generated id: without overflow, the control generates no more ids than before.
  const menuId = `${controlId}-more-menu`;

  // The latest props, for the callbacks that observers, listeners and timers hold.
  const latest = useRef({ selected, disabled, orientation, spread, activationMode, isMenu, maxVisible, controlId });
  latest.current = { selected, disabled, orientation, spread, activationMode, isMenu, maxVisible, controlId };
  const props = () => latest.current;

  // With overflow="menu", the items register with the control (DtSegmentedControlItem), read in written order. Not
  // state: the menu's rows follow the group's version instead.
  const [registry] = useState(() => createOverflowRegistry<SegmentedControlItemRecord>());
  const registeredItems = () => registry.items(containerRef.current, el => el.getAttribute('role') === 'radio');
  const findItem = (itemValue: string) => registry.all().find(item => item.value === itemValue);

  // The items in the row. With overflow="menu", once laid out, only the ones the layout shows: not those in the More
  // menu, nor one the consumer hides (no size).
  const getItems = () => {
    const el = containerRef.current;
    const items = el ? Array.from(el.querySelectorAll<HTMLElement>(SEGMENTED_CONTROL_ITEM_SELECTOR)) : [];
    if (!props().isMenu || group.isPending()) return items;
    const visible = new Set(group.currentLayout().visible);
    return items.filter(item => visible.has(item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) as string));
  };

  // Ensures at least one enabled item is tabbable (WAI-ARIA radiogroup requirement).
  // Items set tabindex based on isSelected && !isDisabled. If the selected item is disabled
  // or the value doesn't match any item, no item has tabindex="0". This fallback sets
  // tabindex="0" on the first enabled item so keyboard users can reach the control.
  const ensureTabbable = () => {
    const items = getItems();
    if (!items.length) return;
    if (items.some(el => el.getAttribute('tabindex') === '0')) return;
    const firstEnabled = items.find(el => !isItemDisabled(el));
    if (firstEnabled) firstEnabled.setAttribute('tabindex', '0');
  };

  // The control's direction, read when it's needed (a key): it can come from any ancestor and change at any time. By
  // :dir(rtl), the rule More's chevron mirrors by (the dir attribute, as HTML sets direction), so the opening key always
  // points where the chevron does.
  const isRtl = () => Boolean(headRef.current?.matches(':dir(rtl)'));

  // Rows in their own namespace, apart from the menu's id whatever an item's value.
  const rowId = (itemValue: string) => `${props().controlId}-more-row-${itemValue}`;

  // Every item needs a text name for its menu row: visible text, or an aria-label for an icon-only item. (Development
  // only.)
  const warnedUnnamed = useRef(new Set<string>());
  const warnUnnamedItems = (records: SegmentedItemRecord[]) => {
    for (const { id: itemValue, el, item } of records) {
      if (warnedUnnamed.current.has(itemValue) || itemName(item) || readVisibleText(el)) continue;
      warnedUnnamed.current.add(itemValue);
      devWarn('DtSegmentedControl: with overflow="menu", every item needs a text name for its More menu row. ' +
        `Give the item "${itemValue}" visible text or an aria-label.`);
    }
  };

  const vertical = () => props().orientation === 'vertical';
  const group = useOverflowGroup<SegmentedItemRecord>({
    get container () { return headRef.current; },
    get trigger () { return moreRef.current; },
    list: () => containerRef.current,
    items: () => registeredItems().map(item => ({ id: item.value, el: item.el as HTMLElement, item })),
    selectedId: records => records.find(record => record.id === props().selected)?.id ?? null,
    isVertical: vertical,
    // evenly: every item in the row as wide as the widest.
    spread: () => (!vertical() && props().spread === 'evenly' ? 'equal' : 'none'),
    canTruncate: () => false,
    canCollapse: false,
    maxVisible: () => props().maxVisible,
    holdsRow: true,
    keepsMenuWhileClosing: true,
    // A value can be '' (an "Any" option, say).
    idsMayBeEmpty: true,
    contextKeys: () => [props().spread, props().orientation],
    // In a row, items grow to fill it: their boxes aren't their natural sizes, and their content can change size while
    // a grown box doesn't.
    observesContent: () => !vertical(),
    sizedByContent: () => () => !vertical(),
    tokens: { band: '--segmented-control-overflow-band', floor: '--segmented-control-overflow-floor' },
    // An item's id is its value: a segment given a new value on the same element relays the list.
    observedAttributes: ['aria-label', SEGMENTED_CONTROL_DATA_VALUE_ATTR],
    name: 'DtSegmentedControl',
    menu: {
      dropdown: dropdownRef,
      triggerButton: () => moreRef.current?.querySelector<HTMLElement>('.d-segmented-control__more-trigger'),
      // In the body, except inside a shadow root.
      appendTo: () => undefined,
      isRow,
      rowItemId: el => (el as HTMLElement).dataset.value,
      rowId,
      // A disabled item can't take focus: the row's first enabled one does instead.
      focusItem: itemValue => {
        const items = getItems();
        const target = items.find(item => item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) === itemValue);
        (target && !isItemDisabled(target) ? target : items.find(item => !isItemDisabled(item)))
          ?.focus({ preventScroll: true });
      },
      hasItem: itemValue => Boolean(findItem(itemValue)),
      selectedId: () => props().selected,
      // More's arrows back into the row run as the row's own do: Home in the row, or an arrow onto an item, which is
      // focused and, with automatic activation, selected.
      onHome: () => {
        const items = getItems();
        if (items.length) moveFocusTo(items, findNextEnabled(items, items.length - 1, 1));
      },
      onRove: itemValue => {
        const items = getItems();
        const index = items.findIndex(item => item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) === itemValue);
        if (index === -1) return;
        // A disabled item at the end of the row: the nearest enabled one, inward.
        const target = isItemDisabled(items[index]) ? findNextEnabled(items, index, index === 0 ? 1 : -1) : index;
        if (!isItemDisabled(items[target])) moveFocusTo(items, target);
      },
      onRowKey: (event, row) => onRowKey(event, row),
      // In a column the axis arrows move between More and the items (Down to the first, Up to the last), and the arrow
      // toward the chevron opens the menu: Right, or Left in right to left, where the chevron and the menu mirror.
      downToFirstInColumn: true,
      openKeys: () => (vertical() ? [isRtl() ? 'ArrowLeft' : 'ArrowRight'] : undefined),
    },
    onLayout: ({ records, changed }: OverflowGroupLayoutUpdate<SegmentedItemRecord>) => {
      if (!changed) return;
      // The item with the fallback tab stop can move to the menu.
      ensureTabbable();
      if (isDevelopment()) warnUnnamedItems(records);
    },
  });
  const { layout, menu, lockStyle } = group;
  const { open } = menu;

  // The items' registration, stable for the control's life: it reaches the group as it is at the time.
  const groupRef = useRef(group);
  groupRef.current = group;
  const registryApi = useMemo<SegmentedControlRegistry>(() => ({
    register (item) {
      registry.register(item);
      groupRef.current.itemsChanged();
    },
    unregister (item) {
      if (registry.unregister(item) && latest.current.isMenu) groupRef.current.itemsChanged();
    },
    changed: () => groupRef.current.bumpVersion(),
  }), [registry]);

  // Where the layout puts each item, read by DtSegmentedControlItem. menu follows overflow: the items register only
  // with overflow="menu".
  const overflowState = useMemo<SegmentedControlOverflowState>(() => ({ menu: isMenu, layout }), [isMenu, layout]);

  // ------------------------------------------------------------------ selection and keys

  // Vue's tabbable fallback runs on mount and after `modelValue` or `disabled` changes are in the DOM.
  const ensureTabbableEffect = useEffectEvent(() => ensureTabbable());
  useLayoutEffect(() => {
    ensureTabbableEffect();
  }, [container, selected, disabled, isMenu]);

  // Vue animates on nextTick, once the new selection is in the DOM. Keeping the pending animation in state makes
  // sure a commit follows, even when a controlling parent keeps the old value.
  const [pendingAnimation, setPendingAnimation] = useState<{ oldRect: DOMRect; value: string } | null>(null);
  // Reads `container` and `orientation` as they are when it runs, as Vue's nextTick callback does.
  const animateIndicator = useEffectEvent((pending: { oldRect: DOMRect; value: string }) => {
    if (!container) return;
    const newEl = container.querySelector<HTMLElement>(
      `[${SEGMENTED_CONTROL_DATA_VALUE_ATTR}="${CSS.escape(pending.value)}"]`,
    );
    if (!newEl) return;
    indicator.animate({
      oldRect: pending.oldRect,
      newEl,
      orientation,
      hideProps: { backgroundColor: 'transparent' },
      indicatorExtra: { backgroundColor: 'var(--button-color-background)' },
      pseudoElement: '::after',
    });
  });
  useLayoutEffect(() => {
    if (pendingAnimation) animateIndicator(pendingAnimation);
  }, [pendingAnimation]);

  // Returns false when the control is disabled or before-change canceled it; true when the value is selected.
  const selectValue = (newValue: string, { animate: shouldAnimate = true }: { animate?: boolean } = {}) => {
    if (disabled) return false;
    if (newValue === selected) return true;
    const beforeChangeEvent = new Event('before-change', { cancelable: true });
    onBeforeChange?.(beforeChangeEvent);
    if (beforeChangeEvent.defaultPrevented) return false;

    indicator.cancel();
    const shouldTransition = shouldAnimate && showIndicatorTransition;
    const old = shouldTransition ? indicator.snapshot('[aria-checked="true"]') : null;

    setSelected(newValue);
    onChange?.(newValue);

    if (old) setPendingAnimation({ oldRect: old.rect, value: newValue });
    return true;
  };

  // The items' select: a promise, settled once the selection is made. (Vue's settles once the indicator animation has started.)
  const selectForItems: SegmentedControlSelect = async (newValue, options) => { selectValue(newValue, options); };

  const setFocus = useCallback((focused: string) => {
    focusedValue.current = focused;
  }, []);

  const groupContext = useMemo<SegmentedControlGroupContext>(
    () => ({ selected, disabled, size, labelClass }),
    [selected, disabled, size, labelClass],
  );

  const getFocusedIndex = (items: HTMLElement[], event: KeyboardEvent<HTMLDivElement>) => {
    // First check event.target — the element that actually has focus
    const target = (event.target as Element).closest<HTMLElement>(SEGMENTED_CONTROL_ITEM_SELECTOR);
    if (target) {
      const targetIdx = items.indexOf(target);
      if (targetIdx !== -1) return targetIdx;
    }
    // Fall back to tracked focusedValue, then aria-checked
    const idx = items.findIndex((el) => {
      const itemValue = el.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR);
      return focusedValue.current ? itemValue === focusedValue.current : el.getAttribute('aria-checked') === 'true';
    });
    return idx === -1 ? 0 : idx;
  };

  const activateItem = (item: HTMLElement) => {
    if (isItemDisabled(item)) return;
    selectValue(item.getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) ?? '');
  };

  const getNavigationIndex = (key: string, currentIndex: number, items: HTMLElement[]) => {
    const isHorizontal = orientation === 'horizontal';
    const nextKey = isHorizontal ? 'ArrowRight' : 'ArrowDown';
    const prevKey = isHorizontal ? 'ArrowLeft' : 'ArrowUp';

    switch (key) {
      case nextKey: return findNextEnabled(items, currentIndex, 1);
      case prevKey: return findNextEnabled(items, currentIndex, -1);
      case 'Home': return findNextEnabled(items, items.length - 1, 1);
      case 'End': return findNextEnabled(items, 0, -1);
      default: return -1;
    }
  };

  // With More showing (overflow="menu"), the arrow cycle ends at More, as in DtTabGroup: past either end of the row,
  // focus goes to More (selecting nothing), and More's own arrows come back (onTriggerArrow). End goes to More too.
  // Disabled items are skipped, as they are without More. Returns true when focus went to More.
  const navigateToMore = (key: string, currentIndex: number, items: HTMLElement[]) => {
    if (!isMenu || !menu.canFocusTrigger()) return false;
    const isHorizontal = orientation === 'horizontal';
    const directions: Record<string, 1 | -1> = {
      [isHorizontal ? 'ArrowRight' : 'ArrowDown']: 1, [isHorizontal ? 'ArrowLeft' : 'ArrowUp']: -1,
    };
    const direction = directions[key];
    const pastEnd = direction && !items.some((item, index) =>
      (direction === 1 ? index > currentIndex : index < currentIndex) && !isItemDisabled(item));
    if (key !== 'End' && !pastEnd) return false;
    menu.focusTrigger();
    return true;
  };

  // Focuses an item as the arrow keys do: with automatic activation, it's selected too.
  function moveFocusTo (items: HTMLElement[], newIndex: number) {
    items[newIndex].focus();

    if (props().activationMode === 'auto') {
      indicator.cancel();
      const itemValue = items[newIndex].getAttribute(SEGMENTED_CONTROL_DATA_VALUE_ATTR) ?? '';
      if (!isItemDisabled(items[newIndex])) {
        selectValue(itemValue, { animate: false });
      }
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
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
  };

  // ------------------------------------------------------------------ the More menu

  const moreName = plainMessage(
    i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TRIGGER_NAME', { count: layout.menu.length }),
  );
  const tooltipText = overflowTooltip ?? i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TOOLTIP');
  // More's visible text in a column. Its accessible name ("More, N options") starts with it.
  const moreText = i18n.$t('DIALTONE_SEGMENTED_CONTROL_OVERFLOW_TRIGGER_TEXT');
  // The Dialtone scrollbar on the menu, as on the other components' own menus: the app's dropdown switch when it's
  // provided as true or false, else on. (The control has no setting of its own.)
  const appScrollbar = useContext(DropdownScrollbarDefaultContext);
  const menuScrollbar = resolveMenuScrollbar(undefined, appScrollbar);
  // aria-controls names the menu by the id it has, the server's after hydration.
  const [menuControls, setMenuControls] = useState(menuId);
  const readMenuControls = useEffectEvent(() => setMenuControls(menu.menuEl()?.id || menuId));
  useLayoutEffect(() => {
    if (open) readMenuControls();
  }, [open]);
  const menuItems = group.menuRecords.map(record => record.item);

  const toggleMenu = () => {
    if (!disabled) menu.setOpen(!open);
  };

  // ------------------------------------------------------------------ picking a row

  // Picks an item from the menu: runs before-change and the selection, closes the menu, and focuses the picked item,
  // which the layout puts in the row.
  const pick = (itemValue: string, key: string | null) => {
    const item = findItem(itemValue);
    if (!open || !item || disabled || item.disabled) return false;
    // Made inert (or inside an inert section) while the menu is open: the menu renders in the body, outside that lock,
    // so it doesn't block the pick itself. The pick doesn't go through, and the menu closes.
    if (headRef.current?.closest('[inert]')) {
      menu.setOpen(false);
      return false;
    }
    if (!selectValue(itemValue, { animate: false })) return false;
    menu.afterPick(key, () => {
      // Vue lays the control out again before this runs (its update comes before nextTick): so does this.
      group.refresh();
      // The picked item still carries the overflow-hidden class (visibility: hidden) until the render that applies
      // the new layout commits, and a hidden element can't take focus: focus it after that commit, as Vue does in
      // nextTick.
      menu.afterCommit(() => {
        const el = item.el;
        if (el?.isConnected && !group.currentLayout().menu.includes(itemValue)) el.focus({ preventScroll: true });
        else menu.focusTrigger();
      });
    });
    return true;
  };

  const onRowClick = (itemValue: string, event: SyntheticEvent<HTMLElement>) => {
    if (!open) event.preventDefault();
    else pick(itemValue, null);
  };

  // Enter and Space on a row (the engine's onRowKeydown hands them here, before DtListItem). Consumed whether or not
  // the pick goes through: a disabled row or a canceled pick doesn't scroll the page.
  function onRowKey (event: OverflowKeyEvent, row: HTMLElement) {
    event.stopPropagation();
    event.preventDefault();
    if (menu.open && !event.repeat) pick(row.dataset.value ?? '', event.key);
  }

  // ------------------------------------------------------------------ lifecycle

  // overflow set or unset after mount: the control renders the other way, measured or not. Not on until the overflow
  // session starts: the every-render refresh below waits for it.
  const started = useRef(false);
  const closeMenu = useEffectEvent(() => menu.setOpen(false));
  const startOverflow = useEffectEvent(() => {
    started.current = true;
    group.start();
  });
  const stopOverflow = useEffectEvent(() => {
    started.current = false;
    menu.setOpen(false);
    group.stop();
  });
  useLayoutEffect(() => {
    if (!isMenu) return;
    startOverflow();
    return () => stopOverflow();
  }, [isMenu]);

  // A disabled control's menu closes.
  useLayoutEffect(() => {
    if (disabled) closeMenu();
  }, [disabled]);

  // While the menu is open, it closes once the control (or a section around it) is made inert: it renders in the body,
  // outside that lock. inert comes from the attribute (the property reflects to it); a modal dialog makes the menu
  // inert too. Watched only while the menu is open.
  useEffect(() => {
    const head = headRef.current;
    if (!open || !head || typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      if (head.closest('[inert]')) closeMenu();
    });
    observer.observe(head.ownerDocument.documentElement, {
      subtree: true, attributes: true, attributeFilter: ['inert'],
    });
    return () => observer.disconnect();
  }, [open]);

  // The cap unset in a column with overflow="menu": the column is measured again with every item in it, as it was
  // capped, and with no set height it may have shrunk to the cap's items.
  const previousMaxVisible = useRef(maxVisible);
  const onMaxVisibleChange = useEffectEvent(() => {
    const previous = previousMaxVisible.current;
    if (previous === maxVisible) return;
    previousMaxVisible.current = maxVisible;
    if (!isMenu || !started.current || !isVertical || maxVisible !== undefined || previous === undefined) return;
    group.restart();
    group.showEveryItem();
  });
  useLayoutEffect(() => {
    onMaxVisibleChange();
  }, [maxVisible]);

  // More's reserve holds within one size and orientation; a new one measures again.
  const previousShape = useRef({ size, orientation });
  const onShapeChange = useEffectEvent(() => {
    const previous = previousShape.current;
    if (previous.size === size && previous.orientation === orientation) return;
    previousShape.current = { size, orientation };
    if (!isMenu || !started.current) return;
    group.restart();
    // Every item in the row until it's measured again.
    if (isVertical || orientation !== previous.orientation) group.showEveryItem();
  });
  useLayoutEffect(() => {
    onShapeChange();
  }, [size, orientation]);

  // The items render in this component's children, and a new selection re-renders it too: a keyed reorder, a new item
  // set or a new selection updates it. The menu's highlight stays on the same row. Vue's onUpdated: every render.
  useLayoutEffect(() => {
    if (!started.current) return;
    group.refresh();
    menu.resyncHighlight();
  });

  const containerClasses = cx(
    'd-segmented-control',
    modifierOf(SEGMENTED_CONTROL_SIZE_MODIFIERS, String(size)),
    {
      'd-segmented-control--hide-divider': !showDivider,
      'd-segmented-control--borderless': borderless,
      'd-segmented-control--vertical': isVertical,
      'd-segmented-control--spread-evenly': spread === 'evenly' && orientation === 'horizontal',
    },
  );

  // The radiogroup's attributes and listeners: the control's own keydown first, then the consumer's, as when they fell
  // through to the root.
  const radiogroupProps = {
    id: controlId,
    align: 'stretch' as const,
    direction: isVertical ? 'column' as const : 'row' as const,
    role: 'radiogroup',
    // Vue resolves an `aria-label` attribute to the `ariaLabel` prop, and the prop wins when both are set.
    'aria-label': ariaLabel ?? ariaLabelAttr,
    'aria-orientation': orientation,
    'data-qa': 'dt-segmented-control',
  };
  const onRadiogroupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    handleKeyDown(event);
    onKeyDown?.(event);
  };

  let control: ReactNode;
  if (!isMenu) {
    control = (
      <DtStack
        {...radiogroupProps}
        className={cx(containerClasses, className)}
        style={style}
        {...attrs}
        onKeyDown={onRadiogroupKeyDown}
        ref={rootRef}
      >
        {children}
      </DtStack>
    );
  } else {
    // Attributes are routed by hand: with overflow="menu", the box that holds the radiogroup and More takes the
    // consumer's className and style, and the attributes that apply to the whole control (boxAttrs), so More follows
    // them too. Every attribute and listener but className and style goes to the radiogroup, as without overflow.
    control = (
      <div
        ref={headRef}
        className={cx(
          containerClasses,
          'd-segmented-control--overflow-menu',
          { 'd-segmented-control--overflow-pending': group.pending },
          className,
        )}
        style={style}
        {...boxAttrs(attrs as Record<string, unknown>)}
        data-qa="dt-segmented-control-overflow"
      >
        <DtStack
          {...radiogroupProps}
          className="d-segmented-control__group"
          style={lockStyle}
          {...attrs}
          onKeyDown={onRadiogroupKeyDown}
          ref={rootRef}
        >
          {children}
        </DtStack>
        <div
          ref={setMoreWrapper}
          className={cx('d-segmented-control__more', { 'd-segmented-control__more--hidden': !layout.overflow })}
          data-qa="dt-segmented-control-more"
          onKeyDownCapture={menu.onRowKeydown}
          onBlur={(event: ReactFocusEvent<HTMLElement>) => menu.onWrapperFocusout(event)}
        >
          <DtDropdown
            id={menuId}
            apiRef={dropdownRef}
            open={open}
            modal={false}
            appendTo={menu.inBody ? 'body' : (moreEl || 'parent')}
            contentMode={menu.menuMode}
            placement={menu.defaultPlacement as never}
            fallbackPlacements={menu.defaultFallbackPlacements as never}
            maxHeight={OVERFLOW_MENU_MAX_HEIGHT}
            maxWidth={OVERFLOW_MENU_MAX_WIDTH}
            scrollbar={menuScrollbar}
            initialHighlightId={menu.initialHighlightId}
            forwardAnchorArrowKeys
            sticky="reference"
            onOpenChange={menu.onUpdateOpen}
            onOpened={group.onMenuOpened}
            onKeyDown={menu.onMenuKeydown}
            anchor={() => (
              <DtTooltip
                message={tooltipText}
                enabled={!open}
                placement="top"
                fallbackPlacements={MORE_TOOLTIP_FALLBACKS}
                anchor={(
                  <DtButton
                    className="d-segmented-control__item d-segmented-control__more-trigger"
                    kind="muted"
                    importance="clear"
                    size={size}
                    active={open}
                    disabled={disabled}
                    aria-label={moreName}
                    aria-haspopup="menu"
                    aria-expanded={open}
                    aria-controls={open ? menuControls : undefined}
                    data-qa="dt-segmented-control-more-trigger"
                    onClick={toggleMenu}
                    // A chevron in a row; "More" and a chevron toward the menu (the inline end) in a column.
                    startIcon={isVertical ? undefined : ({ iconSize }) => <DtIconChevronDown size={iconSize} />}
                    endIcon={isVertical
                      ? ({ iconSize }) => (
                          <DtIconChevronRight className="d-segmented-control__more-chevron" size={iconSize} />
                        )
                      : undefined}
                  >
                    {isVertical ? moreText : undefined}
                  </DtButton>
                )}
              />
            )}
            list={() => menuItems.map(item => (
              <DtSegmentedControlMenuRow
                key={item.value}
                item={item}
                rowId={rowId(item.value)}
                disabled={disabled || item.disabled}
                onSelect={event => onRowClick(item.value, event)}
              />
            ))}
          />
        </div>
      </div>
    );
  }

  return (
    <SEGMENTED_CONTROL_CONTEXT_KEY.Provider value={groupContext}>
      <SEGMENTED_CONTROL_SELECT_KEY.Provider value={selectForItems}>
        <SEGMENTED_CONTROL_FOCUS_KEY.Provider value={setFocus}>
          <SEGMENTED_CONTROL_REGISTRY_KEY.Provider value={registryApi}>
            <SEGMENTED_CONTROL_OVERFLOW_KEY.Provider value={overflowState}>
              {control}
            </SEGMENTED_CONTROL_OVERFLOW_KEY.Provider>
          </SEGMENTED_CONTROL_REGISTRY_KEY.Provider>
        </SEGMENTED_CONTROL_FOCUS_KEY.Provider>
      </SEGMENTED_CONTROL_SELECT_KEY.Provider>
    </SEGMENTED_CONTROL_CONTEXT_KEY.Provider>
  );
}
