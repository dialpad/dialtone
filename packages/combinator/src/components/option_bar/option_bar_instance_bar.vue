<template>
  <!--
    Previous, the name and Next join into one control: the name keeps both borders as the seams, and the
    arrows drop the border and corners they share with it. Logical utilities, so RTL mirrors.
    d-wmn0 (here and below) lets the name truncate. Dialtone has no current min-inline-size utility, and
    these are components, not DtBox wrappers.
  -->
  <dt-stack
    direction="row"
    align="center"
    class="d-w100p d-wmn0"
    role="group"
    :aria-label="`${part} to edit`"
  >
    <dt-button
      importance="outlined"
      kind="muted"
      :size="size"
      class="dtc-option-bar-instance-bar__step d-ps-relative d-brw0 d-bier-0"
      :disabled="index === 0"
      :aria-label="`Previous ${part}`"
      @click="step(-1, $event)"
    >
      <template #startIcon="{ iconSize }">
        <dt-icon-chevron-left :size="iconSize" />
      </template>
    </dt-button>
    <dt-dropdown
      navigation-type="arrow-keys"
      placement="bottom-start"
      content-width="anchor"
      max-height="var(--dt-layout-550)"
      :scrollbar="true"
      class="d-fl1 d-wmn0"
      @opened="onOpened"
    >
      <template #anchor="{ attrs }">
        <dt-button
          ref="nameRef"
          v-dt-tooltip="hint"
          v-bind="attrs"
          importance="outlined"
          kind="muted"
          :size="size"
          class="dtc-option-bar-instance-bar__step d-ps-relative d-w100p d-bar-0"
          label-class="d-d-flex d-ai-center d-g-100 d-w100p d-wmn0 d-jc-start"
          data-qa="dtc-instance-bar-name"
          :aria-label="`${part}: ${current.label} ${index + 1}/${instances.length}. Choose another`"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-target
              :size="iconSize"
              class="d-fc-tertiary"
            />
          </template>
          <dt-text
            truncate
            tone="primary"
            strength="normal"
            :density="TEXT_DENSITY"
            align="start"
            class="d-fl1 d-wmn0"
          >
            {{ current.label }}
          </dt-text>
          <dt-text
            numeric
            tone="tertiary"
            strength="normal"
            :density="TEXT_DENSITY"
            class="d-fl-shrink0"
          >
            {{ index + 1 }}/{{ instances.length }}
          </dt-text>
          <template #endIcon="{ iconSize }">
            <dt-icon-chevron-down
              class="d-fc-muted"
              :size="iconSize"
            />
          </template>
        </dt-button>
      </template>
      <template #list="{ close }">
        <dt-list-item
          v-for="instance in instances"
          :key="instance.index"
          role="menuitemradio"
          type="custom"
          navigation-type="arrow-keys"
          :selected="instance.index === index"
          :title="instance.label"
          @click="choose(instance.index, close)"
          @mousemove="preview(instance.index)"
          @mouseleave="preview(null)"
          @focusin="preview(instance.index)"
          @focusout="preview(null)"
        >
          <!-- A custom row, so the name can shrink: it ends in an ellipsis, and the title shows all of it. -->
          <!--
            The number takes the place the target icon has in the name button, right-aligned in a column as wide
            as that icon at this size, so every name starts where the button's name does, one digit or two.
          -->
          <dt-stack
            direction="row"
            gap="50"
            align="center"
            class="d-pis-50 d-pie-100 d-py-50 d-wmn0"
          >
            <dt-box
              :inline-size="NUMBER_WIDTH[size]"
              class="d-fl-shrink0"
            >
              <dt-text
                numeric
                kind="body"
                tone="tertiary"
                :size="100"
                align="end"
                class="d-d-block"
              >
                {{ instance.index + 1 }}
              </dt-text>
            </dt-box>
            <dt-text
              truncate
              variant="body-md"
              :size="ROW_SIZE[size]"
              :class="['d-wmn0', instance.marks?.length ? 'd-fl0' : 'd-fl1']"
            >
              {{ instance.label }}
            </dt-text>
            <!--
              The render directives, as quiet code text. With no width of their own they take only the space the
              name leaves, so they cut off before the name does.
            -->
            <dt-box
              v-if="instance.marks?.length"
              inline-size="0"
              min-inline-size="0"
              class="d-fl-grow1"
            >
              <dt-text
                kind="code"
                :size="100"
                tone="secondary"
                truncate
                class="d-d-block"
                data-qa="dtc-instance-bar-marks"
              >
                {{ instance.marks.join(' ') }}
              </dt-text>
            </dt-box>
            <dt-icon-check
              size="200"
              :class="['d-fl-shrink0', instance.index === index ? 'd-o100' : 'd-o0']"
            />
          </dt-stack>
        </dt-list-item>
      </template>
    </dt-dropdown>
    <dt-button
      importance="outlined"
      kind="muted"
      :size="size"
      class="dtc-option-bar-instance-bar__step d-ps-relative d-blw0 d-bisr-0"
      :disabled="index === instances.length - 1"
      :aria-label="`Next ${part}`"
      @click="step(1, $event)"
    >
      <template #startIcon="{ iconSize }">
        <dt-icon-chevron-right :size="iconSize" />
      </template>
    </dt-button>
    <span
      class="d-vi-visible-sr"
      aria-live="polite"
    >{{ announcement }}</span>
  </dt-stack>
  <!-- 12px. The link has no size of its own that small: it takes the note's font (.d-link inherits). -->
  <dt-text
    v-if="note"
    as="p"
    kind="body"
    size="100"
    tone="secondary"
    class="d-w100p"
    data-qa="dtc-instance-bar-note"
  >
    {{ note }}
    <dt-button
      v-if="revealable"
      link
      @click="emit('reveal')"
    >
      Show it
    </dt-button>
  </dt-text>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { DtBox, DtButton, DtDropdown, DtListItem, DtStack, DtText } from '@dialpad/dialtone-vue';
import DtIconTarget from '@dialpad/dialtone-icons/vue/target';
import DtIconCheck from '@dialpad/dialtone-icons/vue/check';
import DtIconChevronLeft from '@dialpad/dialtone-icons/vue/chevron-left';
import DtIconChevronRight from '@dialpad/dialtone-icons/vue/chevron-right';
import DtIconChevronDown from '@dialpad/dialtone-icons/vue/chevron-down';

const props = defineProps({
  /**
   * The child component whose instances the bar steps through, for names and labels.
   */
  part: {
    type: String,
    required: true,
  },
  /**
   * The instances, in markup order, as `{ index, label, marks }`; `marks` are the directives that decide
   * whether it renders (`v-if`, `v-show`, `v-for`), shown after the name in the menu.
   */
  instances: {
    type: Array,
    required: true,
  },
  /**
   * The edited instance.
   */
  index: {
    type: Number,
    required: true,
  },
  size: {
    type: String,
    default: '200',
  },
  /**
   * A tip on the name button, such as the preview's Alt-click shortcut.
   */
  hint: {
    type: String,
    default: '',
  },
  /**
   * Says why the preview doesn't point to the edited instance, under the bar.
   */
  note: {
    type: String,
    default: '',
  },
  /**
   * Offers Show it with the note, for an instance the preview can show (a hidden tab's panel).
   */
  revealable: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  /**
   * The instance to edit.
   * @type {number}
   */
  'select',
  /**
   * The instance the open menu points at (hovered or focused), or null when it points at none.
   * @type {number|null}
   */
  'preview',
  /**
   * Show it: show the edited instance in the preview.
   */
  'reveal',
]);

const nameRef = ref(null);
// The name's line height, set so the name button is as tall as the arrow buttons beside it.
const TEXT_DENSITY = '100';
// Menu rows in the name button's type size: 13px beside a size 200 bar. The menu's own 16px matches size 300.
const ROW_SIZE = { 200: 125 };
// The number column's width: the name button's icon at this bar size (14px at 200, 18px at 300), rounded to the
// layout stop that holds a two-digit number. With the 4px start padding and gap, names line up with the button's.
const NUMBER_WIDTH = { 200: '25', 300: '20px' };
const current = computed(() => props.instances[props.index] ?? props.instances[0]);

// Said after a step or a pick, so a screen reader hears where the controls moved to.
const announcement = ref('');
watch(() => props.index, () => {
  announcement.value = `Editing ${current.value.label}, ${props.index + 1} of ${props.instances.length}`;
});

// No wrap: an arrow turns off at the end, and the browser would drop its focus to the page, so the name
// takes it instead.
async function step (by, event) {
  const arrow = event.currentTarget;
  emit('select', Math.min(props.instances.length - 1, Math.max(0, props.index + by)));
  await nextTick();
  if (arrow.disabled) nameRef.value?.$el.focus();
}

function choose (index, close) {
  emit('select', index);
  close();
}

// The menu focuses a row as the pointer moves onto it, so a row can be pointed at twice in a row.
let previewed = null;
function preview (index) {
  if (index === previewed) return;
  previewed = index;
  emit('preview', index);
}

// A closed menu points at no row.
function onOpened (open) {
  if (!open) preview(null);
}
</script>

<script>
/**
 * Steps through a child part's instances and picks the one its tab edits: Previous, the edited instance's
 * name and place (which opens a menu of all of them), Next.
 */
export default {
  name: 'DtcOptionBarInstanceBar',
};
</script>

<style>
/* Joined buttons share edges, so the focused one rises above its neighbors to show its whole focus ring, as
   Dialtone's split button does. No utility applies a z-index on focus only. */
.dtc-option-bar-instance-bar__step:focus-visible {
  z-index: var(--zi-active);
}
</style>
