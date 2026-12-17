import type { ParityMap } from '../../parity/types';
import { DtCollapsible } from './Collapsible';

// Vue camelizes the `aria-label` and `aria-labelledby` attributes into its `ariaLabel` and `ariaLabelledby` props.
export default {
  component: DtCollapsible,
  props: { 'aria-label': 'ariaLabel', 'aria-labelledby': 'ariaLabelledby' },
} satisfies ParityMap;
