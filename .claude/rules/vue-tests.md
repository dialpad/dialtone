---
paths:
  - "packages/dialtone-vue/**/*.test.js"
---

# Vue Component Test Rules

> **Canonical reference**: See [TEST_GUIDELINE.md](../../packages/dialtone-vue/.github/TEST_CONTRIBUTING/TEST_GUIDELINE.md) for the full test contributing guide, including the standardized template and the 5 required test sections.

## Framework

- Vitest + @vue/test-utils
- Run all: `pnpm nx run dialtone-vue:test`
- Run single: `pnpm nx run dialtone-vue:test -- --testPathPattern=component_name`

## `updateWrapper` Pattern

Every test file defines `updateWrapper` inside the top-level `describe` block:

```javascript
const baseProps = { /* required props */ };
const baseAttrs = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};

describe('DtComponentName Tests', () => {
  let wrapper;

  const updateWrapper = () => {
    wrapper = mount(DtComponentName, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...mockSlots },
    });
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
  });
});
```

`beforeEach` remounts fresh for each test. `afterEach` resets mock variables.

Call `wrapper.unmount()` in `afterEach` when the component uses teleport/portal DOM (overlays like `DtTooltip`, `DtPopover`, `DtDropdown`, `DtModal`, `DtComboboxWithPopover`) — the teleported nodes live outside the wrapper and leak across tests if not torn down explicitly. For simple, non-teleporting components, the next `beforeEach` remount is enough and no `unmount()` is needed.

## Element Selection

Always use `data-qa` attributes: `wrapper.find('[data-qa="dt-button-start-icon"]')`.
Never select by CSS class or bare tag name — these are brittle.

## Constants

Follow the [shared Vue conventions](../../.agents/resources/rules/vue-components.md#props) for production constants and independently authored validator-test expectations. Inspect the component contract to choose an expected default; do not assume a universal default-size export.

## Required Test Categories

1. **Presentation**: Default rendering, slot content, size/variant classes.
2. **Interactivity**: Event emissions with `wrapper.emitted()`, prop-driven behavior.
3. **Accessibility**: ARIA attributes (`role`, `aria-label`, `aria-expanded`), keyboard navigation (Enter, Space, Escape, Arrow keys), focus management.

## Test Focus

Each `it` block should test one behavior. Multiple assertions are fine when they validate the same concept (e.g., checking both existence and content of an element). If you need a new `describe('When ...')` to explain the setup, it's a separate test.

## Anti-Patterns

- Don't test internal state (`wrapper.vm.internalCounter`) — test observable behavior.
- Don't rely on snapshot tests alone — they don't test behavior.
- Don't call `wrapper?.unmount()` in `afterEach` — reset mock variables instead.
