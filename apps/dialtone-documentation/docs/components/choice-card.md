---
title: Choice card
description: Form field for choosing one or more options that each need explaining.
keywords: ["choice card", "radio card", "checkbox card", "option card", "selectable card", "selection card", "tile", "selectable tile", "radio tile", "checkbox tile", "visual picker", "rich radio", "plan picker", "card select", "multiple choice", "d-choice-card", "DtChoiceCard", "dt-choice-card", "DtChoiceCardGroup"]
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-choice-card--default
combinator: DtChoiceCardGroup
---

## Usage

Choice cards ask one question whose options may need a container treatment with strong visual affordance, and could provide additional content in a variety of slots. Each option presents as a bordered card, with a wide actionable surface area. Multiple or single selection are available.

In principle, this provides an alternate to [DtRadioGroup](radio-group.md) and [DtCheckboxGroup](checkbox-group.md): those are the default for plain options. Use choice cards when options need more room than that, usually for the main question on a step, like a plan or a setup path.

<dialtone-usage>
<template #do>

- Use for 2 to 6 options, or up to 8 with `multiple`.
- Give each card a short label and complementary sentence.
- Actions within a choice card go in the `end` slot, with follow-up fields in the `details` slot.
- Keep `details` to one to three fields.

</template>
<template #dont>

- Don't use for options beyond 8. Consider [DtSelectMenu](select-menu.md) or [DtCombobox](combobox.md).
- Don't use for options a label explains on its own. Use a radio or checkbox group.
- Don't ask several choice-card questions on one step. Ask the rest with radio groups.
- Avoid links, buttons or fields in any other slot.
- Avoid building out a whole sub-form in `details`. It belongs on the next step.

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

### Content

- Ask the question in the legend: "Choose a plan", not "Plans".
- Write titles in sentence case, short and parallel, with no trailing punctuation. The description adds what the title doesn't.
- Order options by how likely people are to pick them, not alphabetically: that order doesn't survive translation.
- Preselect only a safe, reversible option, or nothing. Never preselect anything about payment, privacy or security.
- Say in the card why it's disabled, not only with a tooltip.

## Variants

### Single

The default. `v-model` holds the chosen card's `value`, or `null`.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="plan" legend="Choose a plan">
    <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
    <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
    <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
  </dt-choice-card-group>
</dt-box>
```

### Multiple

`multiple` renders checkboxes, and `v-model` holds an array of the chosen values. When someone changes the selection, the array follows card order; a value the parent sets keeps its own order. `multiple` is fixed for the life of the group.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="channels" multiple legend="Notify me by">
    <dt-choice-card value="email" label="Email" description="A summary in your inbox." />
    <dt-choice-card value="sms" label="Text message" description="Short alerts on your phone." />
    <dt-choice-card value="push" label="Push notification" description="On the desktop and mobile apps." />
  </dt-choice-card-group>
</dt-box>
```

### Disabled

A disabled card says why in its description. An action in `end` stays usable, like a link to set the option up.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="queueChannels" multiple legend="Which channels should this queue answer?">
    <dt-choice-card value="calls" label="Calls" description="Incoming phone calls." />
    <dt-choice-card value="email" label="Email" description="Connect an inbox first." disabled>
      <template #end="{ labelId }">
        <dt-text variant="label-sm"><dt-link href="#connect-an-inbox" :aria-describedby="labelId">Connect</dt-link></dt-text>
      </template>
    </dt-choice-card>
    <dt-choice-card value="chat" label="Chat" description="Messages from your website." />
  </dt-choice-card-group>
</dt-box>
```

`disabled` on the group renders a disabled `fieldset`, which disables every card and every field and button inside. Links stay active, so leave them out while the group is disabled, and keep the legend to text.

## Slots

```vue demo
<dt-box inline-size="100p" :data-slot-highlight="highlightedSlot">
  <dt-stack gap="400">
    <dt-box overflow="auto" @mouseover="previewSlot" @mouseleave="endSlotPreview" @focusin="previewSlot" @focusout="endSlotPreview">
      <dt-segmented-control class="d-fw-wrap" v-model="pickedSlot" :size="100" activation-mode="manual" aria-label="Highlight a slot">
        <dt-segmented-control-item value="blockStart">blockStart</dt-segmented-control-item>
        <dt-segmented-control-item value="controlIndicator">controlIndicator</dt-segmented-control-item>
        <dt-segmented-control-item value="start">start</dt-segmented-control-item>
        <dt-segmented-control-item value="label">label (default)</dt-segmented-control-item>
        <dt-segmented-control-item value="labelEnd">labelEnd</dt-segmented-control-item>
        <dt-segmented-control-item value="description">description</dt-segmented-control-item>
        <dt-segmented-control-item value="blockEnd">blockEnd</dt-segmented-control-item>
        <dt-segmented-control-item value="end">end</dt-segmented-control-item>
        <dt-segmented-control-item value="details">details</dt-segmented-control-item>
      </dt-segmented-control>
    </dt-box>
    <dt-choice-card-group v-model="tier" legend="Choose a plan" layout="grid" :columns="2">
      <dt-choice-card value="starter" label="Starter" description="For one person getting started.">
        <template #blockStart>
          <dt-box padding="200">
            <dt-icon-rocket class="d-fc-muted" size="500" />
          </dt-box>
        </template>
        <template #start><dt-icon-user size="300" /></template>
        <template #blockEnd>One seat</template>
        <template #end><dt-text variant="label-sm" strength="medium">$8</dt-text></template>
        <template #details>
          <dt-input label="Workspace name" size="200" />
        </template>
      </dt-choice-card>
      <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting.">
        <template #blockStart>
          <dt-box padding="200">
            <dt-icon-briefcase class="d-fc-muted" size="500" />
          </dt-box>
        </template>
        <template #start><dt-icon-users size="300" /></template>
        <template #labelEnd><dt-badge text="Recommended" /></template>
        <template #blockEnd>Up to 20 seats</template>
        <template #end><dt-text variant="label-sm" strength="medium">$12</dt-text></template>
        <template #details>
          <dt-input label="Number of seats" type="number" step-buttons min="1" max="20" size="200" />
        </template>
      </dt-choice-card>
    </dt-choice-card-group>
  </dt-stack>
</dt-box>
<!-- @code -->
<dt-choice-card-group v-model="tier" legend="Choose a plan" layout="grid" :columns="2">
  <dt-choice-card value="starter" label="Starter" description="For one person getting started.">
    <template #blockStart>
      <dt-box padding="200">
        <dt-icon-rocket class="d-fc-muted" size="500" />
      </dt-box>
    </template>
    <template #start><dt-icon-user size="300" /></template>
    <template #blockEnd>One seat</template>
    <template #end><dt-text variant="label-sm" strength="medium">$8</dt-text></template>
    <template #details>
      <dt-input label="Workspace name" size="200" />
    </template>
  </dt-choice-card>
  <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting.">
    <template #blockStart>
      <dt-box padding="200">
        <dt-icon-briefcase class="d-fc-muted" size="500" />
      </dt-box>
    </template>
    <template #start><dt-icon-users size="300" /></template>
    <template #labelEnd><dt-badge text="Recommended" /></template>
    <template #blockEnd>Up to 20 seats</template>
    <template #end><dt-text variant="label-sm" strength="medium">$12</dt-text></template>
    <template #details>
      <dt-input label="Number of seats" type="number" step-buttons min="1" max="20" size="200" />
    </template>
  </dt-choice-card>
</dt-choice-card-group>
```

| Slot | For | Screen readers |
| --- | --- | --- |
| default (or the `label` prop) | The title, in text only | The radio or checkbox's accessible name |
| `description` (slot or prop) | Why you'd pick this option | Read in the description, first |
| `labelEnd` | A short status after the title, like a badge | Read in the description |
| `blockEnd` | A short line under the description | Read in the description |
| `end` | A value, like a price, or an action, like a link | Read in the description when it holds nothing focusable |
| `start` | An icon, avatar or logo beside the title | Skipped, unless it has alt text |
| `blockStart` | A full-width image above the title | Skipped, unless it has alt text |
| `details` | Follow-up fields while the card is selected | Read after the card. See [Details](#details) |
| `controlIndicator` | Your own look for the radio or checkbox | Skipped: the native input stays the control |

`controlIndicator` has its own demo below, and `blockStart` and `details` have fuller ones.

- Only `end` and `details` take links, buttons or fields. The rest of the card is its label, where a control would select the card.
- Items in `end` sit in a row, 16px apart; keep one value in one element. On a narrow card they wrap under the text and keep the inline-end edge.
- When `end` holds an action, none of it is read in the description. Put a price that sits beside a button in `labelEnd` or `blockEnd`.
- Set text in `labelEnd` and `end` a step smaller than the title, like `variant="label-sm"`. It sits on the title's first baseline.

### Custom control indicator

`controlIndicator` replaces the look of the radio or checkbox, often with an icon. Its bindings are `checked`, `disabled`, `blocked` and `multiple`. Show checked and unchecked by shape, not color alone, and put nothing focusable in it.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="theme" control-position="end" legend="Theme">
    <dt-choice-card value="light" label="Light" description="Dark text on a light background.">
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
    <dt-choice-card value="dark" label="Dark" description="Light text on a dark background.">
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
    <dt-choice-card value="system" label="System" description="Follows your device setting.">
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
  </dt-choice-card-group>
</dt-box>
```

### Combining slots

Slots combine. Here `start` holds an icon in a tinted square box, and `controlIndicator` at the inline end (aka right) shows an empty circle, which becomes a filled check circle in the brand color (`d-fc-brand`) when the card is selected. The indicator changes shape as well as color, so it doesn't rely on color alone.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="agentTasks" multiple layout="grid" :columns="2" control-position="end" legend="What should the agent do?">
    <dt-choice-card value="questions" label="Answer questions" description="Answers customers' questions about your business using your website and other sources.">
      <template #start>
        <dt-box inline-size="75" block-size="75" padding="175" border-radius="300" surface="moderate-opaque">
          <dt-stack>
            <dt-icon-help-circle class="d-fc-secondary" size="400" />
          </dt-stack>
        </dt-box>
      </template>
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
    <dt-choice-card value="appointments" label="Book appointments" description="Checks availability and schedules appointments directly on your team's calendars.">
      <template #start>
        <dt-box inline-size="75" block-size="75" padding="175" border-radius="300" surface="moderate-opaque">
          <dt-stack>
            <dt-icon-calendar-plus class="d-fc-secondary" size="400" />
          </dt-stack>
        </dt-box>
      </template>
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
    <dt-choice-card value="details" label="Capture caller details" description="Captures who is calling, why, and key details from the conversation.">
      <template #start>
        <dt-box inline-size="75" block-size="75" padding="175" border-radius="300" surface="moderate-opaque">
          <dt-stack>
            <dt-icon-user-plus class="d-fc-secondary" size="400" />
          </dt-stack>
        </dt-box>
      </template>
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
    <dt-choice-card value="transfers" label="Transfer calls" description="Understands why customers are calling and connects them to the right person or team.">
      <template #start>
        <dt-box inline-size="75" block-size="75" padding="175" border-radius="300" surface="moderate-opaque">
          <dt-stack>
            <dt-icon-transfer class="d-fc-secondary" size="400" />
          </dt-stack>
        </dt-box>
      </template>
      <template #controlIndicator="{ checked }">
        <dt-icon-check-circle-filled v-if="checked" class="d-fc-brand" size="300" />
        <dt-icon-circle v-else class="d-fc-muted" size="300" />
      </template>
    </dt-choice-card>
  </dt-choice-card-group>
</dt-box>
```

## Layout

`layout` is `vertical` (the default), `horizontal` or `grid`. A horizontal row stacks when a card would get narrower than `item-min-inline-size`; keep it to 4 cards. A grid fills up to `columns` columns and drops columns as it narrows.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="layoutTemplate" layout="grid" :columns="3" legend="Start from a template">
    <dt-choice-card value="blank" label="Blank" description="Start with an empty page.">
      <template #blockStart>
        <dt-box padding="200">
          <dt-icon-file class="d-fc-muted" size="500" />
        </dt-box>
      </template>
    </dt-choice-card>
    <dt-choice-card value="columns" label="Two columns" description="A sidebar and a main area.">
      <template #blockStart>
        <dt-box padding="200">
          <dt-icon-layout class="d-fc-muted" size="500" />
        </dt-box>
      </template>
    </dt-choice-card>
    <dt-choice-card value="dashboard" label="Dashboard" description="A grid of summary cards.">
      <template #blockStart>
        <dt-box padding="200">
          <dt-icon-layout-grid class="d-fc-muted" size="500" />
        </dt-box>
      </template>
    </dt-choice-card>
  </dt-choice-card-group>
</dt-box>
```

### Control position

`control-position="end"` moves the radio or checkbox to the inline end, after any `end` content, so the controls line up in one column. The Tab order doesn't change.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="plan" control-position="end" layout="horizontal" legend="Choose a plan">
    <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
    <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
    <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
  </dt-choice-card-group>
</dt-box>
```

### Gap

`gap` sets the space between cards. It takes DtStack's spacing stops up to `200` (16px): `0`, `1`, `25`, `50`, `75`, `100`, `125`, `150`, `175` and `200`. The default is `100` (8px). Set it with this prop rather than a gap utility class: the horizontal layout uses it to work out when cards wrap.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="plan" gap="200" legend="Choose a plan">
    <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
    <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
    <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
  </dt-choice-card-group>
</dt-box>
```

`gap="0"` joins the cards into one block with shared borders and rounded outer corners. To change a card's radius or padding, use a utility class like `d-bar-0` or `d-p-300`. The border color can't change: a different border reads as a different state.

<!-- @example {"key":"joined"} -->

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="plan" gap="0" legend="Choose a plan">
    <dt-choice-card value="starter" label="Starter" description="For one person getting started." />
    <dt-choice-card value="team" label="Team" description="Shared inboxes and reporting." />
    <dt-choice-card value="business" label="Business" description="Single sign-on and audit logs." />
  </dt-choice-card-group>
</dt-box>
```

## Details

`details` shows only while its card is selected, for follow-up fields about that option. It opens like [DtCollapsible](collapsible.md), and a horizontal row holds its height while the details change, then eases to the new height, so content below doesn't jump.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="destination" legend="Where should replies go?">
    <dt-choice-card value="inbox" label="Shared inbox" description="Everyone on the team sees replies." />
    <dt-choice-card value="address" label="Another address" description="Forward replies outside the team.">
      <template #details>
        <dt-box max-inline-size="550">
          <dt-input label="Email address" type="email" size="200" />
        </dt-box>
      </template>
    </dt-choice-card>
    <dt-choice-card value="sender" label="The sender only" description="Replies go back to whoever wrote in." />
  </dt-choice-card-group>
</dt-box>
```

Selecting a card doesn't move focus: Tab goes into its details next, after any action in `end`. Don't move focus yourself, or arrowing through the options jumps into their fields. Closing details can't be focused or submitted. Make content wrap; break a long URL with `d-wb-break-all`.

### Nested choices

`details` can hold a whole follow-up step: a read-only summary of what the choice sets up, then the questions that only matter for it, here two radio groups. Their fields belong to the card's choice, so they leave the form when another card is selected.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="answerLine" gap="0" legend="Where it answers">
    <dt-choice-card value="main" label="Main line" description="The number most callers dial.">
      <template #labelEnd>
        <dt-badge text="Recommended" />
      </template>
      <template #details>
        <dt-stack gap="300">
          <dt-box max-inline-size="550">
            <dt-stack wrap direction="row" gap="200" align="center" justify="space-between">
              <dt-stack direction="row" gap="100" align="center">
                <dt-icon-building size="300" />
                <dt-text>Singapore main line</dt-text>
              </dt-stack>
              <dt-text class="d-ws-nowrap" tone="tertiary">+65 6555 0100</dt-text>
            </dt-stack>
          </dt-box>
          <dt-radio-group v-model="openHours" name="open-hours" legend="During open hours">
            <dt-radio label-size="200" value="every">Answer every call</dt-radio>
            <dt-radio label-size="200" value="fallback">Answer when no agent is available</dt-radio>
            <dt-radio label-size="200" value="voicemail">Keep voicemail (current setting)</dt-radio>
          </dt-radio-group>
          <dt-radio-group v-model="closedHours" name="closed-hours" legend="During closed hours">
            <dt-radio label-size="200" value="every">Answer every call</dt-radio>
            <dt-radio label-size="200" value="voicemail">Keep voicemail (current setting)</dt-radio>
          </dt-radio-group>
        </dt-stack>
      </template>
    </dt-choice-card>
    <dt-choice-card value="department" label="Another department or contact center" description="Pick from your numbers.">
      <template #details>
        <dt-stack gap="300">
          <dt-box max-inline-size="550">
            <dt-select-menu
              v-model="departmentLine"
              name="department-line"
              label="Department or contact center"
              :options="[
                { value: 'sales', label: 'Sales +65 6555 0142' },
                { value: 'support', label: 'Support contact center +65 6555 0199' },
                { value: 'billing', label: 'Billing +65 6555 0177' },
              ]"
            />
          </dt-box>
          <dt-radio-group v-model="departmentHours" name="department-hours" legend="When it answers">
            <dt-radio label-size="200" value="every">Answer every call</dt-radio>
            <dt-radio label-size="200" value="fallback">Answer when no agent is available</dt-radio>
          </dt-radio-group>
        </dt-stack>
      </template>
    </dt-choice-card>
    <dt-choice-card value="later" label="Skip for now" description="Create it without assigning a line." />
  </dt-choice-card-group>
</dt-box>
```

## Validation

`required` means one choice in single mode and at least one in multiple mode. `messages` shows the group's validation messages, and a critical one marks every card invalid. Word it as the action: "Choose a plan".

`required` and the message the browser shows for it belong to the group: set `required` on DtChoiceCardGroup, not on a card. In a required group the group owns the card inputs' custom validity, so show your own errors with `messages` and don't call `setCustomValidity` on a card's input. `messages` only shows an error: it doesn't stop the form submitting, so block the submit yourself while your own check fails.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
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
</dt-box>
```

### Maximum selections

`max-selected` caps a multiple group. At the cap, the other cards can't be selected but stay focusable, deselecting still works, and the group description adds "Choose up to 2."

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-choice-card-group v-model="topics" multiple :max-selected="2" legend="Pick topics for your digest">
    <dt-choice-card value="releases" label="Releases" description="New versions and what changed." />
    <dt-choice-card value="incidents" label="Incidents" description="Outages and their follow-ups." />
    <dt-choice-card value="design" label="Design reviews" description="Critiques and decisions." />
  </dt-choice-card-group>
</dt-box>
```

## Forms

- `v-model` is optional. Without it, the group keeps its own selection and submits it with its form. With it, the parent's value wins whenever it changes.
- Give each question its own `name`. Two groups that share one become one radio group.
- Multiple mode submits one entry per chosen card: read it with `FormData.getAll(name)`. Disabled cards aren't submitted, though a chosen card that becomes disabled stays in `v-model`; its open details fields leave the form with it and come back when it's enabled.
- A chosen value whose card isn't rendered stays in `v-model` but isn't submitted. Neither it nor a chosen card that's disabled answers `required`.
- A form reset restores the value from mount, or the parent's value if it arrives before anyone changes the selection. The group restores it just after the reset, on a timer, and emits `update:modelValue` then: read the restored value in that listener, not right after `reset()`. A card picked, or a different value the parent sets, after the reset starts wins over it; a parent that sets the value that's already selected doesn't, and the reset's value applies.
- As on DtRadio, attributes on a DtChoiceCard go to its input; `class` and `style` go to the card. The group sets the input's `name`, `type`, `required` and checked state: set `name` and `required` on the group, use `multiple` for checkboxes, and `v-model` or `modelValue` for the selection. Keep every card in the group's form; a card's own `form` attribute isn't supported. Listen for the selection on the group with `update:modelValue`, not with `@change` on a card.
- `update:modelValue` reports the selection. The new choice's details render on the next update, so a listener that reads or submits the whole form, follow-up fields included, should `await nextTick()` first.
- In development, the console warns about combinations that don't work, like duplicate values.

### Confirming a change

`before-change` fires before the selection changes, with the new value in `event.detail.value`. Call `event.preventDefault()` to keep the old one. The listener is synchronous, so refuse first, then set `v-model` once the person confirms. Here, moving to Starter asks first.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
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
</dt-box>
```

Arrow keys select as they move, so each step fires `before-change`: confirm only the changes that need it. A reset or a `v-model` change doesn't fire it.

## Accessibility

The cards are native radios or checkboxes in a `fieldset`, named by its `legend`. Hide the legend with `:show-label="false"` only when a heading already asks the question; it stays the group's name.

- **Name and description.** The title is the option's name. The description, `labelEnd`, `blockEnd` and `end` are read after it, in that order, then the group's messages. `end` is left out when it holds anything focusable. It's checked each time the card renders, but not when a component inside `end` switches between a value and an action on its own.
- **Keyboard.** In single mode, Tab enters at the chosen card or the first, the arrow keys move and select, and Tab leaves; in right-to-left pages, Right Arrow moves right, as with native radios. In multiple mode, every card is a Tab stop and Space toggles it.
- **Actions in `end`.** Each action is an extra Tab stop, so it must name its option. Bind `:aria-describedby="labelId"` so a screen reader hears "Connect, Email", not "Connect" on every card. The console warns when one doesn't.
- **Focus.** Keyboard focus recolors the border with DtInput's focus color and thickens it to 2px, inside the card. Selection only recolors the 1px border, so focus stands out by width as well as color, including on a selected card, whose filled control still shows it's selected.
- **Details.** Revealed fields follow their card in the reading and Tab order, grouped under its title. Some screen readers don't announce them, or miscount the options while they show.
- **Forced colors, motion and older browsers.** In forced colors, selection is a thicker `Highlight` border and focus a `Highlight` outline. With reduced motion, details open at once. Without CSS `:has()`, the native control shows with its own focus ring.

## Vue API

<component-vue-api component-name="choiceCardGroup" />

<component-vue-api component-name="choiceCard" />

<script setup>
import { computed, ref } from 'vue';
import {
  DtIconBriefcase,
  DtIconBuilding,
  DtIconCalendarPlus,
  DtIconCheckCircleFilled,
  DtIconCircle,
  DtIconFile,
  DtIconHelpCircle,
  DtIconLayout,
  DtIconLayoutGrid,
  DtIconRocket,
  DtIconTransfer,
  DtIconUser,
  DtIconUserPlus,
  DtIconUsers,
} from '@dialpad/dialtone-icons/vue';

const plan = ref('team');
const channels = ref(['email']);
const tier = ref('team');
const theme = ref('light');
const layoutTemplate = ref('blank');
const agentTasks = ref(['appointments', 'details']);
const destination = ref('address');
const answerLine = ref('main');
const openHours = ref('voicemail');
const closedHours = ref('voicemail');
const departmentLine = ref('sales');
const departmentHours = ref('fallback');
const queueChannels = ref(['calls']);
const requiredPlan = ref(null);
const topics = ref(['releases']);
const confirmedPlan = ref('team');
const downgradeOpen = ref(false);

// Slots demo: hovering or focusing a picker item previews its slot; choosing it pins it.
const pickedSlot = ref('none');
const hoveredSlot = ref(null);
const highlightedSlot = computed(() => hoveredSlot.value ?? pickedSlot.value);
const previewSlot = (event) => {
  const value = event.target.closest('[data-value]')?.dataset.value;
  if (value) hoveredSlot.value = value;
};
const endSlotPreview = () => {
  hoveredSlot.value = null;
};
</script>

<style scoped>
/* This demo leaves controlIndicator empty, so the default radio, which the slot replaces, shows where it renders. */
[data-slot-highlight="blockStart"] :deep([data-qa="dt-choice-card-block-start"]),
[data-slot-highlight="controlIndicator"] :deep([data-qa="dt-choice-card-input"]),
[data-slot-highlight="start"] :deep([data-qa="dt-choice-card-start"]),
[data-slot-highlight="label"] :deep([data-qa="dt-choice-card-label"]),
[data-slot-highlight="labelEnd"] :deep([data-qa="dt-choice-card-label-end"]),
[data-slot-highlight="description"] :deep([data-qa="dt-choice-card-description"]),
[data-slot-highlight="blockEnd"] :deep([data-qa="dt-choice-card-block-end"]),
[data-slot-highlight="end"] :deep([data-qa="dt-choice-card-end"]),
[data-slot-highlight="details"] :deep([data-qa="dt-choice-card-details"]) {
  outline: 2px solid var(--dt-color-border-focus);
}
</style>
