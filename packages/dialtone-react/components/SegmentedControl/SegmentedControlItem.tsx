import {
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import type { SlotProp } from '../../common/slots';
import { DtButton, type DtButtonIconSlotScope, type DtButtonProps } from '../Button';
import {
  SEGMENTED_CONTROL_CONTEXT_KEY,
  SEGMENTED_CONTROL_FOCUS_KEY,
  SEGMENTED_CONTROL_OVERFLOW_KEY,
  SEGMENTED_CONTROL_REGISTRY_KEY,
  SEGMENTED_CONTROL_SELECT_KEY,
  type SegmentedControlItemRecord,
} from './SegmentedControlConstants';
import { itemName } from './modules/SegmentedControlItemName';

type ItemElement = HTMLButtonElement | HTMLAnchorElement;

interface DtSegmentedControlItemOwnProps {
  /** Unique value for this item, used for selection matching with the group's `value`. */
  value: string;

  /**
   * Accessible name for the button (aria-label). Visible text comes from children, not this prop.
   * Required for icon-only items. With overflow="menu", an icon-only item's More menu row shows it as its text.
   */
  ariaLabel?: string;

  /** Disables this individual item. */
  disabled?: boolean;

  /**
   * Custom class for this item's label container.
   * Overrides the parent's labelClass when provided.
   */
  labelClass?: ClassValue;

  /** Custom class for the icon container above the label. */
  blockStartIconClass?: ClassValue;

  /** Custom class for the icon container below the label. */
  blockEndIconClass?: ClassValue;

  /** Label text content */
  children?: ReactNode;

  /** Icon displayed above the label. Receives `{ iconSize }`. */
  blockStartIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed at the inline-start (aka left) of the label. Receives `{ iconSize }`. */
  startIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed at the inline-end (aka right) of the label. Receives `{ iconSize }`. */
  endIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed below the label. Receives `{ iconSize }`. */
  blockEndIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Content rendered before the label (e.g. badges, indicators). */
  leading?: ReactNode;

  /** Content rendered after the label (e.g. badges, counts). */
  trailing?: ReactNode;

  /** Native button click event. */
  onClick?: (event: MouseEvent<ItemElement>) => void;

  /** Native button focus event. */
  onFocus?: (event: FocusEvent<ItemElement>) => void;

  /** The rendered button. */
  ref?: Ref<ItemElement>;
}

/** Own props, plus DtButton's (Vue's `$attrs`, bound to the button): `trailingClass`, `leadingClass` and so on. */
export type DtSegmentedControlItemProps = DtSegmentedControlItemOwnProps &
  Omit<DtButtonProps, keyof DtSegmentedControlItemOwnProps>;

/**
 * One option of a DtSegmentedControl: a DtButton with the radio role, whose state comes from the group.
 * @see https://dialtone.dialpad.com/components/segmented-control.html
 */
export function DtSegmentedControlItem ({
  value,
  ariaLabel: ariaLabelProp,
  disabled = false,
  labelClass,
  blockStartIconClass = '',
  blockEndIconClass = '',
  children,
  blockStartIcon,
  startIcon,
  endIcon,
  blockEndIcon,
  leading,
  trailing,
  className,
  onClick,
  onFocus,
  ref,
  'aria-label': ariaLabelAttr,
  ...attrs
}: DtSegmentedControlItemProps) {
  // Vue resolves an `aria-label` attribute to the `ariaLabel` prop, and the prop wins when both are set.
  const ariaLabel = itemName({ ariaLabel: ariaLabelProp ?? ariaLabelAttr });
  const groupContext = useContext(SEGMENTED_CONTROL_CONTEXT_KEY);
  const selectValue = useContext(SEGMENTED_CONTROL_SELECT_KEY);
  const setFocus = useContext(SEGMENTED_CONTROL_FOCUS_KEY);
  const registry = useContext(SEGMENTED_CONTROL_REGISTRY_KEY);
  const overflow = useContext(SEGMENTED_CONTROL_OVERFLOW_KEY);

  const isSelected = groupContext.selected === value;
  const isDisabled = groupContext.disabled || disabled;

  // The record the control reads with overflow="menu" (Vue's registered instance): one per item, holding the latest
  // props. Updated in a layout effect on every render, which runs before the control's own.
  const recordRef = useRef<SegmentedControlItemRecord>({ el: null, value, ariaLabel, disabled, slots: {} });
  const setElement = useCallback((el: ItemElement | null) => {
    recordRef.current.el = el;
    // React 19 calls the cleanup a callback ref returns on detach instead of calling it with null, so this returns
    // the consumer's, or detaches the ref itself when there is none.
    const cleanup = typeof ref === 'function' ? ref(el) : undefined;
    if (ref && typeof ref !== 'function') ref.current = el;
    return () => {
      recordRef.current.el = null;
      if (typeof cleanup === 'function') cleanup();
      else if (typeof ref === 'function') ref(null);
      else if (ref) ref.current = null;
    };
  }, [ref]);
  useLayoutEffect(() => {
    Object.assign(recordRef.current, {
      value,
      ariaLabel,
      disabled,
      slots: { children, leading, trailing, startIcon, endIcon, blockStartIcon, blockEndIcon },
    });
  });

  // With overflow="menu", the control reads its items in written order from this registration (the control switching
  // overflow on or off renders its items again). Unregistered after unmount, not before: an item leaving through a
  // transition is still in the row until it ends.
  const inMenuMode = Boolean(overflow?.menu);
  const latestRegistration = useRef<{ registry: typeof registry } | null>(null);
  useLayoutEffect(() => {
    if (!inMenuMode) return;
    const record = recordRef.current;
    const registration = { registry };
    latestRegistration.current = registration;
    registry?.register(record);
    return () => {
      // Vue unregisters in `unmounted`, once the element has left the document, so the registry drops the item at once
      // and the More menu loses its row. React runs this cleanup before it removes the element, which the registry
      // would take for an item leaving through a transition: wait until it's removed. Skipped when the item registered
      // again meanwhile (StrictMode's second mount).
      queueMicrotask(() => {
        const latest = latestRegistration.current;
        if (latest !== registration && latest?.registry === registry) return;
        registry?.unregister(record);
      });
    };
  }, [registry, inMenuMode]);

  // The More menu's rows follow what a row shows of the item: its aria-label and state.
  const tracked = [ariaLabel, disabled];
  const lastTracked = useRef(tracked);
  useLayoutEffect(() => {
    const last = lastTracked.current;
    if (tracked.every((tracked, i) => Object.is(tracked, last[i]))) return;
    lastTracked.current = tracked;
    if (inMenuMode) registry?.changed();
  });

  // A row also shows the item's slot content, which Vue's rows follow reactively. Slot values are new elements on
  // every render of whoever owns them, so compare identities after the first run.
  const slotsMounted = useRef(false);
  useLayoutEffect(() => {
    if (!slotsMounted.current) {
      slotsMounted.current = true;
      return;
    }
    if (inMenuMode) registry?.changed();
  }, [children, leading, trailing, startIcon, endIcon, blockStartIcon, blockEndIcon, registry, inMenuMode]);

  // With overflow="menu", where the layout (the overflow core's) puts this item: in the row or the More menu, and its
  // place in the whole set.
  const layout = overflow?.menu ? overflow.layout : null;
  const index = layout ? layout.order.indexOf(value) : -1;
  const position = layout && index !== -1 ? { posinset: index + 1, setsize: layout.order.length } : undefined;
  const overflowClasses = layout
    ? {
        'd-segmented-control__item--overflow-hidden': layout.menu.includes(value),
        // More's neighbor, and the last item before the pinned selection (the hidden items sit between them in the
        // DOM).
        'd-segmented-control__item--overflow-last': layout.overflow && layout.visible.at(-1) === value,
        'd-segmented-control__item--overflow-pinned': layout.pinned !== null && layout.pinned === value,
        'd-segmented-control__item--overflow-before-pinned': layout.pinned !== null && layout.visible.at(-2) === value,
      }
    : undefined;

  const handleClick = (event: MouseEvent<ItemElement>) => {
    if (!isDisabled) selectValue(value);
    onClick?.(event);
  };

  const handleFocus = (event: FocusEvent<ItemElement>) => {
    setFocus(value);
    onFocus?.(event);
  };

  return (
    <DtButton
      className={cx('d-segmented-control__item', overflowClasses, className)}
      role="radio"
      aria-posinset={position?.posinset}
      aria-setsize={position?.setsize}
      aria-checked={String(isSelected) as 'true' | 'false'}
      tabIndex={isSelected && !isDisabled ? 0 : -1}
      active={isSelected}
      disabled={isDisabled}
      aria-disabled={isDisabled ? 'true' : undefined}
      aria-label={ariaLabel}
      labelClass={['d-segmented-control__item-label', labelClass ?? groupContext.labelClass]}
      blockStartIconClass={blockStartIconClass}
      blockEndIconClass={blockEndIconClass}
      data-value={value}
      kind="muted"
      importance="clear"
      size={groupContext.size}
      data-qa="dt-segmented-control-item"
      blockStartIcon={blockStartIcon}
      startIcon={startIcon}
      endIcon={endIcon}
      blockEndIcon={blockEndIcon}
      leading={leading}
      trailing={trailing}
      {...attrs}
      onClick={handleClick}
      onFocus={handleFocus}
      ref={setElement}
    >
      {children}
    </DtButton>
  );
}
