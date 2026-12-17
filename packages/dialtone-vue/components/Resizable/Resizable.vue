<template>
  <div
    ref="containerRef"
    :class="[
      'd-resizable',
      `d-resizable--${currentDirection}`,
      { 'd-resizable--resizing': isResizing },
      props.class,
    ]"
    :data-storage-key="props.storageKey || undefined"
  >
    <!-- @slot Container for panels and handles. -->
    <slot
      :panels="group.syncedPanels.value"
      :direction="currentDirection"
      :is-resizing="isResizing"
      :space-allocation-strategy="props.spaceAllocationStrategy"
      :resize-panel="resizePanel"
      :collapse-panel="collapsePanel"
      :start-resize="startResize"
      :stop-resize="stopResize"
    />
  </div>
</template>

<script>
// Module scope, so the deprecation warns once per page and not once per instance.
let hasWarnedSpaceAllocationStrategy = false;
</script>

<script setup>
import {
  ref,
  computed,
  watch,
  onUnmounted,
  provide,
  getCurrentInstance,
} from 'vue';
import { RESIZABLE_CONTEXT_KEY, buildHandleId } from './ResizableConstants';
import {
  useResizablePanelControls,
  useResizableGroup,
  useResizeHandling,
  checkAutoCollapseRules,
  useResizableAnnouncements,
  useResizableOffset,
} from './Composables';
import { useResizableDrag } from './Composables/UseResizableDrag';

/** @typedef {import('./ResizableConstants').ResizablePanelState} ResizablePanelState */
/** @typedef {import('./Composables').CollapseOptions} CollapseOptions */

const props = defineProps({
  /**
   * Layout direction. 'row' for horizontal, 'column' for vertical.
   * @values 'row', 'column'
   */
  direction: {
    type: String,
    default: 'row',
  },
  /** localStorage key for persisting panel sizes across page loads. */
  storageKey: {
    type: String,
    default: null,
  },
  /** Additional CSS classes applied to the container element. */
  class: {
    type: [String, Object, Array],
    default: '',
  },
  /**
   * Panel configurations array. When provided, panels are initialized
   * from this array instead of registering via child DtResizablePanel components.
   */
  panels: {
    type: Array,
    default: () => [],
  },
  /**
   * @deprecated Has no effect and will be removed in the next major version.
   * The layout engine always allocates space the same way: fixed panels keep
   * their size, panels the user resized keep their share, and the rest split
   * what is left.
   * @values 'proportional', 'preserve-manual'
   */
  spaceAllocationStrategy: {
    type: String,
    default: 'proportional',
    validator: (val) => ['proportional', 'preserve-manual'].includes(val),
  },
  /** Rules defining which panels collapse first when space is constrained */
  collapseRules: {
    type: Array,
    default: () => [],
  },
  /** Custom storage adapter. Overrides storageKey when both are provided. */
  storage: {
    type: Object,
    default: null,
  },
  /** CSS selector for a fixed element to offset handles and panel content from. */
  offsetElement: { type: String, default: null },
  /** Explicit pixel offset. Overrides offsetElement measurement when both provided. */
  offsetAmount: { type: Number, default: null },
  /**
   * Which edge(s) the offset applies to.
   * @values 'start', 'end', 'both'
   */
  offsetDirection: { type: String, default: 'start' },
  /**
   * i18n message overrides for screen reader announcements.
   * Accepts keys from ResizableKeyboardMessages.
   */
  messages: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(
  /**
   * @event panel-resize - Emitted for every committed size change. Payload: (panelId, size, source), source is 'drag', 'keyboard', 'api' or 'reset'.
   * @event panel-collapse - Emitted when a panel collapses or expands. Payload: (panelId, collapsed).
   * @event resize-start - Emitted when a resize drag begins. Payload: (handleId).
   * @event resize-end - Emitted after every user gesture on a handle (drag end, key step, handle reset). Payload: (handleId, sizes), sizes maps every panel id to its size in px after the change.
   */
  ['panel-resize', 'panel-collapse', 'resize-start', 'resize-end'],
);

if (process.env.NODE_ENV !== 'production') {
  const passedProps = getCurrentInstance()?.vnode.props;
  if (
    !hasWarnedSpaceAllocationStrategy &&
    passedProps &&
    ('spaceAllocationStrategy' in passedProps || 'space-allocation-strategy' in passedProps)
  ) {
    hasWarnedSpaceAllocationStrategy = true;
    console.warn(
      '[DtResizable] The spaceAllocationStrategy prop has no effect and will be removed in the next major version.',
    );
  }
}

const containerRef = ref(null);

const currentDirection = computed(() => props.direction);

// Note: storageKey and storage are captured at mount time. If they need to
// change dynamically in the future, useResizableGroup should accept refs.
const group = useResizableGroup({
  storageKey: props.storageKey ?? null,
  direction: currentDirection,
  containerRef,
  storageAdapter: props.storage ?? undefined,
  collapseRules: () => props.collapseRules,
});

const isResizing = ref(false);
const activeHandleId = ref(undefined);

const resizeHandler = useResizeHandling(() => group.containerSize.value);

const isInitializing = group.isInitializing;
const registerPanel = (config) => group.registerPanel(config);
const unregisterPanel = (id) => group.unregisterPanel(id);
const saveToStorage = (panels) => group.saveCurrentLayout(panels);

// A reset recomputes the layout after clearing saved state, so the sizes it
// first sets are not always the ones that stay. While this is set, resets
// report nothing; resetPanels reports from the final layout instead.
let holdResizeEvents = false;

const {
  commitPanelSize,
  resizePanel,
  collapsePanel,
  resetPanels: originalResetPanels,
  processAutoCollapseExpand,
} = useResizablePanelControls({
  panels: group.syncedPanels,
  containerSize: group.containerSize,
  containerRef,
  onPanelResize: (panelId, size, source) => {
    if (!holdResizeEvents) emit('panel-resize', panelId, size, source);
  },
  onPanelCollapse: (panelId, collapsed) => emit('panel-collapse', panelId, collapsed),
  updateSavedPanel: (panelId, updates, source) => group.updateSavedPanel(panelId, updates, source),
  hasSavedPanel: panelId => group.hasSavedPanel(panelId),
});

// Returns true when the reset changed any panel size, so callers can skip
// resize-end for a reset that moved nothing. panel-resize is sent once per panel
// whose size moved, with the size the layout keeps after the reset.
function resetPanels (beforePanelId, afterPanelId, behavior = 'all') {
  const snapshot = () => new Map(group.syncedPanels.value.map(
    p => [p.id, { size: Math.round(p.pixelSize), collapsed: !!p.collapsed }],
  ));
  const before = snapshot();

  holdResizeEvents = true;
  try {
    originalResetPanels(beforePanelId, afterPanelId, behavior);

    if (behavior === 'all') {
      group.syncedPanels.value.forEach(p => group.updateSavedPanel(p.id, { manualTargetRatio: undefined }));
      group.clearSavedState();
    } else {
      if (beforePanelId) group.updateSavedPanel(beforePanelId, { manualTargetRatio: undefined });
      if (afterPanelId) group.updateSavedPanel(afterPanelId, { manualTargetRatio: undefined });
    }
  } finally {
    holdResizeEvents = false;
  }

  let changed = false;
  for (const panel of group.syncedPanels.value) {
    const previous = before.get(panel.id);
    const size = Math.round(panel.pixelSize);
    if (!previous || previous.size !== size || previous.collapsed !== !!panel.collapsed) changed = true;
    if (previous && previous.size !== size) emit('panel-resize', panel.id, size, 'reset');
  }
  return changed;
}

function processAutoCollapse () {
  processAutoCollapseExpand();
  if (!props.collapseRules?.length) return;
  const panels = group.syncedPanels.value;
  const panelsToCollapse = checkAutoCollapseRules(panels, props.collapseRules, group.containerSize.value);
  if (panelsToCollapse.length === 0) return;
  const panel = panels.find(p => p.id === panelsToCollapse[0]);
  if (panel && !panel.collapsed) collapsePanel(panelsToCollapse[0], true);
}

const { announce } = useResizableAnnouncements();

const offset = useResizableOffset({
  offsetElement: props.offsetElement,
  offsetAmount: props.offsetAmount,
  offsetDirection: props.offsetDirection,
  direction: currentDirection,
});

const handleInstances = new Set();
function registerHandle (inst) { handleInstances.add(inst); }
function unregisterHandle (inst) { handleInstances.delete(inst); }

const drag = useResizableDrag({
  direction: currentDirection,
  containerRef,
  panels: group.syncedPanels,
  containerSize: group.containerSize,
  resizeHandler,
  onDragStart (handleId) {
    isResizing.value = true;
    activeHandleId.value = handleId;
    emit('resize-start', handleId);
  },
  onDragEnd (beforePanelId, afterPanelId, beforeSize, afterSize, sizesChanged) {
    const handleId = drag.dragState.handleId ?? buildHandleId(beforePanelId, afterPanelId);
    isResizing.value = false;
    activeHandleId.value = undefined;

    if (sizesChanged) {
      commitPanelSize(beforePanelId, beforeSize, 'drag');
      commitPanelSize(afterPanelId, afterSize, 'drag');

      emitResizeEnd(handleId);
    }
  },
});

function startResize (handleId, startPoint) { drag.startDrag(handleId, startPoint); }
// Ends a drag without committing it. cancelDrag does not touch the active state.
function stopResize () {
  drag.cancelDrag();
  isResizing.value = false;
  activeHandleId.value = undefined;
}
function savePanelsToStorage () { saveToStorage(group.syncedPanels.value); }
function emitPanelResize (panelId, size, source = 'api') { emit('panel-resize', panelId, size, source); }

// processAutoCollapse collapses one panel per call, and the panels watcher
// would collapse the next one later. Repeat it here, up to once per panel, so
// the sizes sent with resize-end show every collapse the gesture caused.
function settleAutoCollapse () {
  const collapsedKey = () => group.syncedPanels.value.map(p => (p.collapsed ? '1' : '0')).join('');
  for (let pass = 0; pass <= group.syncedPanels.value.length; pass++) {
    const before = collapsedKey();
    processAutoCollapse();
    if (collapsedKey() === before) return;
  }
}

// Runs after every gesture. Auto-collapse goes first so sizes show the final
// layout. It is safe to repeat (the panels watcher also runs it): it only
// collapses panels that are still open and expands ones that are still collapsed.
function emitResizeEnd (handleId) {
  settleAutoCollapse();
  const sizes = Object.fromEntries(group.syncedPanels.value.map(p => [p.id, Math.round(p.pixelSize)]));
  emit('resize-end', handleId, sizes);
}

watch(group.syncedPanels, (panels) => {
  if (panels.length > 0 && !isInitializing.value) {
    processAutoCollapse();
  }
}, { flush: 'post' });

onUnmounted(() => {
  group.disconnectObserver();
  drag.cancelDrag();
});

// Provide single context object for child components
provide(RESIZABLE_CONTEXT_KEY, {
  layout: group.layout,
  panels: group.syncedPanels,
  panelMap: group.panelMap,
  direction: currentDirection,
  containerSize: group.containerSize,
  containerElement: computed(() => containerRef.value),
  isResizing: computed(() => isResizing.value),
  activeHandleId: computed(() => activeHandleId.value),
  isInitializing: computed(() => isInitializing.value),
  messages: props.messages,
  startResize: (handleId, startPoint) => startResize(handleId, startPoint),
  stopResize: () => stopResize(),
  resetPanels,
  registerHandle,
  unregisterHandle,
  registerPanel,
  unregisterPanel,
  saveToStorage: savePanelsToStorage,
  announce,
  offsetHandleStyles: offset.handleStyles,
  offsetContentStyles: offset.contentStyles,
  collapsePanel,
  emitPanelResize,
  emitResizeEnd,
  commitPanelSize,
  updateSavedPanel: (panelId, updates) => group.updateSavedPanel(panelId, updates),
});

// Expose methods for programmatic control
defineExpose({
  resizePanel,
  collapsePanel,
  resetPanels,
  state: computed(() => ({
    direction: currentDirection.value,
    panels: group.syncedPanels.value,
    containerSize: group.containerSize.value,
    isResizing: isResizing.value,
    activeHandleId: activeHandleId.value,
  })),
  panelConfigs: computed(() => props.panels),
  allocationStrategy: computed(() => props.spaceAllocationStrategy),
});
</script>
