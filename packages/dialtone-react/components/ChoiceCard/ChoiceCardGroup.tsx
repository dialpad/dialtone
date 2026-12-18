import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { VALIDATION_MESSAGE_TYPES } from '../../common/constants';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn, isDevelopment } from '../../common/dev';
import { useI18n } from '../../common/localization';
import { hasContent } from '../../common/slots';
import { formatMessages, getValidationState, type ValidationMessage } from '../../common/utils';
import { DtText } from '../Text';
import { DtValidationMessages } from '../ValidationMessages';
import {
  CHOICE_CARD_CONTROL_POSITIONS,
  CHOICE_CARD_DEFAULT_GAP,
  CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  CHOICE_CARD_GAPS,
  CHOICE_CARD_ITEM_MIN_INLINE_SIZES,
  CHOICE_CARD_LAYOUTS,
  DT_CHOICE_CARD_GROUP_CONTEXT,
  type ChoiceCardControlPosition,
  type ChoiceCardGap,
  type ChoiceCardGroupContextValue,
  type ChoiceCardItemMinInlineSize,
  type ChoiceCardLayout,
  type ChoiceCardRegistration,
  type ChoiceCardValue,
} from './ChoiceCardConstants';

/** The group's selection: one value or null (single mode), or an array of values (multiple mode). */
export type DtChoiceCardGroupValue = ChoiceCardValue | ChoiceCardValue[] | null;

interface DtChoiceCardGroupOwnProps {
  /**
   * The selected value (single) or values (multiple). `null` means nothing is selected in single mode; use an
   * array, empty for nothing selected, in multiple mode. Vue's `v-model`, which is optional: without `value` the
   * group keeps its own selection, starting from `defaultValue`, and submits it with its form. With it, the
   * parent's value wins whenever it changes (a new array with the same values isn't a change).
   * To refuse a user's change, use `onBeforeChange`.
   */
  value?: DtChoiceCardGroupValue;

  /** The initial selection when `value` isn't set. */
  defaultValue?: DtChoiceCardGroupValue;

  /**
   * The selection changed. Single mode reports the selected card's value; multiple mode reports a new array.
   * Vue's `update:modelValue`.
   */
  onValueChange?: (value: DtChoiceCardGroupValue) => void;

  /**
   * Called before a user's change, with the new value in `event.detail.value`. Call `event.preventDefault()` to
   * refuse it: the selection stays and `onValueChange` isn't called. Not called for a form reset or a change to
   * `value`. Vue's `before-change`.
   */
  onBeforeChange?: (event: CustomEvent<{ value: DtChoiceCardGroupValue }>) => void;

  /**
   * `false` renders native radios (choose one), `true` native checkboxes (choose any). Fixed for the life of the
   * group.
   */
  multiple?: boolean;

  /**
   * Native `name` on every input. Generated when omitted. Give each question its own name: two groups sharing a
   * name in one form become one native radio group.
   */
  name?: string;

  /** The question the group asks. Required unless the group has `aria-label` or `aria-labelledby`. */
  legend?: ReactNode;

  /**
   * Shows the legend. When false, the legend is visually hidden and stays the group's accessible name; use it when a
   * heading or tab already asks the question.
   */
  showLabel?: boolean;

  /** Helper text for the group, linked with `aria-describedby`. */
  description?: ReactNode;

  /**
   * Which side of the card the radio or checkbox sits on, centered on the title's first line: `start` at the
   * inline-start side (aka left), `end` at the very inline end (aka right), after any `end` slot content.
   */
  controlPosition?: ChoiceCardControlPosition;

  /**
   * How the cards are laid out. `horizontal` puts every card in one row and stacks them when a card would be
   * narrower than `itemMinInlineSize`; `grid` fills up to `columns` columns.
   */
  layout?: ChoiceCardLayout;

  /** The most columns in the grid layout. Only applies when `layout` is `grid`. */
  columns?: number;

  /**
   * Space between cards. `0` joins the cards: they touch, neighboring borders collapse to one line, and only the
   * group's outer corners stay rounded.
   */
  gap?: ChoiceCardGap;

  /**
   * The narrowest a card may get before horizontal rows stack and grid columns drop. Raise it for long copy. When
   * any card has start content, cards also get room for it, so titles keep the same width.
   */
  itemMinInlineSize?: ChoiceCardItemMinInlineSize;

  /**
   * Disables the whole group through `<fieldset disabled>`: every card, and every button or field in `end` or
   * `details`, is disabled and left out of form submission.
   */
  disabled?: boolean;

  /** Single: native `required`. Multiple: at least one card must be selected. */
  required?: boolean;

  /**
   * Only applies when `multiple` is true. The most cards that can be selected: at the cap, unselected cards can't be
   * selected (`aria-disabled`), and deselecting always works. The group description states the cap.
   */
  maxSelected?: number;

  /** Validation messages for the group, as DtInputGroup. A critical message puts every card in the invalid state. */
  messages?: (string | ValidationMessage)[];

  /** Shows the validation messages. */
  showMessages?: boolean;

  /** Additional class names for the legend. */
  legendClass?: ClassValue;
  /** Additional class names for the group description. */
  descriptionClass?: ClassValue;
  /** Additional class names for the element that wraps the cards. */
  itemsClass?: ClassValue;
  /** Additional class names for the validation messages. */
  messagesClass?: ClassValue;

  /** The DtChoiceCard items (Vue's default slot). */
  children?: ReactNode;
}

/**
 * Every other attribute and handler goes on the root `<fieldset>`, and so does `ref`, as Vue's `$attrs` do.
 */
export interface DtChoiceCardGroupProps extends DtChoiceCardGroupOwnProps,
  Omit<ComponentPropsWithRef<'fieldset'>, keyof DtChoiceCardGroupOwnProps> {}

type HeldStyle = { minBlockSize: string; transition: string };

interface RowHold {
  held: Map<HTMLElement, number>;
  saved: Map<HTMLElement, HeldStyle>;
  written: Map<HTMLElement, HeldStyle>;
  timer: ReturnType<typeof setTimeout> | null;
  token: symbol | null;
}

const ROW_HOLD_FALLBACK_MS = 600;
const CORNER_ROW_TOLERANCE = 1;

function cloneValue (value: DtChoiceCardGroupValue | undefined): DtChoiceCardGroupValue {
  if (value === undefined) return null;
  return Array.isArray(value) ? [...value] : value;
}

function sameValues (a: unknown, b: unknown): boolean {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => value === b[i]);
}

function selectedValuesOf (value: DtChoiceCardGroupValue, multiple: boolean): ChoiceCardValue[] {
  if (multiple) return Array.isArray(value) ? value : [];
  return value === null || value === undefined ? [] : [value as ChoiceCardValue];
}

function setTokens (element: HTMLElement, attribute: string, tokens: string[]) {
  if (tokens.length) element.setAttribute(attribute, tokens.join(' '));
  else element.removeAttribute(attribute);
}

function prefersReducedMotion () {
  return typeof window === 'undefined' || !window.matchMedia ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// rowHold.held maps each held element (a closing card, or the items container) to the border-box height it keeps.
// min-block-size applies to the content box unless the element is border-box, so convert.
function holdSize (element: HTMLElement, height: number) {
  const cs = getComputedStyle(element);
  if (cs.boxSizing === 'border-box') return `${height}px`;
  const extra = [cs.paddingTop, cs.paddingBottom, cs.borderTopWidth, cs.borderBottomWidth]
    .reduce((sum, size) => sum + parseFloat(size), 0);
  return `${height - extra}px`;
}

/**
 * A form field that asks one question with options that each need explaining, shown as cards. Single mode renders
 * native radios; `multiple` renders checkboxes. Not a selectable DtCard.
 * @see https://dialtone.dialpad.com/components/choice-card.html
 */
export function DtChoiceCardGroup ({
  value,
  defaultValue,
  onValueChange,
  onBeforeChange,
  multiple = false,
  name,
  legend = '',
  showLabel = true,
  description = '',
  controlPosition = 'start',
  layout = 'vertical',
  columns,
  gap = CHOICE_CARD_DEFAULT_GAP,
  itemMinInlineSize = CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  disabled = false,
  required = false,
  maxSelected,
  messages = [],
  showMessages = true,
  legendClass = '',
  descriptionClass = '',
  itemsClass = '',
  messagesClass = '',
  children,
  className,
  style,
  ref,
  ...fieldsetAttrs
}: DtChoiceCardGroupProps) {
  const i18n = useI18n();
  const rootRef = useRef<HTMLFieldSetElement | null>(null);
  const itemsRef = useRef<HTMLDivElement | null>(null);
  const items = useRef<ChoiceCardRegistration[]>([]);
  const mounted = useRef(false);
  // A form reset's queued passes; cleared on unmount, since Vue's emit does nothing once the instance is gone.
  const resetTimers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const setRootRef = useCallback((element: HTMLFieldSetElement | null) => {
    rootRef.current = element;
    // React 19 calls the cleanup a callback ref returns on detach instead of calling it with null, so this returns
    // the consumer's, or detaches the ref itself when there is none.
    const cleanup = typeof ref === 'function' ? ref(element) : undefined;
    if (ref && typeof ref !== 'function') ref.current = element;
    return () => {
      rootRef.current = null;
      if (typeof cleanup === 'function') cleanup();
      else if (typeof ref === 'function') ref(null);
      else if (ref) ref.current = null;
    };
  }, [ref]);

  const uid = useId();
  const resolvedName = name || `dt-choice-card-${uid}`;
  const descriptionId = `${uid}-description`;
  const messagesId = `${uid}-messages`;

  const formattedMessages = formatMessages(messages);
  const isInvalid = getValidationState(formattedMessages) === VALIDATION_MESSAGE_TYPES.CRITICAL;
  const hasVisibleMessages = showMessages && formattedMessages.length > 0;

  const effectiveMax = multiple ? maxSelected : undefined;

  // The group's own selection, so it works with or without `value` (as DtRadioGroup does). It starts from `value`
  // (or `defaultValue`) and takes the parent's value every time `value` changes, also when an array is edited in
  // place. valueRef is the same selection for handlers, which must see a change before the next render.
  const [internalValue, setInternalValue] = useState<DtChoiceCardGroupValue>(
    () => cloneValue(value !== undefined ? value : defaultValue),
  );
  const valueRef = useRef(internalValue);
  useLayoutEffect(() => {
    valueRef.current = internalValue;
  }, [internalValue]);

  const selectedValues = selectedValuesOf(internalValue, multiple);
  const selectedKeys = new Set(selectedValues.map(String));
  const maxReached = effectiveMax !== undefined && selectedValues.length >= effectiveMax;

  const selectedNow = () => selectedValuesOf(valueRef.current, multiple);
  const isSelectedNow = (itemValue: ChoiceCardValue) => selectedNow().map(String).includes(String(itemValue));
  // Compare as strings: values read back from the DOM are strings.
  const isSelected = (itemValue: ChoiceCardValue) => selectedKeys.has(String(itemValue));

  const hasLegend = hasContent(legend);
  // Leading space: the hint follows the description text in the same line.
  const maxHint = effectiveMax !== undefined
    ? ` ${i18n.$t('DIALTONE_CHOICE_CARD_GROUP_MAX_HINT', { count: effectiveMax })}`
    : '';
  const hasDescription = hasContent(description) || !!maxHint;

  const groupDescribedBy = [
    hasDescription ? descriptionId : null,
    hasVisibleMessages ? messagesId : null,
  ].filter(Boolean).join(' ') || undefined;

  const isJoined = gap === '0';
  const columnsValue = columns ?? 2;

  // The reset baseline follows values the parent passes in until the user changes the selection, so data that loads
  // after mount becomes the baseline. A user change can't be told apart from its own value echo, so from then on the
  // baseline holds until a reset, which starts following the parent again.
  const resetBaseline = useRef<DtChoiceCardGroupValue>(cloneValue(value !== undefined ? value : defaultValue));
  const isPristine = useRef(true);
  // Counts selection changes: values the parent sets that differ from the current one (not the echo of a user
  // change) and accepted user changes, so a reset can tell when a newer value arrived after it started.
  const selectionUpdates = useRef(0);
  const propSnapshot = useRef<DtChoiceCardGroupValue | undefined>(
    // An omitted `value` stays distinct from an explicit null, so going from one to the other is a change.
    value === undefined ? undefined : cloneValue(value),
  );

  // Each message once per group: the checks re-run whenever the cards change.
  const warned = useRef(new Set<string>());
  const warn = (message: string) => {
    if (warned.current.has(message)) return;
    warned.current.add(message);
    devWarn(`[Dialtone] DtChoiceCardGroup: ${message}`);
  };

  // ---- Items -------------------------------------------------------------------------------------------------

  const orderedItems = () => [...items.current].sort((a, b) => {
    const elA = a.getElement();
    const elB = b.getElement();
    if (!elA || !elB) return 0;
    return elA.compareDocumentPosition(elB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
  const orderedInputs = () => orderedItems().map(item => item.getInput())
    .filter((input): input is HTMLInputElement => !!input);

  // Puts every input's DOM checked state back in line with the selection.
  const syncInputs = () => {
    for (const item of items.current) {
      const input = item.getInput();
      if (input) input.checked = isSelectedNow(item.getValue());
    }
  };

  // Values compare as strings, as they do once read back from the DOM.
  const findItem = (itemValue: ChoiceCardValue) =>
    items.current.find(item => String(item.getValue()) === String(itemValue));

  const getCheckedInput = useCallback(() => {
    const current = valueRef.current;
    const keys = (Array.isArray(current) ? current : current === null ? [] : [current]).map(String);
    return items.current.find(item => keys.includes(String(item.getValue())))?.getInput() ?? null;
  }, []);

  // Focus the checked input, or the first enabled one when it can't take focus.
  const focusAvailableInput = useCallback(() => {
    const inputs = [...items.current]
      .sort((a, b) => {
        const elA = a.getElement();
        const elB = b.getElement();
        if (!elA || !elB) return 0;
        return elA.compareDocumentPosition(elB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      })
      .map(item => item.getInput())
      .filter((input): input is HTMLInputElement => !!input && input.isConnected && !input.disabled);
    (inputs.find(input => input.checked) ?? inputs[0])?.focus();
  }, []);

  // A card that held focus is going away: once it's gone, put focus back in the group, unless something already has
  // it (the page may have moved it on). Focus left with the card leaves the body focused.
  const restoreFocus = useCallback(() => {
    queueMicrotask(() => {
      const active = document.activeElement;
      if (active && active !== document.body) return;
      focusAvailableInput();
    });
  }, [focusAvailableInput]);

  // ---- Required validity -------------------------------------------------------------------------------------

  // Required means the form submits a choice: an enabled input of the group that's checked. The value keeps a selected
  // card that's removed or disabled, but the form doesn't submit it. Native validation can't say "at least one" for
  // checkboxes, and counts a disabled checked radio as an answer, so in those cases the group sets custom validity on
  // the first enabled input. Single mode with no radio checked is left to native validation. In a required group the
  // group alone owns the card inputs' custom validity: each pass writes its message on that input and clears every
  // other one, without reading anything back (a barred input, inside a disabled fieldset, reports no message). Apps
  // show their own errors with `messages`. In a group that isn't required, the group only clears a message it wrote
  // while it was required, so an app's validity there stays. "Enabled" is the card's own state, not an outer
  // fieldset's: that one is the parent's, and passes.
  const inputsWithRequirement = useRef(new WeakSet<HTMLInputElement>());
  const applyRequiredValidity = () => {
    const inputs = orderedInputs().filter(input => input.isConnected);
    const enabled = inputs.filter(input => !input.disabled);
    const unanswered = required && !enabled.some(input => input.checked);
    let message = '';
    if (unanswered && multiple) message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_MULTIPLE');
    else if (unanswered && inputs.some(input => input.checked)) message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_SINGLE');
    const anchor = message ? enabled[0] : null;
    inputs.forEach(input => {
      if (!required && !inputsWithRequirement.current.has(input)) return;
      input.setCustomValidity(input === anchor ? message : '');
      if (input === anchor) inputsWithRequirement.current.add(input);
      else inputsWithRequirement.current.delete(input);
    });
  };

  // ---- Selection ---------------------------------------------------------------------------------------------

  // A user change: the parent can refuse it from onBeforeChange (a cancelable CustomEvent with the new value in
  // event.detail.value; DtSegmentedControl's is a plain Event). Refused, the selection stays and nothing is
  // reported; the browser has already changed the inputs, so put them back.
  const commit = (next: DtChoiceCardGroupValue) => {
    // The browser has already changed the inputs: until the change is accepted, the form shows the current
    // selection, and a listener may read or submit the form right away, so it's current before each event.
    syncInputs();
    const beforeChange = new CustomEvent('before-change', { cancelable: true, detail: { value: cloneValue(next) } });
    onBeforeChange?.(beforeChange);
    if (beforeChange.defaultPrevented) return;
    isPristine.current = false;
    selectionUpdates.current++;
    valueRef.current = next;
    setInternalValue(next);
    // The old choice's details fields leave the form before the new choice is reported.
    items.current.forEach(item => item.refreshEligibility(isSelectedNow));
    syncInputs();
    applyRequiredValidity();
    onValueChange?.(cloneValue(next));
  };

  /** Called by a card when its input changes. */
  const select = (itemValue: ChoiceCardValue, checked: boolean) => {
    if (disabled) return;

    if (!multiple) {
      if (checked) commit(itemValue);
      else syncInputs();
      return;
    }

    const current = selectedNow();
    if (checked && !isSelectedNow(itemValue) && effectiveMax !== undefined && current.length >= effectiveMax) {
      syncInputs();
      return;
    }

    const nextKeys = new Set(current.map(String));
    if (checked) nextKeys.add(String(itemValue));
    else nextKeys.delete(String(itemValue));

    // A new array (never mutate the value): mounted cards' values in DOM order, then any selected value with no
    // mounted card (one behind a condition, say), kept in its existing order so it isn't silently deselected.
    const mountedValues = orderedItems().map(item => item.getValue());
    const mountedKeys = new Set(mountedValues.map(String));
    commit([
      ...mountedValues.filter(itemValue => nextKeys.has(String(itemValue))),
      ...current.filter(selected => !mountedKeys.has(String(selected))),
    ]);
  };

  // The parent's value wins whenever it changes. A new array with the same values isn't a change: a parent passing
  // `saved ?? []` makes one on every render. An array edited in place is one (it's compared with a copy).
  useLayoutEffect(() => {
    const previous = propSnapshot.current;
    if (value === undefined) {
      // The prop was removed: Vue reads an omitted modelValue as null, so the choice clears. A group that never had
      // `value` is uncontrolled and keeps its own selection.
      if (previous === undefined) return;
      propSnapshot.current = undefined;
      if (selectedValuesOf(valueRef.current, multiple).length) selectionUpdates.current++;
      valueRef.current = null;
      setInternalValue(null);
      if (isPristine.current) resetBaseline.current = null;
      return;
    }
    const changed = Array.isArray(value) && Array.isArray(previous) ? !sameValues(value, previous) : value !== previous;
    if (!changed) return;
    propSnapshot.current = cloneValue(value);
    if (value !== valueRef.current && !sameValues(value, valueRef.current)) selectionUpdates.current++;
    valueRef.current = cloneValue(value);
    setInternalValue(cloneValue(value));
    if (isPristine.current) resetBaseline.current = cloneValue(value);
    if (isDevelopment()) validateModelType(value);
  });

  // ---- Reset -------------------------------------------------------------------------------------------------

  // Native form reset puts inputs back to their default (unchecked) state; restore the baseline instead.
  const onFormReset = useEffectEvent((event: Event) => {
    const updatesAtReset = selectionUpdates.current;
    // Wait until every reset listener has run: a canceled reset changes nothing.
    // The reset algorithm also unchecks inputs after the event; re-sync once it's done.
    const schedule = (callback: () => void) => {
      const timer = setTimeout(() => {
        resetTimers.current.delete(timer);
        callback();
      });
      resetTimers.current.add(timer);
    };
    schedule(() => {
      if (event.defaultPrevented) return;
      isPristine.current = true;
      // A value set after the reset started, by the parent (in its own reset handler, say) or by a card the user
      // picked, wins over the baseline and becomes the baseline. A parent that sets the value already selected
      // makes no change the group can see, so the baseline applies.
      if (selectionUpdates.current !== updatesAtReset) {
        resetBaseline.current = cloneValue(valueRef.current);
        syncInputs();
        applyRequiredValidity();
        return;
      }
      // Not a user change: the form's own reset event is where a reset can be cancelled.
      // Multiple mode resets to an array, even when the group started from null.
      const baseline = resetBaseline.current;
      const next = multiple && !Array.isArray(baseline) ? [] : cloneValue(baseline);
      valueRef.current = next;
      setInternalValue(next);
      syncInputs();
      // The old choice's details fields leave the form before the reset value is reported, as in commit().
      items.current.forEach(item => item.refreshEligibility(isSelectedNow));
      applyRequiredValidity();
      onValueChange?.(cloneValue(next));
      // React patches the inputs after the update; put them back in line if it left one as the reset did. The pass
      // reads the latest render's props (`required`), through flushRef.
      schedule(() => {
        syncInputs();
        flushRef.current();
      });
    });
  });

  // ---- Layout ------------------------------------------------------------------------------------------------

  // What the layout needs from the registered cards (how many, and whether any has start content) is written to the
  // DOM after each update, not bound in the markup. Cards register as they mount, so a binding would render the
  // group again; where a host rebuilds the slot content on every render, each group render would remount the cards
  // and that never settles.
  const applyCardLayout = () => {
    itemsRef.current?.style.setProperty('--choice-card-group-count', String(Math.max(items.current.length, 1)));
    rootRef.current?.toggleAttribute('data-has-start', items.current.some(item => item.hasStart()));
  };

  // Joined groups (gap="0") round only the group's outer corners, and draw each line between two cards once.
  // Once the grid wraps, CSS can't tell which cards sit on the outside, so measure: bucket the cards into rows by
  // top edge, order each row inline-start first, and write each card's outer corners to data-corner and its outer
  // block-start and inline-start edges to data-edge.
  const clearCorners = () => {
    items.current.forEach(item => {
      const element = item.getElement();
      if (!element) return;
      setTokens(element, 'data-corner', []);
      setTokens(element, 'data-edge', []);
    });
  };

  const computeCorners = () => {
    if (!isJoined || !itemsRef.current) {
      clearCorners();
      return;
    }
    const isRtl = getComputedStyle(itemsRef.current).direction === 'rtl';
    const cards = orderedItems().map(item => item.getElement()).filter((element): element is HTMLElement => !!element)
      .map(element => ({ element, rect: element.getBoundingClientRect() }));
    const rows: { top: number; cards: typeof cards }[] = [];
    for (const card of cards) {
      const row = rows.find(candidate => Math.abs(candidate.top - card.rect.top) <= CORNER_ROW_TOLERANCE);
      if (row) row.cards.push(card);
      else rows.push({ top: card.rect.top, cards: [card] });
    }
    rows.sort((a, b) => a.top - b.top);
    rows.forEach(row => row.cards.sort((a, b) => isRtl ? b.rect.left - a.rect.left : a.rect.left - b.rect.left));

    rows.forEach((row, r) => {
      row.cards.forEach((card, c) => {
        const isLastInRow = c === row.cards.length - 1;
        const corners: string[] = [];
        if (r === 0 && c === 0) corners.push('start-start');
        if (r === 0 && isLastInRow) corners.push('start-end');
        if (c === 0 && r === rows.length - 1) corners.push('end-start');
        if (isLastInRow && !rows[r + 1]?.cards[c]) corners.push('end-end');
        setTokens(card.element, 'data-corner', corners);
        setTokens(card.element, 'data-edge', [r === 0 && 'block-start', c === 0 && 'inline-start'].filter(Boolean) as string[]);
      });
    });
  };

  // ---- Keeping the row steady when the selection moves between cards with details ----------------------------

  // Nothing below the group moves when selection moves from one card with details to another. In a horizontal or
  // grid row, the row dipped to about halfway (one region shrinks while the other grows): the closing card keeps the
  // row's height. When the cards sit in different rows (a vertical list, or a horizontal row that stacked in a
  // narrow container), the two regions nearly cancel out but not quite, and fast switching made the content below
  // jump: the items container keeps its height instead. Either hold lasts until the opening region has finished,
  // then settles to the new height. Reduced motion needs no hold: both regions swap in one frame.
  const rowHold = useRef<RowHold | null>(null);

  const writeHold = (element: HTMLElement, styles: Partial<HeldStyle>) => {
    Object.assign(element.style, styles);
    rowHold.current!.written.set(element, {
      minBlockSize: element.style.minBlockSize,
      transition: element.style.transition,
    });
  };

  // The hold writes min-block-size and transition inline and remembers what it wrote. A value that differs from that
  // when the hold next touches the element is the consumer's (a style that changed during the hold): it becomes the
  // style to give back, so the hold never writes an older one over it.
  const adoptConsumerStyle = (element: HTMLElement) => {
    const written = rowHold.current?.written.get(element);
    if (!written) return;
    const saved = rowHold.current!.saved.get(element)!;
    if (element.style.minBlockSize !== written.minBlockSize) saved.minBlockSize = element.style.minBlockSize;
    if (element.style.transition !== written.transition) saved.transition = element.style.transition;
  };

  // Puts back the element's own inline min-block-size and transition (a consumer's style, say).
  const restoreHeldStyle = (element: HTMLElement) => {
    adoptConsumerStyle(element);
    const saved = rowHold.current!.saved.get(element)!;
    element.style.minBlockSize = saved.minBlockSize;
    element.style.transition = saved.transition;
  };

  const clearRowHold = () => {
    const hold = rowHold.current;
    if (!hold) return;
    if (hold.timer) clearTimeout(hold.timer);
    hold.held.forEach((_height, element) => restoreHeldStyle(element));
    rowHold.current = null;
  };

  const settleRowHold = (token: symbol) => {
    const hold = rowHold.current;
    if (!hold || hold.token !== token) return;
    const shrinking: [HTMLElement, number, number][] = [];
    hold.held.forEach((height, element) => {
      adoptConsumerStyle(element);
      writeHold(element, { minBlockSize: hold.saved.get(element)!.minBlockSize });
      // Fractional heights: offsetHeight rounds and would let the content below creep by a fraction of a pixel.
      const natural = element.getBoundingClientRect().height;
      if (natural < height - 0.5) shrinking.push([element, height, natural]);
    });
    if (!shrinking.length) {
      clearRowHold();
      return;
    }
    // The new details are shorter: shrink to them instead of snapping.
    shrinking.forEach(([element, height]) => writeHold(element, { minBlockSize: holdSize(element, height) }));
    // Commit the held height before turning the transition on.
    shrinking[0][0].getBoundingClientRect();
    shrinking.forEach(([element, , natural]) => writeHold(element, {
      transition: 'min-block-size var(--td300) var(--ttf-out-quint)',
      minBlockSize: holdSize(element, natural),
    }));
    hold.token = Symbol('settling');
    hold.timer = setTimeout(clearRowHold, ROW_HOLD_FALLBACK_MS);
  };

  const holdRow = (heldElement: HTMLElement, openingCard: HTMLElement, height: number) => {
    const opening = openingCard.querySelector<HTMLElement>('.d-choice-card__details');
    if (!opening) return;
    if (!rowHold.current) {
      rowHold.current = { held: new Map(), saved: new Map(), written: new Map(), timer: null, token: null };
    }
    const hold = rowHold.current;
    if (!hold.saved.has(heldElement)) {
      hold.saved.set(heldElement, {
        minBlockSize: heldElement.style.minBlockSize,
        transition: heldElement.style.transition,
      });
    }
    if (hold.timer) clearTimeout(hold.timer);
    // A switch made mid-animation keeps the first height; never hold lower than that.
    hold.held.set(heldElement, Math.max(hold.held.get(heldElement) ?? 0, height));
    hold.held.forEach((heldHeight, element) => {
      adoptConsumerStyle(element);
      writeHold(element, {
        transition: hold.saved.get(element)!.transition,
        minBlockSize: holdSize(element, heldHeight),
      });
    });
    const token = Symbol('hold');
    hold.token = token;
    const onEnd = (event: Event) => {
      if (event.target !== opening || (event as TransitionEvent).propertyName !== 'grid-template-rows') return;
      opening.removeEventListener('transitionend', onEnd);
      settleRowHold(token);
    };
    opening.addEventListener('transitionend', onEnd);
    hold.timer = setTimeout(() => settleRowHold(token), ROW_HOLD_FALLBACK_MS);
  };

  // Runs as the selection changes, while the closing card still has its full height (its details leave with a
  // transition).
  const previousSelection = useRef<ChoiceCardValue[]>(selectedValues);
  useLayoutEffect(() => {
    const previous = previousSelection.current;
    previousSelection.current = selectedValues;
    if (previous.length === selectedValues.length && previous.every((v, i) => v === selectedValues[i])) return;
    if (multiple || prefersReducedMotion()) return;
    const closingCard = previous[0] === undefined ? null : findItem(previous[0])?.getElement() ?? null;
    const openingCard = selectedValues[0] === undefined ? null : findItem(selectedValues[0])?.getElement() ?? null;
    if (!closingCard || !openingCard || closingCard === openingCard) return;
    if (!closingCard.querySelector('.d-choice-card__details')) return;
    const sameRow = Math.abs(closingCard.getBoundingClientRect().top - openingCard.getBoundingClientRect().top) < 1;
    const heldElement = sameRow ? closingCard : itemsRef.current;
    if (!heldElement) return;
    const height = heldElement.getBoundingClientRect().height;
    // Once the update is done the opening card's details exist (if it has any); hold before the next paint.
    queueMicrotask(() => holdRow(heldElement, openingCard, height));
  });

  // ---- Development checks ------------------------------------------------------------------------------------

  const validateModelType = (model: DtChoiceCardGroupValue | undefined) => {
    if (multiple && model !== null && model !== undefined && !Array.isArray(model)) {
      warn('multiple is true but v-model is not an array. Use an array (empty for nothing selected).');
    }
    if (!multiple && Array.isArray(model)) {
      warn('multiple is false but v-model is an array. Use a single value or null.');
    }
    const count = selectedValuesOf(valueRef.current, multiple).length;
    if (effectiveMax !== undefined && count > effectiveMax) {
      warn(`v-model has ${count} values but maxSelected is ${effectiveMax}. Unselected cards stay blocked until it drops below the cap.`);
    }
  };

  // Single mode keeps a value with no card, as multiple mode does (a card behind a condition, say), but then
  // nothing shows as selected. Skipped while there are no cards yet: they often arrive after mount.
  const validateSelectedCard = () => {
    if (multiple || items.current.length === 0) return;
    const [selected] = selectedNow();
    if (selected === undefined || findItem(selected)) return;
    warn(`v-model is "${selected}" but no DtChoiceCard has that value, so no card shows as selected. The group keeps the value.`);
  };

  const validateDuplicateValues = () => {
    const seen = new Set<string>();
    for (const item of items.current) {
      const key = String(item.getValue());
      if (seen.has(key)) warn(`duplicate value "${key}" (values are compared as strings). Give every DtChoiceCard a unique value.`);
      seen.add(key);
    }
  };

  // Re-run whenever the group updates: cards often arrive after mount, from fetched data.
  const validateCards = () => {
    if (items.current.length === 0) {
      warn('the group has no cards. Render an empty state instead of an empty group.');
    }
    if (!multiple && items.current.length === 1) {
      warn('a single-choice group with one card has nothing to choose. Use DtCheckbox or DtToggle.');
    }
    if (required && items.current.length > 0 && items.current.every(item => item.isDisabled())) {
      warn('required is set but every card is disabled, so nothing can be chosen and the requirement isn\'t enforced.');
    }
    validateDuplicateValues();
    validateSelectedCard();
    const strayChild = itemsRef.current && [...itemsRef.current.children].find(child => !child.classList.contains('d-choice-card'));
    if (strayChild) {
      warn('use DtChoiceCard as the only direct child of the group; DtRadio, DtCheckbox and other elements are not supported.');
    }
  };

  // Native radios sharing a name and form are one group: selecting in one clears the other while its value stays
  // selected.
  const validateNameCollision = () => {
    const root = rootRef.current;
    if (!root) return;
    const scope = root.form ?? document;
    const sameName = [...scope.querySelectorAll('input')].filter(input => input.name === resolvedName);
    if (sameName.some(input => !root.contains(input) && (input.form ?? null) === (root.form ?? null))) {
      warn(`the name "${resolvedName}" is shared with inputs outside this group in the same form. Give each question its own name.`);
    }
  };

  const validateUsage = () => {
    const hasName = fieldsetAttrs['aria-label'] || fieldsetAttrs['aria-labelledby'];
    if (!hasLegend && !hasName) {
      warn('provide a legend, or aria-label or aria-labelledby, so the group has a name.');
    }
    if (!showLabel && !hasLegend) {
      warn('showLabel is false but there is no legend. A hidden label still needs a legend (prop or slot).');
    }
    if (!multiple && maxSelected !== undefined) {
      warn('maxSelected only applies when multiple is true; it is ignored.');
    }
    if (layout !== 'grid' && columns !== undefined) {
      warn('columns only applies when layout is grid; it is ignored.');
    }
    validateModelType(value !== undefined ? value : defaultValue);
    validateNameCollision();
    validateCards();
  };

  // ---- Registry and the passes that follow it ----------------------------------------------------------------

  // What runs after the group renders, or after its cards change without it: the layout the cards need, their
  // corners, the requirement and (in development) the checks. Latest-render closure, kept in a ref for the microtask.
  const afterItemsChange = () => {
    applyCardLayout();
    computeCorners();
    applyRequiredValidity();
    if (isDevelopment()) validateCards();
  };
  const flushRef = useRef(afterItemsChange);
  const flushScheduled = useRef(false);
  const notifyItemsChanged = useCallback(() => {
    if (flushScheduled.current) return;
    flushScheduled.current = true;
    queueMicrotask(() => {
      flushScheduled.current = false;
      if (mounted.current) flushRef.current();
    });
  }, []);

  const register = useCallback((item: ChoiceCardRegistration) => {
    items.current = [...items.current, item];
    notifyItemsChanged();
  }, [notifyItemsChanged]);

  const unregister = useCallback((item: ChoiceCardRegistration) => {
    items.current = items.current.filter(registered => registered !== item);
    notifyItemsChanged();
  }, [notifyItemsChanged]);

  // After every render: disabling, enabling, adding, removing or reordering a card can answer the requirement or move
  // its anchor, change which cards sit on the outside, or move the layout the cards need.
  useLayoutEffect(() => {
    flushRef.current = afterItemsChange;
    applyCardLayout();
    computeCorners();
    applyRequiredValidity();
  });

  // Vue's prop validators, each run once per value the prop takes (as Vue runs them when a prop is set). The message
  // is Vue's own: `Invalid prop: custom validator check failed for prop "<name>".`
  const validatedProps = useRef(new Map<string, unknown>());
  useEffect(() => {
    if (!isDevelopment()) return;
    const isCount = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n > 0;
    const isMessage = (m: unknown) => typeof m === 'string' ||
      (typeof m === 'object' && m !== null &&
        (Object.values(VALIDATION_MESSAGE_TYPES) as unknown[]).includes((m as ValidationMessage).type));
    const checks: [string, unknown, (v: unknown) => boolean][] = [
      ['controlPosition', controlPosition, v => (CHOICE_CARD_CONTROL_POSITIONS as readonly unknown[]).includes(v)],
      ['layout', layout, v => (CHOICE_CARD_LAYOUTS as readonly unknown[]).includes(v)],
      ['columns', columns, isCount],
      ['gap', gap, v => (CHOICE_CARD_GAPS as readonly unknown[]).includes(v)],
      ['itemMinInlineSize', itemMinInlineSize, v => (CHOICE_CARD_ITEM_MIN_INLINE_SIZES as readonly unknown[]).includes(v)],
      ['maxSelected', maxSelected, isCount],
      ['messages', messages, v => !v || (Array.isArray(v) && v.every(isMessage))],
    ];
    for (const [propName, propValue, isValid] of checks) {
      if (propValue === undefined) {
        validatedProps.current.delete(propName);
        continue;
      }
      if (validatedProps.current.has(propName) && Object.is(validatedProps.current.get(propName), propValue)) continue;
      validatedProps.current.set(propName, propValue);
      if (!isValid(propValue)) warn(`Invalid prop: custom validator check failed for prop "${propName}".`);
    }
  });

  // Development checks: everything once after mount, then the card checks on every update.
  const validatedUsage = useRef(false);
  useEffect(() => {
    if (!isDevelopment()) return;
    if (!validatedUsage.current) {
      validatedUsage.current = true;
      validateUsage();
    } else {
      validateCards();
    }
  });

  const previousMultiple = useRef(multiple);
  useEffect(() => {
    if (previousMultiple.current === multiple) return;
    previousMultiple.current = multiple;
    warn('changing multiple after mount is not supported; the v-model type changes under the consumer.');
  }, [multiple]);

  const onItemsResize = useEffectEvent((entry: ResizeObserverEntry, observed: { width: number | null }) => {
    const width = entry.contentRect.width;
    if (!isJoined || width === observed.width) return;
    observed.width = width;
    computeCorners();
  });

  useLayoutEffect(() => {
    mounted.current = true;
    const form = rootRef.current?.form ?? null;
    form?.addEventListener('reset', onFormReset);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && itemsRef.current) {
      const observed = { width: null as number | null };
      observer = new ResizeObserver(([entry]) => onItemsResize(entry, observed));
      observer.observe(itemsRef.current);
    }
    return () => {
      mounted.current = false;
      resetTimers.current.forEach(clearTimeout);
      resetTimers.current.clear();
      form?.removeEventListener('reset', onFormReset);
      observer?.disconnect();
      clearRowHold();
    };
    // The listeners and the observer follow the mounted group; what they read comes from effect events and refs.
  }, []);

  const contextValue: ChoiceCardGroupContextValue = {
    name: resolvedName,
    multiple,
    disabled,
    required,
    invalid: isInvalid,
    maxReached,
    messagesId: hasVisibleMessages ? messagesId : undefined,
    isSelected,
    getCheckedInput,
    focusAvailableInput,
    restoreFocus,
    select,
    register,
    unregister,
    notifyItemsChanged,
  };

  const legendClasses = cx(
    'd-input-group__legend-text',
    { 'd-vi-visible-sr': !showLabel },
    legendClass,
  );

  const groupClasses = cx(
    'd-choice-card-group',
    `d-choice-card-group--layout-${layout}`,
    `d-choice-card-group--control-${controlPosition}`,
    `d-choice-card-group--gap-${gap}`,
    `d-choice-card-group--item-min-is-${itemMinInlineSize}`,
    { 'd-choice-card-group--joined': isJoined },
    className,
  );

  // The items wrapper carries its own layout and joined modifiers, so its rules stay one class deep.
  const itemsClasses = cx(
    'd-choice-card-group__items',
    `d-choice-card-group__items--layout-${layout}`,
    { 'd-choice-card-group__items--joined': isJoined },
    itemsClass,
  );

  const itemsStyle = { '--choice-card-group-columns': columnsValue } as CSSProperties;

  return (
    // A plain fieldset, not a DtStack: the cards render here so the group's update pass runs on a reorder or late card.
    <fieldset
      data-qa="dt-choice-card-group"
      disabled={disabled}
      aria-describedby={groupDescribedBy}
      aria-invalid={isInvalid ? 'true' : undefined}
      {...fieldsetAttrs}
      ref={setRootRef}
      className={groupClasses}
      style={style}
    >
      {hasLegend && (
        <DtText
          as="legend"
          variant="label-md"
          tone="secondary"
          className={legendClasses}
          data-qa="dt-choice-card-group-legend"
        >
          {legend}
        </DtText>
      )}
      {hasDescription && (
        <DtText
          id={descriptionId}
          as="div"
          variant="body-sm"
          tone="tertiary"
          className={cx('d-description', descriptionClass)}
          data-qa="dt-choice-card-group-description"
        >
          <div>
            {description}
            {maxHint && <span data-qa="dt-choice-card-group-max-hint">{maxHint}</span>}
          </div>
        </DtText>
      )}
      <div
        ref={itemsRef}
        className={itemsClasses}
        style={itemsStyle}
        data-qa="dt-choice-card-group-items"
      >
        <DT_CHOICE_CARD_GROUP_CONTEXT value={contextValue}>
          {children}
        </DT_CHOICE_CARD_GROUP_CONTEXT>
      </div>
      <DtValidationMessages
        id={messagesId}
        validationMessages={formattedMessages}
        showMessages={showMessages}
        className={cx(messagesClass)}
        data-qa="dt-choice-card-group-messages"
      />
    </fieldset>
  );
}
