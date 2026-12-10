<template>
  <dt-stack
    ref="editor"
    class="dtc-code-editor d-w100p"
    direction="row"
    gap="300"
    align="start"
  >
    <div
      class="d-fl1"
    >
      <dtc-code-editor-element
        :tag-name="tagName"
        :self-closing="hasSlotContent"
      >
        <template #opening>
          <dtc-code-editor-tag-attributes
            :info-bindings="info.bindings.get()"
            :option-bindings="options.bindings.get()"
            :verbose="verbose"
            :disabled-members="disabledMembers"
            :register-value="setAttributeText"
          />
        </template>
        <template #default>
          <template
            v-for="(value, slot) in options.slots"
            :key="slot"
          >
            <dtc-code-editor-slot
              v-if="value && !disabledMembers.has(slot)"
              :name="slot"
              :bindings="slotInfoMap[slot]?.bindings"
              :scope-name="slotInfoMap[slot]?.scopeName"
              :content="value"
              @update:options="e => emit(OPTIONS_UPDATE_EVENT, e)"
            >
              <span
                :ref="element => setSlotText(slot, element)"
                class="dtc-theme-popover"
              >{{ value }}</span>
            </dtc-code-editor-slot>
          </template>
        </template>
      </dtc-code-editor-element>
    </div>
    <dt-stack
      direction="row"
      gap="50"
      class="d-ps-sticky d-ibs-0 d-iie-0"
    >
      <dt-button
        v-if="devMode && hasChanges"
        class="dtc-theme__button"
        kind="muted"
        importance="clear"
        :size="100"
        data-qa="dtc-code-copy-json"
        @click="copyJson"
      >
        <template #default>
          {{ copiedJson ? 'Copied!' : 'Copy&nbsp;JSON' }}
        </template>
        <template #icon="{ iconSize }">
          <component
            :is="copiedJson ? DtIconCheck : DtIconBraces"
            :size="iconSize"
            :class="{ 'd-fc-positive': copiedJson }"
          />
        </template>
      </dt-button>
      <dt-button
        class="dtc-theme__button"
        kind="muted"
        importance="clear"
        :size="100"
        data-qa="dtc-code-copy"
        @click="copy"
      >
        <template #default>
          {{ copied ? 'Copied!' : 'Copy' }}
        </template>
        <template #icon="{ iconSize }">
          <component
            :is="copied ? DtIconCheck : DtIconCopy"
            :size="iconSize"
            :class="{ 'd-fc-positive': copied }"
          />
        </template>
      </dt-button>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import DtcCodeEditorTagAttributes from './code_editor_tag_attributes.vue';
import DtcCodeEditorElement from './code_editor_element.vue';
import DtcCodeEditorSlot from './code_editor_slot.vue';
import { DtIconCheck, DtIconCopy, DtIconBraces } from '@dialpad/dialtone-icons/vue';
import { DtButton, DtStack } from '@dialpad/dialtone-vue';

import { OPTIONS_UPDATE_EVENT, SETTINGS_INDENT_KEY } from '@/src/lib/constants';
import { ref, computed, nextTick, onBeforeUnmount, onMounted, provide, watch } from 'vue';
import { paramCase } from 'change-case';
import { serializeExampleTemplate } from '@/src/lib/code_copy';
import { stringifyDocValue } from '@/src/lib/parse';
import { entryRange } from '@/src/lib/parts';
import { textPosition } from '@/src/lib/text_position';

const props = defineProps({
  /**
   * Options data object.
   */
  options: {
    type: Object,
    required: true,
  },
  /**
   * Info data object.
   */
  info: {
    type: Object,
    required: true,
  },
  /**
   * Popover theme setting.
   */
  theme: {
    type: String,
    required: true,
  },
  /**
   * Attributes verbose setting.
   */
  verbose: {
    type: Boolean,
    required: true,
  },
  /**
   * Indent spaces setting.
   */
  indentSpaces: {
    type: Number,
    required: true,
  },
  /**
   * Set of member names that are currently disabled.
   */
  disabledMembers: {
    type: Set,
    default: () => new Set(),
  },
  devMode: {
    type: Boolean,
    default: false,
  },
  hasChanges: {
    type: Boolean,
    default: false,
  },
  /**
   * What to highlight: a range of one slot's code, `{ slot, start, end, key }`, widened to whole lines, or
   * one entry of an array prop, `{ attribute, index, key }`, inside that attribute's value.
   * The highlight scrolls into view when `key` changes.
   */
  highlight: {
    type: Object,
    default: null,
  },
  /**
   * Whether the playground is fullscreen. Entering or leaving it moves the code's elements (a Teleport), which
   * collapses the highlight's range, so the highlight is placed again.
   */
  fullScreen: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  OPTIONS_UPDATE_EVENT,
]);

const indent = computed(() => {
  return props.indentSpaces;
});

provide(SETTINGS_INDENT_KEY, indent);

const tagName = computed(() => paramCase(props.info.displayName));

const slotInfoMap = computed(() => Object.fromEntries(
  (props.info.slots || []).map(slot => [slot.name, slot]),
));

const hasSlotContent = computed(() => {
  return props.options.slots
    ? Object.values(props.options.slots).every(slot => !slot)
    : false;
});

// The elements that show each slot's and attribute's code. The editable slot text stays one plain text node,
// as the browser edits it: the highlight is painted over it with a Range (CSS Custom Highlight API) instead
// of markup that typing could split or delete.
const codeText = { slots: {}, attributes: {} };
function setSlotText (slot, element) {
  codeText.slots[slot] = element;
}
function setAttributeText (name, element) {
  codeText.attributes[name] = element;
}

// Range doesn't exist when the docs site renders on the server.
const highlightRange = typeof Range === 'undefined' ? null : new Range();

/**
 * Places the highlight range: whole lines of a slot's code, or an array prop's entry inside that
 * attribute's value.
 *
 * @returns {boolean} Whether the range covers text.
 */
function placeHighlight () {
  const { slot, attribute, index, start: from, end: to } = props.highlight ?? {};
  if (!highlightRange) return false;
  let element;
  let range;
  if (attribute) {
    element = codeText.attributes[attribute];
    const array = props.options.props?.[attribute];
    // The value's text can carry the template's whitespace around it.
    const offset = Array.isArray(array) ? element?.textContent.indexOf(stringifyDocValue(array)) ?? -1 : -1;
    const entry = offset === -1 ? null : entryRange(array, index);
    range = entry && [offset + entry.start, offset + entry.end];
  } else {
    element = codeText.slots[slot];
    const value = props.options.slots?.[slot];
    if (typeof value === 'string' && to <= value.length) {
      const lineEnd = value.indexOf('\n', to);
      range = [value.lastIndexOf('\n', from - 1) + 1, lineEnd === -1 ? value.length : lineEnd];
    }
  }
  if (!element || !range) return false;
  const start = textPosition(element, range[0]);
  const end = textPosition(element, range[1]);
  if (!start || !end) return false;
  highlightRange.setStart(start.node, start.offset);
  highlightRange.setEnd(end.node, end.offset);
  return true;
}

/**
 * Scrolls the code's own scroll area, never the page, so the highlighted lines are in view.
 */
function revealHighlight () {
  if (typeof highlightRange.getBoundingClientRect !== 'function') return;
  const panel = editor.value.$el.closest('.dtc-code-panel');
  const box = highlightRange.getBoundingClientRect();
  let scroller = highlightRange.startContainer.parentElement;
  while (scroller && scroller !== panel) {
    const scrolls = /auto|scroll/.test(getComputedStyle(scroller).overflowY);
    if (scrolls && scroller.scrollHeight > scroller.clientHeight) break;
    scroller = scroller.parentElement;
  }
  if (!scroller || scroller === panel) return;
  const offset = box.top - scroller.getBoundingClientRect().top;
  if (offset < 0 || offset + box.height > scroller.clientHeight) scroller.scrollTop += offset;
}

const editor = ref(null);

/**
 * Paints the highlight, or clears it, and scrolls it into view when it moves to another instance.
 *
 * @param {object|null} highlight - The current highlight.
 * @param {object|null} previous - The highlight it replaces.
 */
function updateHighlight (highlight, previous) {
  const placed = placeHighlight();
  if (placed) highlightRanges().add(highlightRange);
  else if (highlightRange) highlightRanges().delete(highlightRange);
  if (placed && highlight.key !== previous?.key) revealHighlight();
}

watch(
  () => [
    props.highlight,
    props.options.slots?.[props.highlight?.slot],
    props.options.props?.[props.highlight?.attribute],
    props.fullScreen,
  ],
  ([highlight], [previous]) => updateHighlight(highlight, previous),
  { flush: 'post' },
);

// The code's elements exist only once mounted, as when the code panel returns from the spec sheet. The code
// panel's v-dt-scrollbar wraps them in its viewport from its own mounted hook, after this one in the same
// flush, and that move would collapse a range placed now; place it once the flush is done.
onMounted(() => nextTick(() => updateHighlight(props.highlight, null)));

// The page can move the playground too (the docs site's inline and wide docks, a Teleport), which collapses the
// range with no prop change. The code lays out again in its new place, so a resize places the highlight again.
let layoutObserver;
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !editor.value?.$el) return;
  layoutObserver = new ResizeObserver(() => updateHighlight(props.highlight, props.highlight));
  layoutObserver.observe(editor.value.$el);
});

onBeforeUnmount(() => {
  layoutObserver?.disconnect();
  if (highlightRange) highlightRanges().delete(highlightRange);
});

const copied = ref(false);
const copiedJson = ref(false);

/**
 * Generates plain-text copy of the code from component data.
 * Bypasses DOM/innerText entirely to avoid flex layout indentation issues.
 */
const copyText = computed(() => serializeExampleTemplate({
  info: props.info,
  options: props.options,
  disabledMembers: props.disabledMembers,
  verbose: props.verbose,
  indentSpaces: props.indentSpaces,
}));

function serializeAsVariantPreset () {
  const preset = {};
  const { copyNotice, lookupExclude } = props.info.metadata ?? {};
  if (copyNotice || lookupExclude) {
    preset.metadata = { ...(copyNotice ? { copyNotice } : {}), ...(lookupExclude ? { lookupExclude } : {}) };
  }
  const memberGroups = ['props', 'slots', 'attributes'];

  for (const group of memberGroups) {
    const infoMembers = props.info[group];
    const optionValues = props.options[group];
    if (!infoMembers || !optionValues) continue;

    for (const member of infoMembers) {
      const value = optionValues[member.name];
      if (props.disabledMembers.has(member.name)) continue;
      if (value === undefined || Number.isNaN(value)) continue;
      if (group === 'slots' && !value) continue;
      // Empty/null can be explicit identities; omit them only when already the default.
      if ((value === '' || value === null) && value === member.defaultValue) continue;

      if (!preset[group]) preset[group] = {};
      preset[group][member.name] = {
        initialValue: value,
        ...(group === 'slots' && member.scopeName ? { scopeName: member.scopeName } : {}),
      };
    }
  }

  return preset;
}

function formatJsValue (value, indent) {
  if (typeof value === 'string') {
    const escaped = value.replace(/\\/g, '\\\\').replace(/'/g, '\\\'').replace(/\r/g, '\\r').replace(/\n/g, '\\n');
    return `'${escaped}'`;
  }
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return JSON.stringify(value);
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value);
    if (entries.length === 0) return '{}';
    const inner = entries
      .map(([k, v]) => `${indent}  ${k}: ${formatJsValue(v, indent + '  ')}`)
      .join(',\n');
    return `{\n${inner},\n${indent}}`;
  }
  return String(value);
}

function formatPresetAsJs (preset) {
  const pad = '  ';
  const sections = [];

  for (const [group, members] of Object.entries(preset)) {
    if (group === 'metadata') {
      sections.push(`${pad}${pad}metadata: ${formatJsValue(members, pad + pad)}`);
      continue;
    }
    const indent = pad + pad + pad;
    const entries = Object.entries(members)
      .map(([name, obj]) => {
        const val = formatJsValue(obj.initialValue, indent);
        const scope = obj.scopeName ? `, scopeName: ${formatJsValue(obj.scopeName, indent)}` : '';
        return `${indent}${name}: { initialValue: ${val}${scope} }`;
      })
      .join(',\n');
    sections.push(`${pad}${pad}${group}: {\n${entries},\n${pad}${pad}}`);
  }

  return `\n${pad}'⚡️ UNNAMED PRESET': {\n${sections.join(',\n')},\n${pad}},`;
}

async function copyJson () {
  const preset = serializeAsVariantPreset();
  const text = formatPresetAsJs(preset);
  await navigator.clipboard.writeText(text);
  copiedJson.value = true;
  await new Promise(resolve => setTimeout(resolve, 2000));
  copiedJson.value = false;
}

async function copy () {
  await navigator.clipboard.writeText(copyText.value);

  copied.value = true;
  await new Promise(resolve => setTimeout(resolve, 2000));
  copied.value = false;
}
</script>

<script>
const HIGHLIGHT_NAME = 'dtc-code-part';
// Browsers without the CSS Custom Highlight API (and jsdom) keep a detached set: no highlight is painted.
const detachedRanges = new Set();

/**
 * The ranges painted as `::highlight(dtc-code-part)`, shared by every code editor on the page.
 *
 * @returns {Set<Range>} The shared ranges.
 */
function highlightRanges () {
  if (typeof CSS === 'undefined' || !CSS.highlights || typeof Highlight === 'undefined') return detachedRanges;
  if (!CSS.highlights.has(HIGHLIGHT_NAME)) CSS.highlights.set(HIGHLIGHT_NAME, new Highlight());
  return CSS.highlights.get(HIGHLIGHT_NAME);
}

/**
 * The code editor displays the vue template code required to reproduce
 * the component in its current state in an external project.
 */
export default {
  name: 'DtcCodeEditor',
};
</script>

<style>
.dtc-code-editor {
  font: var(--dt-text-code-xs);
  line-height: var(--dt-font-line-height-400);
}

/*
  A strong, contrasting highlight; inside it the text takes the inverted color in place of its syntax colors.
  Primary, not secondary, inverted: secondary measures under 4.5:1 on this surface in both modes.
*/
::highlight(dtc-code-part) {
  color: var(--dt-color-foreground-primary-inverted);
  background-color: var(--dt-color-surface-info-strong);
}

.dtc-code-editor__margin {
  border-inline-start: var(--dtc-theme-color-background-darken) solid 1px;
}
</style>
