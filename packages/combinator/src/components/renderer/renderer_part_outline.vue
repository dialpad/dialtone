<template>
  <div
    v-if="rect"
    class="dtc-renderer-part-outline"
    data-qa="dtc-renderer-part-outline"
    aria-hidden="true"
    :style="{
      insetInlineStart: `${rect.left}px`,
      insetBlockStart: `${rect.top}px`,
      inlineSize: `${rect.width}px`,
      blockSize: `${rect.height}px`,
    }"
  />
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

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
});

const rect = ref(null);
const OUTSET = 4;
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

function setRect (next) {
  const same = next && rect.value && Object.keys(next).every(key => next[key] === rect.value[key]);
  if (!same) rect.value = next;
}

/**
 * Positions the outline over the part instance, relative to the element that contains the outline.
 * The outline is drawn from outside the preview, so the demo's markup and state stay as they are.
 */
function measure () {
  frame = null;
  const rendered = props.component ? collectInstances(props.renderer?.renderedVNode(), props.component) : [];
  const element = rendered.length === props.count ? rendered[props.index]?.proxy.$el : null;
  const container = containerElement();
  // An instance that isn't shown, such as an unselected DtTabPanel, gets no outline.
  const hidden = element?.checkVisibility && !element.checkVisibility();
  if (element?.nodeType !== Node.ELEMENT_NODE || !container || hidden) {
    setRect(null);
    return;
  }
  const box = element.getBoundingClientRect();
  const bounds = container.getBoundingClientRect();
  setRect({
    left: box.left - bounds.left + container.scrollLeft - OUTSET,
    top: box.top - bounds.top + container.scrollTop - OUTSET,
    width: box.width + OUTSET * 2,
    height: box.height + OUTSET * 2,
  });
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
    setRect(null);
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
.dtc-renderer-part-outline {
  position: absolute;
  pointer-events: none;
  border: var(--dt-size-border-200) dashed var(--dt-color-border-brand);
  border-radius: var(--dt-size-radius-400);
}
</style>
