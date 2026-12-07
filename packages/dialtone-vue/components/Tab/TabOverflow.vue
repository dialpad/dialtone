<template>
  <dt-button
    :class="['d-tablist__more', { 'd-tablist__more--open': open && !showsOpenAsActive }]"
    importance="clear"
    :kind="buttonKind"
    :size="buttonSize"
    :active="open && showsOpenAsActive"
    :disabled="trigger?.disabled"
    :aria-label="label || undefined"
    aria-haspopup="menu"
    :aria-expanded="String(open)"
    :aria-controls="open ? trigger?.controls : undefined"
    :label-class="labelClass"
    :start-icon-class="startIconClass"
    :end-icon-class="endIconClass"
    :block-start-icon-class="blockStartIconClass"
    :block-end-icon-class="blockEndIconClass"
    :leading-class="leadingClass"
    :trailing-class="trailingClass"
    data-qa="dt-tab-overflow"
    @click="trigger?.toggle()"
  >
    <template
      v-if="$slots.blockStartIcon"
      #blockStartIcon
    >
      <!--
        @slot An icon above the label (block-start).
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="blockStartIcon"
        v-bind="slotProps"
      />
    </template>
    <template
      v-if="$slots.startIcon"
      #startIcon
    >
      <!--
        @slot An icon at the start (aka left) of the trigger.
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="startIcon"
        v-bind="slotProps"
      />
    </template>
    <template
      v-if="$slots.endIcon"
      #endIcon
    >
      <!--
        @slot An icon at the end (aka right) of the trigger.
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="endIcon"
        v-bind="slotProps"
      />
    </template>
    <template
      v-if="$slots.blockEndIcon"
      #blockEndIcon
    >
      <!--
        @slot An icon below the label (block-end).
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="blockEndIcon"
        v-bind="slotProps"
      />
    </template>
    <template
      v-if="$slots.leading"
      #leading
    >
      <!--
        @slot Content before the start icon, such as a badge.
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="leading"
        v-bind="slotProps"
      />
    </template>
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <!--
        @slot Content after the end icon, such as a count badge for the hidden tabs' unread total.
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot
        name="trailing"
        v-bind="slotProps"
      />
    </template>
    <span
      v-if="hasVisibleText"
      ref="visibleTextEl"
      aria-hidden="true"
    >
      <!--
        @slot The visible text. Defaults to "More", localized.
        @binding {string} iconSize The icon size matching the trigger's size.
        @binding {number} count How many tabs are in the menu.
        @binding {boolean} open Whether the menu is open.
      -->
      <slot v-bind="slotProps">{{ defaultText }}</slot>
    </span>
    <!-- The whole name in one hidden run: split runs make Chrome compute "More , 6 hidden tabs". -->
    <span
      v-if="!label"
      class="d-tablist__more-name"
      data-qa="dt-tab-overflow-name"
    >{{ hiddenName }}</span>
  </dt-button>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, inject, onMounted, onUpdated, ref, useSlots, warn } from 'vue';
import { DtButton, BUTTON_ICON_SIZES } from '../Button';
import { DialtoneLocalization } from '@/localization';

/**
 * The More trigger of a DtTabGroup with overflow="menu": drawn like a tab, announced as a menu button. Put one in the
 * group's #overflow slot to change what More shows; without one, the group shows "More" with a chevron.
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
defineOptions({ name: 'DtTabOverflow' });

const props = defineProps({
  /**
   * Replaces the whole accessible name. Required when the trigger has no visible text, as an icon-only
   * (kebab) trigger does; include the hidden count, for example "More tabs, 6 hidden".
   */
  label: {
    type: String,
    default: '',
  },

  /**
   * Additional class name for the label (default slot) container.
   */
  labelClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the start icon container.
   */
  startIconClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the end icon container.
   */
  endIconClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the block-start icon container (aka above the label).
   */
  blockStartIconClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the block-end icon container (aka below the label).
   */
  blockEndIconClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the leading container.
   */
  leadingClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Additional class name for the trailing container.
   */
  trailingClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const slots = useSlots();
const i18n = new DialtoneLocalization();

// From the group: the hidden count, the menu's state and the toggle. Absent outside a group with overflow="menu".
const trigger = inject('tabOverflowTrigger', null);
const groupContext = inject('groupContext', null);
if (!trigger && process.env.NODE_ENV !== 'production') {
  warn('DtTabOverflow: use it inside the #overflow slot of a DtTabGroup with overflow="menu".');
}

const count = computed(() => trigger?.count ?? 0);
const open = computed(() => Boolean(trigger?.open));
// As an unselected tab of the same group (DtTab's buttonKind and buttonSize).
const buttonKind = computed(() => (groupContext?.outlined && groupContext.kind !== 'muted' ? 'default' : 'muted'));
const buttonSize = computed(() => (trigger?.size === 'default' ? undefined : trigger?.size));
// A muted group draws its selected tab with DtButton's active look, so there an open More holds its hover colors
// instead (d-tablist__more--open), and only one thing looks current.
const showsOpenAsActive = computed(() => groupContext?.kind !== 'muted');
const iconSize = computed(() => BUTTON_ICON_SIZES[String(trigger?.size ?? 300)]);
const slotProps = computed(() => ({ iconSize: iconSize.value, count: count.value, open: open.value }));
const defaultText = computed(() => i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_TEXT'));

// Text shows unless the trigger is icon-only: a label and no default slot.
const hasVisibleText = computed(() => Boolean(slots.default) || !props.label);

// The visible text, read from what rendered, skipping anything marked aria-hidden inside it (a visible count).
const visibleTextEl = ref(null);
const visibleText = ref('');
function readText (node) {
  let text = '';
  node?.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
    else if (child.nodeType === Node.ELEMENT_NODE && child.getAttribute('aria-hidden') !== 'true') text += readText(child);
  });
  return text;
}
function syncVisibleText () {
  const text = readText(visibleTextEl.value).replace(/\s+/g, ' ').trim();
  if (text !== visibleText.value) visibleText.value = text;
}
onMounted(syncVisibleText);
onUpdated(syncVisibleText);

const hiddenName = computed(() => {
  const text = visibleText.value || defaultText.value;
  if (trigger?.collapsedName) return trigger.collapsedName;
  // Before the group has measured (a server render), the count isn't known.
  if (trigger?.pending) return text;
  // Fluent wraps each placeholder in bidi isolation marks; the name is one plain run.
  return i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_NAME', { text, count: count.value }).replace(/[\u2068\u2069]/g, '');
});
</script>
