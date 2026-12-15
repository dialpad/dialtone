// dialtone-vue's directives/scrollbar_directive, as a hook: v-dt-scrollbar → useScrollbar. Vue's index.js exports only
// the directive, whose install also provides the scrollbar adapter: DtScrollbarProvider is that install, and
// ScrollbarAdapterContext (Vue's SCROLLBAR_ADAPTER_KEY) is what components read it through.
export {
  DtScrollbarProvider,
  scrollbarAdapter,
  useScrollbar,
  type ScrollbarOffset,
  type ScrollbarOffsetLength,
  type ScrollbarOptions,
  type ScrollbarShowMode,
  type ScrollbarViewport,
  type UseScrollbarHookOptions,
} from './useScrollbar';
export { ScrollbarAdapterContext, type ScrollbarAdapter } from './scrollbar_adapter_key';
