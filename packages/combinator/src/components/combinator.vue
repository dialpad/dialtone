<template>
  <Teleport
    to="body"
    :disabled="!isFullScreen"
  >
    <div
      v-bind="$attrs"
      :class="[
        'dialtone-playground',
        {
          'dialtone-playground--fullscreen': isFullScreen,
          'd-zi-popover': isFullScreen,
        },
      ]"
    >
      <dt-stack
        direction="row"
        align="end"
        gap="200"
        class="dialtone-playground__header d-px-200 d-bb d-bc-subtle"
      >
        <!-- Wraps only the tabs. Each rail below is a tab's panel, linked by ID; the preview is in no panel. -->
        <!-- d-wmn0 lets the tabs shrink; Dialtone has no current min-inline-size utility, and this isn't a DtBox. -->
        <dt-tab-group
          label="Playground components"
          activation-mode="auto"
          borderless
          :selected="partIds[activePart].panel"
          class="dialtone-playground__parts d-fl1 d-wmn0 d-pbs-100"
          @change="onPartChange"
        >
          <template #tabs>
            <dt-tab
              v-for="(part, index) in parts"
              :id="partIds[index].tab"
              :key="part.name"
              :panel-id="partIds[index].panel"
              :selected="index === activePart"
              :label="partLabel(part)"
            >
              {{ part.name }}
              <template
                v-if="partCount(part)"
                #trailing
              >
                <!-- The trailing slot sits in the button's padding; this gives the badge room at the end. -->
                <dt-box
                  as="span"
                  padding-inline-end="100"
                >
                  <dt-badge
                    kind="count"
                    :text="String(partCount(part))"
                    aria-hidden="true"
                    data-qa="dtc-part-count"
                  />
                </dt-box>
              </template>
            </dt-tab>
          </template>
        </dt-tab-group>
        <dt-stack
          direction="row"
          gap="100"
          class="dialtone-playground__actions d-as-center d-py-100"
        >
          <dtc-option-bar-picker
            v-if="blueprint && viewMode === 'single' && variantOptions.length > 1"
            label="Preset"
            :value="selectedVariant || 'custom'"
            :options="variantOptions"
            :selected="selectedVariant"
            @select="updateVariant"
          />
          <!-- Blueprint has no rail, so its Reset stays here; grid view resets preview-identity banks here. -->
          <dt-button
            v-if="viewMode === 'single' ? blueprint : info.metadata?.previewIdentity"
            v-dt-tooltip="`Reset`"
            aria-label="Reset"
            kind="muted"
            importance="clear"
            :size="200"
            :disabled="viewMode === 'single' && !hasChanges"
            @click="resetOptions"
          >
            <template #icon="{ iconSize }">
              <dt-icon-refresh :size="iconSize" />
            </template>
          </dt-button>
          <!-- The playground (the single, editable view) or the spec sheet of every preset.
               One size under the fullscreen button, so its frame keeps it close to that button's height. -->
          <dt-segmented-control
            v-if="variantOptions.length > 1"
            ref="viewToggleRef"
            :model-value="viewMode"
            aria-label="View"
            :size="100"
            @update:model-value="toggleViewMode"
          >
            <dt-segmented-control-item
              v-dt-tooltip="'Playground'"
              value="single"
              label="Playground"
            >
              <template #startIcon="{ iconSize }">
                <dt-icon-sliders-horizontal :size="iconSize" />
              </template>
            </dt-segmented-control-item>
            <dt-segmented-control-item
              v-dt-tooltip="'Spec sheet'"
              value="grid"
              label="Spec sheet"
            >
              <template #startIcon="{ iconSize }">
                <dt-icon-layout-grid :size="iconSize" />
              </template>
            </dt-segmented-control-item>
          </dt-segmented-control>
          <dt-button
            v-dt-tooltip="`Fullscreen`"
            kind="muted"
            importance="clear"
            :size="200"
            @click="toggleFullScreen"
          >
            <template #icon="{ iconSize }">
              <dt-icon-minimize
                v-if="isFullScreen"
                :size="iconSize"
              />
              <dt-icon-expand
                v-else
                :size="iconSize"
              />
            </template>
          </dt-button>
        </dt-stack>
      </dt-stack>
      <!--
        Alt-click is a pointer shortcut for the instance bar, which keyboard users have; plain clicks go to the
        demo.
      -->
      <!-- eslint-disable vuejs-accessibility/click-events-have-key-events -->
      <!-- eslint-disable vuejs-accessibility/mouse-events-have-key-events -->
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
      <div
        :class="[
          'dialtone-playground__start d-ps-relative',
          { 'dialtone-playground__start--picking': altHover !== null },
        ]"
        @click.capture="onPreviewClick"
        @mousemove="onPreviewPointer"
        @mouseleave="onPreviewPointer"
      >
        <!-- eslint-enable vuejs-accessibility/click-events-have-key-events -->
        <!-- eslint-enable vuejs-accessibility/mouse-events-have-key-events -->
        <dtc-renderer
          v-if="viewMode === 'single'"
          ref="rendererRef"
          v-model:settings="settings"
          class="dialtone-playground__component"
          :component="component"
          :info="info"
          :options="options"
          :library="library"
          :disabled-members="disabledMembers"
          :reset-generation="_forceReset"
          :slot-generation="_slotGeneration"
          @event="onComponentEvent"
        />
        <dtc-renderer-spec-sheet
          v-else
          :component="component"
          :documentation="documentation"
          :variants="variants"
          :library="library"
          :reset-generation="info.metadata?.previewIdentity ? _forceReset : undefined"
          @select="onSelectVariant"
        />
        <dtc-renderer-part-outline
          v-if="viewMode === 'single' && codeHighlight"
          ref="outlineRef"
          :renderer="rendererRef"
          :component="library[parts[activePart].name]"
          :index="codeHighlight.index"
          :count="codeHighlight.count"
          :label="codeHighlight.label"
          :preview-index="partPreview ?? altHover"
          @state="outlineState = $event"
          @vue:unmounted="outlineState = null"
        />
        <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
        <div
          v-if="viewMode === 'single' && !blueprint"
          class="dialtone-playground__resizer"
          @pointerdown="startResize"
          @dblclick="optionBarWidth = null"
        />
        <!--
          The rails share one grid cell, and an inactive one is hidden but keeps its size. The playground stays
          as tall as the tallest rail, so a tab switch doesn't move the preview.
          The IDs follow DtTab's aria-controls and DtTabPanel's own naming.
        -->
        <div class="dialtone-playground__rails d-d-grid">
          <div
            v-for="(part, index) in parts"
            :id="`dt-panel-${partIds[index].panel}`"
            :key="part.name"
            role="tabpanel"
            :aria-labelledby="`dt-tab-${partIds[index].tab}`"
            class="dialtone-playground__panel d-d-flex"
            :style="index === activePart ? null : { visibility: 'hidden' }"
          >
            <!--
              The spec sheet hides the rail but keeps it mounted, so it keeps its Props, Slots or Class tab. The
              display utility does the hiding: its !important display would beat v-show's inline display: none.
            -->
            <div
              v-if="!blueprint"
              :class="[
                'dialtone-playground__controls d-fd-column',
                viewMode === 'single' ? 'd-d-flex' : 'd-d-none',
              ]"
              :style="optionBarWidth ? { 'inline-size': optionBarWidth } : {}"
            >
              <!-- The preset row and the instance bar, close together so the bar reads as part of the preset. -->
              <!-- Only when it has something to show: no empty padding above Props, Slots and Class. -->
              <dt-stack
                v-if="variantOptions.length > 1 || (part.definition && rails[part.name])"
                gap="100"
                class="d-pbs-200 d-pis-50 d-pie-200"
                data-qa="dtc-rail-header"
              >
                <dt-stack
                  v-if="variantOptions.length > 1"
                  direction="row"
                  gap="100"
                  align="center"
                >
                  <!-- d-wmn0 lets it shrink; Dialtone has no current min-inline-size utility. -->
                  <dtc-option-bar-picker
                    class="d-fl1 d-wmn0"
                    label="Preset"
                    :value="selectedVariant || 'custom'"
                    :options="variantOptions"
                    :selected="selectedVariant"
                    :size="railSize"
                    @select="updateVariant"
                  />
                  <!--
                    The rail's Reset is off for now: choosing the preset again does the same (updateVariant).
                    Its logic stays (resetOptions, canReset); to bring it back, restore this button, and render
                    this row and the header whenever the rail has controls.
                    <dt-button
                      v-dt-tooltip="`Reset`"
                      aria-label="Reset"
                      kind="muted"
                      importance="clear"
                      :size="railSize"
                      :disabled="!canReset"
                      class="d-mis-auto"
                      @click="resetOptions"
                    >
                      <template #icon="{ iconSize }">
                        <dt-icon-refresh :size="iconSize" />
                      </template>
                    </dt-button>
                  -->
                </dt-stack>
                <dt-stack
                  v-if="part.definition && rails[part.name]"
                  gap="50"
                >
                  <dtc-option-bar-instance-bar
                    :part="part.name"
                    :instances="partViews[part.name].instanceOptions"
                    :index="partViews[part.name].index"
                    :size="barSize"
                    :note="index === activePart ? OUTLINE_NOTES[outlineState] : ''"
                    :revealable="outlineState === 'revealable'"
                    :hint="`Tip: ${PICK_KEY} click in preview to select.`"
                    @reveal="outlineRef?.reveal()"
                    @select="partTargets[part.name] = $event"
                    @preview="partPreview = $event"
                  />
                </dt-stack>
              </dt-stack>
              <!-- d-hmn0 lets the rail scroll inside the panel; Dialtone has no current min-block-size utility. -->
              <dtc-option-bar
                v-if="rails[part.name]"
                v-model:settings="settings"
                v-model:search-query="searchQuery"
                v-model:search-open="searchOpen"
                class="d-fl1 d-hmn0"
                :id-prefix="partIds[index].panel"
                :options="rails[part.name].options"
                :component="rails[part.name].component"
                :info="rails[part.name].info"
                @update:options="rails[part.name].edit"
              />
              <dt-text
                v-else
                as="p"
                kind="body"
                tone="secondary"
                :size="100"
                data-qa="dtc-rail-message"
              >
                {{ railMessage(part) }}
              </dt-text>
            </div>
          </div>
        </div>
      </div>
      <div
        v-if="viewMode === 'single'"
        class="dialtone-playground__end"
      >
        <dtc-code-panel
          :info="info"
          :options="options"
          :settings="settings"
          :disabled-members="disabledMembers"
          :dev-mode="devMode"
          :has-changes="hasChanges"
          :full-screen="isFullScreen"
          :highlight="codeHighlight"
          @update:options="onControlEdit"
        />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import DtcOptionBar from './option_bar/option_bar.vue';
import DtcOptionBarPicker from './option_bar/option_bar_picker.vue';
import DtcOptionBarInstanceBar from './option_bar/option_bar_instance_bar.vue';
import DtcRenderer from './renderer/renderer.vue';
import DtcRendererSpecSheet from './renderer/renderer_spec_sheet.vue';
import DtcRendererPartOutline from './renderer/renderer_part_outline.vue';
import { enumerateGroups } from '@/src/lib/utils';
import {
  computed,
  nextTick,
  onErrorCaptured,
  onMounted,
  onUnmounted,
  reactive,
  ref,
  toRaw,
  useId,
  watch,
} from 'vue';
import { cachedRef, computedModel } from '@/src/lib/utils_vue';
import {
  MEMBER_GROUPS,
  buildPartView,
  checkSlotPatch,
  getPartDefinitions,
  instanceMarks,
  trimSpace,
  patchPartMember,
  readPartInstances,
} from '@/src/lib/parts';
import clone from 'just-clone';
import { clearTokenCache } from '@/src/lib/tokens';
import {
  areOptionValuesEqual,
  captureComponentValues,
  buildVariantInfo,
  createVariantBindings,
  computeDisabledMembers,
  getInitialValues,
  listVariantNames,
  writeUpdateEvent,
} from '@/src/lib/variant_state';
import {
  SETTINGS_BACKGROUND_KEY,
  SETTINGS_HIDE_DEPRECATED_KEY,
  SETTINGS_HIDE_INACTIVE_KEY,
  SETTINGS_INDENT_KEY,
  SETTINGS_POSITIONING_KEY,
  SETTINGS_SCHEME_KEY,
  SETTINGS_SIDEBAR_KEY,
  SETTINGS_THEME_KEY,
  SETTINGS_VERBOSE_KEY,
} from '@/src/lib/constants';
import defaultSettings from '@/src/settings.json';
import DtcCodePanel from './code_panel/code_panel.vue';
import DtIconMinimize from '@dialpad/dialtone-icons/vue/minimize';
import DtIconExpand from '@dialpad/dialtone-icons/vue/expand';
import DtIconRefresh from '@dialpad/dialtone-icons/vue/refresh';
import DtIconLayoutGrid from '@dialpad/dialtone-icons/vue/layout-grid';
import DtIconSlidersHorizontal from '@dialpad/dialtone-icons/vue/sliders-horizontal';
import {
  DtBadge,
  DtBox,
  DtButton,
  DtSegmentedControl,
  DtSegmentedControlItem,
  DtStack,
  DtTab,
  DtTabGroup,
  DtText,
  disableRootScrolling,
  enableRootScrolling,
} from '@dialpad/dialtone-vue';

const props = defineProps({
  /**
   * Target component.
   */
  component: {
    type: Object,
    required: true,
  },
  /**
   * The dialtone-vue component documentation.
   */
  documentation: {
    type: Object,
    required: true,
  },
  /**
   * Library of components that can be displayed in the renderer through slots.
   */
  library: {
    type: Object,
    default: () => ({}),
  },
  /**
   * Documentation records for library components. A child part named in the bank gets its tab when
   * both the library and these records include it.
   */
  componentsDocumentation: {
    type: Array,
    default: () => [],
  },
  /**
   * The variants to select.
   * All keys will be displayed to choose from in the variant picker.
   * Pass a variant with the key 'default' to override the default variant.
   */
  variants: {
    type: Object,
    default: () => ({}),
  },
  /**
   * Selected preset name. An empty string preserves custom edits after initialization.
   * Missing, unknown, or initially empty names use the bank's preferred initial preset.
   */
  preset: {
    type: String,
    default: undefined,
  },
  /**
   * Activate 'blueprint' mode, to use a simple version of the combinator.
   * Used to display the component but provided limited options for interaction.
   */
  blueprint: {
    type: Boolean,
    default: false,
  },
  devMode: {
    type: Boolean,
    default: false,
  },
  fullScreen: {
    type: Boolean,
    default: undefined,
  },
});
defineOptions({
  inheritAttrs: false,
});

const emit = defineEmits(['update:fullScreen', 'update:preset']);

const initialPreset = computed(() => {
  const preferred = props.variants.defaults?.metadata?.initialPreset;
  return preferred && listVariantNames(props.variants).includes(preferred) ? preferred : 'default';
});
const selectedVariant = ref(initialPreset.value);
const activeVariant = ref(initialPreset.value);
const internalFullScreen = ref(false);
const optionBarWidth = ref(null);
const viewMode = ref('single');
const viewToggleRef = ref(null);
// One search shared by every part's rail, so a query can be compared across tabs.
const searchQuery = ref('');
const searchOpen = ref(false);

/**
 * The playground's parts, one tab each: the component itself, then the child components its bank names
 * that the library and documentation can supply.
 *
 * @type {ComputedRef<Array<{ name: string, definition?: object, info?: object }>>}
 */
const parts = computed(() => [
  { name: props.component.name },
  ...getPartDefinitions(defaultInfo.value.metadata).flatMap(definition => {
    const component = props.library[definition.component];
    const documentation = props.componentsDocumentation.find(doc => doc.displayName === definition.component);
    if (!component || !documentation) return [];
    const info = buildVariantInfo(component, documentation, { defaults: definition.defaults });
    // An array entry is bound as props and attributes; it can't hold slot content.
    if (definition.prop) info.slots = [];
    return [{ name: definition.component, definition, info }];
  }),
]);
const activePart = ref(0);
// The instance each part tab edits, by part name. Unset follows the preset's `partTargets`, else the first.
const partTargets = reactive({});
// The instance the open tab's menu points at, outlined in the preview while the menu is open.
const partPreview = ref(null);
// What each part's slot fields hold that the markup doesn't, by part name: `{ template, targets }`, where
// `targets` maps each instance to its slots, and each slot to the text typed into it and, when the code
// couldn't take it, a `note` saying why. It applies while the markup is still `template`: code edited anywhere
// but the part's rail drops it, and so do a preset, Reset or new component.
const partFields = reactive({});
// The last info each part view gave its rail. Reused while no control's lock or note changes, so an edit
// doesn't rebuild every rail's controls.
const lastPartInfo = new Map();

function sameAnnotations (info, previous) {
  return MEMBER_GROUPS.every(group => (info[group] ?? []).every((member, index) =>
    member.lockControl === previous[group]?.[index]?.lockControl && member.note === previous[group]?.[index]?.note));
}

/**
 * Each child part's view of the composition: its instances in the parent's slot, the one it edits, the values
 * read from the markup (`read`) and the values its controls show (`values`). `source` is the markup it reads.
 *
 * @type {ComputedRef<object>} Views by part name.
 */
const partViews = computed(() => Object.fromEntries(parts.value.slice(1).map(({ name, definition, info: partInfo }) => {
  const template = partSource(definition);
  // The parent renders something else in place of the part's instances.
  if (definition.shadowedBy && options.value.slots?.[definition.shadowedBy]) {
    const { shadowedBy } = definition;
    return [name, { instances: [], instance: null, shadowedBy, source: template, info: partInfo }];
  }
  const target = partTargets[name] ?? info.value.metadata?.partTargets?.[name] ?? 0;
  const view = {
    ...buildPartView({
      definition,
      info: partInfo,
      template,
      target,
      parentProps: options.value.props,
      parentName: props.component.name,
    }),
    source: template,
    target,
  };
  if (!view.instance) return [name, view];
  const values = clone(view.values);
  const fields = partFields[name]?.template === template && partFields[name].targets[view.index];
  if (fields) {
    view.info = { ...view.info, slots: view.info.slots.map(member => {
      const field = fields[member.name];
      // Text the code couldn't take stays in its field, with why. Text it took shows as typed, such as with a
      // trailing space the markup reads without.
      if (field?.note) {
        values.slots[member.name] = field.value;
        return { ...member, note: field.note };
      }
      if (typeof field?.value === 'string' && trimSpace(field.value) === values.slots[member.name]) {
        values.slots[member.name] = field.value;
      }
      return member;
    }) };
  }
  const previousInfo = lastPartInfo.get(name);
  const viewInfo = previousInfo && sameAnnotations(view.info, previousInfo) ? previousInfo : view.info;
  lastPartInfo.set(name, viewInfo);
  return [name, {
    ...view,
    info: viewInfo,
    read: view.values,
    values,
    instanceOptions: view.instances.map(instance => ({
      index: instance.index,
      label: instance.label,
      marks: instanceMarks(instance),
    })),
  }];
})));

/**
 * What each part's rail edits: the component's own options, or a child part's view of its instance.
 * Null for a child part with no instance to edit.
 *
 * @type {ComputedRef<object>} Rail bindings by part name.
 */
const rails = computed(() => Object.fromEntries(parts.value.map(part => {
  if (!part.definition) {
    return [part.name, { options: options.value, component: props.component, info: info.value, edit: onControlEdit }];
  }
  const view = partViews.value[part.name];
  return [part.name, view.instance && {
    options: view.values,
    component: props.library[part.name],
    info: view.info,
    edit: edit => onPartEdit(part, edit),
  }];
})));

const railSize = computed(() => (isFullScreen.value ? '400' : '300'));
// The instance bar sits one size under the rail's controls.
const barSize = computed(() => (isFullScreen.value ? '300' : '200'));

/**
 * How many instances of a child part the composition has, for its tab's badge; 0 for the parent's tab.
 *
 * @param {object} part - The part.
 * @returns {number} The count.
 */
function partCount ({ name, definition }) {
  return definition ? partViews.value[name]?.instances.length ?? 0 : 0;
}

/**
 * A counted tab's name for screen readers, which don't hear the aria-hidden badge: "DtTab, 3 items". It starts
 * with the tab's visible text. Undefined for a tab without a count, which keeps its text as its name.
 *
 * @param {object} part - The part.
 * @returns {string|undefined} The name.
 */
function partLabel (part) {
  const count = partCount(part);
  return count ? `${part.name}, ${count} ${count === 1 ? 'item' : 'items'}` : undefined;
}

/**
 * Why a child part's rail has no controls.
 *
 * @param {object} part - The part.
 * @returns {string} The message.
 */
function railMessage ({ name, definition }) {
  const view = partViews.value[name];
  if (view.shadowedBy) {
    return `The ${view.shadowedBy} slot replaces ${definition.prop}. Clear it to edit ${name}.`;
  }
  if (view.error) return `The ${definition.slot} slot doesn't parse. Fix it in the code to edit ${name}.`;
  return `This preset has no ${name}.`;
}

// A preset, Reset or new component starts the part tabs over: default instances, fields as the markup reads.
function resetPartState () {
  for (const state of [partTargets, partFields]) {
    for (const name of Object.keys(state)) delete state[name];
  }
}

/**
 * Applies a control edit on a child part's tab by patching that member of the edited instance in the
 * parent's slot markup. The markup stays the only state, so the preview, code and presets read it as before.
 * A slot patch the markup can't take isn't written: its text stays in the field with a note, and the other
 * members' edits still land.
 *
 * @param {object} part - The part whose control changed.
 * @param {Function} edit - Writes the edit into a values model, as the option bar emits it.
 */
function onPartEdit (part, edit) {
  const view = partViews.value[part.name];
  if (!view.instance) return;
  const values = clone(view.values);
  edit(values);
  const { component } = part.definition;
  let template = view.source;
  let instance = view.instance;
  // Fields this emit doesn't change keep what they hold, refused text included: only what changed is tried.
  const record = partFields[part.name]?.template === view.source ? partFields[part.name] : null;
  const fields = { ...record?.targets[view.index] };
  for (const group of MEMBER_GROUPS) {
    for (const member of part.info[group] ?? []) {
      const value = values[group][member.name];
      if (areOptionValuesEqual(value, view.values[group][member.name])) continue;
      const patched = patchPartMember(template, instance, {
        group,
        member,
        value,
        definition: part.definition,
        parentProps: options.value.props,
      });
      if (group === 'slots') {
        const note = checkSlotPatch(template, patched, { component, index: view.index, member, value });
        fields[member.name] = { value, note };
        if (note) continue;
      }
      template = patched;
      instance = readPartInstances(template, component).instances[view.index];
    }
  }
  // The other instances' fields carry over: this edit changed only this instance.
  partFields[part.name] = { template, targets: { ...record?.targets, [view.index]: fields } };
  if (template === view.source) return;
  const { prop, slot } = part.definition;
  onControlEdit(model => {
    if (prop) model.props[prop] = template;
    else model.slots[slot] = template;
  });
}

/**
 * The code a part's instances live in: the parent's slot markup, or the array prop it renders them from.
 *
 * @param {object} definition - The part definition.
 * @returns {string|Array<object>} The slot template or the array.
 */
function partSource ({ prop, slot }) {
  return prop ? toRaw(options.value.props?.[prop]) ?? [] : options.value.slots?.[slot] ?? '';
}

/**
 * The code to highlight: the edited instance's range in its slot, while a child part's tab is open.
 *
 * @type {ComputedRef<object|null>}
 */
const codeHighlight = computed(() => {
  const part = parts.value[activePart.value];
  const view = part?.definition && partViews.value[part.name];
  const instance = view?.instance;
  if (!instance) return null;
  const { prop, slot } = part.definition;
  return {
    ...(prop ? { attribute: prop } : { slot, start: instance.start, end: instance.end }),
    index: instance.index,
    count: view.instances.length,
    label: instance.label,
    key: `${part.name}:${instance.index}`,
  };
});
const rendererRef = ref(null);
const outlineRef = ref(null);
// Why the preview has no outline for the edited instance (the outline's `state`), and what the bar says then.
const outlineState = ref(null);
const OUTLINE_NOTES = {
  hidden: 'Not shown in the preview.',
  revealable: 'Not shown in the preview.',
  unmatched: 'The preview renders these items differently from the markup (v-if, v-for), so it can\'t point '
    + 'to this one.',
};

/**
 * On a child part's tab, an Alt-click on one of its items in the preview makes that item the one the tab
 * edits, and the demo doesn't see the click. Other clicks go to the demo.
 *
 * @param {MouseEvent} event - The click.
 */
function onPreviewClick (event) {
  if (!event.altKey || !outlineRef.value) return;
  const index = outlineRef.value.instanceAt(event.target);
  if (index === null) return;
  event.preventDefault();
  event.stopPropagation();
  partTargets[parts.value[activePart.value].name] = index;
}

// The key the shortcut is named by: Option on Apple platforms, Alt elsewhere (the docs site renders on the
// server too, where there's no navigator).
const PICK_KEY = typeof navigator !== 'undefined'
  && /mac|iphone|ipad/i.test(navigator.userAgentData?.platform ?? navigator.platform) ? 'Option' : 'Alt';

// While Alt is held, the item an Alt-click would pick gets the menu's lighter outline, and the arrow cursor.
const altHover = ref(null);
let altHeld = false;
let pointerTarget = null;

function updateAltHover () {
  altHover.value = altHeld && pointerTarget && outlineRef.value ? outlineRef.value.instanceAt(pointerTarget) : null;
}

/**
 * Follows the pointer over the preview, and whether Alt is held, for the Alt-hover outline.
 *
 * @param {MouseEvent} event - A mousemove, or the mouseleave that ends it.
 */
function onPreviewPointer (event) {
  pointerTarget = event.type === 'mouseleave' ? null : event.target;
  altHeld = event.altKey;
  updateAltHover();
}

// Pressing or releasing Alt over a still pointer changes the outline too; so does leaving the window.
function onAltKey (event) {
  if (event.type === 'blur') altHeld = false;
  else if (event.key === 'Alt') altHeld = event.type === 'keydown';
  else return;
  updateAltHover();
}

onMounted(() => {
  window.addEventListener('keydown', onAltKey);
  window.addEventListener('keyup', onAltKey);
  window.addEventListener('blur', onAltKey);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onAltKey);
  window.removeEventListener('keyup', onAltKey);
  window.removeEventListener('blur', onAltKey);
});
// Per instance, so two playgrounds, or a playground beside a Tabs demo, never share an ID.
const instanceId = useId();
const partIds = computed(() => parts.value.map((_, index) => ({
  tab: `${instanceId}-part-${index}`,
  panel: `${instanceId}-part-${index}-panel`,
})));

/**
 * Follows the part tablist. Automatic activation selects a tab as the arrow keys focus it.
 *
 * @param {{ selected: string }} change - The tab group's state after the change.
 */
function onPartChange ({ selected }) {
  const index = partIds.value.findIndex(ids => ids.panel === selected);
  if (index !== -1) activePart.value = index;
}

watch(() => props.component.name, () => {
  activePart.value = 0;
  resetPartState();
});
let _presetChanging = false;
// Follow the prop while it still owns the selection; a different user selection or edit takes control.
let followsPresetProp = false;
const _forceReset = ref(0);
// Counts option-bar edits that change a prop or attribute value, and preset selections (Reset
// included). Each slot's DtcNode keys its slot content by it, so these rebuild the slots. Slot-template
// edits don't count: DtcNode renders a new template itself and keeps the last valid render while a
// draft doesn't compile. A re-render the demo causes itself, including an update:* write-back, only
// patches the slots and keeps focus and state inside them.
const _slotGeneration = ref(0);

const isFullScreen = computed({
  get() {
    return props.fullScreen ?? internalFullScreen.value;
  },
  set(value) {
    internalFullScreen.value = value;
    emit('update:fullScreen', value);
  },
});

const variantOptions = computed(() => {
  return listVariantNames(props.variants).map((key) => ({
    value: key,
    label: key,
  }));
});

const { infoBindings, optionBindings } = createVariantBindings(() => info.value, () => options.value);

/**
 * Container for all extended component information for the target component.
 * Immutable.
 *
 * @type {ComputedRef<object>}
 */
const info = computed(() => {
  return Object.freeze({
    ...initializeInfo(),
    members: {
      enumerate(handler) {
        enumerateGroups(handler, {
          slots: info.value.slots,
          props: info.value.props,
          attributes: info.value.attributes,
          events: info.value.events,
        });
      },
    },
    bindings: infoBindings,
  });
});

let componentValues;

/**
 * The options data object is the main reactive object that allows interactivity with the target component.
 * Reactive.
 *
 * @type {WritableComputedRef<object>}
 */
const options = computedModel(
  computed(() => {
    _forceReset.value; // force recompute on reset
    const model = reactive({
      ...getInitialValues(info.value),
      bindings: optionBindings,
    });
    // Record the baseline when this model is created/reset, before a child can mutate its values.
    componentValues = captureComponentValues(model);
    return model;
  }),
  /**
   * Catch errors when updating member values,
   * else vue can block the value from ever being changed,
   * keeping the value permanently in an invalid state
   *
   * @param e
   * @param model
   */
  (e, model) => {
    try {
      e(model);
      componentValues = captureComponentValues(model);
      if (!_presetChanging && selectedVariant.value !== '') {
        followsPresetProp = false;
        selectedVariant.value = '';
        emit('update:preset', '');
      }
    } catch (exception) {
      console.warn('Update options warning: \n', exception);
    }
  },
);

/**
 * The settings data object used to read and write cached settings used throughout the combinator.
 *
 * @type {WritableComputedRef<object>}
 */
const settings = computedModel(
  computed(() => {
    return reactive({
      root: {
        theme: cachedRef(
          SETTINGS_THEME_KEY,
          defaultSettings.root['default-theme'],
        ),
        sidebar: cachedRef(
          SETTINGS_SIDEBAR_KEY,
          defaultSettings.root['default-sidebar'],
        ),
      },
      renderer: {
        positioning: cachedRef(
          SETTINGS_POSITIONING_KEY,
          defaultSettings.renderer['default-positioning'],
        ),
        background: cachedRef(
          SETTINGS_BACKGROUND_KEY,
          defaultSettings.renderer['default-background'],
        ),
      },
      code: {
        scheme: cachedRef(
          SETTINGS_SCHEME_KEY,
          defaultSettings.code['default-scheme'],
        ),
        indent: cachedRef(
          SETTINGS_INDENT_KEY,
          defaultSettings.code['default-indent-spaces'],
        ),
        verbose: props.blueprint
          ? false
          : cachedRef(
              SETTINGS_VERBOSE_KEY,
              defaultSettings.code['default-verbose'],
            ),
      },
      controls: {
        hideDeprecated: cachedRef(
          SETTINGS_HIDE_DEPRECATED_KEY,
          defaultSettings.controls['default-hide-deprecated'],
        ),
        hideInactive: cachedRef(
          SETTINGS_HIDE_INACTIVE_KEY,
          defaultSettings.controls['default-hide-inactive'],
        ),
      },
    });
  }),
  (e, model) => {
    try {
      e(model);
    } catch (exception) {
      console.warn('Update settings warning: \n', exception);
    }
  },
);

watch(() => settings.value.root.theme, clearTokenCache);

/**
 * Applies an edit from a Combinator control (option bar or code panel). Rebuilds the demo's slots
 * only when a prop or attribute value changed: a slot draft that doesn't compile keeps its last
 * valid render, and re-picking the current value changes nothing, as before.
 *
 * @param {Function} e - Writes the edit into the options model.
 */
function onControlEdit(e) {
  const previous = componentValues;
  options.value = e;
  if (!areOptionValuesEqual(previous, componentValues)) _slotGeneration.value++;
}

/**
 * Handles events emitted by the rendered target component.
 * For v-model events (`update:<prop>`), writes the new value back into the
 * reactive options model so the preview and the generated code stay in sync.
 * A write-back patches the demo's slots; it doesn't rebuild them.
 *
 * @param {string} name - The emitted event name (e.g. 'update:modelValue').
 * @param {*} value - The emitted value.
 */
function onComponentEvent(name, value) {
  // Guard before assigning options.value: a non-update event must not run the
  // computedModel setter (which would clear selectedVariant / mark "custom").
  if (!name?.startsWith('update:')) return;
  const prop = name.slice('update:'.length);
  const group = ['props', 'attributes'].find(groupName => options.value[groupName] && prop in options.value[groupName]);
  // Components may echo their initial value asynchronously (for example, an editor's create event).
  if (!group || areOptionValuesEqual(componentValues[group]?.[prop], value)) return;
  options.value = (model) => writeUpdateEvent(model, name, value);
}

function updateVariant(e, notify = true) {
  if (notify) followsPresetProp = Boolean(e && e === props.preset);
  _presetChanging = true;
  selectedVariant.value = e;
  if (e !== '') {
    resetPartState();
    activeVariant.value = e;
    _forceReset.value++;
    _slotGeneration.value++;
  }
  if (notify) emit('update:preset', e);
  nextTick(() => {
    _presetChanging = false;
  });
}

watch(
  [() => props.component.name, () => props.preset, () => listVariantNames(props.variants), initialPreset],
  ([componentName, preset, names, preferred], [previousComponentName, previousPreset] = []) => {
    const componentChanged = componentName !== previousComponentName;
    if (preset === undefined || preset === null) {
      // An unbound host keeps its selection when the bank changes.
      followsPresetProp = false;
      if (componentChanged) updateVariant(preferred, false);
      return;
    }

    const requestChanged = componentChanged || preset !== previousPreset;
    if (requestChanged) followsPresetProp = Boolean(preset);
    const requestedName = requestChanged || followsPresetProp ? preset : selectedVariant.value;
    const isCustom = requestedName === '' && !componentChanged;
    const nextPreset = isCustom ? '' : names.includes(requestedName) ? requestedName : preferred;

    if (componentChanged || nextPreset !== selectedVariant.value) {
      updateVariant(nextPreset, false);
      if (nextPreset && !componentChanged && requestChanged) viewMode.value = 'single';
    }
  },
  { immediate: true },
);

function toggleViewMode() {
  viewMode.value = viewMode.value === 'grid' ? 'single' : 'grid';
}

/**
 * Loads a variant from the spec sheet into the editable single view.
 *
 * Switching to the single view unmounts the spec sheet, destroying the cell
 * control that was just activated — which would drop focus to <body>. Restore
 * focus to the view control's selected item so keyboard navigation continues.
 *
 * @param {string} name - The variant to load.
 */
function onSelectVariant(name) {
  updateVariant(name);
  viewMode.value = 'single';
  nextTick(() => {
    try {
      viewToggleRef.value?.$el?.querySelector('[role="radio"][aria-checked="true"]')?.focus({ preventScroll: true });
    } catch {
      // Element no longer focusable; ignore.
    }
  });
}

const defaultInfo = computed(() => {
  return buildVariantInfo(
    props.component,
    props.documentation,
    props.variants,
    initialPreset.value,
  );
});

// Markup changed anywhere but a part's own rail drops that part's field text, even if it's later changed back.
watch(() => parts.value.slice(1).map(({ definition }) => partSource(definition)), sources => {
  parts.value.slice(1).forEach(({ name }, index) => {
    if (partFields[name] && partFields[name].template !== sources[index]) delete partFields[name];
  });
});

/**
 * Gets a new instantiation of an info object.
 * Merges info from selected variant to the info object.
 *
 * @returns {object} The newly instantiated info object.
 */
function initializeInfo() {
  return buildVariantInfo(
    props.component,
    props.documentation,
    props.variants,
    activeVariant.value,
  );
}

const hasChanges = computed(() => {
  const referenceInfo = defaultInfo.value ?? info.value;
  const memberGroups = ['props', 'slots', 'attributes'];
  for (const group of memberGroups) {
    const members = referenceInfo[group];
    if (!members) continue;
    for (const member of members) {
      const value = options.value[group]?.[member.name];
      const differs = info.value.metadata?.previewIdentity
        ? JSON.stringify(value) !== JSON.stringify(member.initialValue)
        : !areOptionValuesEqual(value, member.initialValue);
      if (differs)
        return true;
    }
  }
  return false;
});

// The rail's Reset also clears field text the code couldn't take, which `options` doesn't hold. Kept for the
// rail's Reset button, which is commented out for now.
// eslint-disable-next-line no-unused-vars
const canReset = computed(() => hasChanges.value || Object.values(partFields).some(({ targets }) =>
  Object.values(targets).some(slots => Object.values(slots).some(field => field.note))));

function resetOptions() {
  updateVariant(initialPreset.value);
}

function startResize(e) {
  e.preventDefault();
  const startX = e.clientX;
  const rails = e.currentTarget.parentElement.querySelectorAll('.dialtone-playground__controls');
  const startWidth = [...rails].find(rail => rail.offsetParent)?.offsetWidth ?? 0;

  function onMove(e) {
    const delta = startX - e.clientX;
    optionBarWidth.value = Math.max(200, startWidth + delta) + 'px';
  }

  function onUp() {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
  }

  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
}

function toggleFullScreen() {
  isFullScreen.value = !isFullScreen.value;
}

function updateBodyFullScreenState(value) {
  if (typeof document === 'undefined') return;

  if (value) {
    disableRootScrolling();
  } else {
    enableRootScrolling();
  }
}

watch(isFullScreen, updateBodyFullScreenState, { immediate: true });

onUnmounted(() => {
  updateBodyFullScreenState(false);
});

/**
 * Set of member names that are currently disabled via exclusion rules or prop dependencies.
 * Passed to the code panel so disabled members are suppressed from the code snippet.
 *
 * @type {ComputedRef<Set<string>>}
 */
const disabledMembers = computed(() => {
  return computeDisabledMembers(
    info.value,
    options.value.props,
    options.value.slots,
  );
});

onErrorCaptured((exception) => {
  console.error('Internal vue error: \n', exception);
  return false;
});
</script>

<script>
/**
 * The root component that facilitates input and output with its child components.
 * Holds the two central data objects 'info' and 'options'.
 */
export default {
  name: 'DtcCombinator',
};
</script>

<style lang="less">
.dialtone-playground {
  & {
    display: none;
    flex-direction: column;
    margin-block-end: var(--dt-spacing-200);
    background-color: var(--dt-color-surface-secondary);
    border-radius: var(--dt-size-radius-400);

    @media screen and (min-width: 640px) {
      display: flex;
    }
  }

  &--fullscreen {
    max-block-size: none;
    max-inline-size: none;
    margin-block: 0;
    position: fixed;
    inset: 0;
    background-color: var(--dt-color-surface-secondary);
    border-radius: 0;
  }

  // The stock selected-tab text (brand purple) measures 4.36:1 on this secondary surface in light mode.
  // Its hover shade keeps it purple and above 4.5:1; the underline stays stock. DtTab's internal variable.
  &__parts [role="tab"][aria-selected="true"] {
    --button-color-text: var(--dt-action-color-foreground-base-hover);
  }

  // The rails share one grid cell, so the playground is as tall as the tallest rail. Without the zero minimum,
  // the grid row grows to the rail's full height in fullscreen, and the rail can't scroll.
  &__panel {
    grid-area: 1 / 1;
    min-block-size: 0;
  }

  &__start {
    flex-grow: 1;

    @media screen and (min-width: 640px) {
      display: flex;
      overflow: hidden;
      flex-direction: row;
    }

    :where(.dialtone-playground--fullscreen) & {
      border-block-end: var(--dt-size-border-100) solid
        var(--dt-color-border-subtle);
    }
  }

  // While Alt (Option) is held over an item Alt-click can pick, the click picks it rather than using the demo,
  // so the demo's own cursors (a button's pointer) give way to the arrow. A utility would reach only this element.
  &__start--picking,
  &__start--picking * {
    cursor: default;
  }

  &__end {
    border-block-start: var(--dt-size-border-100) solid
      var(--dt-color-border-subtle);

    :where(.dialtone-playground--fullscreen) & {
      block-size: 33vh;
      max-block-size: none;
    }
  }

  &__component {
    padding: var(--dt-spacing-200);
    padding-inline-end: 0;
    padding-inline-start: var(--dt-spacing-400);
    display: grid;
    flex: 1;
    place-items: center;

    @media screen and (min-width: 640px) {
      min-block-size: var(--dt-layout-500);
    }
  }

  &__component-content {
    display: contents;
  }

  &__resizer {
    inline-size: var(--dt-layout-50);
    cursor: col-resize;
    flex-shrink: 0;
    position: relative;

    &::before {
      inline-size: 3px;
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 50%;
      background-color: transparent;
      transition: background-color 0.25s ease-in;
    }
    &:hover::before,
    &:active::before {
      background-color: var(--dt-color-border-focus);
    }
  }

  &__controls {
    inline-size: var(--dt-layout-450);
    max-inline-size: var(--dt-layout-800);
    flex-shrink: 0;
    font: var(--dt-text-body-sm);

    :where(.dialtone-playground--fullscreen) & {
      @media screen and (min-width: 640px) {
        inline-size: var(--dt-layout-600);
        max-block-size: 100%;
      }
    }
  }
}
</style>
