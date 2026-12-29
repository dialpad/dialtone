// What a DtPopover provides to the popovers declared inside it, so they stack with it.
// `Symbol.for`, so the key matches across the package's ES and CJS builds.
export const POPOVER_LAYER_KEY = Symbol.for('dialtone.popover.layer');
