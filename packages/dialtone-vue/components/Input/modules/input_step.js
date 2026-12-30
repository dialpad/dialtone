// Stepping and press-and-hold for DtInput's `stepButtons`. No Vue: the component hands in the field.
import { decimalPlaces } from '@/components/Slider/Composables/UseSliderValue';

export const STEP_REPEAT_DELAY_MS = 400;
export const STEP_REPEAT_INTERVAL_MS = 60;
// A touch tap's click can arrive after its pointerup, in a later task
const COMPAT_CLICK_MS = 700;
// A repeat this late was held up by a dialog or a hung listener, which can swallow the release
const BLOCKED_MS = 300;

const toNumber = (value) => (value === '' ? NaN : Number(value));

// `step="any"` makes stepUp() throw; the arrow keys then move by 1
function stepAny (input, direction) {
  const current = toNumber(input.value);
  const min = toNumber(input.min);
  const max = toNumber(input.max);
  if (min > max) return;
  // toFixed drops binary noise such as 1.4 - 1 = 0.3999999999999999, and takes at most 100 places
  const places = (text) => (Number.isNaN(toNumber(text)) ? 0 : decimalPlaces(text));
  const precision = Math.min(100, Math.max(...[input.value, input.min, input.max].map(places)));
  let next = Number(((Number.isNaN(current) ? 0 : current) + direction).toFixed(precision));
  if (next > max) next = max;
  if (next < min) next = min;
  if ((next - current) * direction <= 0) return;
  input.value = String(next);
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

const emitInput = (element) => element.dispatchEvent(
  new InputEvent('input', { bubbles: true, composed: true, isComposing: false }),
);

/**
 * One controller per field, shared by its button groups.
 *
 * @param {object} state - Reactive `{ atMin, atMax, readOnly, externalName }`, read by the buttons
 */
export function createStepController (state) {
  let input = null;
  let root = null;
  let layout = null;
  let press = null;
  // The last pointerdown on a button group: the mouse events after it don't say what made them
  let pointer = null;
  // The value of the last change fired from here, until the next input
  let reported = null;
  let ownChange = null;
  let pointerPending = false;
  let pointerEndedAt = -Infinity;
  // A blur ended a press: the click for that press can come at any time later
  let blurred = false;

  function refresh () {
    if (!input) return;
    state.atMin = atLimit(input, -1);
    state.atMax = atLimit(input, 1);
    state.readOnly = input.readOnly;
    state.externalName = [...input.labels ?? []].map((label) => label.textContent.trim()).filter(Boolean).join(' ');
  }

  function emitChange (element) {
    reported = element.value;
    ownChange = new Event('change', { bubbles: true });
    element.dispatchEvent(ownChange);
  }

  function onInput () {
    reported = null;
    refresh();
  }

  // After a typed edit, Chromium and Firefox fire their own change on blur for a value already reported
  function onChange (event) {
    if (event !== ownChange && event.target.value === reported) event.stopImmediatePropagation();
  }

  // The reset event fires before the values are restored
  const onReset = (event) => {
    if (event.target === input?.form) setTimeout(refresh);
  };

  function halt () {
    if (!press) return;
    press.stopped = true;
    clearTimeout(press.timer);
  }

  // One step of the current press. Consumer code runs inside emitInput(), and may end the press.
  function tick () {
    const current = press;
    if (!current || current.stopped) return;
    if (!current.input.isConnected || !stepValue(current.input, current.direction)) return halt();
    current.stepped = true;
    emitInput(current.input);
    if (press === current && atLimit(current.input, current.direction)) halt();
  }

  function repeat (current, delay, since) {
    current.timer = setTimeout(() => {
      if (Date.now() - since > delay + BLOCKED_MS) return halt();
      const now = Date.now();
      tick();
      if (press === current && !current.stopped) repeat(current, STEP_REPEAT_INTERVAL_MS, now);
    }, delay);
  }

  // Another pointer lifting off the same button leaves this press running
  const onLeave = (event) => event.pointerId === press?.id && halt();

  function end () {
    const done = press;
    if (!done) return;
    halt();
    press = null;
    done.button.removeEventListener('pointerleave', onLeave);
    if (done.stepped && done.input.value !== done.start) emitChange(done.input);
  }

  function watchPointer (on) {
    const toggle = on ? 'addEventListener' : 'removeEventListener';
    window[toggle]('pointerup', onRelease, true);
    window[toggle]('pointercancel', onRelease, true);
    window[toggle]('pointermove', onMove, true);
    window[toggle]('blur', onWindowBlur);
  }

  function onWindowBlur () {
    if (press) blurred = true;
    cancel();
  }

  // Ends the gesture when no release is coming
  function cancel () {
    pointer = null;
    pointerPending = false;
    watchPointer(false);
    end();
  }

  function onRelease (event) {
    if (press && event.pointerId === press.id) {
      if (event.type === 'pointerup' && !press.mouse && !press.stepped && !isOutside(press.button, event)) tick();
      end();
    }
    pointerEndedAt = Date.now();
    if (event.pointerId === pointer?.pointerId) pointer = null;
    // The click that belongs to this pointer is dispatched before this runs
    setTimeout(() => { pointerPending = false; });
    if (!press) watchPointer(false);
  }

  // Touch keeps the pointer captured, so pointerleave doesn't fire until the finger lifts
  function onMove (event) {
    if (event.pointerId !== press?.id) return;
    // With another button still held, lifting the primary one sends no pointerup, and a click follows
    if (press.mouse && !(event.buttons & 1)) {
      pointerEndedAt = Date.now();
      return cancel();
    }
    if (!press.mouse && isOutside(press.button, event)) halt();
  }

  // Every pointerdown on a button group, before the button's own handler
  function pointerDown (event) {
    pointerPending = true;
    blurred = false;
    watchPointer(true);
    pointer = event;
    // A disabled button sends no mouse events, so keep focus here. Not for an enabled one:
    // cancelling pointerdown hides the press from mousedown click-outside listeners.
    if (event.target.closest('button')?.disabled) mouseDown(event);
  }

  // Keeps focus on the field. Touch and pen leave it alone, so the on-screen keyboard stays closed.
  function mouseDown (event) {
    event.preventDefault();
    if (pointer?.pointerType === 'mouse' && event.button === 0 && !input?.matches(':disabled')) input?.focus();
  }

  // Called for pointerdown and mousedown: a mouse press starts on the second, touch and pen on the first
  function start (direction, event) {
    const mouse = pointer?.pointerType === 'mouse';
    if (mouse !== (event.type === 'mousedown')) return;
    if (!input || event.button !== 0 || event.ctrlKey) return;
    // A tap still waiting for its release counts now: the new press takes its place
    if (press && !press.mouse && !press.stepped) tick();
    end();
    // Consumer code ran in those, and may have removed the field
    if (!input || !pointer) return;
    const button = event.currentTarget;
    const current = { direction, button, input, mouse, id: pointer.pointerId, start: input.value };
    press = current;
    button.addEventListener('pointerleave', onLeave);
    const since = Date.now();
    // Touch and pen wait, in case this is the start of a scroll
    if (mouse) tick();
    if (press === current && !current.stopped) repeat(current, STEP_REPEAT_DELAY_MS, since);
  }

  // A screen reader or voice control activates a button with a click and no pointer
  function click (direction, event) {
    if (pointerPending || (event.detail > 0 && Date.now() - pointerEndedAt < COMPAT_CLICK_MS)) return;
    if (blurred && event.detail > 0) {
      blurred = false;
      return;
    }
    const element = input;
    if (!element || !stepValue(element, direction)) return;
    emitInput(element);
    emitChange(element);
  }

  // Removes every listener and timer without emitting
  function release () {
    if (press) press.stepped = false;
    cancel();
    input?.removeEventListener('input', onInput, true);
    input?.removeEventListener('change', onChange, true);
    root?.removeEventListener('reset', onReset, true);
    input = root = reported = null;
  }

  return {
    start,
    click,
    pointerDown,
    mouseDown,
    refresh,
    destroy: release,
    get attached () {
      return input !== null;
    },
    // A long touch press opens the context menu too, and must keep repeating
    contextMenu () {
      if (press?.mouse) end();
    },
    // Called after every render: follows the field, and ends a press when the buttons change
    sync (element, position) {
      if (position !== layout || (press && !press.button.isConnected)) end();
      layout = position;
      if (element !== input) {
        release();
        input = element;
        if (input) {
          // Capture, so these run before the field's own listeners
          input.addEventListener('input', onInput, true);
          input.addEventListener('change', onChange, true);
          // A reset inside a shadow root doesn't reach the document
          root = input.getRootNode();
          root.addEventListener('reset', onReset, true);
        }
      }
      refresh();
    },
  };
}
