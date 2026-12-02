---
title: Avatar Stack
description: Overlapping avatars for showing who is in a group.
status: new
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-avatar-stack--default
keywords: ["avatar group", "facepile", "face pile", "participants", "overflow count", "d-avatar-stack", "DtAvatarStack", "dt-avatar-stack"]
combinator: DtAvatarStack
---

## Usage

Use `DtAvatarStack` to show some of the people in a group, such as the participants of a call, as overlapping [DtAvatar](/components/avatar.md) children. When there are more people than `max`, a "+N" tile counts the rest.

- Pass each person as a `DtAvatar` child with a unique `key`. Other elements are dropped.
- Children show in the order you give them; the stack doesn't sort them.
- Set `label` to say who the people are, such as "Participants". The stack uses it to name the group for screen readers.
- The stack sets `size` on every child, and hides their presence, group count and overlay.

```vue demo
<dt-avatar-stack label="Participants">
  <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" image-src="/assets/images/person.png" image-alt="Daniel Parker" />
  <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
  <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  <dt-avatar key="u4" seed="u4" full-name="Priya Raman" />
  <dt-avatar key="u5" seed="u5" full-name="Lena Fischer" />
</dt-avatar-stack>
```

## Variants and Examples

### Counting

`max` (3 by default) is the number of avatars shown; the tile is extra. A "+1" tile takes the same room as the avatar it would hide, so when exactly one person is left over, their avatar shows instead. That means up to `max + 1` avatars can show.

When you only have some of the people, pass the real number as `total`. The tile counts everyone who isn't shown.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-stack label="Participants">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
    <dt-avatar key="u4" seed="u4" full-name="Priya Raman" />
  </dt-avatar-stack>
  <dt-avatar-stack label="Participants" :total="137">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</dt-stack>
```

From 1,000 the tile uses a compact form, rounded down so it never shows more people than there are: 1,253 hidden people show as "+1.2K". At sizes 100 and 150 there's no room for a number, so the tile shows "+" only.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-stack label="Attendees" :total="1256">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
  <dt-avatar-stack label="Attendees" size="150" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</dt-stack>
```

### Sizes

The stack takes DtAvatar's sizes from 100 to 600, and applies its size to every child and to the tile.

```vue demo
<dt-stack gap="300">
  <dt-avatar-stack v-for="size in sizes" :key="size" :size="size" label="Participants" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</dt-stack>
<!-- @code -->
<dt-avatar-stack size="{size}" label="Participants" :total="12">
  <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
  <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
  <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
</dt-avatar-stack>
```

### Spacing

Avatars overlap by 25% of their size. Set `spacing="compact"` to overlap them by 37.5%.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-stack label="Participants" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
  <dt-avatar-stack label="Participants" spacing="compact" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</dt-stack>
```

### Stacking

By default the first avatar is in front (`stacking="first-in-front"`). Set `stacking="last-in-front"` to put each later avatar in front of the one before it. The "+N" tile is always last.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-avatar-stack label="Participants" size="400" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" image-src="/assets/images/person.png" image-alt="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
  <dt-avatar-stack label="Participants" size="400" stacking="last-in-front" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" image-src="/assets/images/person.png" image-alt="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</dt-stack>
```

The space between avatars is transparent, so the stack works on any background. For a dark stack on a light page, wrap it in an element with `data-dt-mode="dark"`.

```vue demo
<!-- @wrapper -->
<div data-dt-mode="dark" class="d-bgc-primary d-p-300 d-bar-400">
  <dt-avatar-stack label="Participants" :total="12">
    <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
    <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
    <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  </dt-avatar-stack>
</div>
```

### "+N" button

Set `overflow-interactive` to make the tile a button that emits `overflow-click`, for example to open a list of everyone. To anchor a [DtPopover](/components/popover.md) to it, pass the popover's anchor `attrs` to `overflow-button-attrs`, so the button reports whether the popover is open.

```vue demo
<dt-popover :open="isPopoverOpen" placement="bottom-start" @update:open="isPopoverOpen = $event">
  <template #anchor="{ attrs }">
    <dt-avatar-stack
      label="Participants"
      :total="5"
      overflow-interactive
      :overflow-button-attrs="attrs"
      @overflow-click="isPopoverOpen = !isPopoverOpen"
    >
      <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
      <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
      <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
    </dt-avatar-stack>
  </template>
  <template #content>
    <dt-stack as="ul" gap="200" class="d-p-300">
      <li>Daniel Parker</li>
      <li>Grace Okafor</li>
      <li>Marcus Chen</li>
      <li>Priya Raman</li>
      <li>Lena Fischer</li>
    </dt-stack>
  </template>
</dt-popover>
<!-- @code -->
<script setup>
import { ref } from 'vue';

const isPopoverOpen = ref(false);
</script>

<template>
  <dt-popover :open="isPopoverOpen" placement="bottom-start" @update:open="isPopoverOpen = $event">
    <template #anchor="{ attrs }">
      <dt-avatar-stack
        label="Participants"
        :total="5"
        overflow-interactive
        :overflow-button-attrs="attrs"
        @overflow-click="isPopoverOpen = !isPopoverOpen"
      >
        <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" />
        <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
        <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
      </dt-avatar-stack>
    </template>
    <template #content>
      <dt-stack as="ul" gap="200" class="d-p-300">
        <li>Daniel Parker</li>
        <li>Grace Okafor</li>
        <li>Marcus Chen</li>
        <li>Priya Raman</li>
        <li>Lena Fischer</li>
      </dt-stack>
    </template>
  </dt-popover>
</template>
```

### Interactive avatars

Children can be interactive, for example to open each person's profile. The stack then becomes a list with one item per avatar.

```vue demo
<dt-avatar-stack label="Participants" size="400" :total="12">
  <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" interactive />
  <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" interactive />
  <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" interactive />
</dt-avatar-stack>
```

### Expand on hover

Set `expand-on-hover` to spread the avatars apart while the pointer is over the stack, and while focus is inside it. A stack with nothing focusable in it spreads on hover only. The stack gets wider while spread, so leave room for it next to other content.

```vue demo
<dt-avatar-stack label="Participants" size="400" :total="12" expand-on-hover>
  <dt-avatar key="u1" seed="u1" full-name="Daniel Parker" image-src="/assets/images/person.png" image-alt="Daniel Parker" />
  <dt-avatar key="u2" seed="u2" full-name="Grace Okafor" />
  <dt-avatar key="u3" seed="u3" full-name="Marcus Chen" />
  <dt-avatar key="u4" seed="u4" full-name="Priya Raman" />
</dt-avatar-stack>
```

### Motion

Set `animate` to fade and scale avatars in as people join and out as they leave, and to slide the others into place. The first render and changes to the count aren't animated. With reduced motion, avatars only fade.

```vue demo
<dt-stack gap="400">
  <dt-stack direction="row" gap="200">
    <dt-button size="300" :disabled="joined.length === people.length" @click="join">Join</dt-button>
    <dt-button size="300" importance="outlined" :disabled="!joined.length" @click="leave">Leave</dt-button>
  </dt-stack>
  <dt-avatar-stack label="Participants" size="400" :max="4" animate>
    <dt-avatar v-for="person in joined" :key="person.id" :seed="person.id" :full-name="person.name" />
  </dt-avatar-stack>
</dt-stack>
<!-- @code -->
<dt-avatar-stack label="Participants" size="400" :max="4" animate>
  <dt-avatar v-for="person in participants" :key="person.id" :seed="person.id" :full-name="person.name" />
</dt-avatar-stack>
```

## Accessibility

DtAvatar is silent by design, since an avatar next to a visible name only repeats it. A stack usually has no names next to it, so `DtAvatarStack` names its people itself.

Screen readers hear the `label`, the names of the avatars shown, then how many more people there are, such as "Participants: Daniel Parker, Grace Okafor, Marcus Chen, and 134 more". The stack never reads out everyone in a long list.

Each avatar is named by the first of these it has: its own `aria-label`, `full-name`, a non-empty `image-alt`, then `icon-aria-label`. An avatar with none of these isn't named. It's counted with the people who aren't shown, so the number screen readers hear can be higher than the visible "+N". In development, the stack warns about unnamed avatars and a missing `label`.

How the stack is built depends on what can be focused in it:

- **Nothing focusable:** the stack is a single image named by the whole sentence.
- **Only the "+N" button:** screen readers hear the label and names, then the button, named after the people it stands for, such as "134 more". From 1,000 the name uses the same compact form as the tile, such as "1.2K more", so it matches what's on screen.
- **Interactive avatars:** the stack is a list named by `label`, with one item per avatar. The stack names each interactive avatar itself, with the name it resolved above. Focusable avatars stay in their visual order.

The stack isn't a live region: changes to who is shown aren't announced.

Overlap covers part of each avatar, so interactive avatars and the "+N" button need a size of 300 or larger with default spacing, or 400 or larger with compact spacing. The stack warns in development when it's smaller.

The list punctuation (such as "and" or "y") follows the locale of `DialtoneLocalization`. If your app changes locale only through `@dialpad/i18n`, a stack can keep the previous locale's punctuation until it next renders.

<script setup>
import { ref } from 'vue';

const sizes = ['100', '150', '200', '250', '300', '400', '500', '600'];
const isPopoverOpen = ref(false);

const people = [
  { id: 'u1', name: 'Daniel Parker' },
  { id: 'u2', name: 'Grace Okafor' },
  { id: 'u3', name: 'Marcus Chen' },
  { id: 'u4', name: 'Priya Raman' },
  { id: 'u5', name: 'Lena Fischer' },
  { id: 'u6', name: 'Sam Patel' },
  { id: 'u7', name: 'Yuki Tanaka' },
];
const joined = ref(people.slice(0, 3));

function join () {
  const next = people.find(person => !joined.value.includes(person));
  if (next) joined.value.splice(1, 0, next);
}

function leave () {
  joined.value.splice(Math.floor(joined.value.length / 2), 1);
}
</script>

## Vue API

<component-vue-api component-name="avatarStack" />
