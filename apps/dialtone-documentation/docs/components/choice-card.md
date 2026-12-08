---
title: Choice Card
description: Form field for choosing one or more options that each need explaining.
keywords: ["choice card", "radio card", "checkbox card", "option card", "selectable card", "selection card", "tile", "selectable tile", "radio tile", "checkbox tile", "visual picker", "rich radio", "plan picker", "card select", "multiple choice", "d-choice-card", "DtChoiceCard", "dt-choice-card", "DtChoiceCardGroup"]
status: new
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-choice-card--default
combinator: DtChoiceCardGroup
---

## Usage

Choice cards ask one question with options that each need a sentence, a status, a price or an image to choose between. Each option is a bordered card, and the whole card selects it. Use `DtChoiceCardGroup` with a `DtChoiceCard` for each option. Single mode renders native radios; `multiple` renders native checkboxes.

A choice card group is a form field, not a selectable [DtCard](card.md): it has a legend, a `name`, validation messages, and takes part in form submission and reset.

<dialtone-usage>
<template #do>

- Use for 2 to 6 options in single mode, or up to 8 in multiple mode, when each option needs explaining.
- Use when the choice shapes what comes next, like a plan, a setup path or where something is sent.
- Give each question its own `name`.
- Keep `details` to one to three fields for the chosen option.

</template>
<template #dont>

- Don't use for short, self-explanatory options. Use [DtRadioGroup](radio-group.md) or [DtCheckboxGroup](checkbox-group.md).
- Don't use to switch a view or filter results right away. Use [DtSegmentedControl](segmented-control.md) or [DtFilterPill](filter-pill.md).
- Don't use for many options. Use [DtSelectMenu](select-menu.md) or [DtCombobox](combobox.md).
- Don't ask several choice-card questions on one step. Ask the main one with choice cards and the rest with radio groups.
- Don't put links, buttons or fields in the title, description, `labelEnd`, `blockEnd`, `start` or `blockStart`. Use `end` or `details`.

</template>
</dialtone-usage>

### Choosing a selection control

| The question you're asking | Use |
| --- | --- |
| Pick one of 2 to 6 options that each need explaining, and the choice shapes what comes next | [DtChoiceCardGroup](choice-card.md) (choice cards) |
| Pick any of 2 to 8 options that each need explaining | [DtChoiceCardGroup](choice-card.md) with `multiple` |
| Pick one of 2 to 5 short labels that switch a view right away | [DtSegmentedControl](segmented-control.md) |
| Pick one of a few short, self-explanatory options in a dense form | [DtRadioGroup](radio-group.md) |
| Pick one of a few options, each with a one-line hint, in a dense form | [DtRadioGroup](radio-group.md) with DtRadio `description` |
| Pick any of a few short options in a dense form | [DtCheckboxGroup](checkbox-group.md) |
| Pick from many options, or keep them out of the way until asked | [DtSelectMenu](select-menu.md), [DtCombobox](combobox.md) or [DtComboboxMultiSelect](combobox-multi-select.md) |
| Turn one thing on or off | [DtToggle](toggle.md) or [DtCheckbox](checkbox.md) |
| Narrow a list of results | [DtFilterPill](filter-pill.md) or [DtChip](chip.md) |

## Variants

### Single

The default. One card can be chosen, and `v-model` holds its `value`, or `null` when nothing is chosen.

```vue demo
<dt-choice-card-group v-model="plan" legend="Choose a plan">
  <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
</dt-choice-card-group>
```

### Multiple

`multiple` renders checkboxes, and `v-model` holds an array of the chosen values, in card order. `multiple` is fixed for the life of the group, because it changes the shape of `v-model`.

```vue demo
<dt-choice-card-group v-model="channels" multiple legend="Notify me by">
  <dt-choice-card value="email" label="Email" description="A summary in your inbox." />
  <dt-choice-card value="sms" label="Text message" description="Short alerts on your phone." />
  <dt-choice-card value="push" label="Push notification" description="On the desktop and mobile apps." />
</dt-choice-card-group>
```

### Slots

Beside the title (the default slot or `label`) and `description`, a card has:

- `start`: an icon, avatar or logo on the inline-start side (aka left), centered on the title's first line.
- `labelEnd`: short status after the title, like a badge. Announced as part of the description, not the name.
- `blockEnd`: a short line under the description, like a price.
- `end`: a value or an action on the inline-end side (aka right); two or more items sit in a row, 16px apart, with no wrapper needed. Each element or run of text is an item, so keep one value in one element, such as `<dt-text>$8/mo</dt-text>`. On a narrow card it wraps under the text and keeps the inline-end edge; for a line under the description, use `blockEnd`. Content with no link, button or field, such as a price, is announced with the option's description. If `end` holds an action, none of it is announced with the description, so put a price that sits beside a button in `labelEnd` or `blockEnd`. It's the only place, with `details`, where links and buttons go.
- `blockStart`: full-width content above the title row, like a template thumbnail.
- `details`: shown only while the card is selected. See [Details](#details).

Text in `labelEnd` and `end` sits on the title's first baseline, whatever its size; set it a step smaller than the title, as with `variant="label-sm"` below.

```vue demo
<dt-choice-card-group v-model="tier" legend="Choose a plan">
  <dt-choice-card value="starter" label="Starter" description="For one person getting started.">
    <template #start><dt-icon-user size="300" /></template>
    <template #blockEnd>One seat</template>
    <template #end><dt-text variant="label-sm" strength="bold">$8</dt-text></template>
  </dt-choice-card>
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting.">
    <template #start><dt-icon-users size="300" /></template>
    <template #labelEnd><dt-badge text="Recommended" /></template>
    <template #blockEnd>Up to 20 seats</template>
    <template #end><dt-text variant="label-sm" strength="bold">$12</dt-text></template>
  </dt-choice-card>
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs.">
    <template #start><dt-icon-users size="300" /></template>
    <template #blockEnd>Unlimited seats</template>
    <template #end><dt-text variant="label-sm" strength="bold">$20</dt-text></template>
  </dt-choice-card>
</dt-choice-card-group>
```

### Control position

The radio or checkbox sits on the title's first line, at the inline start by default. `control-position="end"` puts it at the very inline end, after any `end` content, so every card's control lines up in one column. The input stays first in the DOM, so the Tab order doesn't change.

```vue demo
<dt-choice-card-group v-model="plan" control-position="end" layout="horizontal" legend="Choose a plan">
  <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
</dt-choice-card-group>
```

### Custom control indicator

The `controlIndicator` slot replaces the look of the radio or checkbox with your own, typically an icon. The native input stays in place as the real control, visually hidden but focusable and named by the title. The slot gets `checked`, `disabled`, `blocked` (at `max-selected`) and `multiple`. Show checked and unchecked differently, not by color alone, and don't put anything focusable in it.

```vue demo
<dt-choice-card-group v-model="theme" control-position="end" legend="Theme">
  <dt-choice-card value="light" label="Light" description="Dark text on a light background.">
    <template #controlIndicator="{ checked }">
      <dt-icon-check-circle size="300" :class="{ 'd-d-none': !checked }" />
      <dt-icon-circle size="300" :class="{ 'd-d-none': checked }" />
    </template>
  </dt-choice-card>
  <dt-choice-card value="dark" label="Dark" description="Light text on a dark background.">
    <template #controlIndicator="{ checked }">
      <dt-icon-check-circle size="300" :class="{ 'd-d-none': !checked }" />
      <dt-icon-circle size="300" :class="{ 'd-d-none': checked }" />
    </template>
  </dt-choice-card>
  <dt-choice-card value="system" label="System" description="Follows your device setting.">
    <template #controlIndicator="{ checked }">
      <dt-icon-check-circle size="300" :class="{ 'd-d-none': !checked }" />
      <dt-icon-circle size="300" :class="{ 'd-d-none': checked }" />
    </template>
  </dt-choice-card>
</dt-choice-card-group>
```

### Layout

`layout` is `vertical` (the default), `horizontal` or `grid`.

- `horizontal` puts every card in one row with equal widths and heights, and stacks them in one column when a card would be narrower than `item-min-inline-size`. Keep it to 4 cards or fewer.
- `grid` fills up to `columns` columns and drops columns as the container narrows.
- When any card has `start` content, cards also get room for it, so titles keep the same width.

```vue demo
<dt-choice-card-group v-model="layoutTemplate" layout="grid" :columns="3" legend="Start from a template">
  <dt-choice-card value="blank" label="Blank" description="Start with an empty page.">
    <template #blockStart><dt-icon-file size="500" /></template>
  </dt-choice-card>
  <dt-choice-card value="columns" label="Two columns" description="A sidebar and a main area.">
    <template #blockStart><dt-icon-layout size="500" /></template>
  </dt-choice-card>
  <dt-choice-card value="dashboard" label="Dashboard" description="A grid of summary cards.">
    <template #blockStart><dt-icon-layout-grid size="500" /></template>
  </dt-choice-card>
</dt-choice-card-group>
```

### Joined

`gap="0"` joins the cards into one block: neighboring borders become one line, and only the block's outer corners stay rounded, however the cards wrap. Other `gap` values set the space between cards.

```vue demo
<dt-choice-card-group v-model="plan" gap="0" legend="Choose a plan">
  <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
</dt-choice-card-group>
```

To change a card's radius or padding, put a utility class on the card, like `d-bar-0` or `d-p-300`. The group's `gap` and `item-min-inline-size` props set the space between cards and the narrowest card. There's no way to change a card's border color: a different border reads as a different state.

### Details

The `details` slot renders only while its card is selected, for follow-up fields about that option. It grows and shrinks like [DtCollapsible](collapsible.md), and in a horizontal row the row keeps its height when the selection moves sideways, so nothing below it moves. Tab goes from the selected card into its details. A closing region can't be submitted or focused.

```vue demo
<dt-choice-card-group v-model="destination" legend="Where should replies go?">
  <dt-choice-card value="inbox" label="Shared inbox" description="Everyone on the team sees replies." />
  <dt-choice-card value="address" label="Another address" description="Forward replies outside the team.">
    <template #details>
      <dt-input label="Email address" type="email" size="200" />
    </template>
  </dt-choice-card>
  <dt-choice-card value="sender" label="The sender only" description="Replies go back to whoever wrote in." />
</dt-choice-card-group>
```

Selecting with the arrow keys opens and closes details on the way, so keep them short. A whole sub-form belongs on the next step.

Details clip their content only while they open or close, so fields' focus rings show in full. Make content wrap to the card's width: a long unbroken string, such as a URL or a token, can overflow the card. Put it in a field, or let it break with `d-wb-break-all`.

Selecting a card doesn't move focus: Tab goes into its details next, after any action in `end`. Don't move focus from your app when the selection changes; arrowing through the options would jump into their fields, and screen-reader users would lose their place.

### Disabled

`disabled` on a card disables it; say why in its description. An `end` action stays usable, so a card can offer a way to make itself available. `disabled` on the group renders a disabled `fieldset`: every card, and every field and button in `end` and `details`, is disabled. A link stays active, so leave it out while the group is disabled, for example `v-if="!saving"` with the same flag you pass to `disabled`. The slot's `disabled` binding is true for a disabled card too, so don't use it to hide a card's own "make available" link.

```vue demo
<dt-choice-card-group v-model="queueChannels" multiple legend="Which channels should this queue answer?">
  <dt-choice-card value="calls" label="Calls" description="Incoming phone calls." />
  <dt-choice-card value="email" label="Email" description="Connect an inbox first." disabled>
    <template #end="{ labelId }">
      <dt-text variant="label-sm"><dt-link href="#connect-an-inbox" :aria-describedby="labelId">Connect</dt-link></dt-text>
    </template>
  </dt-choice-card>
  <dt-choice-card value="chat" label="Chat" description="Messages from your website." />
</dt-choice-card-group>
```

### Validation

`required` makes the question required: native `required` in single mode, and "at least one" in multiple mode. `messages` shows the group's validation messages, as on other form fields, and a critical message puts every card in its invalid state.

```vue demo
<dt-choice-card-group
  v-model="requiredPlan"
  required
  legend="Choose a plan"
  :messages="[{ message: 'Choose a plan', type: 'critical' }]"
>
  <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
</dt-choice-card-group>
```

### Maximum selections

In multiple mode, `max-selected` caps how many cards can be chosen. At the cap, the other cards look disabled and can't be selected but stay focusable, deselecting always works, and the group description states the cap.

```vue demo
<dt-choice-card-group v-model="topics" multiple :max-selected="2" legend="Pick topics for your digest">
  <dt-choice-card value="releases" label="Releases" description="New versions and what changed." />
  <dt-choice-card value="incidents" label="Incidents" description="Outages and their follow-ups." />
  <dt-choice-card value="design" label="Design reviews" description="Critiques and decisions." />
</dt-choice-card-group>
```

### Confirming a change

`before-change` lets you check a change first. Here, moving to Starter is refused at once and asks in a modal; the selection changes only when the person confirms. Moving between the other plans goes through.

```vue demo
<dt-choice-card-group
  v-model="confirmedPlan"
  legend="Change your plan"
  @before-change="(event) => {
    if (event.detail.value !== 'starter') return;
    event.preventDefault();
    downgradeOpen = true;
  }"
>
  <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
  <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
</dt-choice-card-group>
<dt-modal
  :open="downgradeOpen"
  header-text="Downgrade to Starter?"
  copy="Starter has no shared inboxes or reporting."
  @update:open="downgradeOpen = $event"
>
  <template #footer>
    <dt-button kind="muted" importance="clear" @click="downgradeOpen = false">Cancel</dt-button>
    <dt-button importance="primary" @click="confirmedPlan = 'starter'; downgradeOpen = false">Downgrade</dt-button>
  </template>
</dt-modal>
```

## Content

- Order options by how likely people are to pick them, then from simplest to most complex. Not alphabetically: the order doesn't survive translation.
- Preselect only a safe, reversible option. Never preselect anything about payment, privacy or security.
- Write titles in sentence case, short and parallel across cards, with no trailing punctuation. Descriptions are sentences.
- Say in the card why it's disabled. Not only in a tooltip, which disabled controls don't show reliably.
- Add "None" or "Other" when the options don't cover every case.
- Put a link that helps compare options, like "Compare plans", in the group description or below the group, not in a card.

## Forms

- **With or without `v-model`.** Without `v-model` the group keeps its own selection, starting from `model-value` if you pass one, and submits it with its form; `required` and reset work the same. With `v-model`, the parent's value wins whenever it changes.
- **Refusing a change.** To check a person's change first, such as confirming before a downgrade, listen for `before-change`. It fires before the selection changes, with the new value in `event.detail.value` (in multiple mode, the whole new array). Call `event.preventDefault()` and the selection stays as it was, with no `update:modelValue`. The listener runs synchronously: to confirm in a dialog, refuse the change, then set `v-model` once the person confirms, as in [Confirming a change](#confirming-a-change). In single mode the arrow keys select as they move, so each step fires `before-change`; confirm only the changes that need it, such as a downgrade, or confirm when the step is submitted. A form reset and a change to `v-model` don't fire it.
- **Attributes.** As on DtRadio, attributes and listeners on a DtChoiceCard, like `id`, `data-qa`, `autofocus` or `@focus`, go to its input; `class` and `style` go to the card. An `aria-describedby` is added after the card's own descriptions. The group owns the input's `name`, `type` and state, so those are ignored. A `@change` on a card is the input's native event: it runs before `before-change`, even for a change that's refused. For the selection, listen to `update:modelValue` on the group.
- **Names.** Give each question its own `name`; one is generated when you don't. Two groups sharing a name in one form become one native radio group, and the browser clears one behind its `v-model`.
- **Submission.** Multiple mode submits one entry per chosen card, so read it with `FormData.getAll(name)`.
- **`v-model` and `FormData`.** A disabled card isn't submitted. A chosen card that becomes disabled stays in `v-model` but leaves the form data. For a JavaScript submit, `v-model` is the truth; for a native form post, the form data is.
- **Values with no card.** In multiple mode, a chosen value whose card isn't rendered (behind `v-if`, say) stays in `v-model`, after the rendered cards' values. It isn't submitted, and it still counts toward `max-selected` and `required`. In single mode, a value with no card also stays in `v-model`, but no card shows as selected, nothing is submitted, and it doesn't meet `required`; in development the console names the value.
- **Reset.** A form reset restores the value the group had when it mounted. A value the parent passes in before anyone changes the selection, like data that loads after mount, becomes the reset value. Once someone changes the selection, the reset value holds until the next reset.
- **Disabled group.** The group renders `<fieldset disabled>`, so nothing in it is submitted. Keep the legend to text: a control in the legend stays enabled.

In development, the console warns about combinations that don't work, like a single-choice group with one card, duplicate values, two groups sharing a name, links outside `end` and `details`, or a `v-model` that doesn't match `multiple`.

## Accessibility

- The group is a `fieldset` named by its `legend`. With `:show-label="false"` the legend is hidden visually and stays the group's name; use it only when a heading or tab already asks the question.
- Each card's title is the accessible name. The description, `labelEnd`, `blockEnd` and `end` are announced as the description, in that order, followed by the group's messages. `end` joins only when it holds no link, button, field or other focusable element; an action there is its own Tab stop, read on its own. The card checks each time it renders, which covers `end` content your template changes; a component inside `end` that switches between a value and an action by its own state isn't re-checked.
- **Single mode keyboard:** Tab enters at the chosen card (or the first), the arrow keys move and select, following the DOM order (in RTL, Right Arrow moves to the visually right card, as browsers do for native radios), and Tab leaves.
- **Multiple mode keyboard:** every checkbox is a Tab stop, and Space toggles it.
- Keyboard focus recolors the card's border with DtInput's focus color and adds an inset ring, 3px in all, drawn inside the card. It differs from the 2px selected border by thickness as well as color.
- An action in `end` is an extra Tab stop between options, so it must say which option it acts on. Use the `labelId` slot prop, as in `:aria-describedby="labelId"`, so a screen reader hears "Connect, Email" rather than "Connect" on every card. In development, the console warns when an `end` action doesn't name its option.
- The whole card is the click target, above 44 by 44px.
- The card's focus ring and the custom control indicator rely on the CSS `:has()` selector. Without it, the control keeps its own focus ring and a custom indicator is hidden in favor of the native control.
- In forced colors mode, the selected card has a thicker `Highlight` border and focus is a `Highlight` outline drawn inside the card with a gap, so a focused selected card shows both.
- Revealed `details` content follows its card in the reading and Tab order. Some screen readers don't announce content revealed between radios when it appears, and may count the options differently while it's shown; keep details short.

## Vue API

<component-vue-api component-name="choiceCardGroup" />

<component-vue-api component-name="choiceCard" />

<script setup>
import { ref } from 'vue';
import {
  DtIconCheckCircle,
  DtIconCircle,
  DtIconFile,
  DtIconLayout,
  DtIconLayoutGrid,
  DtIconUser,
  DtIconUsers,
} from '@dialpad/dialtone-icons/vue';

const plan = ref('team');
const channels = ref(['email']);
const tier = ref('team');
const theme = ref('light');
const layoutTemplate = ref('blank');
const destination = ref('address');
const queueChannels = ref(['calls']);
const requiredPlan = ref(null);
const topics = ref(['releases']);
const confirmedPlan = ref('team');
const downgradeOpen = ref(false);
</script>
