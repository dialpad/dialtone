// Stepping and press-and-hold for DtInput's `stepButtons`. No Vue: the component hands in the field.

export const STEP_REPEAT_DELAY_MS = 400;
export const STEP_REPEAT_INTERVAL_MS = 60;
// A touch tap's click can arrive after its pointerup, in a later task
const COMPAT_CLICK_MS = 700;

const decimals = (value) => (String(value).split('.')[1] ?? '').length;
const toNumber = (value) => (value === '' ? NaN : Number(value));

// `step="any"` makes stepUp() throw; the arrow keys then move by 1
function stepAny (input, direction) {
  const current = toNumber(input.value);
  const min = toNumber(input.min);
  const max = toNumber(input.max);
  if (min > max) return;
  let next = (Number.isNaN(current) ? 0 : current) + direction;
  if (next > max) next = max;
  if (next < min) next = min;
  if ((next - current) * direction <= 0) return;
  // toFixed drops binary noise such as 1.4 - 1 = 0.3999999999999999
  const precision = Math.max(decimals(input.value), decimals(input.min), decimals(input.max));
  input.value = String(Number(next.toFixed(precision)));
}

// WebKit leaves an empty field empty when the only value allowed is on the far side of zero
function fillFromLimit (input, direction) {
  if (toNumber(input.min) > toNumber(input.max)) return;
  const limit = direction > 0 ? input.max : input.min;
  if (limit === '') return;
  input.value = limit;
  if (input.validity.stepMismatch) direction > 0 ? input.stepDown() : input.stepUp();
}

/**
 * Moves a number input one step, the way its arrow keys do.
 *
 * @param {HTMLInputElement} input
 * @param {1 | -1} direction
 * @returns {boolean} Whether the value changed
 */
export function stepValue (input, direction) {
  // :disabled also covers a disabled fieldset; stepUp() ignores both that and readonly
  if (input.matches(':disabled') || input.readOnly) return false;
  const before = input.value;
  if (input.step.toLowerCase() === 'any') {
    stepAny(input, direction);
  } else {
    direction > 0 ? input.stepUp() : input.stepDown();
    if (input.value === '' && before === '') fillFromLimit(input, direction);
  }
  return input.value !== before;
}

const atLimit = (input, direction) => {
  const value = toNumber(input.value);
  const limit = toNumber(direction > 0 ? input.max : input.min);
  return direction > 0 ? value >= limit : value <= limit;
};

const isOutside = (element, event) => {
  const box = element.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
};

/**
 * One controller per field, shared by its button groups.
 *
 * @param {object} state - Reactive `{ atMin, atMax, readOnly }`, read by the buttons
 */
export function createStepController (state) {
  let input = null;
  let layout = null;
  let press = null;
  let dispatching = false;
  let typed = false; // the browser holds a typed edit it has not committed
  let droppedChange = null;
  let pointerPending = false;
  let pointerEndedAt = -Infinity;

  function refresh () {
    if (!input) return;
    state.atMin = atLimit(input, -1);
    state.atMax = atLimit(input, 1);
    state.readOnly = input.readOnly;
  }

  function dispatch (element, event) {
    dispatching = true;
    element.dispatchEvent(event);
    dispatching = false;
  }

  function stopDroppingChange () {
    if (droppedChange) window.removeEventListener('change', droppedChange, true);
    droppedChange = null;
  }

  // After a typed edit, Chromium and Firefox fire their own change on blur for a value
  // we have already reported
  function dropNextChange (element) {
    const value = element.value;
    stopDroppingChange();
    droppedChange = (event) => {
      if (event.target !== element) return;
      stopDroppingChange();
      if (element.value === value) event.stopImmediatePropagation();
    };
    window.addEventListener('change', droppedChange, true);
  }

  function onInput () {
    if (!dispatching) {
      typed = true;
      stopDroppingChange();
    }
    refresh();
  }

  const onChange = () => { typed = false; };

  // The reset event fires before the values are restored
  const onReset = (event) => {
    if (event.target === input?.form) setTimeout(refresh);
  };

  function halt () {
    if (!press) return;
    press.stopped = true;
    clearTimeout(press.delay);
    clearInterval(press.interval);
  }

  // One step of the current press. Consumer code runs inside dispatch(), and may end the press.
  function tick () {
    const current = press;
    if (!current || current.stopped) return;
    if (!current.input.isConnected || !stepValue(current.input, current.direction)) return halt();
    current.stepped = true;
    dispatch(current.input, new InputEvent('input', { bubbles: true, isComposing: false }));
    if (press === current && atLimit(current.input, current.direction)) halt();
  }

  function end () {
    const done = press;
    if (!done) return;
    halt();
    press = null;
    window.removeEventListener('pointerup', onRelease, true);
    window.removeEventListener('pointercancel', onRelease, true);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('blur', end);
    done.button.removeEventListener('pointerleave', halt);
    if (!done.stepped || done.input.value === done.start || !done.input.isConnected) return;
    dispatch(done.input, new Event('change', { bubbles: true }));
    if (done.typed) dropNextChange(done.input);
  }

  function onRelease (event) {
    if (event.pointerId !== press.id) return;
    if (event.type === 'pointerup' && !press.mouse && !press.stepped && !isOutside(press.button, event)) tick();
    end();
  }

  // Touch keeps the pointer captured, so pointerleave doesn't fire until the finger lifts
  function onMove (event) {
    if (event.pointerId !== press.id) return;
    if (press.mouse && event.buttons === 0) return end();
    if (!press.mouse && isOutside(press.button, event)) halt();
  }

  function start (direction, event) {
    if (!input || event.button !== 0 || event.ctrlKey) return;
    end();
    const button = event.currentTarget;
    const mouse = event.pointerType === 'mouse';
    const current = {
      direction, button, input, mouse, typed, id: event.pointerId, start: input.value, stepped: false, stopped: false,
    };
    press = current;
    window.addEventListener('pointerup', onRelease, true);
    window.addEventListener('pointercancel', onRelease, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('blur', end);
    button.addEventListener('pointerleave', halt);
    // Touch and pen leave focus alone, so the on-screen keyboard stays closed, and wait in case
    // this is the start of a scroll
    if (mouse) {
      input.focus();
      tick();
    }
    if (press !== current || current.stopped) return;
    current.delay = setTimeout(() => {
      tick();
      if (press === current && !current.stopped) current.interval = setInterval(tick, STEP_REPEAT_INTERVAL_MS);
    }, STEP_REPEAT_DELAY_MS);
  }

  function onPointerRelease () {
    window.removeEventListener('pointerup', onPointerRelease, true);
    window.removeEventListener('pointercancel', onPointerRelease, true);
    pointerEndedAt = Date.now();
    // The click that belongs to this pointer is dispatched before this runs
    setTimeout(() => { pointerPending = false; });
  }

  // Any pointerdown on a button group, including on a disabled button or the space around it
  function pointerDown (event, fieldDisabled) {
    pointerPending = true;
    window.addEventListener('pointerup', onPointerRelease, true);
    window.addEventListener('pointercancel', onPointerRelease, true);
    if (event.pointerType === 'mouse' && event.button === 0 && !fieldDisabled) input?.focus();
  }

  // A screen reader or voice control activates a button with a click and no pointer
  function click (direction, event) {
    if (pointerPending || (event.detail > 0 && Date.now() - pointerEndedAt < COMPAT_CLICK_MS)) return;
    if (!input || !stepValue(input, direction)) return;
    const element = input;
    const hadTyped = typed;
    dispatch(element, new InputEvent('input', { bubbles: true, isComposing: false }));
    dispatch(element, new Event('change', { bubbles: true }));
    if (hadTyped) dropNextChange(element);
  }

  // Removes every listener and timer without emitting
  function release () {
    halt();
    if (press) press.stepped = false;
    end();
    stopDroppingChange();
    input?.removeEventListener('input', onInput);
    input?.removeEventListener('change', onChange);
    document.removeEventListener('reset', onReset, true);
    input = null;
    typed = false;
  }

  return {
    start,
    click,
    end,
    pointerDown,
    refresh,
    destroy () {
      release();
      window.removeEventListener('pointerup', onPointerRelease, true);
      window.removeEventListener('pointercancel', onPointerRelease, true);
    },
    // Called after every render: follows the field, and ends a press when the buttons change
    sync (element, position) {
      if (position !== layout || (press && !press.button.isConnected)) end();
      layout = position;
      if (element !== input) {
        release();
        input = element;
        input?.addEventListener('input', onInput);
        input?.addEventListener('change', onChange);
        if (input) document.addEventListener('reset', onReset, true);
      }
      refresh();
    },
  };
}
