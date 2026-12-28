---
title: Checkbox group
description: Related checkbox options with shared labeling and validation.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-checkbox-group--default
keywords: ["checkboxes","multi select","form fields","d-checkbox-group","DtCheckboxGroup","dt-checkbox-group"]
combinator: DtCheckboxGroup
---

Checkbox Groups are typically paired with a legend which identifies the group. If no legend is provided then it is expected that an `aria-label` will be given in order to provide an invisible label to screen readers. Each Checkbox Group should contain one or more Checkboxes which users can make selections from.

## Usage

Use a checkbox group when people choose any of a few short options that answer one question, like which days a report runs, in a form. All the options stay visible, and the group's legend asks the question. For settings that each turn one thing on or off on their own, use separate [checkboxes](checkbox.md) or [toggles](toggle.md) instead.

When each option needs more than a one-line hint, such as a status, a price or an image, before someone can choose, use [choice cards](choice-card.md) (`DtChoiceCardGroup`) with `multiple`: the same choice, with room around each option.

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

### Default

```vue demo
<dt-checkbox-group
  name="fruits-checkbox-group"
  legend="Fruits"
  :model-value="[]"
>
  <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
  <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
  <dt-checkbox value="other"><span>Other</span></dt-checkbox>
</dt-checkbox-group>
```

### With selected values

```vue demo
<dt-checkbox-group
  name="my-group-name"
  legend="My Legend"
  :model-value="['option1']"
>
  <dt-checkbox
    value="option1"
    label="Option 1"
  />
  <dt-checkbox
    value="option2"
    label="Option 2"
  />
</dt-checkbox-group>
```

### Disabled

```vue demo
<dt-checkbox-group
  name="my-group-name"
  legend="My Legend"
  disabled
>
  <dt-checkbox
    value="option1"
    label="Option 1"
  />
  <dt-checkbox
    value="option2"
    label="Option 2"
  />
</dt-checkbox-group>
```

### Required

`required` means at least one checkbox must be checked. Native validation can't express "at least one" for checkboxes, so while nothing is checked the group sets custom validity on the first enabled checkbox ("Choose at least one option."). A form can't submit and the browser reports that message. It adds no visible marker: name the requirement in the legend or show an error with `messages`.

Set `required` on the group, not on a checkbox. In a required group the group owns the checkboxes' custom validity, so don't call `setCustomValidity` on them. A checked checkbox that is disabled doesn't count as an answer.

```vue demo
<dt-checkbox-group
  name="fruits-checkbox-group-required"
  legend="Pick at least one fruit"
  required
>
  <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
  <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
</dt-checkbox-group>
```

### With validation states

```vue demo
<dt-stack gap="200">
  <div>
    <dt-checkbox-group
      name="checkbox-group-with-positive-message"
      legend="Fruits"
      :messages='[{"message":"Positive validation message","type":"positive"}]'
    >
      <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
      <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
      <dt-checkbox value="other"><span>Other</span></dt-checkbox>
    </dt-checkbox-group>
  </div>
  <div>
    <dt-checkbox-group
      name="checkbox-group-with-warning-message"
      legend="Fruits"
      :messages='[{"message":"Warning validation message","type":"warning"}]'
    >
      <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
      <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
      <dt-checkbox value="other"><span>Other</span></dt-checkbox>
    </dt-checkbox-group>
  </div>
  <div>
    <dt-checkbox-group
      name="checkbox-group-with-critical-message"
      legend="Fruits"
      :messages='[{"message":"Critical validation message","type":"critical"}]'
    >
      <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
      <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
      <dt-checkbox value="other"><span>Other</span></dt-checkbox>
    </dt-checkbox-group>
  </div>
</dt-stack>
<!-- @code -->
<dt-checkbox-group
  name="fruits-checkbox-group"
  legend="Fruits"
  :messages="[{ message: `Positive validation message.`, type: `positive` }]"
>
  <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
  <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
  <dt-checkbox value="other"><span>Other</span></dt-checkbox>
</dt-checkbox-group>
<dt-checkbox-group
  name="fruits-checkbox-group"
  legend="Fruits"
  :messages="[{ message: `Warning validation message.`, type: `warning` }]"
>
  <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
  <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
  <dt-checkbox value="other"><span>Other</span></dt-checkbox>
</dt-checkbox-group>
<dt-checkbox-group
  name="fruits-checkbox-group"
  legend="Fruits"
  :messages="[{ message: `Critical validation message.`, type: `critical` }]"
>
  <dt-checkbox value="apple"><span>Apple</span></dt-checkbox>
  <dt-checkbox value="banana"><span>Banana</span></dt-checkbox>
  <dt-checkbox value="other"><span>Other</span></dt-checkbox>
</dt-checkbox-group>
```

### With validation messages hidden

```vue demo
<dt-checkbox-group
  name="my-group-name"
  legend="My Legend"
  :messages="[{ message: 'My Positive Message', type: `positive` }]"
  :show-messages="false"
>
  <dt-checkbox
    value="option1"
    label="Option 1"
  />
  <dt-checkbox
    value="option2"
    label="Option 2"
  />
</dt-checkbox-group>
```

## Vue API

<component-vue-api component-name="checkboxgroup" />
