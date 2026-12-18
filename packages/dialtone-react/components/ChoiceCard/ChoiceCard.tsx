import {
  Children,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn, isDevelopment } from '../../common/dev';
import { hasContent, renderSlot, type SlotProp } from '../../common/slots';
import { DtTransition } from '../../common/transition';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import {
  useChoiceCardGroupContext,
  type ChoiceCardRegistration,
  type ChoiceCardValue,
} from './ChoiceCardConstants';

/** The scope of the `end` and `details` slots. */
export interface DtChoiceCardSlotScope {
  /** The id of the card's label. */
  labelId: string;
  /** Whether the card is selected. */
  checked: boolean;
  /** Whether the card is disabled. */
  disabled: boolean;
}

/** The scope of the `controlIndicator` slot. */
export interface DtChoiceCardControlIndicatorScope {
  /** Whether the card is selected. */
  checked: boolean;
  /** Whether the card is disabled. */
  disabled: boolean;
  /** Whether the card can't be selected because the group is at maxSelected. */
  blocked: boolean;
  /** Whether the group is in multiple mode. */
  multiple: boolean;
}

interface DtChoiceCardOwnProps {
  /** The input's value. Must be unique in the group (values are compared as strings). */
  value: ChoiceCardValue;

  /** The card's title and the input's accessible name. `children` overrides it. */
  label?: string;

  /** The card's title and the input's accessible name. Overrides the label prop. Text only. (Vue's default slot.) */
  children?: ReactNode;

  /** Why you'd pick this option. Not interactive. (Vue's `description` prop and slot in one.) */
  description?: ReactNode;

  /**
   * Disables the card. Say why in `description` or `blockEnd`, never only in a tooltip.
   * An `end` action stays usable.
   */
  disabled?: boolean;

  /** Leading content on the inline-start side (aka left): an icon, avatar or logo, centered on the title's first line. */
  start?: ReactNode;

  /** Full-width content above the title row, on the block-start side (aka top): an image, illustration or logo. */
  blockStart?: ReactNode;

  /** Short status after the title, on the title line, such as a badge. Announced as part of the description. */
  labelEnd?: ReactNode;

  /** Content under the description, on the block-end side (aka bottom). Announced as part of the description. */
  blockEnd?: ReactNode;

  /**
   * Trailing content on the inline-end side (aka right): a value, link or button. Announced with the description
   * only when it holds nothing focusable. May be interactive.
   */
  end?: SlotProp<DtChoiceCardSlotScope>;

  /** Follow-up content shown only while the card is selected. May hold fields, links and buttons. */
  details?: SlotProp<DtChoiceCardSlotScope>;

  /**
   * A decorative stand-in for the radio or checkbox, such as an icon. The native input stays in place as the real
   * control, visually hidden but focusable. Hidden from screen readers, so it must not be focusable.
   */
  controlIndicator?: SlotProp<DtChoiceCardControlIndicatorScope>;

  /** Additional class names for the label (the default slot). */
  labelClass?: ClassValue;
  /** Additional class names for the description. */
  descriptionClass?: ClassValue;
  /** Additional class names for the start slot's wrapper. */
  startClass?: ClassValue;
  /** Additional class names for the labelEnd slot's wrapper. */
  labelEndClass?: ClassValue;
  /** Additional class names for the blockEnd slot's wrapper. */
  blockEndClass?: ClassValue;
  /** Additional class names for the blockStart slot's wrapper. */
  blockStartClass?: ClassValue;
  /** Additional class names for the end slot's wrapper. */
  endClass?: ClassValue;
  /** Additional class names for the details slot's wrapper. */
  detailsClass?: ClassValue;
  /** Additional class names for the controlIndicator slot's wrapper. It doesn't style the native input. */
  controlIndicatorClass?: ClassValue;

  /** Classes for the card, as Vue's `class`. */
  className?: string;

  /** Style for the card, as Vue's `style`. */
  style?: CSSProperties;
}

/**
 * As on DtRadio: every other attribute and handler goes on the native input, and so does `ref`. `className` and
 * `style` stay on the card.
 */
export interface DtChoiceCardProps extends DtChoiceCardOwnProps,
  Omit<ComponentPropsWithRef<'input'>, keyof DtChoiceCardOwnProps> {}

const INTERACTIVE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
// Anything that takes focus: the interactive elements, plus a details summary, media controls, frames and
// contenteditable.
const FOCUSABLE_SELECTOR = `${INTERACTIVE_SELECTOR}, summary, audio[controls], video[controls], iframe, [contenteditable]:not([contenteditable="false"])`;

const warn = (message: string) => devWarn(`[Dialtone] DtChoiceCard: ${message}`);

/**
 * One option in a DtChoiceCardGroup. The title is the accessible name; the whole card selects it.
 * @see https://dialtone.dialpad.com/components/choice-card.html
 */
export function DtChoiceCard ({
  value,
  label = '',
  children,
  description,
  disabled = false,
  start,
  blockStart,
  labelEnd,
  blockEnd,
  end,
  details,
  controlIndicator,
  labelClass = '',
  descriptionClass = '',
  startClass = '',
  labelEndClass = '',
  blockEndClass = '',
  blockStartClass = '',
  endClass = '',
  detailsClass = '',
  controlIndicatorClass = '',
  className,
  style,
  ref,
  ...inputAttrs
}: DtChoiceCardProps) {
  const group = useChoiceCardGroupContext();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const detailsFieldsRef = useRef<HTMLFieldSetElement | null>(null);

  const setInputRef = useCallback((element: HTMLInputElement | null) => {
    inputRef.current = element;
    // React 19 calls the cleanup a callback ref returns on detach instead of calling it with null, so this returns
    // the consumer's, or detaches the ref itself when there is none.
    const cleanup = typeof ref === 'function' ? ref(element) : undefined;
    if (ref && typeof ref !== 'function') ref.current = element;
    return () => {
      inputRef.current = null;
      if (typeof cleanup === 'function') cleanup();
      else if (typeof ref === 'function') ref(null);
      else if (ref) ref.current = null;
    };
  }, [ref]);

  const uid = useId();
  const inputId = `${uid}-input`;
  // A consumer's id replaces the generated one, on the input and its label alike.
  const resolvedInputId = inputAttrs.id || inputId;
  const descriptionId = `${uid}-description`;
  const labelEndId = `${uid}-label-end`;
  const blockEndId = `${uid}-block-end`;
  const endId = `${uid}-end`;
  const labelId = `${uid}-label`;

  const multiple = !!group?.multiple;
  const inputType = multiple ? 'checkbox' : 'radio';
  const isChecked = !!group?.isSelected(value);
  const isDisabled = disabled || !!group?.disabled;
  const isBlocked = !isDisabled && !isChecked && !!group?.maxReached;
  // A card that can't be chosen right now, disabled or at the cap, looks the same.
  const isInactive = isDisabled || isBlocked;
  const isInvalid = !!group?.invalid;
  const inputRequired = !multiple && !!group?.required;

  // Slot props for end and details, so actions can name the option they act on.
  const slotProps: DtChoiceCardSlotScope = { labelId, checked: isChecked, disabled: isDisabled };
  const indicatorProps: DtChoiceCardControlIndicatorScope = {
    checked: isChecked,
    disabled: isDisabled,
    blocked: isBlocked,
    multiple,
  };

  const hasStart = hasContent(start);
  const hasBlockStart = hasContent(blockStart);
  const hasLabelEnd = hasContent(labelEnd);
  const hasBlockEnd = hasContent(blockEnd);
  const hasControlIndicator = hasContent(renderSlot(controlIndicator, indicatorProps));
  const endContent = renderSlot(end, slotProps);
  const hasEnd = hasContent(endContent);
  const hasDescription = hasContent(description);
  const detailsContent = renderSlot(details, slotProps);
  const showDetails = isChecked && hasContent(detailsContent);

  // end joins the description when nothing in it takes focus (a price, a status); an action is read on its own, so
  // end with one stays out, values beside it included. Only the DOM shows what end holds (a component may render
  // a button), so it's checked after each render; the server render leaves end out.
  const [endDescribes, setEndDescribes] = useState(false);
  useLayoutEffect(() => {
    const endElement = rootRef.current?.querySelector('.d-choice-card__end');
    setEndDescribes(Boolean(endElement) && !endElement!.querySelector(FOCUSABLE_SELECTOR));
  });

  // The card's own descriptions, then the group's messages, then any the consumer passes.
  const describedBy = [
    hasDescription ? descriptionId : null,
    hasLabelEnd ? labelEndId : null,
    hasBlockEnd ? blockEndId : null,
    hasEnd && endDescribes ? endId : null,
    group?.messagesId,
    inputAttrs['aria-describedby'],
  ].filter(Boolean).join(' ') || undefined;

  const isEligible = isChecked && !isDisabled;

  // What the registration reads, from the last render.
  const latest = useRef({ value, disabled, isDisabled, hasStart, multiple, group });
  latest.current = { value, disabled, isDisabled, hasStart, multiple, group };

  const registration = useMemo<ChoiceCardRegistration>(() => ({
    getElement: () => rootRef.current,
    getInput: () => inputRef.current,
    getValue: () => latest.current.value,
    // The card's own disabled prop, not the group's: the group's disabled state is its own concern.
    isDisabled: () => latest.current.disabled,
    hasStart: () => latest.current.hasStart,
    // The details fields submit only while the card's own choice does: selected and not disabled. They sit in a
    // fieldset that's disabled otherwise, so the browser keeps every field inside out of the form, including fields
    // that render later, and never touches a field's own disabled state. The render applies it too; this applies
    // it at once, so a card that stops being selected has its fields out of the form before the group emits.
    refreshEligibility: isSelectedNow => {
      const { value: cardValue, isDisabled: cardDisabled } = latest.current;
      if (detailsFieldsRef.current) {
        detailsFieldsRef.current.disabled = !(isSelectedNow(cardValue) && !cardDisabled);
      }
    },
  }), []);

  // Registers on mount. The group is a stable-enough dependency: its `register` and `unregister` don't change.
  const register = group?.register;
  const unregister = group?.unregister;
  const restoreFocus = group?.restoreFocus;
  useLayoutEffect(() => {
    // The card's element is still in the document when this cleanup runs on unmount, and `rootRef` is read then.
    const root = rootRef;
    register?.(registration);
    return () => {
      const hadFocus = root.current?.contains(document.activeElement);
      unregister?.(registration);
      if (hadFocus) restoreFocus?.();
    };
  }, [register, unregister, restoreFocus, registration]);

  // The group lays out from what its cards say, and a disabled change can move its requirement.
  const notifyItemsChanged = group?.notifyItemsChanged;
  const firstNotify = useRef(true);
  useLayoutEffect(() => {
    if (firstNotify.current) {
      firstNotify.current = false;
      return;
    }
    notifyItemsChanged?.();
  }, [disabled, hasStart, notifyItemsChanged]);

  // A closing details region stays in the DOM while it animates. Take it out of the form and the Tab
  // order at once, and if it held focus, put focus back on a control that's still there once it's gone.
  function onDetailsBeforeLeave (element: HTMLElement) {
    const hadFocus = element.contains(document.activeElement);
    element.inert = true;
    const fields = element.querySelector<HTMLFieldSetElement>(
      ':scope > .d-choice-card__details-clip > .d-choice-card__details-content',
    );
    if (fields) fields.disabled = true;
    if (hadFocus) queueMicrotask(() => recoverFocus(element));
  }

  // Single mode: the radio that's checked now, else this card's. Multiple mode: this card's checkbox.
  // Unless the page has moved focus on by then: focus left in the closing region, or with nothing focused
  // (the body), comes back; focus anywhere else stays.
  function recoverFocus (region: HTMLElement) {
    const active = document.activeElement;
    if (active && active !== document.body && !region.contains(active)) return;
    const current = latest.current;
    const target = (!current.multiple && current.group?.getCheckedInput()) || inputRef.current;
    if (target && !target.disabled) target.focus();
    else current.group?.focusAvailableInput();
  }

  function handleClick (event: MouseEvent<HTMLInputElement>) {
    // Cancels the native toggle at the cap; covers pointer, label clicks and Space.
    if (isBlocked) {
      event.preventDefault();
      // A blocked card is never checked. Browsers put the input back after a cancelled click, but some engines
      // flip it after React has already restored it, so say it once more when the click is done.
      const target = event.currentTarget;
      queueMicrotask(() => { target.checked = false; });
    }
    inputAttrs.onClick?.(event);
  }

  function handleChange (event: ChangeEvent<HTMLInputElement>) {
    // React reports a click the card cancelled at the cap as a change, where the browser fires none. The browser
    // puts the input back by itself, so the group isn't told.
    if (!isBlocked) group?.select(value, event.target.checked);
    inputAttrs.onChange?.(event);
  }

  // Development checks, once per instance, after the first render.
  const validated = useRef(false);
  useEffect(() => {
    if (validated.current) return;
    validated.current = true;
    if (isDevelopment()) validateUsage();
  });

  function validateUsage () {
    if (!group) {
      warn('use DtChoiceCard inside DtChoiceCardGroup; it needs the group\'s name, mode and value.');
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const regions = ['.d-choice-card__label', '.d-choice-card__description', '.d-choice-card__label-end',
      '.d-choice-card__block-end', '.d-choice-card__start', '.d-choice-card__block-start'];
    const offending = regions.find(selector => root.querySelector(selector)?.querySelector(INTERACTIVE_SELECTOR));
    if (offending) {
      warn(`links, buttons and fields inside ${offending} sit under the card's click target. Move them to the end or details slot.`);
    }
    validateControlIndicator(root);
    validateEndActionNames(root);
  }

  // controlIndicator content is hidden decoration; the hidden native input is the control.
  // A focusable element inside it would be a Tab stop with no name.
  function validateControlIndicator (root: HTMLElement) {
    const indicator = root.querySelector('.d-choice-card__control-indicator');
    if (indicator?.querySelector(FOCUSABLE_SELECTOR)) {
      warn('the controlIndicator slot has focusable content. It is hidden decoration; the native input is the control. Remove links, buttons, inputs and tabindex from it.');
    }
  }

  // Best effort: an action in `end` should name the option it acts on ("Play Aurora"),
  // through aria-labelledby/aria-describedby pointing at the label, or its own text.
  function validateEndActionNames (root: HTMLElement) {
    const labelText = root.querySelector('.d-choice-card__label')?.textContent?.trim() ?? '';
    const actions = root.querySelectorAll('.d-choice-card__end :is(a[href], button)');
    for (const action of actions) {
      const refs = `${action.getAttribute('aria-labelledby') ?? ''} ${action.getAttribute('aria-describedby') ?? ''}`;
      const ownName = `${action.getAttribute('aria-label') ?? ''} ${action.textContent}`;
      if (refs.includes(labelId) || (labelText && ownName.includes(labelText))) continue;
      warn(`an action in the end slot of "${labelText}" doesn't name the option. Use the labelId slot prop (aria-describedby) or include the label text.`);
    }
  }

  // A disabled input isn't submitted, so a selected card that becomes disabled leaves the value and the form
  // disagreeing. Only the card's own prop counts: disabling the whole group (while saving, say) is expected.
  const previousDisabled = useRef(disabled);
  useEffect(() => {
    if (previousDisabled.current === disabled) return;
    previousDisabled.current = disabled;
    if (!disabled || !isChecked) return;
    const labelText = rootRef.current?.querySelector('.d-choice-card__label')?.textContent?.trim();
    warn(`"${labelText}" is selected and became disabled. It stays in v-model but a disabled input isn't submitted with the form.`);
  }, [disabled, isChecked]);

  const inputClasses = cx(
    'd-choice-card__input',
    multiple ? 'd-checkbox' : 'd-radio',
    {
      'd-checkbox--disabled': multiple && isInactive,
      'd-radio--disabled': !multiple && isDisabled,
      'd-choice-card__input--hidden': hasControlIndicator,
    },
  );

  const cardClasses = cx(
    'd-choice-card',
    {
      'd-choice-card--interactive': !isInactive,
      'd-choice-card--selected': isChecked,
      'd-choice-card--multiple': multiple,
      'd-choice-card--disabled': isDisabled,
      'd-choice-card--blocked': isBlocked,
      'd-choice-card--invalid': isInvalid,
    },
    className,
  );

  const labelContent = Children.toArray(children).length > 0 ? children : label;

  return (
    <div
      ref={rootRef}
      data-qa="dt-choice-card"
      className={cardClasses}
      style={style}
    >
      {/* One title line tall; centres the control on the title's first line. */}
      <span className="d-choice-card__control">
        {/* The group owns the input's id, name, type and state; a consumer data-qa and aria-describedby still apply. */}
        <input
          {...inputAttrs}
          id={resolvedInputId}
          ref={setInputRef}
          data-qa={inputAttrs['data-qa' as keyof typeof inputAttrs] ?? 'dt-choice-card-input'}
          type={inputType}
          name={group?.name}
          value={value}
          checked={isChecked}
          disabled={isDisabled}
          required={inputRequired}
          aria-disabled={isBlocked ? 'true' : undefined}
          aria-invalid={isInvalid ? 'true' : undefined}
          aria-describedby={describedBy}
          className={inputClasses}
          onClick={handleClick}
          onChange={handleChange}
        />
        {hasControlIndicator && (
          <span
            className={cx('d-choice-card__control-indicator', controlIndicatorClass)}
            aria-hidden="true"
            data-qa="dt-choice-card-control-indicator"
          >
            {renderSlot(controlIndicator, indicatorProps)}
          </span>
        )}
      </span>
      {hasBlockStart && (
        <div
          className={cx('d-choice-card__block-start', blockStartClass)}
          data-qa="dt-choice-card-block-start"
        >
          {blockStart}
        </div>
      )}
      <DtStack
        direction="row"
        wrap
        gap="150"
        align="start"
        alignSelf="baseline"
        className="d-choice-card__main"
      >
        {hasStart && (
          <DtStack
            direction="row"
            align="center"
            alignSelf="baseline"
            className={cx('d-choice-card__start', startClass)}
            data-qa="dt-choice-card-start"
          >
            {start}
          </DtStack>
        )}
        <DtStack
          gap="25"
          alignSelf="baseline"
          className="d-choice-card__content"
        >
          <DtStack
            as="span"
            direction="row"
            wrap
            gap="50"
            align="baseline"
            className="d-choice-card__title"
          >
            <label
              id={labelId}
              htmlFor={resolvedInputId}
              className={cx('d-choice-card__label', labelClass)}
              data-qa="dt-choice-card-label"
            >
              <DtText
                as="span"
                variant="label-md"
                tone={isInactive ? 'disabled' : 'primary'}
              >
                {labelContent}
              </DtText>
            </label>
            {hasLabelEnd && (
              <span
                id={labelEndId}
                className={cx('d-choice-card__label-end', labelEndClass)}
                data-qa="dt-choice-card-label-end"
              >
                {labelEnd}
              </span>
            )}
          </DtStack>
          {hasDescription && (
            <DtText
              id={descriptionId}
              as="div"
              variant="body-sm"
              tone={isInactive ? 'disabled' : 'tertiary'}
              className={cx('d-choice-card__description', descriptionClass)}
              data-qa="dt-choice-card-description"
            >
              {description}
            </DtText>
          )}
          {hasBlockEnd && (
            <DtText
              id={blockEndId}
              as="div"
              variant="body-xs"
              tone={isInactive ? 'disabled' : 'tertiary'}
              className={cx('d-choice-card__block-end', blockEndClass)}
              data-qa="dt-choice-card-block-end"
            >
              {blockEnd}
            </DtText>
          )}
        </DtStack>
        {hasEnd && (
          <DtStack
            id={endId}
            direction="row"
            wrap
            gap="200"
            align="baseline"
            justify="end"
            alignSelf="baseline"
            className={cx('d-choice-card__end', endClass)}
            data-qa="dt-choice-card-end"
          >
            {endContent}
          </DtStack>
        )}
      </DtStack>
      {/* Grows and shrinks like DtCollapsible, without measuring: the region transitions grid rows between 0fr
          and 1fr, so any content height works. */}
      <DtTransition
        show={showDetails}
        unmountOnLeave
        enterFromClass="d-choice-card__details--collapsed"
        leaveToClass="d-choice-card__details--collapsed"
        enterActiveClass="d-choice-card__details--animating"
        leaveActiveClass="d-choice-card__details--animating"
        onBeforeLeave={onDetailsBeforeLeave}
      >
        <div
          className="d-choice-card__details"
          role="group"
          aria-labelledby={labelId}
          data-qa="dt-choice-card-details"
        >
          <div className="d-choice-card__details-clip">
            {/* A fieldset so its disabled state can keep every field inside out of the form; presentation
                keeps the labelled region above as the only group. */}
            <fieldset
              ref={detailsFieldsRef}
              role="presentation"
              className={cx('d-choice-card__details-content', detailsClass)}
              disabled={!isEligible}
            >
              {/* A disabled fieldset doesn't disable its first legend's contents: this empty one takes that
                  place, so a legend at the start of the details is disabled with everything else. */}
              <legend hidden />
              {detailsContent}
            </fieldset>
          </div>
        </div>
      </DtTransition>
    </div>
  );
}
