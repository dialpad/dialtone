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
              <span class="dtc-theme-popover"><template
                v-for="(segment, index) in slotSegments(slot, value)"
                :key="index"
              ><mark
                v-if="segment.highlight"
                ref="highlightRef"
                class="dtc-code-editor__highlight"
              >{{ segment.text }}</mark><template v-else>{{ segment.text }}</template></template></span>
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
import { ref, computed, provide, watch } from 'vue';
import { paramCase } from 'change-case';
import { serializeExampleTemplate } from '@/src/lib/code_copy';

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
   * A range of one slot's code to highlight, `{ slot, start, end, key }`, widened to whole lines.
   * The highlight scrolls into view when `key` changes.
   */
  highlight: {
    type: Object,
    default: null,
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

/**
 * Splits a slot's code around the highlighted lines. The pieces render as text in one editable span,
 * so typing and the caret work as with plain text.
 *
 * @param {string} slot - The slot name.
 * @param {string} value - The slot's code.
 * @returns {Array<{ text: string, highlight?: boolean }>} The pieces, in order.
 */
function slotSegments (slot, value) {
  const range = props.highlight;
  if (range?.slot !== slot || range.end > value.length) return [{ text: value }];
  const start = value.lastIndexOf('\n', range.start - 1) + 1;
  const lineEnd = value.indexOf('\n', range.end);
  const end = lineEnd === -1 ? value.length : lineEnd;
  return [
    { text: value.slice(0, start) },
    { text: value.slice(start, end), highlight: true },
    { text: value.slice(end) },
  ].filter(segment => segment.text);
}

const highlightRef = ref([]);

/**
 * Scrolls the code's own scroll area, never the page, so the highlight is in view.
 */
function revealHighlight () {
  const mark = highlightRef.value?.[0];
  if (!mark) return;
  const panel = mark.closest('.dtc-code-panel');
  let scroller = mark.parentElement;
  while (scroller && scroller !== panel) {
    const scrolls = /auto|scroll/.test(getComputedStyle(scroller).overflowY);
    if (scrolls && scroller.scrollHeight > scroller.clientHeight) break;
    scroller = scroller.parentElement;
  }
  if (!scroller || scroller === panel) return;
  const offset = mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  if (offset < 0 || offset + mark.offsetHeight > scroller.clientHeight) scroller.scrollTop += offset;
}

watch(() => props.highlight?.key, key => { if (key) revealHighlight(); }, { flush: 'post' });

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

.dtc-code-editor__highlight {
  color: inherit;
  background-color: var(--dt-color-surface-brand-subtle);
  border-radius: var(--dt-size-radius-100);
  box-decoration-break: clone;
}

.dtc-code-editor__margin {
  border-inline-start: var(--dtc-theme-color-background-darken) solid 1px;
}
</style>
