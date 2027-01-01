<template>
  <dtc-control-clearable-shell
    :label="label"
    :empty="isEmpty"
    :expanded="expanded"
    :disabled="disabled"
    :required="required"
    :clearable="clearable"
    @add="addValue"
    @clear="clearValue"
  >
    <template #label>
      <slot />
    </template>
    <template #expanded-label>
      <dt-text
        :id="labelId"
        kind="label"
        :size="100"
        tone="secondary"
        class="d-mbe-50 d-c-default d-d-block"
      >
        <slot />
      </dt-text>
    </template>
    <dt-dropdown
      ref="dropdown"
      v-bind="focusSearchAttrs"
      :initial-highlight-id="currentRowId"
      :visibility-change-callback="onVisibilityChange"
      class="d-fl1"
      navigation-type="arrow-keys"
      placement="bottom-start"
      :aria-labelledby="picker ? labelId : undefined"
      content-width="anchor"
      list-class="d-m-0"
      :modal="!picker"
      :open="dropdownOpen"
      @update:open="onOpenUpdate"
      @opened="onOpened"
    >
      <template #anchor="anchorAttrs">
        <dt-button
          ref="anchorRef"
          v-bind="picker ? pickerAnchorAttrs(anchorAttrs) : {}"
          importance="outlined"
          kind="muted"
          :size="100"
          :disabled="disabled"
          class="d-w100p"
          label-class="d-jc-space-between d-fw-normal"
          leading-class="d-pis-75"
          v-on="picker ? { keyup: onAnchorKeyup, keydown: onAnchorKeydown } : {}"
        >
          <template
            v-if="(selectedOption?.resolved && isColor(selectedOption.resolved)) || selectedOption?.previewComponent"
            #leading
          >
            <span
              v-if="selectedOption.resolved && isColor(selectedOption.resolved)"
              class="d-ba d-bc-subtle d-bar-circle"
              :style="swatchStyle(selectedOption.resolved)"
            />
            <component
              :is="selectedOption.previewComponent"
              v-else
              size="200"
              class="d-fc-muted"
            />
          </template>
          <span :id="valueId">{{ selectedLabel }}</span>
          <span aria-hidden="true">&nbsp;<!-- hold the space --></span>
          <dt-text
            v-if="selectedOption?.resolved && !isColor(selectedOption.resolved)"
            v-dt-tooltip="selectedOption.resolved.includes('/') ? 'Font Size / Line Height' : undefined"
            kind="body"
            :size="100"
            tone="muted"
          >
            {{ selectedOption.resolved }}
          </dt-text>
          <template #endIcon="{ iconSize }">
            <dt-icon-chevrons-up-down
              class="d-fc-muted"
              :size="iconSize"
            />
          </template>
        </dt-button>
      </template>
      <template #list="{ close }">
        <dt-box
          v-if="showSearch"
          surface="overlay"
          border-width-block-end="100"
          border-color="subtle"
          padding="25"
          @keydown.tab="onListTab($event, close)"
        >
          <dt-input
            :id="searchId"
            ref="searchInput"
            v-model="query"
            size="200"
            type="search"
            aria-label="Search"
            :aria-describedby="picker ? valueId : undefined"
            placeholder="Search"
            input-wrapper-class="
              d-bgc-transparent
              d-px-1
              d-baw0
              d-bar-0
              d-bs-none
            "
            @keydown="onSearchKeydown($event, close)"
            @update:model-value="onQueryInput"
          >
            <template #startIcon="{ iconSize }">
              <dt-icon-search :size="iconSize" />
            </template>
            <template
              v-if="query.length"
              #endIcon="{ clear }"
            >
              <dt-button
                kind="muted"
                importance="clear"
                :size="100"
                aria-label="Clear search"
                @click="clear"
              >
                <template #startIcon="{ iconSize }">
                  <dt-icon-close :size="iconSize" />
                </template>
              </dt-button>
            </template>
          </dt-input>
        </dt-box>
        <!-- Leaving the rows is pointer-only; onListArrowUp does the same for the keyboard. -->
        <!-- eslint-disable-next-line max-len -->
        <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions, vuejs-accessibility/mouse-events-have-key-events -->
        <dt-box
          ref="rows"
          max-block-size="400"
          padding="50"
          class="d-of-y-auto"
          @keydown.up="onListArrowUp"
          @keydown.tab="onListTab($event, close)"
          @keydown.enter="onRowEnter"
          @mousemove="onRowsMouseMove"
          @mouseleave="highlightCurrentRow"
        >
          <dt-stack gap="50">
            <dt-list-item
              v-for="option in filteredOptions"
              :id="option.id"
              :key="option.value"
              element-type="div"
              role="menuitem"
              navigation-type="arrow-keys"
              :class="[
                'd-m-0',
                { 'd-o50 d-pe-none': option.disabled, 'd-bgc-moderate-opaque': option.value === value },
              ]"
              :aria-disabled="option.disabled || undefined"
              @click="!option.disabled && (onInput(option.value), close())"
            >
              <dt-stack
                direction="row"
                gap="100"
                align="baseline"
                class="d-w100p"
              >
                <span
                  v-if="option.resolved && isColor(option.resolved)"
                  class="d-ba d-bc-subtle d-bar-circle d-as-center"
                  :style="swatchStyle(option.resolved)"
                />
                <component
                  :is="option.previewComponent"
                  v-if="option.previewComponent"
                  size="400"
                  class="d-as-center d-fc-tertiary"
                />
                <span>{{ option.label }}</span>
                <dt-text
                  v-if="option.resolved && !isColor(option.resolved)"
                  kind="body"
                  size="100"
                  tone="muted"
                  class="d-mis-auto"
                >
                  {{ option.resolved }}
                </dt-text>
              </dt-stack>
            </dt-list-item>
          </dt-stack>
          <dt-empty-state
            v-if="!filteredOptions.length"
            size="200"
            body-text="No matches"
          />
        </dt-box>
      </template>
    </dt-dropdown>
  </dtc-control-clearable-shell>
</template>

<script setup>
import { DtBox, DtButton, DtEmptyState, DtInput, DtStack, DtText } from '@dialpad/dialtone-vue';
import { DtIconClose, DtIconChevronsUpDown, DtIconSearch } from '@dialpad/dialtone-icons/vue';

import DtcControlClearableShell from './control_clearable_shell.vue';
import { KEYWORD_SETS, toSearchWords } from './icon_keywords';
import { iconNameToComponent } from './icon_preview';
import { VALUE_UPDATE_EVENT } from '@/src/lib/constants';
import { CLEARED_VALUE, isSelectionOptionDisabled, selectionEmitValue } from '@/src/lib/control_emit';
import { resolveTokenValue } from '@/src/lib/tokens';
import { getUniqueString } from '@/src/lib/utils';
import { useClearableState } from '@/src/lib/utils_vue';
import { computed, nextTick, ref, watch } from 'vue';

// Show the in-popover search only for lists long enough to be worth filtering.
const SEARCH_THRESHOLD = 5;

const props = defineProps({
  label: {
    type: String,
    default: '',
  },
  value: {
    type: undefined,
    required: true,
  },
  defaultValue: {
    type: undefined,
    default: undefined,
  },
  validValues: {
    type: Array,
    default: undefined,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  required: {
    type: Boolean,
    default: false,
  },
  clearable: {
    type: Boolean,
    default: true,
  },
  generateLabel: {
    type: Function,
    default: (value) => value.toString(),
  },
  tokenCategory: {
    type: String,
    default: undefined,
  },
  propValues: {
    type: Object,
    default: undefined,
  },
  disabledValues: {
    type: Set,
    default: undefined,
  },
  generatePreviewComponent: {
    type: Function,
    default: null,
  },
  /**
   * Name picker mode: 'icon' (with previews) or 'illustration'. Ranks exact and prefix matches
   * first, names the trigger from the field label, shows a value that isn't listed, opens on
   * Tab or Shift+Tab focus and lets Tab leave the open list.
   */
  picker: {
    type: String,
    default: undefined,
  },
  /**
   * 'icon' or 'illustration': search also matches the icons package's keywords for each value.
   * Only needed without `picker`, which already sets it.
   */
  keywordSet: {
    type: String,
    default: undefined,
  },
});

const emit = defineEmits([VALUE_UPDATE_EVENT]);

const expanded = ref(false);
const dropdownOpen = ref(null);
const anchorRef = ref(null);
const hasPendingValue = ref(false);

// Each keyword is matched on its own, from its start or the start of a word inside it.
const wordStarts = (keywords, word) => keywords.some(k => k.startsWith(word) || k.includes(` ${word}`));

const isPlainTab = (e) => e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey;

const isColor = (v) => /^(rgb|oklch|#)/.test(v);

const swatchStyle = (color) => ({
  backgroundColor: color,
  inlineSize: 'var(--dt-icon-size-100)',
  blockSize: 'var(--dt-icon-size-100)',
});

function onInput (e) {
  const value = selectionEmitValue(e);
  hasPendingValue.value = value !== null && value !== undefined && value !== '';
  emit(VALUE_UPDATE_EVENT, value);
}

// Ids by position in the full list, so filtering doesn't move them.
const idPrefix = getUniqueString('dtc-selection');
const searchId = `${idPrefix}-search`;
const labelId = `${idPrefix}-label`;
const valueId = `${idPrefix}-value`;

const options = computed(() => {
  return props.validValues?.map((selection, index) => {
    const optionDisabled = isSelectionOptionDisabled(selection, props.disabledValues);
    const rawResolved = props.tokenCategory
      ? resolveTokenValue(props.tokenCategory, selection, props.propValues)
      : null;
    // Show color swatches even for disabled options; hide non-color values (misleading for disabled sizes)
    const resolved = optionDisabled && rawResolved && !isColor(rawResolved) ? null : rawResolved;
    const label = props.generateLabel(selection);
    return {
      id: `${idPrefix}-${index}`,
      value: selection,
      label,
      resolved,
      disabled: optionDisabled,
      previewComponent: props.generatePreviewComponent?.(selection) ??
        (props.picker === 'icon' ? iconNameToComponent(selection) : null),
      searchCorpus: `${label} ${resolved ?? ''}`.toLowerCase(),
      keywords: KEYWORD_SETS[props.keywordSet ?? props.picker]?.[selection] ?? [],
    };
  }) ?? [];
});

const selectedOption = computed(() => {
  return options.value.find(o => String(o.value) === String(props.value));
});

const { isEmpty, clearDisabled } = useClearableState(props);

// non-breaking space prevents label height collapse when no value is selected
const selectedLabel = computed(() => {
  if (isEmpty.value) return '\u00A0';
  return selectedOption.value?.label ?? (props.picker ? String(props.value) : '');
});

const query = ref('');
// Whether anything was typed since the menu opened.
let queried = false;
// Logical state, set as the menu starts to open or close.
let menuOpen = false;
const searchInput = ref(null);

const showSearch = computed(() => options.value.length > SEARCH_THRESHOLD);

const dropdown = ref(null);
const currentRowId = computed(() => isEmpty.value ? undefined : selectedOption.value?.id);

// With a current row, DtDropdown highlights it and leaves focus where this says: the search field.
const focusSearchAttrs = computed(() => {
  return showSearch.value && currentRowId.value ? { initialFocusElement: `#${searchId}` } : {};
});

// Reset as the menu starts to open, so the current row is rendered when DtDropdown looks for it.
function onVisibilityChange (isOpen) {
  menuOpen = isOpen;
  if (!isOpen) {
    if (props.picker) returnFocusToAnchor();
    return;
  }
  query.value = '';
  queried = false;
}

// The trigger is a menu button named by its label and value. DtDropdown passes the menu state as slot props.
function pickerAnchorAttrs (attrs) {
  return {
    'aria-labelledby': `${labelId} ${valueId}`,
    'aria-haspopup': attrs['aria-haspopup'],
    'aria-controls': attrs['aria-controls'],
    'aria-expanded': attrs['aria-expanded'],
  };
}

// A picker's menu isn't modal, so nothing else brings focus back when it closes with focus inside.
function returnFocusToAnchor () {
  const active = document.activeElement;
  const menu = rows.value?.$el.closest('[role="menu"]');
  if (active === document.body || menu?.contains(active)) anchorRef.value?.$el.focus({ preventScroll: true });
}

// Tab released on the trigger means the keyboard has just arrived: focus returning after Escape, a pick,
// Tab or a window switch sends no Tab keyup, so none of those reopen the list.
function onAnchorKeyup (e) {
  if (!isPlainTab(e)) return;
  if (!menuOpen) e.currentTarget.click();
}

// The list is still opening and focus hasn't moved into it yet.
function onAnchorKeydown (e) {
  if (isPlainTab(e) && menuOpen) e.currentTarget.click();
}

// A picked row closes with focus back on the trigger, and Enter's default would then click it open again.
function onRowEnter (e) {
  if (props.picker) e.preventDefault();
}

// Close with focus back on the trigger and leave the key alone, so the browser moves on from there.
function onListTab (e, close) {
  if (!props.picker || !isPlainTab(e)) return;
  e.stopPropagation();
  anchorRef.value?.$el.focus({ preventScroll: true });
  close();
}

// Focus can sit on the menu itself (a click on its padding or "No matches"), outside both boxes' handlers.
function onMenuKeydown (e) {
  if (e.target === e.currentTarget) onListTab(e, () => anchorRef.value.$el.click());
}

const filteredOptions = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return options.value;
  const matches = options.value.filter(o => o.searchCorpus.includes(q));
  if (props.picker) {
    const rank = (label) => {
      const text = label.toLowerCase();
      if (text === q) return 0;
      return text.startsWith(q) ? 1 : 2;
    };
    matches.sort((a, b) => rank(a.label) - rank(b.label));
  }
  // Keyword matches only add rows after the name matches, so the top row never changes when a name matches.
  const word = toSearchWords(q);
  const byKeyword = word
    ? options.value.filter(o => !o.searchCorpus.includes(q) && wordStarts(o.keywords, word))
    : [];
  return [...matches, ...byKeyword];
});

/**
 * Focuses the search field each time the dropdown opens. Runs on
 * `opened` (after the popover has shown and applied its own initial focus to the
 * dialog), and defers a frame so the search field reliably wins focus.
 *
 * @param {boolean} open - Whether the dropdown just opened.
 */
function onOpened (open) {
  if (!open) {
    dropdownOpen.value = null;
    collapseIfEmpty();
    return;
  }
  // The same function each time, so the browser keeps one listener.
  if (props.picker) rows.value?.$el.closest('[role="menu"]')?.addEventListener('keydown', onMenuKeydown);
  // The popover already focused it; a second, later focus would undo a quick arrow key.
  if (focusSearchAttrs.value.initialFocusElement) return;
  requestAnimationFrame(focusSearch);
}

async function addValue () {
  expanded.value = true;
  await nextTick();
  anchorRef.value?.$el?.focus();
  dropdownOpen.value = true;
}

function collapseIfEmpty () {
  if (!isEmpty.value || hasPendingValue.value) return;
  expanded.value = false;
}

function onOpenUpdate (open) {
  dropdownOpen.value = open ? true : null;
}

/**
 * Selects the first enabled match — lets the user filter and press Enter. With
 * nothing typed, a current value is kept and the menu just closes.
 *
 * @param {Function} close - Closes the dropdown.
 */
function selectFirst (close) {
  if (!query.value.trim() && !isEmpty.value) {
    close();
    return;
  }
  const first = filteredOptions.value.find(o => !o.disabled);
  if (!first) return;
  onInput(first.value);
  close();
}

function clearValue () {
  if (clearDisabled.value) return;
  dropdownOpen.value = null;
  expanded.value = false;
  hasPendingValue.value = false;
  onInput(CLEARED_VALUE);
}

// Collapsing unmounts the dropdown without reporting that it closed.
watch(expanded, isExpanded => {
  if (!isExpanded) menuOpen = false;
});

watch(() => props.value, () => {
  hasPendingValue.value = false;
  if (isEmpty.value) {
    dropdownOpen.value = null;
    expanded.value = false;
  }
});

/**
 * Handles keys in the search field. Arrow keys propagate to DtDropdown so its
 * highlightIndex stays in sync (avoids the double-keystroke bug). All other
 * keys are stopped to prevent DtDropdown's type-ahead from intercepting typing.
 *
 * @param {KeyboardEvent} e - The keydown event.
 * @param {Function} close - Closes the dropdown.
 */
function onSearchKeydown (e, close) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); // no page scroll
    return; // let DtDropdown's navigation handle it
  }
  if (e.key === 'Tab') return; // the focus trap, or onListTab for a picker, handles Tab
  e.stopPropagation();
  if (e.key === 'Enter') {
    e.preventDefault();
    selectFirst(close);
  } else if (e.key === 'Escape') {
    close();
  }
}

/**
 * When ArrowUp is pressed on the first list item, returns focus to the search
 * input so the user can refine the query without reaching for the mouse.
 *
 * @param {KeyboardEvent} e
 */
function onListArrowUp (e) {
  if (!showSearch.value) return;
  const items = e.currentTarget.querySelectorAll('[role="menuitem"]');
  if (!items.length || !items[0].contains(e.target)) return;
  e.preventDefault();
  e.stopPropagation();
  focusSearch();
  highlightCurrentRow();
}

function focusSearch () {
  searchInput.value?.$el?.querySelector('input')?.focus();
}

// The row that has focus, else the current one: the row Enter would keep.
function highlightCurrentRow () {
  if (!queried) dropdown.value.setHighlightId(focusedRow()?.id ?? currentRowId.value);
}

const rows = ref(null);

function focusedRow () {
  return rows.value.$el.contains(document.activeElement)
    ? document.activeElement.closest('[role="menuitem"]')
    : null;
}

// A typed query starts over until the menu reopens: no highlight, and the first match in view.
function onQueryInput () {
  queried = true;
  dropdown.value.clearHighlightIndex();
  rows.value.$el.scrollTop = 0;
}

/**
 * A highlighted row turns off the other rows' own hover style, so while the menu
 * shows its current row the highlight follows the pointer, and so does row focus:
 * Enter picks the focused row. Focus in the search field stays there.
 *
 * @param {MouseEvent} e
 */
function onRowsMouseMove (e) {
  if (!currentRowId.value || queried) return;
  const row = e.target.closest('[role="menuitem"]');
  dropdown.value.setHighlightId(row?.id);
  if (focusedRow()) row?.focus({ preventScroll: true });
}
</script>

<script>
/**
 * Control that is used to select any value from a list of values.
 */
export default {
  name: 'DtcControlSelection',
};
</script>
