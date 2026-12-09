import { DT_BOX_LAYOUT_VALUES } from '../Box/BoxConstants';

export const DT_CHOICE_CARD_GROUP_CONTEXT = Symbol('DtChoiceCardGroupContext');

// DtStack's gap stops, capped at 200 (16px).
export const CHOICE_CARD_GAPS = ['0', '1', '25', '50', '75', '100', '125', '150', '175', '200'];
// Same values as DtBox's minInlineSize.
export const CHOICE_CARD_ITEM_MIN_INLINE_SIZES = DT_BOX_LAYOUT_VALUES;

export const CHOICE_CARD_CONTROL_POSITIONS = ['start', 'end'];
export const CHOICE_CARD_LAYOUTS = ['vertical', 'horizontal', 'grid'];

export const CHOICE_CARD_DEFAULT_GAP = '100';
export const CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE = '250';

export default {
  DT_CHOICE_CARD_GROUP_CONTEXT,
  CHOICE_CARD_GAPS,
  CHOICE_CARD_ITEM_MIN_INLINE_SIZES,
  CHOICE_CARD_CONTROL_POSITIONS,
  CHOICE_CARD_LAYOUTS,
  CHOICE_CARD_DEFAULT_GAP,
  CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
};
