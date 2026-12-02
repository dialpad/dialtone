<!-- eslint-disable vue/no-restricted-class -->
<template>
  <!-- prepare() reads the default slot once per render and keeps the result in
       `stack`; everything below reads it. See prepare() for why. -->
  <component
    :is="stack.root.is"
    v-if="prepare()"
    v-bind="stack.root.attrs"
    data-qa="dt-avatar-stack"
  >
    <!-- Never rendered: prepare() reads the children. This <slot> only tells
         vue-docgen-api (and so the docs and the Combinator) the slot exists. -->
    <template v-if="RENDER_DOCS_ONLY_SLOT">
      <!-- @slot DtAvatar children, in the order to show them. Other elements are dropped. -->
      <slot />
    </template>
    <span
      v-if="stack.srText"
      key="sr-text"
      class="d-vi-visible-sr"
      data-qa="dt-avatar-stack-sr-text"
    >{{ stack.srText }}</span>
    <component
      :is="stack.itemTag"
      v-for="item in stack.items"
      :key="item.key"
      :class="item.class"
      :style="item.style"
      :aria-hidden="item.ariaHidden"
      :data-qa="item.dataQa"
    >
      <dt-avatar
        v-if="item.kind === 'overflow'"
        v-bind="item.interactive ? overflowButtonAttrs : undefined"
        :size="size"
        :interactive="item.interactive"
        :avatar-class="item.avatarClass"
        :canvas-class="item.canvasClass"
        :icon-class="item.iconClass"
        :aria-label="item.ariaLabel"
        :aria-hidden="item.avatarAriaHidden"
        data-qa="dt-avatar-stack-overflow"
        @click="onOverflowClick"
      >
        <template #icon>
          <span
            :class="['d-avatar-stack__overflow-content', overflowClass]"
            aria-hidden="true"
            data-qa="dt-avatar-stack-overflow-text"
          >
            <!-- @slot Replaces the visible "+N", scoped with hiddenCount and total. Screen readers don't hear it. -->
            <slot
              name="overflow"
              :hidden-count="stack.hiddenCount"
              :total="stack.total"
            >{{ item.text }}</slot>
          </span>
        </template>
      </dt-avatar>
      <!-- A cloned DtAvatar child; see UseAvatarStackItems for why it's cloned. -->
      <component
        :is="item.vnode"
        v-else-if="item.kind === 'avatar'"
      />
      <span
        v-if="item.srText"
        class="d-vi-visible-sr"
        data-qa="dt-avatar-stack-sr-name"
      >{{ item.srText }}</span>
    </component>
  </component>
</template>

<script setup lang="ts">
// @ts-nocheck
import { TransitionGroup, useAttrs, useSlots } from 'vue';
import { DtAvatar } from '@/components/Avatar';
import { ordinalSizeValidator } from '@/common/validators';
import {
  AVATAR_STACK_DEFAULT_MAX,
  AVATAR_STACK_DEFAULT_SIZE,
  AVATAR_STACK_SIZES,
  AVATAR_STACK_SPACING,
  AVATAR_STACK_STACKING,
} from './AvatarStackConstants';
import {
  collectAvatarChildren,
  isCount,
  isInteractiveAvatar,
  resolveAvatarName,
  resolveAvatarStackCounts,
} from './Utils';
import { useAvatarStackItems } from './Composables/UseAvatarStackItems';
import { useAvatarStackText } from './Composables/UseAvatarStackText';
import { useAvatarStackWarnings } from './Composables/UseAvatarStackWarnings';

/**
 * Overlapping DtAvatars with a "+N" tile for people who aren't shown.
 * Its default slot takes DtAvatar children only; it names the people for screen readers itself.
 * @see https://dialtone.dialpad.com/components/avatar-stack.html
 */
defineOptions({ name: 'DtAvatarStack', inheritAttrs: false });

const props = defineProps({
  /**
   * Size of every avatar and of the "+N" tile. Overrides the size set on each child.
   * Focusable avatars or overflowInteractive need 300 or larger (400 when compact).
   * @values 100, 150, 200, 250, 300, 400, 500, 600
   */
  size: {
    type: [String, Number],
    default: AVATAR_STACK_DEFAULT_SIZE,
    validator: ordinalSizeValidator(AVATAR_STACK_SIZES),
  },

  /**
   * How many avatars to show; the "+N" tile is extra. When only one person would be
   * hidden, that avatar shows instead of a "+1" tile, so up to max + 1 avatars can show.
   */
  max: {
    type: Number,
    default: AVATAR_STACK_DEFAULT_MAX,
    validator: isCount,
  },

  /**
   * The real number of people, when the children are only some of them.
   * Defaults to the number of DtAvatar children.
   */
  total: {
    type: Number,
    default: undefined,
    validator: isCount,
  },

  /**
   * What the group of people is, such as "Participants". Starts the screen-reader
   * announcement, or names the list when avatars are interactive. Warns in development when missing.
   */
  label: {
    type: String,
    default: undefined,
  },

  /**
   * How much avatars overlap: 25% of their size by default, 37.5% when compact.
   * @values default, compact
   */
  spacing: {
    type: String,
    default: 'default',
    validator: (value) => AVATAR_STACK_SPACING.includes(value),
  },

  /**
   * Which avatar is in front where two overlap: the earlier one (first-in-front)
   * or the later one (last-in-front).
   * @values first-in-front, last-in-front
   */
  stacking: {
    type: String,
    default: 'first-in-front',
    validator: (value) => AVATAR_STACK_STACKING.includes(value),
  },

  /**
   * Animates avatars joining, leaving and moving. Off for the first render and
   * for count changes on the tile. Only opacity changes with reduced motion.
   * @values true, false
   */
  animate: {
    type: Boolean,
    default: false,
  },

  /**
   * Spreads the avatars apart on hover, and when focus is inside the stack.
   * The stack gets wider while spread, so leave room for it.
   * @values true, false
   */
  expandOnHover: {
    type: Boolean,
    default: false,
  },

  /**
   * Makes the "+N" tile a button that emits overflow-click, for example to open
   * a popover listing everyone.
   * @values true, false
   */
  overflowInteractive: {
    type: Boolean,
    default: false,
  },

  /**
   * Attributes bound onto the "+N" button, such as DtPopover's anchor attrs
   * (aria-expanded, aria-controls, aria-haspopup).
   * Only applies when the `overflowInteractive` prop is true.
   */
  overflowButtonAttrs: {
    type: Object,
    default: () => ({}),
  },

  /**
   * Additional class(es) for the overflow slot's content.
   */
  overflowClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const emit = defineEmits([
  /**
   * The "+N" button was clicked. Only with overflowInteractive.
   * @event overflow-click
   * @type {PointerEvent | KeyboardEvent}
   */
  'overflow-click',
]);

// The template's <slot> exists only for vue-docgen-api; see the template.
const RENDER_DOCS_ONLY_SLOT = false;

const slots = useSlots();
const attrs = useAttrs();
const text = useAvatarStackText(props);
const { buildItems } = useAvatarStackItems(props, text);
const { warnAboutChildren, warnAboutNames, warnAboutTargetSize } = useAvatarStackWarnings(props);

function onOverflowClick (event) {
  emit('overflow-click', event);
}

const ENTER_LEAVE_CLASSES = {
  enterFromClass: 'd-avatar-stack__item--enter-from',
  enterActiveClass: 'd-avatar-stack__item--enter-active',
  leaveActiveClass: 'd-avatar-stack__item--leave-active',
  leaveToClass: 'd-avatar-stack__item--leave-to',
  moveClass: 'd-avatar-stack__item--move',
};

/**
 * Pins a leaving item where it is, so it fades out in place instead of jumping
 * to the row's start when --leave-active takes it out of the flow. The item has
 * no margin of its own; the overlap margin is on the avatar inside, which keeps
 * its offset from the item, so it stays.
 */
function pinLeavingItem (el) {
  const rtl = getComputedStyle(el).direction === 'rtl';
  const parentWidth = el.offsetParent?.clientWidth ?? 0;
  const inlineStart = rtl ? parentWidth - el.offsetLeft - el.offsetWidth : el.offsetLeft;
  el.style.setProperty('inset-inline-start', `${inlineStart}px`);
  el.style.setProperty('inset-block-start', `${el.offsetTop}px`);
  el.style.setProperty('margin', '0');
}

// A: nothing focusable, one role="img" named by the whole sentence.
// B: only the tile is focusable; a hidden sentence, then the "+N" button.
// C: some avatar is focusable; a named list with one item per avatar.
function resolveStructure (children, hasTile) {
  if (children.some((child) => child.interactive)) return 'list';
  if (hasTile && props.overflowInteractive) return 'text';
  return 'image';
}

function rootAttrs (structure, sentence, visualCount) {
  const tag = structure === 'list' ? 'ul' : 'div';
  const semantics = {
    image: { role: 'img', 'aria-label': sentence },
    text: {},
    list: { role: 'list', 'aria-label': props.label || undefined },
  }[structure];
  const own = {
    ...attrs,
    ...semantics,
    class: [
      'd-avatar-stack',
      {
        'd-avatar-stack--compact': props.spacing === 'compact',
        'd-avatar-stack--expand-on-hover': props.expandOnHover,
      },
      attrs.class,
    ],
    // A focused item is raised above every other item.
    style: [{ '--avatar-stack-z-raised': visualCount + 1 }, attrs.style],
  };
  if (!props.animate) return { is: tag, attrs: own };
  return {
    is: TransitionGroup,
    attrs: { ...own, tag, ...ENTER_LEAVE_CLASSES, onBeforeLeave: pinLeavingItem },
  };
}

// Not reactive on purpose: prepare() refills it on every render.
const stack = {};

/**
 * Reads the children and builds everything the template renders, once per render.
 * It runs from the root's v-if, which Vue evaluates before the root's props and
 * children (and before TransitionGroup renders its slot), so they can all read
 * `stack`. The slot is read here, not in a computed: slots aren't reactive, and a
 * computed wouldn't see new children when the parent re-renders.
 * @returns {boolean} whether to render the stack.
 */
function prepare () {
  const slotNodes = slots.default?.() ?? [];
  const { avatars, dropped, unkeyed } = collectAvatarChildren(slotNodes, DtAvatar);
  const counts = resolveAvatarStackCounts({ childCount: avatars.length, max: props.max, total: props.total });
  warnAboutChildren({ unkeyed, dropped, totalBelowChildren: counts.totalBelowChildren, childCount: avatars.length });
  if (counts.total === 0) return false;

  const children = avatars.slice(0, counts.shown).map(({ vnode, key }) => ({
    vnode,
    key,
    name: resolveAvatarName(vnode.props),
    interactive: isInteractiveAvatar(vnode.props),
  }));
  const hasTile = counts.hiddenCount > 0;
  const structure = resolveStructure(children, hasTile);
  warnAboutNames(children, structure);
  warnAboutTargetSize(structure !== 'image');

  const sentence = structure === 'image' ? text.imageSentence(children, counts.hiddenCount) : '';
  Object.assign(stack, {
    total: counts.total,
    hiddenCount: counts.hiddenCount,
    itemTag: structure === 'list' ? 'li' : 'span',
    srText: structure === 'text' ? text.textSentence(children) : '',
    items: buildItems({ children, hiddenCount: counts.hiddenCount, structure, stacking: props.stacking }),
    root: rootAttrs(structure, sentence, children.length + (hasTile ? 1 : 0)),
  });
  return true;
}
</script>
