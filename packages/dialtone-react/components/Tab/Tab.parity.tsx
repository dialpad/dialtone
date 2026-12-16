import type { ComponentProps } from 'react';
import type { ParityMap } from '../../parity/types';
import { DtScrollbarProvider } from '../../common/scrollbar';
import { DtTabGroup } from './TabGroup';

// DtTab can't render outside a group, so the tab unit's DOM cases are DtTabGroup's Combinator presets (#1620).
// The Vue goldens render with the scrollbar directive installed (as the app does), which overflow="scroll" reads: the
// React side gets its counterpart, DtScrollbarProvider.
function DtTabGroupWithScrollbar (props: ComponentProps<typeof DtTabGroup>) {
  return (
    <DtScrollbarProvider>
      <DtTabGroup {...props} />
    </DtScrollbarProvider>
  );
}

// Vue's `#overflow` slot is React's `overflowTrigger` prop: `overflow` is the mode prop there.
export default {
  component: DtTabGroupWithScrollbar,
  slots: { overflow: 'overflowTrigger' },
} satisfies ParityMap;
