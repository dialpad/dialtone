---
title: Avatar Group
description: Overlapping avatars for showing who is in a group.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-avatar-group--default
keywords: ["facepile", "face pile", "participants", "overflow count", "d-avatar-group"]
combinator: DtAvatarGroup
---

## Usage

Use `DtAvatarGroup` to show some of the people in a call, a team or a channel, as overlapping [DtAvatar](/components/avatar.md)s. Pass the people as `items`; the group renders an avatar for each. When there are more people than `max`, a "+N" tile counts the rest.

- Items show in the order you give them; the group doesn't sort them.
- Set `label` to say who the people are, such as "Participants". The group uses it to name itself for screen readers.
- The group sets the size of every avatar. It never shows presence, a group count or an overlay.

```vue demo
<dt-avatar-group
  :items="[
    { id: 'u1', name: 'Daniel Parker', seed: 'u1', imageSrc: '/assets/images/person.png' },
    { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
    { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    { id: 'u4', name: 'Priya Raman', seed: 'u4' },
    { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
  ]"
  label="Participants"
/>
<!-- @code -->
<script setup>
import { DtAvatarGroup } from '@dialpad/dialtone/vue';

const participants = [
  { id: 'u1', name: 'Daniel Parker', seed: 'u1', imageSrc: '/assets/images/person.png' },
  { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
  { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
  { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
];
</script>

<template>
  <dt-avatar-group :items="participants" label="Participants" />
</template>
```

### Items

By default, each item is rendered as a `DtAvatar` from these fields:

- `id`: a unique key for the person. Without one, the group keys items by their position.
- `name`: the person's name. Screen readers hear it, and the avatar shows its initials.
- `imageSrc` (optional): a photo. The group names the person itself, so the image's `alt` is always empty.
- `seed` (optional): passed to `DtAvatar`'s `seed`, so the same person always gets the same color.

If your items have another shape, tell the group how to read them with `item-key` and `item-name`. `item-key` returns a unique key for an item, and gets the item and its index. `item-name` returns the name screen readers hear. The group uses no other field as a name.

```vue code-only
<script setup>
import { DtAvatarGroup } from '@dialpad/dialtone/vue';

const contacts = [
  { userId: 'c1', displayName: 'Daniel Parker' },
  { userId: 'c2', displayName: 'Grace Okafor' },
  { userId: 'c3', displayName: 'Marcus Chen' },
];
</script>

<template>
  <dt-avatar-group
    :items="contacts"
    :item-key="contact => contact.userId"
    :item-name="contact => contact.displayName"
    label="Members"
  />
</template>
```

In development, the group warns about two items with the same key, and about items without a name.

## Variants and Examples

### Counting

`max` (3 by default) is the number of avatars shown; the tile is extra. A "+1" tile takes the same room as the avatar it would hide, so when exactly one person is left over, their avatar shows instead. The tile shows "+1" only when that person isn't in `items` (for example when `total` counts people who aren't loaded), since there's no avatar to show. That means up to `max + 1` avatars can show. Items past the ones shown aren't rendered at all.

When `items` has only some of the people, pass the real number as `total`. The tile counts everyone who isn't shown.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
      { id: 'u4', name: 'Priya Raman', seed: 'u4' },
    ]"
    label="Participants"
  />
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    ]"
    label="Participants"
    :total="137"
  />
</dt-stack>
```

From 1,000 the tile uses a compact form, rounded down so it never shows more people than there are: 1,253 hidden people show as "+1.2K". The tile widens when the count is wider than the room a regular avatar leaves for its initials, so a count is never cut off. A two-digit count already does at most sizes. The digits are tabular, so counts with the same number of digits are the same width: the tile doesn't change width between "+10" and "+18" (about 43px at size 300 and 52px at size 400). The tile is in front of the last avatar, so nothing covers it. The count reads left to right in right-to-left pages too, as "+9" and not "9+".

With `:max="0"`, or with no `items` and only a `total`, no avatar is shown and the tile stands for everyone, so it shows the total without "+", such as "12" or "1.2K". The one exception is a lone person: when `items` has exactly one person and the total is 1, that person's avatar shows instead of a "1" tile, as with any lone "+1". There is then no tile and no overflow button.

<!-- @example {"key":"compact-count"} -->
```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    ]"
    label="Attendees"
    :total="1256"
  />
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    ]"
    label="Attendees"
    size="150"
    :total="12"
  />
</dt-stack>
```

### Sizes

The group takes DtAvatar's sizes from 100 to 600, and applies its size to every avatar and to the tile.

```vue demo
<!-- @wrapper -->
<dt-stack gap="300">
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="100" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="150" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="200" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="250" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="300" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="400" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="500" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" size="600" label="Participants" :total="12" />
</dt-stack>
```

### Overlap

Avatars overlap by 25% of their size. Set `overlap="compact"` to overlap them by 37.5%, or `overlap="none"` to put them side by side, with a 4px gap between them at every size, like separate avatars in a row. The "+N" tile follows the last avatar with the same gap.

When avatars overlap, each one covers the inline end (aka right) of the one before it, and the "+N" tile covers the last avatar's. `compact` covers more. So initials and icons on a covered avatar are cut off. Photos, or `overlap="none"`, avoid that.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" label="Participants" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" label="Participants" overlap="compact" :total="12" />
  <dt-avatar-group :items="[{ id: 'u1', name: 'Daniel Parker', seed: 'u1' }, { id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }]" label="Participants" overlap="none" :total="12" />
</dt-stack>
```

With `default` and `compact`, the last avatar is in front, and the "+N" tile is in front of it. Hovering an avatar raises it in front of its neighbors, whole, with a gap cut out of the avatars on both sides of it (the "+N" tile included), whether or not the group is `interactive`. The tile is already in front, so hovering it changes nothing. A group that spreads with `expand-on-hover` raises nothing on hover: it spreads instead (see [Expand on hover](#expand-on-hover)). An `interactive` group doesn't spread, even with `expand-on-hover`, so its avatars are raised on hover as usual. With `none` nothing is covered, so nothing is cut out and a hovered or focused avatar isn't raised. `expand-on-hover` has no effect with `none`, since the avatars don't overlap, so there is nothing to spread.

### On a dark background

The space between avatars is transparent, so the group works on any background. For a dark group on a light page, wrap it in an element with the [`v-dt-mode:dark` directive](/components/mode-island.md), such as a `DtBox` with a primary surface.

```vue demo
<dt-box v-dt-mode:dark surface="primary" padding="300" border-radius="400">
  <dt-avatar-group :items="[{ id: 'u2', name: 'Grace Okafor', seed: 'u2' }, { id: 'u3', name: 'Marcus Chen', seed: 'u3' }, { id: 'u4', name: 'Priya Raman', seed: 'u4' }]" label="Participants" :total="12" />
</dt-box>
```

### "+N" button

Set `overflow-interactive` to make the tile a button that emits `overflow-click`, for example to open a list of everyone. Like other Dialtone buttons, it has a hover fill and a pressed fill, which shift the tile's gray a step darker. A tile that isn't a button has none. The event's first argument is the items that aren't shown, and its second is the click event, so the data comes first as with `avatar-click`. When `total` is larger than `items`, they're only some of the hidden people, so load the rest yourself.

The "+N" button looks like the tile: only its hover fill shows that it can be pressed, and touch has no hover. Pair it with a tooltip (see [Tooltips](#tooltips)) or a visible "Show all" next to the group.

To open a [DtPopover](/components/popover.md) from the button, put the group in the popover's anchor and pass the anchor's `attrs` to `overflow-button-attrs`, so the button reports whether the popover is open. The popover positions against the whole group, not the button. The list is a snapshot taken on click, so when the items can change while it's open, the recipe closes it on change. Before it closes, focus that is inside the popover moves back to the "+N" button, and stays there while someone is still hidden. If the change leaves nobody hidden, the button goes and the group takes focus, whether focus was on the button or inside the popover, so keyboard users stay in place (see [Accessibility](#accessibility)). If it leaves nobody in the group at all, the group has nothing to take focus: it stays on the page, empty and with no role or name, and doesn't move focus. Its leaving avatars are inert, so focus inside them falls to the page. So the recipe moves focus, in the same watcher, to a label next to the group that stays on the page (here "Participants", with `tabindex="-1"` and a template ref). It does this for focus anywhere in the group or inside the popover: on the "+N" button, whether or not it was clicked, or on the group itself, which has focus when an earlier change left nobody hidden. It checks the group's element, from a template ref on the group, rather than the button remembered from the last click. The example below can't change who is in the group, so it leaves the label out; the code includes it.

```vue demo
<dt-popover :open="isPopoverOpen" placement="bottom-start" @update:open="isPopoverOpen = $event">
  <template #anchor="{ attrs }">
    <dt-avatar-group
      :items="participants"
      label="Participants"
      overflow-interactive
      :overflow-button-attrs="attrs"
      @overflow-click="showHiddenPeople"
    />
  </template>
  <template #content>
    <dt-stack as="ul" gap="100">
      <li v-for="person in hiddenPeople" :key="person.id">{{ person.name }}</li>
    </dt-stack>
  </template>
</dt-popover>
<!-- @code -->
<script setup>
import { ref, watch } from 'vue';
import { DtAvatarGroup, DtPopover, DtStack } from '@dialpad/dialtone/vue';

const participants = ref([
  { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
  { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
  { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
  { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
  { id: 'u6', name: 'Sam Patel', seed: 'u6' },
]);

const isPopoverOpen = ref(false);
const hiddenPeople = ref([]);
// The label next to the group: it stays on the page when the group has nobody left.
const participantsLabel = ref(null);
// The group, the popover's anchor: its element holds the "+N" button and can take focus itself.
const participantsGroup = ref(null);
// The "+N" button, from the click event, to hand focus back to.
let overflowButton = null;

function showHiddenPeople (hiddenItems, event) {
  overflowButton = event.currentTarget;
  hiddenPeople.value = hiddenItems;
  isPopoverOpen.value = !isPopoverOpen.value;
}

// The list is a snapshot from the click: close and clear it when the items change.
// This runs before the group updates, so when focus is inside the popover it moves to the
// "+N" button first. If the change leaves nobody hidden, the button goes and the group takes focus.
// If it leaves nobody in the group, the group is left empty and its leaving avatars become inert,
// so focus would fall to the page. Focus anywhere in the group
// (on the "+N" button, clicked or not, or on the group itself) or in the popover goes to the label.
watch(participants, (current) => {
  const popoverId = overflowButton?.getAttribute('aria-controls');
  const popover = popoverId && document.getElementById(popoverId);
  const inPopover = Boolean(popover?.contains(document.activeElement));
  const inGroup = Boolean(participantsGroup.value?.$el?.contains(document.activeElement));
  if (current.length === 0 && (inPopover || inGroup)) participantsLabel.value?.focus();
  else if (inPopover) overflowButton.focus();
  isPopoverOpen.value = false;
  hiddenPeople.value = [];
}, { deep: true });
</script>

<template>
  <p ref="participantsLabel" tabindex="-1">Participants</p>
  <dt-popover :open="isPopoverOpen" placement="bottom-start" @update:open="isPopoverOpen = $event">
    <template #anchor="{ attrs }">
      <dt-avatar-group
        ref="participantsGroup"
        :items="participants"
        label="Participants"
        overflow-interactive
        :overflow-button-attrs="attrs"
        @overflow-click="showHiddenPeople"
      />
    </template>
    <template #content>
      <dt-stack as="ul" gap="100">
        <li v-for="person in hiddenPeople" :key="person.id">{{ person.name }}</li>
      </dt-stack>
    </template>
  </dt-popover>
</template>
```

The `#overflow` slot replaces the tile's visible "+N". It gets `hiddenItems`, `hiddenCount`, `total` and `text`, which is what the tile shows by default: "+9", "+1.2K", or "12" when no avatar is shown. Screen readers don't hear it: the group says the count itself.

### Interactive avatars

Set `interactive` to make every avatar a button, for example to open each person's profile. Each button is named by `item-name` and emits `avatar-click` with the item, its index and the click event. The group then becomes a list with one item per avatar. Either every avatar is a button or none is. `interactive` can't be combined with `expand-on-hover`: the avatars are buttons, so they stay together and `expand-on-hover` is ignored. In development, the group warns once. Focusing an avatar raises it in front of its neighbors, the same way hovering does (see [Overlap](#overlap)): whole, with a gap cut out of the avatars on both sides of it (the "+N" tile included), so the one you're about to click is the one you see. With `overlap="none"` nothing is covered, so nothing is raised.

```vue demo
<dt-stack gap="300">
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    ]"
    label="Participants"
    size="400"
    :total="12"
    interactive
    @avatar-click="person => lastOpened = person.name"
  />
  <dt-text>Last opened: {{ lastOpened || 'nobody yet' }}</dt-text>
</dt-stack>
<!-- @code -->
<script setup>
import { DtAvatarGroup } from '@dialpad/dialtone/vue';

const participants = [
  { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
  { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
  { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
];

function openProfile (person) {
  // Open the person's profile here.
  console.log(person.name);
}
</script>

<template>
  <dt-avatar-group
    :items="participants"
    label="Participants"
    size="400"
    :total="12"
    interactive
    @avatar-click="(person, index, event) => openProfile(person)"
  />
</template>
```

### Custom avatars

To render avatars yourself, for example to show a device as an icon or to use your app's own avatar component, use the `#avatar` slot. It gets the `item`, its `index` and `avatarProps`.

The slot must render one `DtAvatar` with `avatarProps` bound to it, or a wrapper component that forwards `avatarProps` to its `DtAvatar`, and nothing else focusable. `avatarProps` carries the size and the classes that overlap and cut out each avatar and, when the group is `interactive`, the button's name and click handler. Only the `DtAvatar` that `avatarProps` is bound to takes clicks and hover; other content in the slot takes no pointer. The slot is for device icons, agent glyphs and app wrappers. Don't put badges or other controls in it. A tooltip is fine when it comes from `v-dt-tooltip` on the `DtAvatar` itself, which adds no element (see [Tooltips](#tooltips)). In development, the group warns when an avatar didn't get `avatarProps`, and when an avatar has anything focusable in it besides its own button: in a group that isn't `interactive`, anything at all; in one that is, a second button, a link or an element with a `tabindex`.

```vue demo
<dt-avatar-group
  :items="[
    { id: 'u2', name: 'Grace Okafor' },
    { id: 'room-1', name: 'Conference room phone', device: true },
    { id: 'u3', name: 'Marcus Chen' },
  ]"
  label="On the call"
  size="400"
>
  <template #avatar="{ item, avatarProps }">
    <dt-avatar v-if="item.device" v-bind="avatarProps">
      <template #icon>
        <dt-icon-deskphone />
      </template>
    </dt-avatar>
    <dt-avatar v-else v-bind="avatarProps" :full-name="item.name" :seed="item.id" />
  </template>
</dt-avatar-group>
<!-- @code -->
<script setup>
import { DtAvatar, DtAvatarGroup } from '@dialpad/dialtone/vue';
import { DtIconDeskphone } from '@dialpad/dialtone-icons/vue';
</script>

<template>
  <dt-avatar-group
    :items="[
      { id: 'u2', name: 'Grace Okafor' },
      { id: 'room-1', name: 'Conference room phone', device: true },
      { id: 'u3', name: 'Marcus Chen' },
    ]"
    label="On the call"
    size="400"
  >
    <template #avatar="{ item, avatarProps }">
      <dt-avatar v-if="item.device" v-bind="avatarProps">
        <template #icon>
          <dt-icon-deskphone />
        </template>
      </dt-avatar>
      <dt-avatar v-else v-bind="avatarProps" :full-name="item.name" :seed="item.id" />
    </template>
  </dt-avatar-group>
</template>
```

The group names each person by `item-name` whatever the slot renders, so the device above is still named "Conference room phone".

A wrapper component forwards `avatarProps` by binding its attributes to the `DtAvatar` inside it:

```vue code-only
<!-- ContactAvatar.vue -->
<script setup>
import { DtAvatar } from '@dialpad/dialtone/vue';

defineOptions({ inheritAttrs: false });
defineProps({ contact: { type: Object, required: true } });
</script>

<template>
  <dt-avatar
    v-bind="$attrs"
    :full-name="contact.displayName"
    :image-src="contact.photoUrl"
    image-alt=""
    :seed="contact.userId"
    :deactivated="contact.isDeactivated"
  />
</template>
```

Then render it from the group's `#avatar` slot, passing `avatarProps` along with `v-bind`:

```vue code-only
<!-- ContactGroup.vue -->
<script setup>
import { DtAvatarGroup } from '@dialpad/dialtone/vue';
import ContactAvatar from './ContactAvatar.vue';

const contacts = [
  { userId: 'c1', displayName: 'Daniel Parker', photoUrl: '/assets/images/person.png', isDeactivated: false },
  { userId: 'c2', displayName: 'Grace Okafor', isDeactivated: false },
  { userId: 'c3', displayName: 'Marcus Chen', isDeactivated: true },
];
</script>

<template>
  <dt-avatar-group
    :items="contacts"
    :item-key="contact => contact.userId"
    :item-name="contact => contact.displayName"
    label="Members"
  >
    <template #avatar="{ item, avatarProps }">
      <contact-avatar :contact="item" v-bind="avatarProps" />
    </template>
  </dt-avatar-group>
</template>
```

### Tooltips

To show a name when the pointer is over an avatar, put `v-dt-tooltip` on the `DtAvatar` in the `#avatar` slot. The directive anchors the tooltip to the avatar itself, so the slot still renders one `DtAvatar` with `avatarProps`. For the "+N" tile, put it on the content of the `#overflow` slot, show the tile's `text` in it, and list the hidden people from `hiddenItems` and `hiddenCount`: up to three names, then the rest as "and X others". `Intl.ListFormat` joins them, so the commas and the "and" follow the locale. `hiddenCount` also counts people who aren't in `items`, so they're part of X.

Register the directive once with `app.use(DtTooltipDirective)`, as the [DtTooltip](/components/tooltip.md) page shows. The words "other" and "others" are English: translate them to follow your app's locale.

The tile centers whatever you put in `#overflow` and gives it the tile's height to fill, so a tooltip on it opens above the tile, the same distance away as on an avatar. The element needs `d-h100p` to fill that height, as the example's `DtStack` has, and `align="center"` to keep its text centered in it. Without `d-h100p` the element is only as tall as its text, and the tooltip sits lower than an avatar's. The tile's own padding (about 9px on each side at size 400) isn't part of that content, so hovering it doesn't open the tooltip.

```vue demo
<dt-avatar-group
  :items="[
    { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
    { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
    { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    { id: 'u4', name: 'Priya Raman', seed: 'u4' },
    { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
    { id: 'u6', name: 'Sam Patel', seed: 'u6' },
    { id: 'u7', name: 'Yuki Tanaka', seed: 'u7' },
  ]"
  label="Participants"
  size="400"
  :max="3"
  :total="12"
>
  <template #avatar="{ item, avatarProps }">
    <dt-avatar
      v-bind="avatarProps"
      v-dt-tooltip="item.name"
      :full-name="item.name"
      :seed="item.seed"
    />
  </template>
  <template #overflow="{ hiddenItems, hiddenCount, text }">
    <dt-stack
      v-dt-tooltip="hiddenTooltip(hiddenItems, hiddenCount)"
      as="span"
      direction="row"
      align="center"
      justify="center"
      dir="ltr"
      class="d-h100p"
    >
      {{ text }}
    </dt-stack>
  </template>
</dt-avatar-group>
<!-- @code -->
<script setup>
import { DtAvatar, DtAvatarGroup, DtStack } from '@dialpad/dialtone/vue';

// Up to three hidden names, then "and X others" for the rest.
function hiddenTooltip (hiddenItems, hiddenCount) {
  const names = hiddenItems.slice(0, 3).map(person => person.name);
  const others = hiddenCount - names.length;
  if (others > 0) names.push(`${others} ${others === 1 ? 'other' : 'others'}`);
  return new Intl.ListFormat(undefined, { type: 'conjunction' }).format(names);
}
</script>

<template>
  <dt-avatar-group
    :items="[
      { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
      { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
      { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
      { id: 'u4', name: 'Priya Raman', seed: 'u4' },
      { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
      { id: 'u6', name: 'Sam Patel', seed: 'u6' },
      { id: 'u7', name: 'Yuki Tanaka', seed: 'u7' },
    ]"
    label="Participants"
    size="400"
    :max="3"
    :total="12"
  >
    <template #avatar="{ item, avatarProps }">
      <dt-avatar
        v-bind="avatarProps"
        v-dt-tooltip="item.name"
        :full-name="item.name"
        :seed="item.seed"
      />
    </template>
    <template #overflow="{ hiddenItems, hiddenCount, text }">
      <dt-stack
        v-dt-tooltip="hiddenTooltip(hiddenItems, hiddenCount)"
        as="span"
        direction="row"
        align="center"
        justify="center"
        dir="ltr"
        class="d-h100p"
      >
        {{ text }}
      </dt-stack>
    </template>
  </dt-avatar-group>
</template>
```

The group tells screen readers the names of the people it shows and how many more there are, and not the names of the hidden ones. So the hidden names in the "+N" tooltip reach mouse users only. When people who use a keyboard or a screen reader need them, make the tile a button with `overflow-interactive` and list the people when it's clicked (see the ["+N" button](#n-button) recipe). Use these tooltips on a group that isn't `interactive` and has no `overflow-interactive`: they show on hover only, and keyboard users can't reach the avatars. Don't use them with `interactive` or `overflow-interactive`. The directive adds `aria-describedby` to each avatar's button while its tooltip is open, and the tooltip repeats the name that button already has, so a screen reader hears "Jane Doe" twice. The "+N" tooltip is anchored to content inside its button, which gets no focus event, so it never opens from the keyboard.

### Expand on hover

Set `expand-on-hover` to spread the avatars apart when the pointer is over a person's avatar, and while keyboard focus is inside the group. Once spread, the group stays spread while the pointer is anywhere over it, the "+N" tile and the gaps between avatars included, and collapses when the pointer leaves. A pointer that enters the group on the "+N" tile doesn't spread it, so the tile stays under the pointer and clickable: it moves farther than its own width when the group spreads. Clicking the "+N" button focuses it, but that doesn't keep the group spread once the pointer leaves. A group with nothing focusable in it spreads on hover only.

The first avatar stays where it is and the others move toward the inline end (aka right), so the spread group can overflow its box there. The spread doesn't change the layout: the group keeps its size and nothing around it moves, so leave room for the avatars next to other content. With reduced motion, the group spreads at once. Hovering raises nothing in a group that spreads: the avatars move apart instead, and the gaps cut out of them close as they do. With `interactive` the group doesn't spread, so its avatars are raised on hover as usual (see [Overlap](#overlap)).

```vue demo
<dt-avatar-group
  :items="[
    { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
    { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
    { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  ]"
  label="Participants"
  size="400"
  :total="12"
  expand-on-hover
/>
```

`expand-on-hover` doesn't work with `interactive`: when both are set, `interactive` wins, so the avatars are buttons that stay together and `expand-on-hover` is ignored. It is ignored with `overlap="none"` too, since the avatars don't overlap. In development, the group warns once in either case. It does work with `overflow-interactive`: the "+N" button stays clickable while the avatars are spread, so a group can spread and still open a list of everyone. The button keeps its hover and pressed fills, and focusing it raises it, so its focus ring shows whole.

<!-- @example {"key":"with-overflow-button"} -->
```vue demo
<dt-avatar-group
  :items="[
    { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
    { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
    { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
    { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  ]"
  label="Participants"
  size="400"
  :total="12"
  expand-on-hover
  overflow-interactive
/>
```

### Motion

The group animates by default: avatars fade and scale in as people join, and the others slide into place. An avatar that leaves doesn't move or change size: it fades out where it was, at the same pace as the others slide into place. The group follows each person by `item-key`. The first render and changes to the count aren't animated. A leaving avatar is inert while it fades, so it can't be focused or clicked. The animation also eases the gaps cut out around the avatar under the pointer (or in focus, with `interactive`) as they open and close, in a group that raises it (one that spreads with `expand-on-hover` doesn't); which avatar is in front still changes at once. With reduced motion and the theme loaded, its motion tokens are 0ms, so joins, leaves and moves are instant. Without the theme's tokens, joins and leaves keep a short fade (200ms), nothing moves or scales, and the gaps change at once. The group stays on the page when nobody is left to show, empty and with no role or name, so the last person to leave and the first to join animate too. Set `:animate="false"` to turn the animation off: the group then renders nothing when nobody is left to show.

```vue demo
<dt-stack gap="400">
  <dt-stack direction="row" gap="200">
    <dt-button size="300" :disabled="joined.length === participants.length" @click="join">Join</dt-button>
    <dt-button size="300" importance="outlined" :disabled="!joined.length" @click="leave">Leave</dt-button>
  </dt-stack>
  <dt-avatar-group :items="joined" label="Participants" size="400" :max="4" />
</dt-stack>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtAvatarGroup, DtButton, DtStack } from '@dialpad/dialtone/vue';

const participants = [
  { id: 'u1', name: 'Daniel Parker', seed: 'u1' },
  { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
  { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
  { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
  { id: 'u6', name: 'Sam Patel', seed: 'u6' },
  { id: 'u7', name: 'Yuki Tanaka', seed: 'u7' },
];

const joined = ref(participants.slice(0, 3));

function join () {
  const next = participants.find(person => !joined.value.includes(person));
  if (next) joined.value.splice(1, 0, next);
}

function leave () {
  joined.value.splice(Math.floor(joined.value.length / 2), 1);
}
</script>

<template>
  <dt-stack gap="400">
    <dt-stack direction="row" gap="200">
      <dt-button size="300" :disabled="joined.length === participants.length" @click="join">Join</dt-button>
      <dt-button size="300" importance="outlined" :disabled="!joined.length" @click="leave">Leave</dt-button>
    </dt-stack>
    <dt-avatar-group :items="joined" label="Participants" size="400" :max="4" />
  </dt-stack>
</template>
```

## Accessibility

DtAvatar is silent by design, since an avatar next to a visible name only repeats it. A group usually has no names next to it, so `DtAvatarGroup` names its people itself.

Screen readers hear the `label`, the names of the avatars shown, then how many more people there are, such as "Participants: Daniel Parker, Grace Okafor, Marcus Chen, and 134 more". The group never reads out everyone in a long list.

Names come from `item-name` only. What happens to a shown item without a name depends on how the group is built (below). With nothing focusable, it is counted with the people who aren't shown, so the number screen readers hear can be higher than the visible "+N". With the "+N" button of `overflow-interactive`, it is left out of what screen readers hear: the sentence leaves it out, and the button counts only the people who aren't shown. If no avatar shown has a name, the sentence says how many people are shown instead, such as "Participants: 3 people". With `interactive`, it is a button with no name. In each case, the group warns about unnamed items in development, and about a missing `label`.

How the group is built depends on what can be focused in it:

- **Nothing focusable:** the group is a single image named by the whole sentence.
- **Only the "+N" button:** the button is named after the people it stands for, such as "134 more". From 1,000 the name uses the same compact form as the tile, such as "1.2K more", so it matches what's on screen. With no avatars shown, the button is named "12 people" instead, and "1.2K people" from 1,000. The label and names are a sentence in the group, screen-reader-only text that is read in order and also describes the button (`aria-describedby`). So a screen reader gives them with the button even when you tab straight to it or pick it from a list of buttons: "134 more, button, Participants: Daniel Parker, Grace Okafor, and Marcus Chen". In browse mode, some screen readers say the sentence twice, as text and as the description. An `aria-describedby` in `overflow-button-attrs` is kept, and the sentence is added after it. With no label and no names, there is no sentence and nothing to add.
- **`interactive`:** the group is a list named by `label`, with one item per avatar. Each avatar is a button named by `item-name`; give every item a name, since a button needs one. The tile is the last item, read as "134 more" (or "12 people" with no avatars shown), or the "+N" button. Focusable avatars stay in their visual order.

The group isn't a live region: changes to who is shown aren't announced.

When a button in the group goes while it has focus, focus would fall to the page and keyboard users would lose their place. The group keeps it instead. When an avatar button goes, because that person leaves, because someone joining earlier pushes them past `max`, or because `interactive` is turned off, focus moves to the avatar button now in its place, or else the last avatar button before it, or else the "+N" button. When the "+N" button goes, because the count drops until nobody is hidden or because `overflow-interactive` is turned off, or when there is no button left to take focus, the group takes focus itself, so a screen reader reads the updated group: the single image with its new sentence, or the list with its `label`. Focus that is outside the group is never moved. The group gets `tabindex="-1"` only for this: it is added when focus moves to the group, and removed as soon as focus leaves it, so a group at rest has no `tabindex` and isn't a tab stop. A `tabindex` you put on the group yourself is left as it is.

Overlap covers part of each avatar button, so `interactive` needs a size of 300 or larger with the default overlap, or 400 or larger with `overlap="compact"`. With `overlap="none"` the whole avatar is the target, so it needs a size of 200 or larger (24px, the smallest size at or above the 24px target size). The "+N" button of `overflow-interactive` alone is last, in front and never covered, so it needs a size of 200 or larger with any overlap. The group warns in development when it's smaller.

In forced-colors mode, each avatar and the "+N" tile get an edge, so the group keeps its shapes.

The list punctuation (such as "and" or "y") follows the locale of `DialtoneLocalization`. If your app changes locale only through `@dialpad/i18n`, a group can keep the previous locale's punctuation until it next renders.

<script setup>
import { ref } from 'vue';
import { DtIconDeskphone } from '@dialpad/dialtone-icons/vue';

const participants = [
  { id: 'u1', name: 'Daniel Parker', seed: 'u1', imageSrc: '/assets/images/person.png' },
  { id: 'u2', name: 'Grace Okafor', seed: 'u2' },
  { id: 'u3', name: 'Marcus Chen', seed: 'u3' },
  { id: 'u4', name: 'Priya Raman', seed: 'u4' },
  { id: 'u5', name: 'Lena Fischer', seed: 'u5' },
  { id: 'u6', name: 'Sam Patel', seed: 'u6' },
  { id: 'u7', name: 'Yuki Tanaka', seed: 'u7' },
];

// Up to three hidden names, then "and X others" for the rest.
function hiddenTooltip (hiddenItems, hiddenCount) {
  const names = hiddenItems.slice(0, 3).map(person => person.name);
  const others = hiddenCount - names.length;
  if (others > 0) names.push(`${others} ${others === 1 ? 'other' : 'others'}`);
  return new Intl.ListFormat(undefined, { type: 'conjunction' }).format(names);
}

const isPopoverOpen = ref(false);
const hiddenPeople = ref([]);

function showHiddenPeople (hiddenItems) {
  hiddenPeople.value = hiddenItems;
  isPopoverOpen.value = !isPopoverOpen.value;
}

const lastOpened = ref('');

const joined = ref(participants.slice(0, 3));

function join () {
  const next = participants.find(person => !joined.value.includes(person));
  if (next) joined.value.splice(1, 0, next);
}

function leave () {
  joined.value.splice(Math.floor(joined.value.length / 2), 1);
}
</script>

## Vue API

<component-vue-api component-name="avatarGroup" />
