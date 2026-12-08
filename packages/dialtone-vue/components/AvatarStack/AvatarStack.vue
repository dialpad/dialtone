<!-- eslint-disable vue/no-restricted-class -->
<template>
  <component
    :is="rootTag"
    v-if="counts.total > 0"
    v-bind="rootAttrs()"
    data-qa="dt-avatar-stack"
  >
    <span
      v-if="hasSrText"
      :key="SR_TEXT_KEY"
      class="d-vi-visible-sr"
      data-qa="dt-avatar-stack-sr-text"
    >{{ text.textSentence(entries) }}</span>
    <component
      :is="itemTag"
      v-for="entry in entries"
      :key="entry.key"
      :ref="(el) => setItemElement(entry.key, el)"
      :class="['d-avatar-stack__item', entry.itemClass]"
      :style="entry.style"
      :aria-hidden="itemsHidden"
      data-qa="dt-avatar-stack-item"
    >
      <!-- eslint-disable max-len -->
      <!--
        @slot Renders one avatar; bind avatarProps onto a DtAvatar, or a wrapper that forwards them to one. Only the DtAvatar the avatarProps are bound to takes clicks and hover.
        @binding {object} item The item.
        @binding {number} index Its index in items.
        @binding {object} avatar-props Size and classes for the avatar, plus the button props when interactive.
      -->
      <slot
        name="avatar"
        :item="entry.item"
        :index="entry.index"
        :avatar-props="entry.avatarProps"
      >
        <dt-avatar
          v-bind="entry.avatarProps"
          :full-name="entry.name"
          :image-src="entry.item?.imageSrc"
          image-alt=""
          :seed="entry.item?.seed"
        />
      </slot>
      <!-- eslint-enable max-len -->
    </component>
    <component
      :is="itemTag"
      v-if="tile"
      :key="OVERFLOW_KEY"
      :class="['d-avatar-stack__item', tile.itemClass]"
      :style="tile.style"
      data-qa="dt-avatar-stack-overflow-item"
    >
      <dt-avatar
        v-bind="tile.interactive ? overflowButtonAttrs : undefined"
        :size="size"
        :interactive="tile.interactive"
        :avatar-class="tile.avatarClass"
        :canvas-class="tile.canvasClass"
        :icon-class="tile.iconClass"
        :aria-label="tile.interactive ? text.overflowButtonName(counts.hiddenCount, plainTotal) : undefined"
        :aria-hidden="tile.saysMore ? 'true' : undefined"
        data-qa="dt-avatar-stack-overflow"
        @click="onOverflowClick"
      >
        <template #icon>
          <span
            :class="['d-avatar-stack__overflow-content', overflowClass]"
            aria-hidden="true"
            data-qa="dt-avatar-stack-overflow-text"
          >
            <!--
              @slot Replaces the visible "+N", which reads left to right. Screen readers don't hear it.
              @binding {Array} hidden-items The items that aren't shown.
              @binding {number} hidden-count How many people the tile stands for, including any not in items.
              @binding {number} total Everyone: total, or the number of items.
            -->
            <slot
              name="overflow"
              :hidden-items="hiddenItems"
              :hidden-count="counts.hiddenCount"
              :total="counts.total"
            ><span
              dir="ltr"
              data-qa="dt-avatar-stack-overflow-count"
            >{{ tile.text }}</span></slot>
          </span>
        </template>
      </dt-avatar>
      <span
        v-if="tile.saysMore"
        class="d-vi-visible-sr"
        data-qa="dt-avatar-stack-sr-more"
      >{{ plainTotal ? text.peopleText(counts.hiddenCount) : text.moreText(counts.hiddenCount) }}</span>
    </component>
  </component>
</template>

<script setup lang="ts">
// @ts-nocheck
import { TransitionGroup, computed, onMounted, onUpdated, useAttrs, watchEffect } from 'vue';
import { DtAvatar } from '@/components/Avatar';
import { ordinalSizeValidator } from '@/common/validators';
import {
  AVATAR_STACK_DEFAULT_MAX,
  AVATAR_STACK_DEFAULT_SIZE,
  AVATAR_STACK_SIZES,
  AVATAR_STACK_SPACING,
  AVATAR_STACK_STACKING,
} from './AvatarStackConstants';
import { indexKey, isCount, resolveAvatarStackCounts, resolveItemName } from './Utils';
import { useAvatarStackItems } from './Composables/UseAvatarStackItems';
import { useAvatarStackText } from './Composables/UseAvatarStackText';
import { isDevelopment, useAvatarStackWarnings } from './Composables/UseAvatarStackWarnings';

/**
 * Overlapping avatars with a "+N" tile for people who aren't shown.
 * Takes a list of items and renders a DtAvatar for each; it names the people for screen readers itself.
 * @see https://dialtone.dialpad.com/components/avatar-stack.html
 */
defineOptions({ name: 'DtAvatarStack', inheritAttrs: false });

const props = defineProps({
  /**
   * The people, in the order to show them; the stack doesn't sort them.
   * Without an #avatar slot, each is rendered as a DtAvatar from
   * `{ id, name, imageSrc, seed }`, all optional but `name`.
   */
  items: {
    type: Array,
    default: () => [],
  },

  /**
   * Returns an item's unique key, for rendering and for animations.
   * Defaults to the item's `id`. An item with no key is keyed by its index, in a way
   * no `id` can equal. Warns in development on duplicates.
   */
  itemKey: {
    type: Function,
    default: (item) => item?.id,
  },

  /**
   * Returns an item's name, which screen readers hear and which names its button
   * when interactive. Defaults to the item's `name`. Warns in development when empty.
   */
  itemName: {
    type: Function,
    default: (item) => item?.name,
  },

  /**
   * Size of every avatar and of the "+N" tile.
   * interactive or overflowInteractive need 300 or larger (400 when compact).
   * @values 100, 150, 200, 250, 300, 400, 500, 600
   * @default 300
   */
  size: {
    type: [String, Number],
    default: AVATAR_STACK_DEFAULT_SIZE,
    validator: ordinalSizeValidator(AVATAR_STACK_SIZES),
  },

  /**
   * How many avatars to show; the "+N" tile is extra. When only one person would be
   * hidden, that avatar shows instead of a "+1" tile, so up to max + 1 avatars can show.
   * The tile shows "+1" only when that person isn't in items (there is no avatar to show).
   * With 0, no avatar shows and the tile shows the total without "+".
   * Except for one person in total: that avatar shows, with no tile.
   * @default 3
   */
  max: {
    type: Number,
    default: AVATAR_STACK_DEFAULT_MAX,
    validator: isCount,
  },

  /**
   * The real number of people, when items holds only some of them.
   * Defaults to the number of items.
   */
  total: {
    type: Number,
    default: undefined,
    validator: isCount,
  },

  /**
   * What the group of people is, such as "Participants". Starts the screen-reader
   * announcement, or names the list when interactive. Warns in development when missing.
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
   * Which avatar is in front where two overlap: the later one (last-in-front, the default)
   * or the earlier one (first-in-front). The "+N" tile is in front of the last avatar
   * with either value, so its size is the same.
   * @values last-in-front, first-in-front
   */
  stacking: {
    type: String,
    default: 'last-in-front',
    validator: (value) => AVATAR_STACK_STACKING.includes(value),
  },

  /**
   * Makes every shown avatar a button named by itemName, which emits avatar-click.
   * The stack becomes a list named by label.
   * @values true, false
   */
  interactive: {
    type: Boolean,
    default: false,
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
   * Spreads the avatars apart on hover, and when focus is inside the stack. The first avatar
   * stays put and the others move toward the inline end (aka right), so the spread stack can
   * overflow its box there. The spread doesn't change the layout: the stack keeps its size and
   * nothing around it moves, so leave room for the avatars. With reduced motion, it spreads at once.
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
   * Additional class(es) for every person's avatar, after the stack's own, but not for the "+N" tile (use `overflowClass` to style the tile's content). Reaches the default DtAvatars and any #avatar content that binds avatarProps.
   */
  avatarClass: {
    type: [String, Array, Object],
    default: '',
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
   * An avatar was clicked. Only with interactive.
   * @event avatar-click
   * @property {object} item The item.
   * @property {number} index Its index in items.
   * @property {PointerEvent | KeyboardEvent} event The click event.
   */
  'avatar-click',

  /**
   * The "+N" button was clicked. Only with overflowInteractive.
   * @event overflow-click
   * @property {PointerEvent | KeyboardEvent} event The click event.
   * @property {Array} hiddenItems The items that aren't shown.
   */
  'overflow-click',
]);

// Symbols, so no item key can collide with them.
const SR_TEXT_KEY = Symbol('sr-text');
const OVERFLOW_KEY = Symbol('overflow');

const ENTER_LEAVE_CLASSES = {
  enterFromClass: 'd-avatar-stack__item--enter-from',
  enterActiveClass: 'd-avatar-stack__item--enter-active',
  leaveActiveClass: 'd-avatar-stack__item--leave-active',
  leaveToClass: 'd-avatar-stack__item--leave-to',
  moveClass: 'd-avatar-stack__item--move',
};

const attrs = useAttrs();
const text = useAvatarStackText(props);
const { buildEntries, buildTile } = useAvatarStackItems(props, emit);
const warnings = useAvatarStackWarnings(props);

const counts = computed(() => resolveAvatarStackCounts({
  itemCount: props.items.length,
  max: props.max,
  total: props.total,
}));

// When itemKey gives an item no key, the item is keyed by its index, with a
// key no item key can equal, so every item stays keyed and keys stay unique.
const keys = computed(() => props.items.map((item, index) => props.itemKey(item, index) ?? indexKey(index)));

const firstInFront = computed(() => props.stacking === 'first-in-front');
const hasTile = computed(() => counts.value.hiddenCount > 0);
// No avatar is shown, so the tile stands for everyone.
const plainTotal = computed(() => hasTile.value && counts.value.shown === 0);
const visualCount = computed(() => counts.value.shown + (hasTile.value ? 1 : 0));
const hiddenItems = computed(() => props.items.slice(counts.value.shown));

// A: nothing focusable, one role="img" named by the whole sentence.
// B: only the tile is focusable; a hidden sentence, then the "+N" button.
// C: every avatar is a button; a named list with one item per avatar.
const structure = computed(() => {
  if (props.interactive) return 'list';
  if (hasTile.value && props.overflowInteractive) return 'text';
  return 'image';
});

const entries = computed(() => {
  const shownItems = props.items.slice(0, counts.value.shown);
  return buildEntries({
    items: shownItems,
    keys: keys.value,
    names: shownItems.map((item) => resolveItemName(props.itemName(item))),
    visualCount: visualCount.value,
    firstInFront: firstInFront.value,
    avatarClass: props.avatarClass,
  });
});

const tile = computed(() => (hasTile.value
  ? buildTile({
    hiddenCount: counts.value.hiddenCount,
    structure: structure.value,
    visualCount: visualCount.value,
    firstInFront: firstInFront.value,
    plain: plainTotal.value,
  })
  : null));

const itemTag = computed(() => (structure.value === 'list' ? 'li' : 'span'));
const itemsHidden = computed(() => (structure.value === 'text' ? 'true' : undefined));
// B says the label and names before the button; there's nothing to say without either.
const hasSrText = computed(() => structure.value === 'text' && Boolean(props.label || entries.value.length));
const rootTag = computed(() => {
  if (props.animate) return TransitionGroup;
  return structure.value === 'list' ? 'ul' : 'div';
});

/**
 * The root's attributes. A function, not a computed, so it reads the consumer's
 * attrs (which aren't reactive) and the current locale on every render.
 */
function rootAttrs () {
  const semantics = {
    image: { role: 'img', 'aria-label': text.imageSentence(entries.value, counts.value.hiddenCount) },
    text: {},
    list: { role: 'list', 'aria-label': props.label || undefined },
  }[structure.value];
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
    style: [{ '--avatar-stack-z-raised': visualCount.value + 1 }, attrs.style],
  };
  if (!props.animate) return own;
  const tag = structure.value === 'list' ? 'ul' : 'div';
  return { ...own, tag, ...ENTER_LEAVE_CLASSES, onBeforeLeave: pinLeavingItem };
}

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

function onOverflowClick (event) {
  emit('overflow-click', event, hiddenItems.value);
}

// Each shown item's element, for the development checks of what #avatar rendered.
const itemElements = new Map();

function setItemElement (key, el) {
  if (el) itemElements.set(key, el);
  else itemElements.delete(key);
}

function checkRenderedItems () {
  if (!isDevelopment()) return;
  itemElements.forEach((el) => warnings.warnAboutRenderedItem(el));
}

if (isDevelopment()) {
  watchEffect(() => {
    warnings.warnAboutItems({ keys: keys.value, totalBelowItems: counts.value.totalBelowItems });
    if (counts.value.total === 0) return;
    warnings.warnAboutNames(entries.value, structure.value);
    warnings.warnAboutTargetSize();
  });
  onMounted(checkRenderedItems);
  onUpdated(checkRenderedItems);
}
</script>
