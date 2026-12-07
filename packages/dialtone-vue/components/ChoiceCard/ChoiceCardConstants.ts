import { DT_STACK_GAP } from '../Stack/StackConstants';
import { DT_BOX_LAYOUT_VALUES } from '../Box/BoxConstants';

export const DT_CHOICE_CARD_GROUP_CONTEXT = Symbol('DtChoiceCardGroupContext');

// Same values as DtStack's gap and DtBox's minInlineSize.
export const CHOICE_CARD_GAPS = DT_STACK_GAP;
export const CHOICE_CARD_ITEM_MIN_INLINE_SIZES = DT_BOX_LAYOUT_VALUES;

export const CHOICE_CARD_CONTROL_POSITIONS = ['start', 'end'];
export const CHOICE_CARD_LAYOUTS = ['vertical', 'horizontal', 'grid'];

export const CHOICE_CARD_DEFAULT_GAP = '125';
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
