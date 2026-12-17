import { createContext, useContext, type ReactNode, type SyntheticEvent } from 'react';
import type { OverflowRegistryItem } from '../../common/overflow-registry';
import type { SlotProp } from '../../common/slots';
import type { DtButtonIconSlotScope } from '../Button/Button';
import type { TabGroupKind, TabListSize, TabOrientation, TabSpread } from './TabsConstants';

/** What DtTabGroup shares with its tabs and panels: Vue's injected `groupContext`. */
export interface TabGroupState {
  /** The id of the displayed tab panel. */
  selected: string;
  /** Whether the whole group is disabled. */
  disabled: boolean;
  size: TabListSize;
  kind: TabGroupKind;
  outlined: boolean;
  orientation: TabOrientation;
  spread: TabSpread;
  /** The last-focused tab's id, for the roving tabindex. */
  focusedTabId: string | null;
}

/**
 * A mounted DtTab as the group sees it: Vue's registered component instance (`$el`, `$attrs`, `$slots` and its props),
 * as one stable record per tab that holds the tab's latest props. Read it when needed; it isn't state.
 */
export interface TabRecord extends OverflowRegistryItem {
  /** The tab's root element (Vue's `$el`). */
  el: HTMLElement | null;
  id: string;
  /** Unset in a navigation group, which has no panels. */
  panelId: string | undefined;
  /** The tab's `ariaLabel` prop. */
  ariaLabel: string;
  /** The tab's own disabled state, or the group's. */
  isDisabled: boolean;
  /** DtButton's rule: a link, with `to` or `href`. */
  hasDestination: boolean;
  /** The attributes passed through to the tab's DtButton (Vue's `$attrs`). */
  attrs: Record<string, unknown>;
  /** The tab's own click handler, which a pick from the More menu runs as Vue's `tab.$emit('click', event)`. */
  onClick?(event: SyntheticEvent): void;
  /** The tab's slots (Vue's `$slots`), as props. */
  slots: {
    children?: ReactNode;
    leading?: ReactNode;
    trailing?: ReactNode;
    startIcon?: SlotProp<DtButtonIconSlotScope>;
    endIcon?: SlotProp<DtButtonIconSlotScope>;
    blockStartIcon?: SlotProp<DtButtonIconSlotScope>;
    blockEndIcon?: SlotProp<DtButtonIconSlotScope>;
  };
}

/** The group's side of the tabs' registration: Vue's `tabRegistry`. */
export interface TabRegistryApi {
  register: (tab: TabRecord) => void;
  unregister: (tab: TabRecord) => void;
  /**
   * A registered tab's label, id, disabled state or link changed: the More menu's rows follow it, and so does a
   * navigation group's Tab stop.
   */
  changed: () => void;
}

/** Read by DtTab: Vue's injected `tabNavigationContext`. */
export interface TabNavigationState {
  navigation: boolean;
  /** With navigation and no current tab, the tab Tab reaches (the first enabled one). */
  fallbackTabId: string | null;
}

/** Read by DtTab in overflow="menu" only: Vue's injected `tabOverflowContext`. */
export interface TabOverflowState {
  menu: boolean;
  /** The ids of the tabs in the More menu. */
  hidden: Record<string, true>;
  /** The selected tab shortened to fit beside More, and its size. */
  truncate: { id: string; size: number } | null;
  positions: Record<string, { posinset: number; setsize: number }>;
  /** undefined until the menu's first layout; null when no tab is in the row (More alone). */
  tabStopId: string | null | undefined;
}

export const DEFAULT_TAB_OVERFLOW_STATE: TabOverflowState = {
  menu: false, hidden: {}, truncate: null, positions: {}, tabStopId: undefined,
};

export interface TabGroupContextValue {
  /** Vue's `groupContext`. */
  groupContext: TabGroupState;
  /** Vue's `setFocus`: records the focused tab's id (or null). */
  setFocus: (focusId: string | null) => void;
  /**
   * Selects a tab panel by id. Vue's DtTab assigns `groupContext.selected` itself when it mounts `selected`; a React
   * context can't be written to, so the group passes this setter.
   */
  setSelected: (panelId: string) => void;
  /** Vue's `tabRegistry`; none (as Vue's inject default, null) outside a group. */
  tabRegistry?: TabRegistryApi | null;
  /** Vue's `tabOverflowContext`; none (null) outside a group. */
  overflowContext?: TabOverflowState | null;
  /** Vue's `tabNavigationContext`; none (null) outside a group. */
  navigationContext?: TabNavigationState | null;
}

/** DtTabGroup's initial `provideObj`, for a tab or panel rendered outside a group. */
export const DEFAULT_TAB_GROUP_STATE: TabGroupState = {
  selected: '',
  disabled: false,
  size: 300,
  kind: 'default',
  outlined: false,
  orientation: 'horizontal',
  spread: 'none',
  focusedTabId: null,
};

export const TabGroupContext = createContext<TabGroupContextValue>({
  groupContext: DEFAULT_TAB_GROUP_STATE,
  setFocus: () => {},
  setSelected: () => {},
  tabRegistry: null,
  overflowContext: null,
  navigationContext: null,
});

export const useTabGroupContext = () => useContext(TabGroupContext);

/** What DtTabGroupMenu shares with the More trigger: Vue's provided `tabOverflowTrigger`. */
export interface TabOverflowTrigger {
  count: number;
  open: boolean;
  size: TabListSize;
  disabled: boolean;
  /** The id of the menu, for aria-controls. */
  controls: string;
  collapsedName: string;
  /** When only More shows, the default trigger shows the selected tab's label. */
  collapsedText: string;
  /** ...and the selected tab itself, whose start icon the default trigger shows too. */
  collapsedTab: TabRecord | null;
  pending: boolean;
  toggle: () => void;
}

/** Null outside a group with overflow="menu". */
export const TabOverflowTriggerContext = createContext<TabOverflowTrigger | null>(null);
