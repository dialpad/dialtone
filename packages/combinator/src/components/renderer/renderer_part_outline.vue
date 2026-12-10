<template>
  <div
    v-if="rect"
    class="dtc-renderer-part-outline d-ps-absolute d-pe-none d-baw2 d-bas-dashed d-bc-focus"
    data-qa="dtc-renderer-part-outline"
    aria-hidden="true"
    :style="placement(rect)"
  >
    <dt-box
      v-if="tag"
      as="span"
      surface="contrast"
      border-radius="200"
      padding="25"
      class="dtc-renderer-part-outline__tag d-d-flex"
    >
      <dt-text
        variant="label-md"
        :size="75"
        strength="semibold"
        density="100"
        wrap="nowrap"
        class="d-fc-primary-inverted"
      >
        {{ tag }}
      </dt-text>
    </dt-box>
  </div>
  <div
    v-if="previewRect"
    class="dtc-renderer-part-outline--preview d-ps-absolute d-pe-none d-baw1 d-bas-dashed d-bc-focus"
    data-qa="dtc-renderer-part-outline-preview"
    aria-hidden="true"
    :style="placement(previewRect)"
  />
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { DtBox, DtText } from '@dialpad/dialtone-vue';

const props = defineProps({
  /**
   * The DtcRenderer whose preview holds the part.
   */
  renderer: {
    type: Object,
    default: null,
  },
  /**
   * The part's component definition, as the preview's slot templates use it.
   */
  component: {
    type: Object,
    default: null,
  },
  /**
   * Which rendered instance of the part to outline, in render order.
   */
  index: {
    type: Number,
    default: 0,
  },
  /**
   * How many instances the markup has. When the preview renders a different number (a `v-if` or `v-for` in
   * the markup), render order can't say which one is edited, so no outline is drawn.
   */
  count: {
    type: Number,
    default: 0,
  },
  /**
   * The edited instance's name, shown on a tag over its outline.
   */
  label: {
    type: String,
    default: '',
  },
  /**
   * Another instance to outline more lightly, in render order: the one the instance menu points at.
   */
  previewIndex: {
    type: Number,
    default: null,
  },
});

// Long names would cover the demo, so the tag keeps the first few characters.
const TAG_LENGTH = 9;
const tag = computed(() => (props.label.length > TAG_LENGTH
  ? `${props.label.slice(0, TAG_LENGTH).trimEnd()}…`
  : props.label));

const rect = ref(null);
const previewRect = ref(null);
let mutationObserver;
let resizeObserver;
let frame = null;

// Rendered instances of a component, in render order, found in the preview's vnode tree. Like the markup's
// instances, those inside another instance (a list nested in a list item) don't count.
function collectInstances (vnode, type, found = []) {
  if (!vnode) return found;
  if (vnode.component) {
    if (vnode.type === type) {
      found.push(vnode.component);
      return found;
    }
    return collectInstances(vnode.component.subTree, type, found);
  }
  if (Array.isArray(vnode.children)) vnode.children.forEach(child => collectInstances(child, type, found));
  if (vnode.suspense) collectInstances(vnode.suspense.activeBranch, type, found);
  return found;
}

// The element the outline is positioned in: the preview's parent.
function containerElement () {
  return props.renderer?.$el?.parentElement ?? null;
}

function setRect (target, next) {
  const same = next && target.value && Object.keys(next).every(key => next[key] === target.value[key]);
  if (!same) target.value = next;
}

// Physical, as the measurements are (getBoundingClientRect): logical insets would mirror them in RTL.
function placement ({ left, top, width, height }) {
  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  };
}

// Where an instance sits in the container, flush with its border box, or null when it isn't drawn: not shown
// (an unselected DtTabPanel), or not an element.
function rectOf (element, container) {
  if (element?.nodeType !== Node.ELEMENT_NODE || !container || isHidden(element)) return null;
  const box = element.getBoundingClientRect();
  const bounds = container.getBoundingClientRect();
  return {
    left: box.left - bounds.left + container.scrollLeft,
    top: box.top - bounds.top + container.scrollTop,
    width: box.width,
    height: box.height,
  };
}

function renderedInstances () {
  return props.component ? collectInstances(props.renderer?.renderedVNode(), props.component) : [];
}

/**
 * Which instance, in render order, an element in the preview belongs to; null when it's in none, or when
 * render order can't say (the preview renders a different number of instances than the markup has).
 *
 * @param {Element} element - An element in the preview, such as a click's target.
 * @returns {number|null} The instance.
 */
function instanceAt (element) {
  const rendered = renderedInstances();
  if (rendered.length !== props.count) return null;
  const index = rendered.findIndex(instance => instance.proxy.$el?.contains?.(element));
  return index === -1 ? null : index;
}

const emit = defineEmits([
  /**
   * Why the edited instance has no outline: `unmatched` (render order can't say which it is), `hidden` (not
   * shown), `revealable` (not shown, and something in the preview, such as its tab, shows it), or null when
   * it's outlined.
   * @type {string|null}
   */
  'state',
]);

let reported;
function report (state) {
  if (state === reported) return;
  reported = state;
  emit('state', state);
}

function isHidden (element) {
  return Boolean(element?.checkVisibility && !element.checkVisibility());
}

// The element in the preview that shows a hidden one: a control that names it in aria-controls, such as the
// DtTab of a DtTabPanel. A disabled one ignores the click, so it can't.
function controllerOf (element) {
  if (!element?.id) return null;
  // Compared as tokens, not put in a selector, so any character an id can hold matches.
  return [...containerElement()?.querySelectorAll('[aria-controls]:not(:disabled, [aria-disabled="true"])') ?? []]
    .find(control => control.getAttribute('aria-controls').split(/\s+/).includes(element.id)) ?? null;
}

function editedElement () {
  const rendered = renderedInstances();
  return rendered.length === props.count ? rendered[props.index]?.proxy.$el ?? null : null;
}

/**
 * Shows the edited instance when the preview hides it, the way a click on its control does (selecting its
 * tab, for example). That's demo state; the markup doesn't change.
 */
async function reveal () {
  controllerOf(editedElement())?.click();
  await nextTick();
  measure();
}

defineExpose({ instanceAt, reveal });

/**
 * Positions the outlines over the part instances, relative to the element that contains the outline.
 * The outline is drawn from outside the preview, so the demo's markup and state stay as they are.
 */
function measure () {
  frame = null;
  const rendered = renderedInstances();
  const elementAt = index => (rendered.length === props.count && index !== null ? rendered[index]?.proxy.$el : null);
  const container = containerElement();
  const edited = elementAt(props.index);
  setRect(rect, rectOf(edited, container));
  if (rendered.length !== props.count) report('unmatched');
  else if (isHidden(edited)) report(controllerOf(edited) ? 'revealable' : 'hidden');
  else report(null);
  // The previewed instance shows on its own, also when it's the edited one.
  setRect(previewRect, props.previewIndex === props.index ? null : rectOf(elementAt(props.previewIndex), container));
}

// Measures once per frame, however many mutations and resizes arrive in it.
function scheduleMeasure () {
  if (frame === null) frame = requestAnimationFrame(measure);
}

function observe () {
  mutationObserver?.disconnect();
  resizeObserver?.disconnect();
  const container = containerElement();
  if (!container) {
    setRect(rect, null);
    setRect(previewRect, null);
    return;
  }
  // Re-measure when the demo re-renders, including when the renderer replaces its element, or the layout changes.
  mutationObserver = new MutationObserver(scheduleMeasure);
  mutationObserver.observe(container, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(container);
  }
  measure();
}

onMounted(observe);

watch(() => [props.renderer, props.component, props.index, props.count], () => nextTick(observe));
watch(() => props.previewIndex, measure);

onBeforeUnmount(() => {
  if (frame !== null) cancelAnimationFrame(frame);
  mutationObserver?.disconnect();
  resizeObserver?.disconnect();
});
</script>

<script>
/**
 * Outlines the part instance a part tab edits, drawn over the preview without touching it.
 */
export default {
  name: 'DtcRendererPartOutline',
};
</script>

<style>
/* Sits on the outline's block-start edge (aka top), at its inline-start corner (aka left). No utility places a
   child relative to its parent's border. */
.dtc-renderer-part-outline__tag {
  position: absolute;
  inset-block-end: calc(100% + var(--dt-size-border-200));
  inset-inline-start: calc(var(--dt-size-border-200) * -1);
}
</style>
