import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn } from '../../common/dev';
import type { SlotProp } from '../../common/slots';
import { DtButton, type DtButtonIconSlotScope, type DtButtonProps } from '../Button/Button';
import type { ButtonSize } from '../Button/ButtonConstants';
import { useTabGroupContext, type TabRecord } from './TabGroupContext';

type TabElement = HTMLButtonElement | HTMLAnchorElement;

interface DtTabOwnProps {
  /** Id of the tab */
  id: string;

  /** Id of the associated content panel. Required, except in a group with `navigation`, which has no panels. */
  panelId?: string | null;

  /**
   * Accessible name for the tab (aria-label). Visible text comes from the default slot, not this prop.
   * Required for an icon-only tab. With overflow="menu", an icon-only tab's More menu row shows it as its text.
   */
  ariaLabel?: string;

  /**
   * Controls the state of the tab
   * @values true, false
   */
  selected?: boolean;

  /**
   * If true, disables the tab
   * @values true, false
   */
  disabled?: boolean;

  /** Used to customize the tab element */
  tabClass?: ClassValue;

  /** Used to customize the label container */
  labelClass?: ClassValue;

  /** Used to customize the leading container */
  leadingClass?: ClassValue;

  /** Used to customize the trailing container */
  trailingClass?: ClassValue;

  /** Used to customize the icon container above the label */
  blockStartIconClass?: ClassValue;

  /** Used to customize the icon container below the label */
  blockEndIconClass?: ClassValue;

  /** default slot, defaults contains dt-button */
  children?: ReactNode;

  /** Icon displayed above the label. Receives `{ iconSize }`. */
  blockStartIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed at the start (aka left) of the tab */
  startIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed at the end (aka right) of the tab */
  endIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Icon displayed below the label. Receives `{ iconSize }`. */
  blockEndIcon?: SlotProp<DtButtonIconSlotScope>;

  /** Content at the start of the tab, before the label */
  leading?: ReactNode;

  /** Content at the end of the tab, after the label */
  trailing?: ReactNode;

  /** Native button focus event */
  onFocus?: (event: FocusEvent<TabElement>) => void;

  /** Native button click event */
  onClick?: (event: MouseEvent<TabElement>) => void;


  /** The tab's `<button>`. */
  ref?: Ref<TabElement>;
}

/**
 * Other attributes go to the tab's DtButton, as Vue's `$attrs` do; the group decides its kind, importance, active
 * state and size.
 */
export type DtTabProps = DtTabOwnProps &
  Omit<DtButtonProps, keyof DtTabOwnProps | 'importance' | 'kind' | 'active' | 'size'>;

/**
 * Tabs allow users to navigation between grouped content in different views while within the same page context.
 * In a DtTabGroup with `navigation`, a tab is a link: give it `href`, or `to` for the app's router.
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export function DtTab ({
  id,
  panelId: panelIdProp,
  // Vue's resolved name falls back to the deprecated label's default, ''.
  ariaLabel = '',
  selected = false,
  disabled = false,
  tabClass = '',
  labelClass = '',
  leadingClass = '',
  trailingClass = '',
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
  onFocus,
  onClick,
  ref,
  ...attrs
}: DtTabProps) {
  const {
    groupContext, setFocus, setSelected, tabRegistry, overflowContext, navigationContext,
  } = useTabGroupContext();
  const panelId = panelIdProp ?? undefined;

  const isDisabled = groupContext.disabled || disabled;
  const isNavigation = Boolean(navigationContext?.navigation);
  // What the group's `selected` names this tab by: its panel, or in a navigation group, its id.
  const selectionKey = isNavigation ? id : panelId;
  const isSelected = groupContext.selected === selectionKey;
  // DtButton's rule: a link with `to` or `href`.
  const hasDestination = Boolean(attrs.to || attrs.href);
  // Disabled by its prop or its aria-disabled, as the group reads it in the row and the More menu (tabDisabled).
  const isTabDisabled = isDisabled || String(attrs['aria-disabled']) === 'true';
  // A disabled link in a navigation group takes DtButton's disabled link: no destination, so it can't be followed.
  // It keeps its place in the arrow keys, as a disabled tab does.
  const isDisabledLink = isNavigation && hasDestination && isTabDisabled;
  // In a navigation group a tab is a link, with no role of its own. A role passed down replaces the one DtButton gives
  // a disabled link (an anchor with no href), so that one is passed again.
  const tabRole = !isNavigation ? 'tab' : (isDisabledLink ? 'link' : undefined);
  const focusedId = groupContext.focusedTabId;
  // In a navigation group with no current tab (a route no tab stands for), the group names the tab Tab reaches.
  const isFocusTarget = focusedId
    ? focusedId === id
    : isSelected || (isNavigation && navigationContext?.fallbackTabId === id);

  // overflow="menu" only: the group decides which tabs are in the row; everything below is unset otherwise.
  const inMenuMode = Boolean(overflowContext?.menu);
  const isOverflowHidden = inMenuMode && Object.hasOwn(overflowContext?.hidden ?? {}, id);
  const truncatedSize = inMenuMode && overflowContext?.truncate?.id === id ? overflowContext.truncate.size : 0;
  // A link takes no set position (aria-posinset isn't allowed on links).
  const overflowPosition = inMenuMode && !isNavigation && overflowContext &&
    Object.hasOwn(overflowContext.positions, id)
    ? overflowContext.positions[id]
    : undefined;
  // In menu mode the group names the one tab Tab reaches, and a hidden tab is never it. Until the group has laid out
  // the row, the usual rule names it (the selected or focused tab).
  const tabIndex = inMenuMode && overflowContext?.tabStopId !== undefined
    ? (overflowContext.tabStopId === id ? 0 : -1)
    : (isFocusTarget ? 0 : -1);
  // In menu mode the group's tab stop wins over a tabindex passed to the tab, in any spelling. In a navigation group
  // the current tab is marked as the page, unless the tab is given its own aria-current. The key is set on every tab,
  // so it replaces a router link's own aria-current (its exact match): the group decides the current page.
  const ownAttrs = inMenuMode
    ? Object.fromEntries(Object.entries(attrs).filter(([key]) => key.toLowerCase() !== 'tabindex'))
    : attrs;
  const forwardedAttrs = isNavigation
    ? { 'aria-current': isSelected ? 'page' : undefined, ...ownAttrs }
    : ownAttrs;
  const { style: attrsStyle, ...otherAttrs } = forwardedAttrs as { style?: CSSProperties } & Record<string, unknown>;
  const buttonSize = groupContext.size === 'default' ? undefined : groupContext.size as ButtonSize;

  const buttonKind = () => {
    if (groupContext.outlined) return groupContext.kind === 'muted' ? 'muted' : 'default';
    if (groupContext.kind === 'muted') return 'muted';
    return isSelected ? 'default' : 'muted';
  };

  const buttonImportance = groupContext.outlined && isSelected ? 'outlined' : 'clear';

  const buttonActive = !groupContext.outlined && groupContext.kind === 'muted' && isSelected;

  // The record the group reads (Vue's registered instance): one per tab, holding the latest props. Updated in a layout
  // effect on every render, which runs before the group's own.
  const recordRef = useRef<TabRecord>({
    el: null, id, panelId, ariaLabel, isDisabled, hasDestination, attrs: {}, slots: {},
  });
  const setElement = useCallback((el: TabElement | null) => {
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
      id,
      panelId,
      ariaLabel,
      isDisabled,
      hasDestination,
      attrs: ownAttrs,
      onClick,
      slots: { children, leading, trailing, startIcon, endIcon, blockStartIcon, blockEndIcon },
    });
  });

  // Vue's mounted(): a tab mounted `selected` selects its panel, once per instance. The ref keeps it to the mount, as
  // in Vue: a later change of `selected` or `panelId` doesn't select the panel. Then it registers with the group, and
  // unregisters after it's unmounted (Vue's `unmounted`; a tab leaving through a transition stays until it ends).
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (mounted.current) return;
    mounted.current = true;
    if (selected) setSelected(selectionKey ?? '');
  }, [selected, selectionKey, setSelected]);

  // As Vue's required-prop check did before navigation made panelId optional: unset or null, at creation or later.
  // Once per value, so StrictMode's second effect run doesn't warn again.
  const checkedPanelId = useRef<{ value: string | null | undefined } | null>(null);
  useEffect(() => {
    if (checkedPanelId.current && Object.is(checkedPanelId.current.value, panelIdProp)) return;
    checkedPanelId.current = { value: panelIdProp };
    if (panelIdProp == null && !isNavigation) {
      devWarn('DtTab: panelId is required, except in a DtTabGroup with navigation.');
    }
  }, [panelIdProp, isNavigation]);
  useLayoutEffect(() => {
    const record = recordRef.current;
    tabRegistry?.register(record);
    return () => tabRegistry?.unregister(record);
  }, [tabRegistry]);

  // The More menu's rows follow what a row shows of the tab: its name, state and link.
  // Each field is compared on its own with Object.is, never joined into a string (values containing a separator would
  // collide), and `to` can be a route object (circular, or holding a bigint), so it's compared by identity too.
  const tracked = [
    id, panelId, ariaLabel, isDisabled, attrs['aria-controls'], attrs['aria-label'], attrs['aria-disabled'], attrs.href,
    attrs.target, attrs.rel, attrs.replace, attrs.referrerPolicy ?? (attrs as Record<string, unknown>).referrerpolicy,
    attrs.to, attrs['aria-current'], (attrs as Record<string, unknown>).ariaCurrent,
  ];
  const lastTracked = useRef(tracked);
  useLayoutEffect(() => {
    const last = lastTracked.current;
    if (last.length === tracked.length && tracked.every((value, i) => Object.is(value, last[i]))) return;
    lastTracked.current = tracked;
    tabRegistry?.changed();
  });

  // A row also shows the tab's slot content, which Vue's rows follow reactively. Slot values are new elements on every
  // render of whoever owns them, so compare identities: a re-render of this tab alone (same props) refreshes nothing.
  const slotsMounted = useRef(false);
  useLayoutEffect(() => {
    if (!slotsMounted.current) {
      slotsMounted.current = true;
      return;
    }
    tabRegistry?.changed();
  }, [children, leading, trailing, startIcon, endIcon, blockStartIcon, blockEndIcon, tabRegistry]);

  // Keyboard navigation starts from the remembered tab, so it follows a renamed tab.
  const previousId = useRef(id);
  useLayoutEffect(() => {
    const oldId = previousId.current;
    previousId.current = id;
    if (oldId !== id && groupContext.focusedTabId === oldId) setFocus(id);
  }, [id, groupContext.focusedTabId, setFocus]);

  // Vue's beforeUnmount(): a removed tab hands back the roving focus.
  const onUnmount = useEffectEvent(() => {
    if (groupContext.focusedTabId === id) setFocus(null);
  });
  useEffect(() => () => onUnmount(), []);

  const handleFocus = (event: FocusEvent<TabElement>) => {
    setFocus(id);
    onFocus?.(event);
  };

  return (
    <DtButton
      id={`dt-tab-${id}`}
      className={cx(
        'd-tablist__item',
        tabClass,
        { 'd-tablist__item--vertical': groupContext.orientation === 'vertical' },
        { 'd-btn--disabled': isDisabled },
        { 'd-tab--is-selected': !groupContext.outlined && groupContext.kind !== 'muted' && isSelected },
        inMenuMode && {
          'd-tablist__item--overflow-hidden': isOverflowHidden,
          'd-tablist__item--overflow-truncated': Boolean(truncatedSize),
        },
        className,
      )}
      style={truncatedSize ? { maxInlineSize: `${truncatedSize}px`, ...attrsStyle } : attrsStyle}
      importance={buttonImportance}
      kind={buttonKind()}
      active={buttonActive}
      size={buttonSize}
      disabled={isDisabledLink}
      role={tabRole}
      aria-selected={isNavigation ? undefined : `${isSelected}`}
      aria-controls={isNavigation ? undefined : `dt-panel-${panelId}`}
      aria-label={ariaLabel}
      aria-disabled={isDisabled ? 'true' : undefined}
      aria-posinset={overflowPosition?.posinset}
      aria-setsize={overflowPosition?.setsize}
      labelClass={labelClass}
      blockStartIconClass={blockStartIconClass}
      blockEndIconClass={blockEndIconClass}
      leadingClass={leadingClass}
      trailingClass={trailingClass}
      data-qa="dt-tab"
      tabIndex={tabIndex}
      blockStartIcon={blockStartIcon}
      startIcon={startIcon}
      endIcon={endIcon}
      blockEndIcon={blockEndIcon}
      leading={leading}
      trailing={trailing}
      {...otherAttrs}
      onFocus={handleFocus}
      onClick={onClick}
      ref={setElement}
    >
      {children}
    </DtButton>
  );
}
