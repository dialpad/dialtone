<template>
  <dt-stack
    id="components-select-menu--variants-container"
    gap="100"
  >
    <!-- Default -->
    <dt-select-menu
      id="default"
      name="default"
      label="Default"
      :options="$attrs.options"
    />
    <!-- Default -->

    <!-- With Description -->
    <dt-select-menu
      id="with-description"
      name="with-description"
      label="With"
      description="Description"
      :options="$attrs.options"
    />
    <!-- With Description -->

    <!-- With Description Below -->
    <dt-select-menu
      id="with-description-below"
      name="with-description-below"
      label="With"
      description="Description"
      description-position="blockEnd"
      :options="$attrs.options"
    />
    <!-- With Description Below -->

    <!-- With Slotted Label -->
    <dt-select-menu
      id="with-slotted-label"
      name="with-slotted-label"
      :options="$attrs.options"
    >
      <template #label>
        With Slotted Label
      </template>
    </dt-select-menu>
    <!-- With Slotted Label -->

    <!-- With Slotted Description -->
    <dt-select-menu
      id="with-slotted-description"
      name="with-slotted-description"
      label="With"
      :options="$attrs.options"
    >
      <template #description>
        Slotted Description
      </template>
    </dt-select-menu>
    <!-- With Slotted Description -->

    <!-- With Slotted Options -->
    <dt-select-menu
      id="with-slotted-options"
      name="with-slotted-options"
      label="With Slotted Options"
    >
      <option
        v-for="option in $attrs.options"
        :key="`with-slotted-options-${option.value}`"
        :value="option.value"
      >
        {{ option.label }}
      </option>
    </dt-select-menu>
    <!-- With Slotted Options -->

    <!-- With Critical Message -->
    <dt-select-menu
      id="with-critical-message"
      name="with-critical-message"
      label="With Critical Message"
      :options="$attrs.options"
      :messages="[{ message: 'Critical', type: VALIDATION_MESSAGE_TYPES.CRITICAL }]"
    />
    <!-- With Critical Message -->

    <!-- With Critical Messages Hidden -->
    <dt-select-menu
      id="with-critical-messages-hidden"
      name="with-critical-messages-hidden"
      label="With Critical Messages Hidden"
      :options="$attrs.options"
      :messages="[{ message: 'Critical', type: VALIDATION_MESSAGE_TYPES.CRITICAL }]"
      :show-messages="false"
    />
    <!-- With Critical Messages Hidden -->

    <!-- With Positive Message -->
    <dt-select-menu
      id="with-positive-message"
      name="with-positive-message"
      label="With Positive Message"
      :options="$attrs.options"
      :messages="[{ message: 'Positive', type: VALIDATION_MESSAGE_TYPES.POSITIVE }]"
    />
    <!-- With Positive Message -->

    <!-- With Warning Message -->
    <dt-select-menu
      id="with-warning-message"
      name="with-warning-message"
      label="With Warning Message"
      :options="$attrs.options"
      :messages="[{ message: 'Warning', type: VALIDATION_MESSAGE_TYPES.WARNING }]"
    />
    <!-- With Warning Message -->

    <!-- Disabled -->
    <dt-select-menu
      id="disabled"
      name="disabled"
      label="Disabled"
      :options="$attrs.options"
      disabled
    />
    <!-- Disabled -->

    <!-- Extra Small -->
    <dt-select-menu
      id="extra-small"
      name="extra-small"
      label="Extra Small"
      :options="$attrs.options"
      :size="100"
    />
    <!-- Extra Small -->

    <!-- Small -->
    <dt-select-menu
      id="small"
      name="small"
      label="Small"
      :options="$attrs.options"
      :size="200"
    />
    <!-- Small -->

    <!-- Large -->
    <dt-select-menu
      id="large"
      name="large"
      label="Large"
      :options="$attrs.options"
      :size="400"
    />
    <!-- Large -->

    <!-- Extra Large -->
    <dt-select-menu
      id="extra-large"
      name="extra-large"
      label="Extra Large"
      :options="$attrs.options"
      :size="500"
    />
    <!-- Extra Large -->
  </dt-stack>
</template>

<script>
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import DtSelectMenu from './SelectMenu.vue';
import DtStack from '../Stack/Stack.vue';

export default {
  name: 'DtSelectMenuVariants',

  components: { DtSelectMenu, DtStack },

  setup () {
    return {
      VALIDATION_MESSAGE_TYPES,
    };
  },
};
</script>
