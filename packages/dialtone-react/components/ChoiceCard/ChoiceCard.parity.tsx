import type { ParityMap } from '../../parity/types';
import { DtChoiceCardGroup } from './ChoiceCardGroup';

// The unit's presets are the group's. v-model → `value` / `onValueChange` (conventions › Vue → React);
// `before-change` → `onBeforeChange`; the legend and description slots are the props of the same names.
export default {
  component: DtChoiceCardGroup,
  props: {
    modelValue: 'value',
    'onUpdate:modelValue': 'onValueChange',
    'onBefore-change': 'onBeforeChange',
  },
} satisfies ParityMap;
