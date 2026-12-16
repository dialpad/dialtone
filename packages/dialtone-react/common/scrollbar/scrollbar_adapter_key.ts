import { createContext, useContext } from 'react';
import type { SelfViewportOptions, SelfViewportScrollbar } from './scrollbar_self_viewport';

/** What DtPopover's `scrollbar` prop creates the scrollbar through, so components never import OverlayScrollbars. */
export interface ScrollbarAdapter {
  create: (el: HTMLElement, options?: SelfViewportOptions) => SelfViewportScrollbar | null;
  hasStylesheet: (el: HTMLElement) => boolean;
}

// Vue's SCROLLBAR_ADAPTER_KEY, which DtScrollbarDirective's install provides to components (DtPopover's `scrollbar`
// prop). Its own module, with no OverlayScrollbars import (a type import only), so a component can read it without
// adding OverlayScrollbars to the bundle of an app that never provides it. `null`, as Vue's inject default, when
// nothing provides it.
export const ScrollbarAdapterContext = createContext<ScrollbarAdapter | null>(null);

export const useScrollbarAdapterContext = () => useContext(ScrollbarAdapterContext);
