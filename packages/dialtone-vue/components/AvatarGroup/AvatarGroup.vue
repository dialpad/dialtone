<template>
  <component
    :is="rootTag"
    v-if="counts.total > 0 || animate"
    ref="rootRef"
    v-bind="rootAttrs()"
    data-qa="dt-avatar-group"
  >
    <span
      v-if="hasSrText"
      :id="srTextId"
      :key="SR_TEXT_KEY"
      class="sr-only"
      data-qa="dt-avatar-group-sr-text"
    >{{ text.textSentence(entries) }}</span>
    <component
      :is="itemTag"
      v-for="entry in entries"
      :key="entry.key"
      :ref="(el) => setItemElement(entry.key, el)"
      :class="['d-avatar-group__item', entry.itemClass]"
      :style="entry.style"
      :aria-hidden="itemsHidden"
      data-qa="dt-avatar-group-item"
    >
      <!--
        @slot One avatar. Bind avatarProps to one DtAvatar; nothing else focusable. Only it takes clicks and hover.
        @binding {object} item The item.
        @binding {number} index Its index in items.
        @binding {object} avatarProps Size and classes for the avatar, plus the button props when interactive.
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
    </component>
    <component
      :is="itemTag"
      v-if="tile"
      :key="OVERFLOW_KEY"
      ref="tileItemRef"
      :class="['d-avatar-group__item', tile.itemClass]"
      :style="tile.style"
      data-qa="dt-avatar-group-overflow-item"
    >
      <dt-avatar
        v-bind="tile.interactive ? overflowButtonAttrs : undefined"
        :size="size"
        :interactive="tile.interactive"
        :avatar-class="tile.avatarClass"
        :canvas-class="tile.canvasClass"
        :icon-class="tile.iconClass"
        :aria-label="tile.interactive ? text.overflowButtonName(counts.hiddenCount, plainTotal) : undefined"
        :aria-describedby="tile.describedBy"
        :aria-hidden="tile.saysMore ? 'true' : undefined"
        data-qa="dt-avatar-group-overflow"
        @click="onOverflowClick"
      >
        <template #icon>
          <span
            :class="['d-avatar-group__overflow-content', overflowClass]"
            aria-hidden="true"
            data-qa="dt-avatar-group-overflow-text"
          >
            <!--
              @slot Replaces the visible "+N", which reads left to right. Screen readers don't hear it.
              @binding {Array} hiddenItems The items that aren't shown.
              @binding {number} hiddenCount How many people the tile stands for, including any not in items.
              @binding {number} total Everyone: total, or the number of items.
              @binding {string} text What the tile shows: "+9", "+1.2K", or "12" when no avatar is shown.
            -->
            <slot
              name="overflow"
              :hidden-items="hiddenItems"
              :hidden-count="counts.hiddenCount"
              :total="counts.total"
              :text="tile.text"
            ><span
              dir="ltr"
              data-qa="dt-avatar-group-overflow-count"
            >{{ tile.text }}</span></slot>
          </span>
        </template>
      </dt-avatar>
      <span
        v-if="tile.saysMore"
        class="sr-only"
        data-qa="dt-avatar-group-sr-more"
      >{{ plainTotal ? text.peopleText(counts.hiddenCount) : text.moreText(counts.hiddenCount) }}</span>
    </component>
  </component>
</template>

<script setup lang="ts">
// @ts-nocheck
import { TransitionGroup, computed, onMounted, onUpdated, ref, useAttrs, watchEffect } from 'vue';
import { DtAvatar } from '@/components/Avatar';
import { ordinalSizeValidator } from '@/common/validators';
import { getUniqueString } from '@/common/utils';
import {
  AVATAR_GROUP_DEFAULT_MAX,
  AVATAR_GROUP_DEFAULT_SIZE,
  AVATAR_GROUP_ENTER_LEAVE_CLASSES,
  AVATAR_GROUP_SIZES,
  AVATAR_GROUP_OVERLAP,
} from './AvatarGroupConstants';
import { indexKey, isCount, resolveAvatarGroupCounts, resolveItemName } from './Utils';
import { useAvatarGroupItems } from './Composables/UseAvatarGroupItems';
import { useAvatarGroupFocus } from './Composables/UseAvatarGroupFocus';
import { useAvatarGroupHover } from './Composables/UseAvatarGroupHover';
import { useAvatarGroupLeave } from './Composables/UseAvatarGroupLeave';
import { useAvatarGroupText } from './Composables/UseAvatarGroupText';
import { isDevelopment, useAvatarGroupWarnings } from './Composables/UseAvatarGroupWarnings';

/**
 * Overlapping avatars with a "+N" tile for people who aren't shown.
 * Takes a list of items and renders a DtAvatar for each; it names the people for screen readers itself.
 * @see https://dialtone.dialpad.com/components/avatar-group.html
 */
defineOptions({ name: 'DtAvatarGroup', inheritAttrs: false });

const props = defineProps({
  /**
   * The people, in the order to show them; the group doesn't sort them.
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
   * interactive needs 300 or larger (400 when overlap is compact, 200 when it is none), since overlap
   * covers part of each avatar's button. overflowInteractive alone needs 200 or larger: the "+N" button
   * is last, in front and never covered.
   * @values 100, 150, 200, 250, 300, 400, 500, 600
   * @default 300
   */
  size: {
    type: [String, Number],
    default: AVATAR_GROUP_DEFAULT_SIZE,
    validator: ordinalSizeValidator(AVATAR_GROUP_SIZES),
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
    default: AVATAR_GROUP_DEFAULT_MAX,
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
   * How much avatars overlap: 25% of their size by default, 37.5% when compact. A hovered avatar
   * is raised in front of its neighbors, whole, with a gap cut out of them on both sides, except in a
   * group that spreads with expandOnHover, where hover raises nothing. An interactive group
   * doesn't spread, so hover raises its avatars even with expandOnHover. With none they
   * don't overlap: they sit side by side with a 4px gap, as separate
   * avatars would, and nothing is cut out or raised on hover or focus.
   * @values default, compact, none
   */
  overlap: {
    type: String,
    default: 'default',
    validator: (value) => AVATAR_GROUP_OVERLAP.includes(value),
  },

  /**
   * Makes every shown avatar a button named by itemName, which emits avatar-click.
   * The group becomes a list named by label. A focused avatar is raised in front of its neighbors
   * like a hovered one, whole, with a gap cut out of them on both sides. It wins over expandOnHover,
   * which is ignored (and warns in development), since buttons can't spread apart.
   * @values true, false
   */
  interactive: {
    type: Boolean,
    default: false,
  },

  /**
   * Animates avatars joining, leaving and moving, and the gaps cut out around a raised avatar as they
   * open and close. On by default; set it to false to turn it off. Not animated: the first render and
   * count changes on the tile. A leaving avatar is inert while it fades, so it can't be focused or clicked.
   * With reduced motion and the theme loaded, its motion tokens are 0ms, so joins, leaves and moves
   * are instant. Without the theme's tokens, joins and leaves keep a short fade (200ms) and nothing
   * moves or scales, and the gaps change at once.
   * The group stays mounted with nobody to show, empty and with no role or name, so the
   * last person to leave and the first to join animate too. With false, it renders nothing then.
   * @values true, false
   */
  animate: {
    type: Boolean,
    default: true,
  },

  /**
   * Spreads the avatars apart when the pointer is over a person's avatar, and while keyboard focus
   * is inside the group (a click that focuses the "+N" button doesn't keep it spread). A pointer that
   * enters the group on the "+N" tile doesn't spread it, so the tile stays under the pointer and
   * clickable. Once spread, the group stays spread while the pointer is anywhere over it, the tile
   * and the gaps included, and collapses when the pointer leaves. The first avatar
   * stays put and the others move toward the inline end (aka right), so the spread group can
   * overflow its box there. The spread doesn't change the layout: the group keeps its size and
   * nothing around it moves, so leave room for the avatars. With reduced motion, it spreads at once.
   * Hovering raises nothing in a group that spreads: the avatars move apart instead, and the gaps cut
   * out of them close as they do. A focused or pressed "+N" button is still raised, so its focus ring
   * shows whole, and it keeps its hover fill.
   * Ignored when interactive is set (the group doesn't spread, and hover raises its avatars as
   * usual), or when overlap is none (the avatars don't overlap, so there is
   * nothing to spread). It works with overflowInteractive: the "+N" button stays
   * clickable while the avatars are spread.
   * @values true, false
   */
  expandOnHover: {
    type: Boolean,
    default: false,
  },

  /**
   * Makes the "+N" tile a button that emits overflow-click, for example to open
   * a popover listing everyone. With no focusable avatars, the group's sentence (the label
   * and the names) is screen-reader-only text in reading order and also describes the button,
   * so a screen reader that goes straight to the button reads it too. Some readers may say it twice.
   * @values true, false
   */
  overflowInteractive: {
    type: Boolean,
    default: false,
  },

  /**
   * Attributes bound onto the "+N" button, such as DtPopover's anchor attrs
   * (aria-expanded, aria-controls, aria-haspopup). An aria-describedby here is kept,
   * and the group's own sentence, which is also read as text, is added after it.
   * Only applies when the `overflowInteractive` prop is true.
   */
  overflowButtonAttrs: {
    type: Object,
    default: () => ({}),
  },

  /**
   * Additional class(es) for every person's avatar, after the group's own, but not for the "+N" tile (use `overflowClass` to style the tile's content). Reaches the default DtAvatars and any #avatar content that binds avatarProps.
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
   * @property {Array} hiddenItems The items that aren't shown.
   * @property {PointerEvent | KeyboardEvent} event The click event.
   */
  'overflow-click',
]);

// Symbols, so no item key can collide with them.
const SR_TEXT_KEY = Symbol('sr-text');
const OVERFLOW_KEY = Symbol('overflow');
// A unique id per group, for the sentence the "+N" button is described by. The sentence stays in
// reading order as sr-only text, and also describes the button, so some readers say it twice.
const srTextId = getUniqueString('dt-avatar-group-sr-text-');

const attrs = useAttrs();
const text = useAvatarGroupText(props);
const { buildEntries, buildTile } = useAvatarGroupItems(props, emit);
const warnings = useAvatarGroupWarnings(props);

const counts = computed(() => resolveAvatarGroupCounts({
  itemCount: props.items.length,
  max: props.max,
  total: props.total,
}));

// When itemKey gives an item no key, the item is keyed by its index, with a
// key no item key can equal, so every item stays keyed and keys stay unique.
const keys = computed(() => props.items.map((item, index) => props.itemKey(item, index) ?? indexKey(index)));

// interactive wins: its avatars are buttons, which stay together. The "+N" button
// (overflowInteractive) can still be spread with the rest. Avatars that don't overlap
// have nothing to spread, so none ignores expandOnHover too.
const overlaps = computed(() => props.overlap !== 'none');
const expands = computed(() => props.expandOnHover && !props.interactive && overlaps.value);
const hasTile = computed(() => counts.value.hiddenCount > 0);
// No avatar is shown, so the tile stands for everyone.
const plainTotal = computed(() => hasTile.value && counts.value.shown === 0);
const visualCount = computed(() => counts.value.shown + (hasTile.value ? 1 : 0));
const hiddenItems = computed(() => props.items.slice(counts.value.shown));

// A: nothing focusable, one role="img" named by the whole sentence.
// B: only the tile is focusable; a sr-only sentence, then the "+N" button.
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
    avatarClass: props.avatarClass,
  });
});

const tile = computed(() => (hasTile.value
  ? buildTile({
    hiddenCount: counts.value.hiddenCount,
    structure: structure.value,
    visualCount: visualCount.value,
    plain: plainTotal.value,
    sentenceId: hasSrText.value ? srTextId : undefined,
  })
  : null));

const rootRef = ref(null);
const tileItemRef = ref(null);
useAvatarGroupFocus({ rootRef, tileItemRef, tile, counts, attrs });
const hover = useAvatarGroupHover({ tileItemRef });
const leaveHooks = useAvatarGroupLeave({ props, rootRef, counts });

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
  // With animate and nobody to show, the root stays mounted, empty: nothing to name.
  const semantics = counts.value.total === 0 ? {} : {
    image: { role: 'img', 'aria-label': text.imageSentence(entries.value, counts.value.hiddenCount) },
    text: {},
    list: { role: 'list', 'aria-label': props.label || undefined },
  }[structure.value];
  const own = {
    ...attrs,
    ...semantics,
    class: [
      'd-avatar-group',
      {
        'd-avatar-group--compact': props.overlap === 'compact',
        'd-avatar-group--no-overlap': !overlaps.value,
        'd-avatar-group--animate': props.animate,
        'd-avatar-group--expand-on-hover': expands.value,
        'd-avatar-group--avatar-hovered': expands.value && hover.avatarHovered.value,
      },
      attrs.class,
    ],
  };
  if (expands.value) Object.assign(own, hover.listeners(attrs));
  if (!props.animate) return own;
  const tag = structure.value === 'list' ? 'ul' : 'div';
  return { ...own, tag, ...AVATAR_GROUP_ENTER_LEAVE_CLASSES, ...leaveHooks };
}

function onOverflowClick (event) {
  emit('overflow-click', hiddenItems.value, event);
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
    warnings.warnAboutExpandOnHover();
    if (counts.value.total === 0) return;
    warnings.warnAboutNames(entries.value, structure.value);
    warnings.warnAboutTargetSize(counts.value);
  });
  onMounted(checkRenderedItems);
  onUpdated(checkRenderedItems);
}
</script>
