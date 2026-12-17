import { createContext, useContext } from 'react';
import { DT_BOX_LAYOUT_VALUES } from '../Box/BoxConstants';

// DtStack's gap stops, capped at 200 (16px).
export const CHOICE_CARD_GAPS = ['0', '1', '25', '50', '75', '100', '125', '150', '175', '200'] as const;
// Same values as DtBox's minInlineSize.
export const CHOICE_CARD_ITEM_MIN_INLINE_SIZES = DT_BOX_LAYOUT_VALUES;

export const CHOICE_CARD_CONTROL_POSITIONS = ['start', 'end'] as const;
export const CHOICE_CARD_LAYOUTS = ['vertical', 'horizontal', 'grid'] as const;

export const CHOICE_CARD_DEFAULT_GAP = '100';
export const CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE = '250';

export type ChoiceCardGap = typeof CHOICE_CARD_GAPS[number];
export type ChoiceCardItemMinInlineSize = typeof CHOICE_CARD_ITEM_MIN_INLINE_SIZES[number];
export type ChoiceCardControlPosition = typeof CHOICE_CARD_CONTROL_POSITIONS[number];
export type ChoiceCardLayout = typeof CHOICE_CARD_LAYOUTS[number];
export type ChoiceCardValue = string | number;

/** What a card tells the group about itself: the group reads it for layout, focus, validity and warnings. */
export interface ChoiceCardRegistration {
  getElement: () => HTMLElement | null;
  getInput: () => HTMLInputElement | null;
  getValue: () => ChoiceCardValue;
  /** The card's own disabled prop, not the group's. */
  isDisabled: () => boolean;
  hasStart: () => boolean;
  /** Puts the details fieldset's disabled state in line with the group's current selection, before a render. */
  refreshEligibility: (isSelectedNow: (value: ChoiceCardValue) => boolean) => void;
}

/** What DtChoiceCardGroup provides to its cards (Vue's `DT_CHOICE_CARD_GROUP_CONTEXT`). */
export interface ChoiceCardGroupContextValue {
  name: string;
  multiple: boolean;
  /** The fieldset does the disabling; cards read this for their disabled styling. */
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  maxReached: boolean;
  messagesId: string | undefined;
  isSelected: (value: ChoiceCardValue) => boolean;
  getCheckedInput: () => HTMLInputElement | null;
  focusAvailableInput: () => void;
  restoreFocus: () => void;
  select: (value: ChoiceCardValue, checked: boolean) => void;
  register: (item: ChoiceCardRegistration) => void;
  unregister: (item: ChoiceCardRegistration) => void;
  /** A card's disabled state or start content changed without the group rendering. */
  notifyItemsChanged: () => void;
}

export const DT_CHOICE_CARD_GROUP_CONTEXT = createContext<ChoiceCardGroupContextValue | null>(null);

export function useChoiceCardGroupContext (): ChoiceCardGroupContextValue | null {
  return useContext(DT_CHOICE_CARD_GROUP_CONTEXT);
}
