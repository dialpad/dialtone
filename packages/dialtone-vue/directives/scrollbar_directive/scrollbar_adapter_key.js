// Where DtScrollbarDirective's install provides the self-viewport scrollbar to components (DtPopover's `scrollbar`
// prop, DtInput's textarea). Its own module, with no OverlayScrollbars import, so a component can inject it without
// adding OverlayScrollbars to the bundle of an app that never installs the directive. `Symbol.for`, so the key
// matches across the package's ES and CJS builds.
export const SCROLLBAR_ADAPTER_KEY = Symbol.for('dialtone.scrollbar.selfViewport');
