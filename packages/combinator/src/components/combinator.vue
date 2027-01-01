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
        gap="500"
        justify="between"
        class="d-p-100 d-pie-200 d-bb d-bc-subtle"
        :class="variantOptions.length > 1 ? 'd-g-cols3' : 'd-g-cols2'"
      >
        <dt-text
          v-if="variantOptions.length < 2"
          kind="code"
          tone="primary"
          strength="semibold"
          :size="300"
          as="div"
          class="d-px-150 d-py-100"
        >
          {{ component.name }}
        </dt-text>
        <dt-stack
          v-else
          direction="row"
          gap="100"
          class="d-ai-center"
        >
          <dt-dropdown
            v-if="viewMode === 'single'"
            navigation-type="arrow-keys"
            placement="bottom-start"
            :tether="false"
            content-class="d-wmn-500"
            max-height="min(var(--dt-layout-550), calc(100vh - var(--dt-spacing-50)))"
            :initial-highlight-id="currentPresetRowId"
          >
            <template #anchor="{ attrs }">
              <dt-button
                v-dt-tooltip="'Presets'"
                v-bind="attrs"
                importance="outlined"
                kind="muted"
                :size="isFullScreen ? '400' : '300'"
                leading-class="d-pbs-1 d-pis-150 d-mie-n25"
              >
                <template #leading>
                  <dt-text
                    kind="code"
                    tone="primary"
                    strength="semibold"
                    class="d-fs-inherit"
                  >
                    {{ component.name }}:
                  </dt-text>
                </template>
                {{ selectedVariant || 'custom' }}
                <template #endIcon="{ iconSize }">
                  <dt-icon-chevrons-up-down
                    class="d-fc-muted"
                    :size="iconSize"
                  />
                </template>
              </dt-button>
            </template>
            <template #list="{ close }">
              <dt-list-item
                v-for="(option, index) in variantOptions"
                :id="presetRowId(index)"
                :key="option.value"
                role="menuitem"
                navigation-type="arrow-keys"
                @click="
                  updateVariant(option.value);
                  close();
                "
              >
                {{ option.label }}
                <template #end>
                  <dt-icon-check
                    size="200"
                    :class="
                      option.value === selectedVariant ? 'd-o100' : 'd-o0'
                    "
                  />
                </template>
              </dt-list-item>
            </template>
          </dt-dropdown>
          <dt-text
            v-else
            kind="code"
            tone="primary"
            strength="semibold"
            :size="300"
            as="div"
            class="d-px-150 d-py-100"
          >
            {{ component.name }}
          </dt-text>
          <dt-button
            ref="viewToggleRef"
            v-dt-tooltip="viewMode === 'grid' ? 'Single view' : 'Spec sheet'"
            aria-label="Toggle spec sheet view"
            :aria-pressed="viewMode === 'grid'"
            kind="muted"
            importance="clear"
            :size="200"
            :active="viewMode === 'grid'"
            @click="toggleViewMode"
          >
            <template #startIcon="{ iconSize }">
              <dt-icon-layout-grid :size="iconSize" />
            </template>
          </dt-button>
        </dt-stack>
        <dt-stack
          gap="100"
          direction="row"
        >
          <dt-button
            v-if="hasChanges || (viewMode === 'grid' && info.metadata?.previewIdentity)"
            v-dt-tooltip="`Reset`"
            aria-label="Reset"
            kind="muted"
            importance="clear"
            :size="200"
            @click="resetOptions"
          >
            <template #startIcon="{ iconSize }">
              <dt-icon-refresh :size="iconSize" />
            </template>
          </dt-button>
          <dt-button
            v-dt-tooltip="`Fullscreen`"
            kind="muted"
            importance="clear"
            :size="200"
            @click="toggleFullScreen"
          >
            <template #startIcon="{ iconSize }">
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
      <div class="dialtone-playground__start">
        <dtc-renderer
          v-if="viewMode === 'single'"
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
          :variants="bank"
          :library="library"
          :reset-generation="info.metadata?.previewIdentity ? _forceReset : undefined"
          @select="onSelectVariant"
        />
        <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
        <div
          v-if="viewMode === 'single'"
          class="dialtone-playground__resizer"
          @pointerdown="startResize"
          @dblclick="optionBarWidth = null"
        />
        <dtc-option-bar
          v-if="!blueprint && viewMode === 'single'"
          v-model:settings="settings"
          :options="options"
          :component="component"
          :info="info"
          :style="optionBarWidth ? { 'inline-size': optionBarWidth } : {}"
          @update:options="onControlEdit"
        />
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
          @update:options="onControlEdit"
        />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import DtcOptionBar from './option_bar/option_bar.vue';
import DtcRenderer from './renderer/renderer.vue';
import DtcRendererSpecSheet from './renderer/renderer_spec_sheet.vue';
import { enumerateGroups, getUniqueString } from '@/src/lib/utils';
import {
  computed,
  nextTick,
  onErrorCaptured,
  onUnmounted,
  reactive,
  ref,
  watch,
} from 'vue';
import { cachedRef, computedModel } from '@/src/lib/utils_vue';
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
import { applyNamePickers } from '@/src/variants/name_pickers';
import DtIconMinimize from '@dialpad/dialtone-icons/vue/minimize';
import DtIconExpand from '@dialpad/dialtone-icons/vue/expand';
import DtIconRefresh from '@dialpad/dialtone-icons/vue/refresh';
import DtIconChevronsUpDown from '@dialpad/dialtone-icons/vue/chevrons-up-down';
import DtIconCheck from '@dialpad/dialtone-icons/vue/check';
import DtIconLayoutGrid from '@dialpad/dialtone-icons/vue/layout-grid';
import { disableRootScrolling, enableRootScrolling } from '@dialpad/dialtone-vue';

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
  /**
   * Turns on the searchable DtIcon and DtIllustration name lists, and named icon tags in the code.
   * Only applies when the component is DtIcon or DtIllustration.
   */
  namePickers: {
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

const bank = computed(() => (
  props.namePickers ? applyNamePickers(props.component.name, props.variants) : props.variants
));

const initialPreset = computed(() => {
  const preferred = bank.value.defaults?.metadata?.initialPreset;
  return preferred && listVariantNames(bank.value).includes(preferred) ? preferred : 'default';
});
const selectedVariant = ref(initialPreset.value);
const activeVariant = ref(initialPreset.value);
const internalFullScreen = ref(false);
const optionBarWidth = ref(null);
const viewMode = ref('single');
const viewToggleRef = ref(null);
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
  return listVariantNames(bank.value).map((key) => ({
    value: key,
    label: key,
  }));
});

// Ids by position, not name: a preset name can hold spaces and punctuation.
const presetIdPrefix = getUniqueString('dtc-preset');
const presetRowId = (index) => `${presetIdPrefix}-${index}`;
// A custom selection matches no preset, so the menu opens with no starting row.
const currentPresetRowId = computed(() => {
  const index = variantOptions.value.findIndex((option) => option.value === selectedVariant.value);
  return index < 0 ? undefined : presetRowId(index);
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
  options.value = model => {
    e(model);
    info.value.metadata?.onControlEdit?.(model.props, previous.props);
  };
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
  [() => props.component.name, () => props.preset, () => listVariantNames(bank.value), initialPreset],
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
 * focus to the persistent view-toggle button so keyboard navigation continues.
 *
 * @param {string} name - The variant to load.
 */
function onSelectVariant(name) {
  updateVariant(name);
  viewMode.value = 'single';
  nextTick(() => {
    try {
      viewToggleRef.value?.$el?.focus({ preventScroll: true });
    } catch {
      // Element no longer focusable; ignore.
    }
  });
}

const defaultInfo = computed(() => {
  return buildVariantInfo(
    props.component,
    props.documentation,
    bank.value,
    initialPreset.value,
  );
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
    bank.value,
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

function resetOptions() {
  updateVariant(initialPreset.value);
}

function startResize(e) {
  e.preventDefault();
  const startX = e.clientX;
  const startWidth =
    document.querySelector('.dialtone-playground__controls')?.offsetWidth ?? 0;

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
