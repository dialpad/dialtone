<template>
  <div
    ref="rootRef"
    data-qa="dt-choice-card"
    :class="[cardClasses, $attrs.class]"
    :style="$attrs.style"
  >
    <!-- One title line tall; centres the control on the title's first line. -->
    <span class="d-choice-card__control">
      <!-- The group owns the input's id, name, type and state; a consumer data-qa and aria-describedby still apply. -->
      <input
        v-bind="removeClassStyleAttrs($attrs)"
        :id="resolvedInputId()"
        ref="inputRef"
        :data-qa="attrs['data-qa'] ?? 'dt-choice-card-input'"
        :type="inputType"
        :name="groupName"
        :value="value"
        :checked="isChecked"
        :disabled="isDisabled"
        :required="inputRequired"
        :aria-disabled="isBlocked ? 'true' : undefined"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-describedby="describedBy()"
        :class="inputClasses"
        @click="onClick"
        @change="onChange"
      >
      <span
        v-if="hasControlIndicator"
        :class="['d-choice-card__control-indicator', controlIndicatorClass]"
        aria-hidden="true"
        data-qa="dt-choice-card-control-indicator"
      >
        <!-- eslint-disable-next-line max-len -->
        <!-- @slot A decorative stand-in for the radio or checkbox, such as an icon. The native input stays in place as the real control, visually hidden but focusable. This content is hidden from screen readers, so it must not be focusable. It must show checked and unchecked differently, not by color alone.
          @binding {boolean} checked whether the card is selected
          @binding {boolean} disabled whether the card is disabled
          @binding {boolean} blocked whether the card can't be selected because the group is at maxSelected
          @binding {boolean} multiple whether the group is in multiple mode
        -->
        <slot
          name="controlIndicator"
          :checked="isChecked"
          :disabled="isDisabled"
          :blocked="isBlocked"
          :multiple="multiple"
        />
      </span>
    </span>
    <div
      v-if="hasBlockStart"
      :class="['d-choice-card__block-start', blockStartClass]"
      data-qa="dt-choice-card-block-start"
    >
      <!-- eslint-disable-next-line max-len -->
      <!-- @slot Full-width content above the title row, on the block-start side (aka top): an image, illustration or logo. Hidden from screen readers unless it has its own alt text. -->
      <slot name="blockStart" />
    </div>
    <dt-stack
      direction="row"
      wrap
      gap="150"
      align="start"
      align-self="baseline"
      class="d-choice-card__main"
    >
      <dt-stack
        v-if="hasStart"
        direction="row"
        align="center"
        align-self="baseline"
        :class="['d-choice-card__start', startClass]"
        data-qa="dt-choice-card-start"
      >
        <!-- eslint-disable-next-line max-len -->
        <!-- @slot Leading content on the inline-start side (aka left): an icon, avatar or logo, centered on the title's first line. Hidden from screen readers unless it has its own alt text. -->
        <slot name="start" />
      </dt-stack>
      <dt-stack
        gap="25"
        align-self="baseline"
        class="d-choice-card__content"
      >
        <dt-stack
          as="span"
          direction="row"
          wrap
          gap="50"
          align="baseline"
          class="d-choice-card__title"
        >
          <label
            :id="labelId"
            :for="resolvedInputId()"
            :class="['d-choice-card__label', labelClass]"
            data-qa="dt-choice-card-label"
          >
            <dt-text
              as="span"
              variant="label-md"
              :tone="isInactive ? 'disabled' : 'primary'"
            >
              <!-- @slot The card's title and the input's accessible name. Overrides the label prop. Text only. -->
              <slot>{{ label }}</slot>
            </dt-text>
          </label>
          <span
            v-if="hasLabelEnd"
            :id="labelEndId"
            :class="['d-choice-card__label-end', labelEndClass]"
            data-qa="dt-choice-card-label-end"
          >
            <!-- eslint-disable-next-line max-len -->
            <!-- @slot Short status after the title, on the title line, such as a badge. Announced as part of the description, not the name. -->
            <slot name="labelEnd" />
          </span>
        </dt-stack>
        <dt-text
          v-if="hasDescription"
          :id="descriptionId"
          as="div"
          variant="body-sm"
          :tone="isInactive ? 'disabled' : 'tertiary'"
          :class="['d-choice-card__description', descriptionClass]"
          data-qa="dt-choice-card-description"
        >
          <!-- @slot Why you'd pick this option. Overrides the description prop. Not interactive. -->
          <slot name="description">
            {{ description }}
          </slot>
        </dt-text>
        <dt-text
          v-if="hasBlockEnd"
          :id="blockEndId"
          as="div"
          variant="body-xs"
          :tone="isInactive ? 'disabled' : 'tertiary'"
          :class="['d-choice-card__block-end', blockEndClass]"
          data-qa="dt-choice-card-block-end"
        >
          <!-- eslint-disable-next-line max-len -->
          <!-- @slot Content under the description, on the block-end side (aka bottom): a short line such as a price, or a few richer lines. Announced as part of the description, so keep it short. Not interactive. -->
          <slot name="blockEnd" />
        </dt-text>
      </dt-stack>
      <dt-stack
        v-if="hasEnd"
        :id="endId"
        direction="row"
        wrap
        gap="200"
        align="baseline"
        justify="end"
        align-self="baseline"
        :class="['d-choice-card__end', endClass]"
        data-qa="dt-choice-card-end"
      >
        <!-- eslint-disable-next-line max-len -->
        <!-- @slot Trailing content on the inline-end side (aka right): a value, link or button; two or more items sit in a row, 16px apart, so keep one value in one element. Announced with the description only when it holds nothing focusable. May be interactive. Name the option an action belongs to, for example with :aria-describedby="labelId".
          @binding {string} labelId the id of the card's label
          @binding {boolean} checked whether the card is selected
          @binding {boolean} disabled whether the card is disabled
        -->
        <slot
          name="end"
          v-bind="slotProps"
        />
      </dt-stack>
    </dt-stack>
    <!-- Grows and shrinks like DtCollapsible, without measuring: the region
         transitions grid rows between 0fr and 1fr, so any content height works. -->
    <transition
      enter-from-class="d-choice-card__details--collapsed"
      leave-to-class="d-choice-card__details--collapsed"
      enter-active-class="d-choice-card__details--animating"
      leave-active-class="d-choice-card__details--animating"
      @before-leave="onDetailsBeforeLeave"
    >
      <div
        v-if="showDetails"
        class="d-choice-card__details"
        role="group"
        :aria-labelledby="labelId"
        data-qa="dt-choice-card-details"
      >
        <div class="d-choice-card__details-clip">
          <!-- A fieldset so its disabled state can keep every field inside out of the form; presentation
               keeps the labelled region above as the only group. -->
          <fieldset
            ref="detailsFieldsRef"
            role="presentation"
            :class="['d-choice-card__details-content', detailsClass]"
            :disabled="!isEligible"
          >
            <!-- A disabled fieldset doesn't disable its first legend's contents: this empty one takes that
                 place, so a legend at the start of the details is disabled with everything else. -->
            <legend hidden />
            <!--
              @slot Follow-up content shown only while the card is selected. May hold fields, links and buttons.
              @binding {string} labelId the id of the card's label
              @binding {boolean} checked whether the card is selected
              @binding {boolean} disabled whether the card is disabled
            -->
            <slot
              name="details"
              v-bind="slotProps"
            />
          </fieldset>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onBeforeUpdate,
  onMounted,
  onUpdated,
  ref,
  useAttrs,
  useSlots,
  watch,
} from 'vue';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { getUniqueString, hasSlotContent, removeClassStyleAttrs } from '@/common/utils';
import { DT_CHOICE_CARD_GROUP_CONTEXT } from './ChoiceCardConstants';

/**
 * One option in a DtChoiceCardGroup. The title is the accessible name; the whole card selects it.
 * @see https://dialtone.dialpad.com/components/choice-card.html
 */
defineOptions({
  name: 'DtChoiceCard',
  // As on DtRadio: attributes and listeners go to the input; class and style stay on the card.
  inheritAttrs: false,
});

const props = defineProps({
  /**
   * The input's value. Must be unique in the group (values are compared as strings).
   */
  value: {
    type: [String, Number],
    required: true,
  },

  /**
   * The card's title and the input's accessible name. The default slot overrides it.
   */
  label: {
    type: String,
    default: '',
  },

  /**
   * Why you'd pick this option. The description slot overrides it.
   */
  description: {
    type: String,
    default: '',
  },

  /**
   * Disables the card. Say why in `description` or `blockEnd`, never only in a tooltip.
   * An `end` action stays usable.
   * @values true, false
   */
  disabled: {
    type: Boolean,
    default: false,
  },

  /**
   * Additional class names for the label (the default slot).
   */
  labelClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the description.
   */
  descriptionClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the start slot's wrapper.
   */
  startClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the labelEnd slot's wrapper.
   */
  labelEndClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the blockEnd slot's wrapper.
   */
  blockEndClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the blockStart slot's wrapper.
   */
  blockStartClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the end slot's wrapper.
   */
  endClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the details slot's wrapper.
   */
  detailsClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class names for the controlIndicator slot's wrapper. It doesn't style the native input.
   */
  controlIndicatorClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const slots = useSlots();
const attrs = useAttrs();
const group = inject(DT_CHOICE_CARD_GROUP_CONTEXT, null);
const rootRef = ref(null);
const inputRef = ref(null);

const uid = getUniqueString();
const inputId = `${uid}-input`;
// A consumer's id replaces the generated one, on the input and its label alike.
const resolvedInputId = () => attrs.id || inputId;
const descriptionId = `${uid}-description`;
const labelEndId = `${uid}-label-end`;
const blockEndId = `${uid}-block-end`;
const endId = `${uid}-end`;
const labelId = `${uid}-label`;

const multiple = computed(() => !!group?.multiple);
const inputType = computed(() => multiple.value ? 'checkbox' : 'radio');
const groupName = computed(() => group?.name);

const isChecked = computed(() => !!group?.isSelected(props.value));
const isDisabled = computed(() => props.disabled || !!group?.disabled);
const isBlocked = computed(() => !isDisabled.value && !isChecked.value && !!group?.maxReached);
// A card that can't be chosen right now, disabled or at the cap, looks the same.
const isInactive = computed(() => isDisabled.value || isBlocked.value);
const isInvalid = computed(() => !!group?.invalid);
const inputRequired = computed(() => !multiple.value && !!group?.required);

// Slots aren't reactive, and the parent can add or drop one after mount (a v-if on its template).
// Every update bumps this, so the presence checks below run again on each render. Scoped slots are
// checked with their real slot props: their content can depend on them.
const slotsVersion = ref(0);
onBeforeUpdate(() => { slotsVersion.value++; });
const hasSlot = (name, slotProps = {}) => slotsVersion.value >= 0 && hasSlotContent(slots[name], slotProps);

const hasStart = computed(() => hasSlot('start'));
const hasBlockStart = computed(() => hasSlot('blockStart'));
const hasLabelEnd = computed(() => hasSlot('labelEnd'));
const hasBlockEnd = computed(() => hasSlot('blockEnd'));
const hasControlIndicator = computed(() => hasSlot('controlIndicator', indicatorProps.value));
const hasEnd = computed(() => hasSlot('end', slotProps.value));
const hasDescription = computed(() => hasSlot('description') || !!props.description);
const showDetails = computed(() => isChecked.value && hasSlot('details', slotProps.value));

// end joins the description when nothing in it takes focus (a price, a status); an action is read on its own,
// so end with one stays out, values beside it included. Only the DOM shows what end holds (a component may
// render a button), so it's checked after each render; the server render leaves end out.
const endDescribes = ref(false);
function checkEnd () {
  const end = rootRef.value?.querySelector('.d-choice-card__end');
  endDescribes.value = Boolean(end) && !end.querySelector(FOCUSABLE_SELECTOR);
}
onMounted(checkEnd);
onUpdated(checkEnd);

// The card's own descriptions, then the group's messages, then any the consumer passes. Read on each render:
// $attrs isn't reactive in a computed. end's slot is called here, not through the hasEnd computed, so the card
// renders again, and checks end, whenever what the slot renders changes.
const describedBy = () => [
  hasDescription.value ? descriptionId : null,
  hasLabelEnd.value ? labelEndId : null,
  hasBlockEnd.value ? blockEndId : null,
  hasSlot('end', slotProps.value) && endDescribes.value ? endId : null,
  group?.messagesId,
  attrs['aria-describedby'],
].filter(Boolean).join(' ') || undefined;

const inputClasses = computed(() => [
  'd-choice-card__input',
  multiple.value ? 'd-checkbox' : 'd-radio',
  {
    'd-checkbox--disabled': multiple.value && isInactive.value,
    'd-radio--disabled': !multiple.value && isDisabled.value,
    'd-choice-card__input--hidden': hasControlIndicator.value,
  },
]);

const cardClasses = computed(() => [
  'd-choice-card',
  {
    'd-choice-card--interactive': !isInactive.value,
    'd-choice-card--selected': isChecked.value,
    'd-choice-card--multiple': multiple.value,
    'd-choice-card--disabled': isDisabled.value,
    'd-choice-card--blocked': isBlocked.value,
    'd-choice-card--invalid': isInvalid.value,
  },
]);

// Slot props for end and details, so actions can name the option they act on.
const slotProps = computed(() => ({
  labelId,
  checked: isChecked.value,
  disabled: isDisabled.value,
}));

const indicatorProps = computed(() => ({
  checked: isChecked.value,
  disabled: isDisabled.value,
  blocked: isBlocked.value,
  multiple: multiple.value,
}));

function onClick (event) {
  // Cancels the native toggle at the cap; covers pointer, label clicks and Space.
  if (isBlocked.value) event.preventDefault();
}

function onChange (event) {
  group?.select(props.value, event.target.checked);
}

// The details fields submit only while the card's own choice does: selected and not disabled. They sit in a
// fieldset that's disabled otherwise, so the browser keeps every field inside out of the form, including
// fields that render later, and never touches a field's own disabled state. The template binding applies on
// the next render; this watcher applies it at once, so a card that stops being selected has its fields out of
// the form before the group emits the new value.
const isEligible = computed(() => isChecked.value && !isDisabled.value);
const detailsFieldsRef = ref(null);
watch(isEligible, eligible => {
  if (detailsFieldsRef.value) detailsFieldsRef.value.disabled = !eligible;
}, { flush: 'sync' });

// A closing details region stays in the DOM while it animates. Take it out of the form and the Tab
// order at once, and if it held focus, put focus back on a control that's still there once it's gone.
function onDetailsBeforeLeave (el) {
  const hadFocus = el.contains(document.activeElement);
  el.inert = true;
  const fields = el.querySelector(':scope > .d-choice-card__details-clip > .d-choice-card__details-content');
  if (fields) fields.disabled = true;
  if (hadFocus) nextTick(() => recoverFocus(el));
}

// Single mode: the radio that's checked now, else this card's. Multiple mode: this card's checkbox.
// Unless the page has moved focus on by then: focus left in the closing region, or with nothing focused
// (the body), comes back; focus anywhere else stays.
function recoverFocus (region) {
  const active = document.activeElement;
  if (active && active !== document.body && !region.contains(active)) return;
  const target = (!multiple.value && group?.getCheckedInput()) || inputRef.value;
  if (target && !target.disabled) target.focus();
  else group?.focusAvailableInput();
}

const registration = {
  getElement: () => rootRef.value,
  getInput: () => inputRef.value,
  getValue: () => props.value,
  // The card's own disabled prop, not the group's: the group's disabled state is its own concern.
  isDisabled: () => props.disabled,
  hasStart: () => hasStart.value,
};

// eslint-disable-next-line no-console
const warn = message => console.warn(`[Dialtone] DtChoiceCard: ${message}`);

const INTERACTIVE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
// Anything that takes focus: the interactive elements, plus a details summary, media controls, frames and
// contenteditable.
const FOCUSABLE_SELECTOR = `${INTERACTIVE_SELECTOR}, summary, audio[controls], video[controls], iframe, [contenteditable]:not([contenteditable="false"])`;

function validateUsage () {
  if (!group) {
    warn('use DtChoiceCard inside DtChoiceCardGroup; it needs the group\'s name, mode and value.');
    return;
  }
  const root = rootRef.value;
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
function validateControlIndicator (root) {
  const indicator = root.querySelector('.d-choice-card__control-indicator');
  if (indicator?.querySelector(FOCUSABLE_SELECTOR)) {
    warn('the controlIndicator slot has focusable content. It is hidden decoration; the native input is the control. Remove links, buttons, inputs and tabindex from it.');
  }
}

// Best effort: an action in `end` should name the option it acts on ("Play Aurora"),
// through aria-labelledby/aria-describedby pointing at the label, or its own text.
function validateEndActionNames (root) {
  const label = root.querySelector('.d-choice-card__label').textContent.trim();
  const actions = root.querySelectorAll('.d-choice-card__end :is(a[href], button)');
  for (const action of actions) {
    const refs = `${action.getAttribute('aria-labelledby') ?? ''} ${action.getAttribute('aria-describedby') ?? ''}`;
    const ownName = `${action.getAttribute('aria-label') ?? ''} ${action.textContent}`;
    if (refs.includes(labelId) || (label && ownName.includes(label))) continue;
    warn(`an action in the end slot of "${label}" doesn't name the option. Use the labelId slot prop (aria-describedby) or include the label text.`);
  }
}

// A disabled input isn't submitted, so a selected card that becomes disabled leaves v-model and the form
// disagreeing. Only the card's own prop counts: disabling the whole group (while saving, say) is expected.
watch(() => props.disabled, disabled => {
  if (process.env.NODE_ENV === 'production' || !disabled || !isChecked.value) return;
  const label = rootRef.value?.querySelector('.d-choice-card__label')?.textContent.trim();
  warn(`"${label}" is selected and became disabled. It stays in v-model but a disabled input isn't submitted with the form.`);
});

onMounted(() => {
  group?.register(registration);
  if (process.env.NODE_ENV !== 'production') validateUsage();
});

onBeforeUnmount(() => {
  const hadFocus = rootRef.value?.contains(document.activeElement);
  group?.unregister(registration);
  if (hadFocus) group?.restoreFocus();
});
</script>
