<template>
  <!-- A plain fieldset, not a DtStack: the cards render here so onUpdated runs on a reorder or late card. -->
  <fieldset
    ref="rootRef"
    data-qa="dt-choice-card-group"
    :class="groupClasses"
    :disabled="disabled"
    :aria-describedby="groupDescribedBy"
    :aria-invalid="isInvalid ? 'true' : undefined"
  >
    <dt-text
      v-if="hasLegend"
      as="legend"
      variant="label-md"
      tone="secondary"
      :class="legendClasses"
      data-qa="dt-choice-card-group-legend"
    >
      <!-- @slot Group legend. Overrides the legend prop. -->
      <slot name="legend">
        {{ legend }}
      </slot>
    </dt-text>
    <dt-text
      v-if="hasDescription"
      :id="descriptionId"
      as="div"
      variant="body-sm"
      tone="tertiary"
      :class="['d-description', descriptionClass]"
      data-qa="dt-choice-card-group-description"
    >
      <div>
        <!-- @slot Group helper text. Overrides the description prop. -->
        <slot name="description">
          {{ description }}
        </slot>
        <span
          v-if="maxHint"
          data-qa="dt-choice-card-group-max-hint"
        >{{ maxHint }}</span>
      </div>
    </dt-text>
    <div
      ref="itemsRef"
      :class="itemsClasses"
      :style="itemsStyle"
      data-qa="dt-choice-card-group-items"
    >
      <!-- @slot DtChoiceCard items. -->
      <slot />
    </div>
    <dt-validation-messages
      :id="messagesId"
      :validation-messages="formattedMessages"
      :show-messages="showMessages"
      :class="messagesClass"
      data-qa="dt-choice-card-group-messages"
    />
  </fieldset>
</template>

<script setup lang="ts">
// @ts-nocheck
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onBeforeUpdate,
  onMounted,
  onUpdated,
  provide,
  reactive,
  ref,
  shallowRef,
  useAttrs,
  useSlots,
  watch,
} from 'vue';
import { DtText } from '@/components/Text';
import { DtValidationMessages } from '@/components/ValidationMessages';
import { formatMessages, getUniqueString, getValidationState, hasSlotContent } from '@/common/utils';
import { validationMessageValidator } from '@/common/validators';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { DialtoneLocalization } from '@/localization';
import {
  CHOICE_CARD_DEFAULT_GAP,
  CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  CHOICE_CARD_GAPS,
  CHOICE_CARD_CONTROL_POSITIONS,
  CHOICE_CARD_ITEM_MIN_INLINE_SIZES,
  CHOICE_CARD_LAYOUTS,
  DT_CHOICE_CARD_GROUP_CONTEXT,
} from './ChoiceCardConstants';

/**
 * A form field that asks one question with options that each need explaining, shown as cards.
 * Single mode renders native radios; `multiple` renders checkboxes. Not a selectable DtCard.
 * @see https://dialtone.dialpad.com/components/choice-card.html
 */
defineOptions({
  name: 'DtChoiceCardGroup',
});

const props = defineProps({
  /**
   * The selected value (single) or values (multiple). `null` means nothing is selected in single mode;
   * use an array, empty for nothing selected, in multiple mode. Emits each card's declared value, so a
   * number stays a number. `v-model` is optional: without it the group keeps its own selection, starting
   * from `modelValue`, and submits it with its form. With it, the parent's value wins whenever it changes.
   * To refuse a user's change, use `before-change`.
   */
  modelValue: {
    // null is "nothing selected" in single mode; listing it also types the prop as nullable.
    type: [String, Number, Array, null],
    default: null,
  },

  /**
   * `false` renders native radios (choose one), `true` native checkboxes (choose any).
   * Fixed for the life of the group.
   * @values true, false
   */
  multiple: {
    type: Boolean,
    default: false,
  },

  /**
   * Native `name` on every input. Generated when omitted. Give each question its own name:
   * two groups sharing a name in one form become one native radio group.
   */
  name: {
    type: String,
    default: undefined,
  },

  /**
   * The question the group asks. Required unless the group has `aria-label` or `aria-labelledby`.
   */
  legend: {
    type: String,
    default: '',
  },

  /**
   * Shows the legend. When false, the legend is visually hidden and stays the group's accessible name;
   * use it when a heading or tab already asks the question.
   * @values true, false
   */
  showLabel: {
    type: Boolean,
    default: true,
  },

  /**
   * Helper text for the group, linked with `aria-describedby`.
   */
  description: {
    type: String,
    default: '',
  },

  /**
   * Which side of the card the radio or checkbox sits on, centered on the title's first line:
   * `start` at the inline-start side (aka left), `end` at the very inline end (aka right), after any
   * `end` slot content. The input stays first in the DOM, so Tab order doesn't change.
   * @values start, end
   */
  controlPosition: {
    type: String,
    default: 'start',
    validator: value => CHOICE_CARD_CONTROL_POSITIONS.includes(value),
  },

  /**
   * How the cards are laid out. `horizontal` puts every card in one row and stacks them when a card
   * would be narrower than `itemMinInlineSize`; `grid` fills up to `columns` columns.
   * @values vertical, horizontal, grid
   */
  layout: {
    type: String,
    default: 'vertical',
    validator: value => CHOICE_CARD_LAYOUTS.includes(value),
  },

  /**
   * The most columns in the grid layout. Only applies when `layout` is `grid`.
   */
  columns: {
    type: Number,
    default: 2,
    validator: value => Number.isInteger(value) && value > 0,
  },

  /**
   * Space between cards. `0` joins the cards: they touch, neighboring borders collapse to one line, and
   * only the group's outer corners stay rounded. Use this prop rather than a gap utility class:
   * the horizontal layout uses it to work out when cards wrap.
   * @values 0, 1, 25, 50, 75, 100, 125, 150, 175, 200
   * @default '100'
   */
  gap: {
    type: String,
    default: CHOICE_CARD_DEFAULT_GAP,
    validator: value => CHOICE_CARD_GAPS.includes(value),
  },

  /**
   * The narrowest a card may get before horizontal rows stack and grid columns drop. Raise it for long copy.
   * When any card has start content, cards also get room for it, so titles keep the same width.
   * @values 0, 1px, 2px, 8px, 25, 20px, 24px, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 1450, 1500, 1550, 1600, 10p, 20p, 25p, 30p, 33p, 40p, 50p, 60p, 66p, 70p, 75p, 80p, 90p, 95p, 100p
   * @default '250'
   */
  itemMinInlineSize: {
    type: String,
    default: CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
    validator: value => CHOICE_CARD_ITEM_MIN_INLINE_SIZES.includes(value),
  },

  /**
   * Disables the whole group through `<fieldset disabled>`: every card, and every button or field in
   * `end` or `details`, is disabled and left out of form submission.
   * @values true, false
   */
  disabled: {
    type: Boolean,
    default: false,
  },

  /**
   * Single: native `required`. Multiple: at least one card must be selected.
   * @values true, false
   */
  required: {
    type: Boolean,
    default: false,
  },

  /**
   * Only applies when `multiple` is true. The most cards that can be selected: at the cap, unselected cards
   * can't be selected (`aria-disabled`), and deselecting always works. The group description states the cap.
   */
  maxSelected: {
    type: Number,
    default: undefined,
    validator: value => Number.isInteger(value) && value > 0,
  },

  /**
   * Validation messages for the group, as DtInputGroup. A critical message puts every card in the invalid state.
   */
  messages: {
    type: Array,
    default: () => [],
    validator: messages => validationMessageValidator(messages),
  },

  /**
   * Shows the validation messages.
   * @values true, false
   */
  showMessages: {
    type: Boolean,
    default: true,
  },

  /**
   * Additional class names for the legend.
   */
  legendClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the group description.
   */
  descriptionClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the element that wraps the cards.
   */
  itemsClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the validation messages.
   */
  messagesClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const emit = defineEmits([
  /**
   * The selection changed. Single mode emits the selected card's value; multiple mode emits a new array.
   *
   * @event update:modelValue
   * @type {String | Number | Array | null}
   */
  'update:modelValue',

  /**
   * Emitted before a user's change, with the new value in `event.detail.value`. Call `event.preventDefault()`
   * to refuse it: the selection stays and `update:modelValue` isn't emitted. Not emitted for a form reset or a
   * change to `modelValue`.
   *
   * @event before-change
   * @type {CustomEvent}
   */
  'before-change',
]);

const slots = useSlots();
const attrs = useAttrs();
const i18n = new DialtoneLocalization();
const rootRef = ref(null);
const itemsRef = ref(null);
const items = shallowRef([]);

const uid = getUniqueString();
const resolvedName = computed(() => props.name || `dt-choice-card-${uid}`);
const descriptionId = `${uid}-description`;
const messagesId = `${uid}-messages`;

const formattedMessages = computed(() => formatMessages(props.messages));
const validationState = computed(() => getValidationState(formattedMessages.value));
const isInvalid = computed(() => validationState.value === VALIDATION_MESSAGE_TYPES.CRITICAL);
const hasVisibleMessages = computed(() => props.showMessages && formattedMessages.value.length > 0);

const effectiveMax = computed(() => props.multiple ? props.maxSelected : undefined);

// The group's own selection, so it works with or without v-model (as DtRadioGroup does). It starts from
// modelValue and takes the parent's value every time modelValue changes, also when an array is edited in place.
const internalValue = ref(cloneValue(props.modelValue));

const selectedValues = computed(() => {
  const value = internalValue.value;
  if (props.multiple) {
    return Array.isArray(value) ? value : [];
  }
  return value === null || value === undefined ? [] : [value];
});
// Compare as strings: values read back from the DOM are strings.
const selectedKeys = computed(() => new Set(selectedValues.value.map(String)));
const maxReached = computed(() => effectiveMax.value !== undefined &&
  selectedValues.value.length >= effectiveMax.value);

// Slots aren't reactive, and the parent can add or drop one after mount (a v-if on its template): every
// update bumps this, so the presence checks run again on each render.
const slotsVersion = ref(0);
onBeforeUpdate(() => { slotsVersion.value++; });
const hasSlot = name => slotsVersion.value >= 0 && hasSlotContent(slots[name]);

const hasLegend = computed(() => hasSlot('legend') || !!props.legend);
// Leading space: the hint follows the description text in the same line.
const maxHint = computed(() => effectiveMax.value !== undefined
  ? ` ${i18n.$t('DIALTONE_CHOICE_CARD_GROUP_MAX_HINT', { count: effectiveMax.value })}`
  : '');
const hasDescription = computed(() =>
  hasSlot('description') || !!props.description || !!maxHint.value);

const groupDescribedBy = computed(() => [
  hasDescription.value ? descriptionId : null,
  hasVisibleMessages.value ? messagesId : null,
].filter(Boolean).join(' ') || undefined);

// The legend shares the form-field label rule with DtInput and DtSelectMenu; hidden, it stays the group's name.
const legendClasses = computed(() => [
  'd-input-group__legend-text',
  { 'd-vi-visible-sr': !props.showLabel },
  props.legendClass,
]);

const isJoined = computed(() => props.gap === '0');
// Rows and columns leave room for start content, so titles keep the same width with or without it.
const hasStart = computed(() => items.value.some(item => item.hasStart()));

const groupClasses = computed(() => [
  'd-choice-card-group',
  `d-choice-card-group--layout-${props.layout}`,
  `d-choice-card-group--control-${props.controlPosition}`,
  `d-choice-card-group--gap-${props.gap}`,
  `d-choice-card-group--item-min-is-${props.itemMinInlineSize}`,
  {
    'd-choice-card-group--joined': isJoined.value,
  },
]);

// The items wrapper carries its own layout and joined modifiers, so its rules stay one class deep.
const itemsClasses = computed(() => [
  'd-choice-card-group__items',
  `d-choice-card-group__items--layout-${props.layout}`,
  {
    'd-choice-card-group__items--joined': isJoined.value,
  },
  props.itemsClass,
]);

const itemsStyle = computed(() => ({
  '--choice-card-group-columns': props.columns,
}));

function orderedItems () {
  return [...items.value].sort((a, b) => {
    const elA = a.getElement();
    const elB = b.getElement();
    if (!elA || !elB) return 0;
    return elA.compareDocumentPosition(elB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
}

function isSelected (value) {
  return selectedKeys.value.has(String(value));
}

// Puts every input's DOM checked state back in line with the model.
function syncInputs () {
  for (const item of items.value) {
    const input = item.getInput();
    if (input) input.checked = isSelected(item.getValue());
  }
}

// Values compare as strings, as they do once read back from the DOM.
function findItem (value) {
  return items.value.find(item => String(item.getValue()) === String(value));
}

function getCheckedInput () {
  return items.value.find(item => isSelected(item.getValue()))?.getInput() ?? null;
}

function orderedInputs () {
  return orderedItems().map(item => item.getInput()).filter(Boolean);
}

// Focus the checked input, or the first enabled one when it can't take focus.
function focusAvailableInput () {
  const inputs = orderedInputs().filter(input => input.isConnected && !input.disabled);
  (inputs.find(input => input.checked) ?? inputs[0])?.focus();
}

// A card that held focus is going away: once it's gone, put focus back in the group, unless something
// already has it (the page may have moved it on). Focus left with the card leaves the body focused.
function restoreFocus () {
  nextTick(() => {
    const active = document.activeElement;
    if (active && active !== document.body) return;
    focusAvailableInput();
  });
}

// The reset baseline follows values the parent passes in until the user changes the selection, so data
// that loads after mount becomes the baseline. A user change can't be told apart from its own v-model
// echo, so from then on the baseline holds until a reset, which starts following the parent again.
let resetBaseline = cloneValue(props.modelValue);
let isPristine = true;
// Counts selection changes: values the parent sets that differ from the current one (not the v-model echo
// of a user change) and accepted user changes, so a reset can tell when a newer value arrived after it started.
let selectionUpdates = 0;

function cloneValue (value) {
  return Array.isArray(value) ? [...value] : value;
}

function sameValues (a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => value === b[i]);
}

// A new array with the same values isn't a change: a parent passing `saved ?? []` makes one on every render.
// An array edited in place is one (it's the same array, so value === old).
watch(() => props.modelValue, (value, old) => {
  if (value !== old && sameValues(value, old)) return;
  if (value !== internalValue.value && !sameValues(value, internalValue.value)) selectionUpdates++;
  internalValue.value = cloneValue(value);
  if (isPristine) resetBaseline = cloneValue(value);
  if (process.env.NODE_ENV !== 'production') validateModelType();
}, { deep: true });

// Once the update is done, so a card that arrives with its value has mounted and registered.
watch(() => props.modelValue, () => {
  if (process.env.NODE_ENV !== 'production') nextTick(validateSelectedCard);
}, { deep: true });

// A user change: the parent can refuse it from before-change (a cancelable CustomEvent with the new value in
// event.detail.value; DtSegmentedControl's is a plain Event). Refused, the selection stays and nothing is
// emitted; the browser has already changed the inputs, so put them back.
function commit (value) {
  // The browser has already changed the inputs: until the change is accepted, the form shows the current
  // selection, and a listener may read or submit the form right away, so it's current before each event.
  syncInputs();
  const beforeChange = new CustomEvent('before-change', { cancelable: true, detail: { value: cloneValue(value) } });
  emit('before-change', beforeChange);
  if (beforeChange.defaultPrevented) return;
  isPristine = false;
  selectionUpdates++;
  internalValue.value = value;
  syncInputs();
  applyRequiredValidity();
  emit('update:modelValue', cloneValue(value));
}

/**
 * Called by a card when its input changes.
 */
function select (value, checked) {
  if (props.disabled) return;

  if (!props.multiple) {
    if (checked) commit(value);
    else syncInputs();
    return;
  }

  if (checked && !isSelected(value) && maxReached.value) {
    syncInputs();
    return;
  }

  const nextKeys = new Set(selectedKeys.value);
  if (checked) nextKeys.add(String(value));
  else nextKeys.delete(String(value));

  // A new array (never mutate modelValue): mounted cards' values in DOM order, then any selected value with
  // no mounted card (one behind v-if, say), kept in its existing order so it isn't silently deselected.
  const mounted = orderedItems().map(item => item.getValue());
  const mountedKeys = new Set(mounted.map(String));
  commit([
    ...mounted.filter(itemValue => nextKeys.has(String(itemValue))),
    ...selectedValues.value.filter(modelValue => !mountedKeys.has(String(modelValue))),
  ]);
}

// What the layout needs from the registered cards (how many, and whether any has start content) is written
// to the DOM after each update, not bound in the template. Cards register as they mount, so a template
// binding would render the group again; where a host rebuilds the slot content on every render, each group
// render remounts the cards and that never settles.
function applyCardLayout () {
  itemsRef.value?.style.setProperty('--choice-card-group-count', String(Math.max(items.value.length, 1)));
  rootRef.value?.toggleAttribute('data-has-start', hasStart.value);
}

watch([() => items.value.length, hasStart], applyCardLayout, { flush: 'post' });

function register (item) {
  items.value = [...items.value, item];
}

function unregister (item) {
  items.value = items.value.filter(registered => registered !== item);
}

provide(DT_CHOICE_CARD_GROUP_CONTEXT, reactive({
  name: resolvedName,
  multiple: computed(() => props.multiple),
  // The fieldset does the disabling; cards read this for their disabled styling.
  disabled: computed(() => props.disabled),
  required: computed(() => props.required),
  invalid: isInvalid,
  maxReached,
  messagesId: computed(() => hasVisibleMessages.value ? messagesId : undefined),
  isSelected,
  getCheckedInput,
  focusAvailableInput,
  restoreFocus,
  select,
  register,
  unregister,
}));

// Required means the form submits a choice: an enabled input of the group that's checked. v-model keeps the value
// of a selected card that's removed or disabled, but the form doesn't submit it. Native validation can't say
// "at least one" for checkboxes, and counts a disabled checked radio as an answer, so in those cases the group
// sets custom validity on one enabled input. Single mode with no radio checked is left to native validation.
// The group writes and clears only its own message: an input with a consumer's own validity keeps it, and the
// group's message goes on the next enabled input instead.
const requirementMessages = new WeakMap();
function applyRequiredValidity () {
  const inputs = orderedInputs().filter(input => input.isConnected);
  const enabled = inputs.filter(input => !input.disabled);
  const unanswered = props.required && !enabled.some(input => input.checked);
  let message = '';
  if (unanswered && props.multiple) message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_MULTIPLE');
  else if (unanswered && inputs.some(input => input.checked)) message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_SINGLE');
  const isOurs = input => input.validity.customError && input.validationMessage === requirementMessages.get(input);
  const anchor = message ? enabled.find(input => !input.validity.customError || isOurs(input)) : null;
  inputs.forEach(input => {
    if (input === anchor) {
      input.setCustomValidity(message);
      requirementMessages.set(input, message);
    } else if (requirementMessages.has(input) && !input.disabled) {
      // A disabled input reports no validation message, so whether the message there is still the group's
      // can't be read until it's enabled again. It's barred from validation meanwhile, so the record waits:
      // on re-enable (the watcher below runs again) the group clears the message only if it's still its own.
      if (isOurs(input)) input.setCustomValidity('');
      requirementMessages.delete(input);
    }
  });
}

// Disabling, enabling, adding or removing a card can answer the requirement or move its anchor.
// Applied after the update, once the inputs' disabled state is patched.
watch(
  [selectedValues, () => props.required, () => props.disabled, items, () => items.value.map(item => item.isDisabled())],
  () => nextTick(applyRequiredValidity),
);

// Native form reset puts inputs back to their default (unchecked) state; restore the baseline instead.
let ownerForm = null;
function onFormReset (event) {
  const updatesAtReset = selectionUpdates;
  // Wait until every reset listener has run: a canceled reset changes nothing.
  // The reset algorithm also unchecks inputs after the event; re-sync once it's done.
  setTimeout(() => {
    if (event.defaultPrevented) return;
    isPristine = true;
    // A value set after the reset started, by the parent (in its own reset handler, say) or by a card the
    // user picked, wins over the baseline and becomes the baseline. A parent that sets the value already
    // selected makes no change the group can see, so the baseline applies.
    if (selectionUpdates !== updatesAtReset) {
      resetBaseline = cloneValue(internalValue.value);
      syncInputs();
      applyRequiredValidity();
      return;
    }
    // Not a user change: the form's own reset event is where a reset can be cancelled.
    // Multiple mode resets to an array, even when the group started from null.
    const value = props.multiple && !Array.isArray(resetBaseline) ? [] : cloneValue(resetBaseline);
    internalValue.value = value;
    syncInputs();
    applyRequiredValidity();
    emit('update:modelValue', cloneValue(value));
    // Vue patches the inputs after the update; put them back in line if it left one as the reset did.
    setTimeout(() => {
      syncInputs();
      applyRequiredValidity();
    });
  });
}

// Each message once per group: the checks re-run whenever the cards change.
const warned = new Set();
const warn = message => {
  if (warned.has(message)) return;
  warned.add(message);
  // eslint-disable-next-line no-console
  console.warn(`[Dialtone] DtChoiceCardGroup: ${message}`);
};

const instance = getCurrentInstance();
// columns defaults to 2, so only a value the consumer passed can be misplaced; :columns="undefined" passes none.
const hasColumnsProp = () => instance?.vnode.props?.columns !== undefined;

function validateUsage () {
  if (!hasLegend.value && !attrs['aria-label'] && !attrs['aria-labelledby']) {
    warn('provide a legend, or aria-label or aria-labelledby, so the group has a name.');
  }
  if (!props.showLabel && !hasLegend.value) {
    warn('showLabel is false but there is no legend. A hidden label still needs a legend (prop or slot).');
  }
  if (!props.multiple && props.maxSelected !== undefined) {
    warn('maxSelected only applies when multiple is true; it is ignored.');
  }
  if (props.layout !== 'grid' && hasColumnsProp()) {
    warn('columns only applies when layout is grid; it is ignored.');
  }
  validateModelType();
  validateNameCollision();
  validateCards();
}

// Re-run whenever the group updates: cards often arrive after mount, from fetched data.
function validateCards () {
  if (items.value.length === 0) {
    warn('the group has no cards. Render an empty state instead of an empty group.');
  }
  if (!props.multiple && items.value.length === 1) {
    warn('a single-choice group with one card has nothing to choose. Use DtCheckbox or DtToggle.');
  }
  if (props.required && items.value.length > 0 && items.value.every(item => item.isDisabled())) {
    warn('required is set but every card is disabled, so nothing can be chosen and the requirement isn\'t enforced.');
  }
  validateDuplicateValues();
  validateSelectedCard();
  const strayChild = itemsRef.value && [...itemsRef.value.children].find(child => !child.classList.contains('d-choice-card'));
  if (strayChild) {
    warn('use DtChoiceCard as the only direct child of the group; DtRadio, DtCheckbox and other elements are not supported.');
  }
}

function validateModelType () {
  const value = props.modelValue;
  if (props.multiple && value !== null && value !== undefined && !Array.isArray(value)) {
    warn('multiple is true but v-model is not an array. Use an array (empty for nothing selected).');
  }
  if (!props.multiple && Array.isArray(value)) {
    warn('multiple is false but v-model is an array. Use a single value or null.');
  }
  if (effectiveMax.value !== undefined && selectedValues.value.length > effectiveMax.value) {
    warn(`v-model has ${selectedValues.value.length} values but maxSelected is ${effectiveMax.value}. Unselected cards stay blocked until it drops below the cap.`);
  }
}

// Single mode keeps a value with no card, as multiple mode does (a card behind v-if, say), but then nothing
// shows as selected. Skipped while there are no cards yet: they often arrive after mount.
function validateSelectedCard () {
  if (props.multiple || items.value.length === 0) return;
  const [value] = selectedValues.value;
  if (value === undefined || findItem(value)) return;
  warn(`v-model is "${value}" but no DtChoiceCard has that value, so no card shows as selected. The group keeps the value.`);
}

function validateDuplicateValues () {
  const seen = new Set();
  for (const item of items.value) {
    const key = String(item.getValue());
    if (seen.has(key)) warn(`duplicate value "${key}" (values are compared as strings). Give every DtChoiceCard a unique value.`);
    seen.add(key);
  }
}

// Native radios sharing a name and form are one group: selecting in one clears the other
// while its Vue model stays selected.
function validateNameCollision () {
  const root = rootRef.value;
  if (!root) return;
  const scope = root.form ?? document;
  const sameName = [...scope.querySelectorAll('input')].filter(input => input.name === resolvedName.value);
  if (sameName.some(input => !root.contains(input) && (input.form ?? null) === (root.form ?? null))) {
    warn(`the name "${resolvedName.value}" is shared with inputs outside this group in the same form. Give each question its own name.`);
  }
}

// Nothing below the group moves when selection moves from one card with details to another.
// In a horizontal or grid row, the row dipped to about halfway (one region shrinks while the
// other grows): the closing card keeps the row's height. When the cards sit in different rows
// (a vertical list, or a horizontal row that stacked in a narrow container), the two regions
// nearly cancel out but not quite, and fast switching made the content below jump: the items
// container keeps its height instead. Either hold lasts until the opening region has finished,
// then settles to the new height. Reduced motion needs no hold: both regions swap in one frame.
const ROW_HOLD_FALLBACK_MS = 600;
let rowHold = null;

function itemElement (value) {
  return findItem(value)?.getElement() ?? null;
}

function prefersReducedMotion () {
  return typeof window === 'undefined' || !window.matchMedia ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// rowHold.held maps each held element (a closing card, or the items container) to the
// border-box height it keeps. min-block-size applies to the content box unless the element
// is border-box, so convert.
function holdSize (el, height) {
  const cs = getComputedStyle(el);
  if (cs.boxSizing === 'border-box') return `${height}px`;
  const extra = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
    .reduce((sum, prop) => sum + parseFloat(cs[prop]), 0);
  return `${height - extra}px`;
}

// The hold writes min-block-size and transition inline and remembers what it wrote. A value that differs
// from that when the hold next touches the element is the consumer's (a style binding that changed during
// the hold): it becomes the style to give back, so the hold never writes an older one over it.
function writeHold (el, styles) {
  Object.assign(el.style, styles);
  rowHold.written.set(el, { minBlockSize: el.style.minBlockSize, transition: el.style.transition });
}

function adoptConsumerStyle (el) {
  const written = rowHold.written.get(el);
  if (!written) return;
  const saved = rowHold.saved.get(el);
  if (el.style.minBlockSize !== written.minBlockSize) saved.minBlockSize = el.style.minBlockSize;
  if (el.style.transition !== written.transition) saved.transition = el.style.transition;
}

// Puts back the element's own inline min-block-size and transition (a consumer's style binding, say).
function restoreHeldStyle (el) {
  adoptConsumerStyle(el);
  const saved = rowHold.saved.get(el);
  el.style.minBlockSize = saved.minBlockSize;
  el.style.transition = saved.transition;
}

function clearRowHold () {
  if (!rowHold) return;
  clearTimeout(rowHold.timer);
  rowHold.held.forEach((height, el) => restoreHeldStyle(el));
  rowHold = null;
}

function settleRowHold (token) {
  if (!rowHold || rowHold.token !== token) return;
  const shrinking = [];
  rowHold.held.forEach((height, el) => {
    adoptConsumerStyle(el);
    writeHold(el, { minBlockSize: rowHold.saved.get(el).minBlockSize });
    // Fractional heights: offsetHeight rounds and would let the content below creep by a fraction of a pixel.
    const natural = el.getBoundingClientRect().height;
    if (natural < height - 0.5) shrinking.push([el, height, natural]);
  });
  if (!shrinking.length) {
    clearRowHold();
    return;
  }
  // The new details are shorter: shrink to them instead of snapping.
  shrinking.forEach(([el, height]) => writeHold(el, { minBlockSize: holdSize(el, height) }));
  // Commit the held height before turning the transition on.
  shrinking[0][0].getBoundingClientRect();
  shrinking.forEach(([el, , natural]) => writeHold(el, {
    transition: 'min-block-size var(--td300) var(--ttf-out-quint)',
    minBlockSize: holdSize(el, natural),
  }));
  rowHold.token = Symbol('settling');
  rowHold.timer = setTimeout(clearRowHold, ROW_HOLD_FALLBACK_MS);
}

function holdRow (heldEl, openingCard, height) {
  const opening = openingCard.querySelector('.d-choice-card__details');
  if (!opening) return;
  if (!rowHold) rowHold = { held: new Map(), saved: new Map(), written: new Map(), timer: null, token: null };
  if (!rowHold.saved.has(heldEl)) {
    rowHold.saved.set(heldEl, { minBlockSize: heldEl.style.minBlockSize, transition: heldEl.style.transition });
  }
  clearTimeout(rowHold.timer);
  // A switch made mid-animation keeps the first height; never hold lower than that.
  rowHold.held.set(heldEl, Math.max(rowHold.held.get(heldEl) ?? 0, height));
  rowHold.held.forEach((h, el) => {
    adoptConsumerStyle(el);
    writeHold(el, { transition: rowHold.saved.get(el).transition, minBlockSize: holdSize(el, h) });
  });
  const token = Symbol('hold');
  rowHold.token = token;
  const onEnd = event => {
    if (event.target !== opening || event.propertyName !== 'grid-template-rows') return;
    opening.removeEventListener('transitionend', onEnd);
    settleRowHold(token);
  };
  opening.addEventListener('transitionend', onEnd);
  rowHold.timer = setTimeout(() => settleRowHold(token), ROW_HOLD_FALLBACK_MS);
}

// Runs before the DOM updates, so the closing card still has its full height.
watch(selectedValues, (next, prev) => {
  if (props.multiple || prefersReducedMotion()) return;
  const closingCard = itemElement(prev[0]);
  const openingCard = itemElement(next[0]);
  if (!closingCard || !openingCard || closingCard === openingCard) return;
  if (!closingCard.querySelector('.d-choice-card__details')) return;
  const sameRow = Math.abs(closingCard.getBoundingClientRect().top - openingCard.getBoundingClientRect().top) < 1;
  const heldEl = sameRow ? closingCard : itemsRef.value;
  if (!heldEl) return;
  const height = heldEl.getBoundingClientRect().height;
  // After the update the opening card's details exist (if it has any); hold before the next paint.
  nextTick(() => holdRow(heldEl, openingCard, height));
});

// Joined groups (gap="0") round only the group's outer corners, and draw each line between two cards once.
// Once the grid wraps, CSS can't tell which cards sit on the outside, so measure: bucket the cards into rows
// by top edge, order each row inline-start first, and write each card's outer corners to data-corner and its
// outer block-start and inline-start edges to data-edge.
const CORNER_ROW_TOLERANCE = 1;
let itemsObserver = null;

function setTokens (element, attribute, tokens) {
  if (tokens.length) element.setAttribute(attribute, tokens.join(' '));
  else element.removeAttribute(attribute);
}

function clearCorners () {
  items.value.forEach(item => {
    const element = item.getElement();
    if (!element) return;
    setTokens(element, 'data-corner', []);
    setTokens(element, 'data-edge', []);
  });
}

function computeCorners () {
  if (!isJoined.value || !itemsRef.value) {
    clearCorners();
    return;
  }
  const isRtl = getComputedStyle(itemsRef.value).direction === 'rtl';
  const cards = orderedItems().map(item => item.getElement()).filter(Boolean)
    .map(element => ({ element, rect: element.getBoundingClientRect() }));
  const rows = [];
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
      const corners = [];
      if (r === 0 && c === 0) corners.push('start-start');
      if (r === 0 && isLastInRow) corners.push('start-end');
      if (c === 0 && r === rows.length - 1) corners.push('end-start');
      if (isLastInRow && !rows[r + 1]?.cards[c]) corners.push('end-end');
      setTokens(card.element, 'data-corner', corners);
      setTokens(card.element, 'data-edge', [r === 0 && 'block-start', c === 0 && 'inline-start'].filter(Boolean));
    });
  });
}

// Layout, columns, gap and item size re-render the group, and onUpdated recomputes the corners; cards can
// register without a group render.
watch(items, () => nextTick(computeCorners));

watch(() => props.multiple, () => {
  if (process.env.NODE_ENV !== 'production') {
    warn('changing multiple after mount is not supported; the v-model type changes under the consumer.');
  }
});

// A keyed reorder changes which cards sit on the outside, and which checkbox is first, without changing the
// registrations, the size or the selection.
onUpdated(() => {
  computeCorners();
  applyRequiredValidity();
  if (process.env.NODE_ENV !== 'production') validateCards();
});

onMounted(() => {
  ownerForm = rootRef.value?.form ?? null;
  ownerForm?.addEventListener('reset', onFormReset);
  applyCardLayout();
  applyRequiredValidity();
  computeCorners();
  if (typeof ResizeObserver !== 'undefined' && itemsRef.value) {
    let observedWidth = null;
    itemsObserver = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (!isJoined.value || width === observedWidth) return;
      observedWidth = width;
      computeCorners();
    });
    itemsObserver.observe(itemsRef.value);
  }

  if (process.env.NODE_ENV !== 'production') {
    validateUsage();
  }
});

onBeforeUnmount(() => {
  ownerForm?.removeEventListener('reset', onFormReset);
  itemsObserver?.disconnect();
  clearRowHold();
});
</script>
