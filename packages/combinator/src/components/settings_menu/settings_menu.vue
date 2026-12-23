<template>
  <dt-popover
    :dialog-class="`dtc-theme--${settings.root.theme}`"
    content-class="dtc-theme__popover"
    transition="fade"
    placement="top-end"
    initial-focus-element="dialog"
    sticky
  >
    <template #anchor="{ attrs }">
      <dt-button
        class="dtc-theme__button"
        v-bind="attrs"
      >
        <template #startIcon>
          <dt-icon-settings />
        </template>
      </dt-button>
    </template>
    <template #content>
      <div class="d-px-100">
        <section class="d-p-100">
          <dt-radio-group
            name="theme-radio-group"
            legend="Theme"
            :model-value="settings.root.theme"
            @update:model-value="e => updateSettings('root', 'theme', e)"
          >
            <dt-radio value="light">
              Light
            </dt-radio>
            <dt-radio value="dark">
              Dark
            </dt-radio>
          </dt-radio-group>
        </section>
        <section class="d-p-100">
          <dt-radio-group
            name="scheme-radio-group"
            legend="Scheme"
            :model-value="settings.code.scheme"
            @update:model-value="e => updateSettings('code', 'scheme', e)"
          >
            <dt-radio value="mono">
              Mono
            </dt-radio>
            <dt-radio value="highlight">
              Highlight
            </dt-radio>
          </dt-radio-group>
        </section>
        <section class="d-p-100">
          <dt-radio-group
            name="sidebar-radio-group"
            legend="Sidebar Position"
            :model-value="settings.root.sidebar"
            @update:model-value="e => updateSettings('root', 'sidebar', e)"
          >
            <dt-radio value="left">
              Left
            </dt-radio>
            <dt-radio value="right">
              Right
            </dt-radio>
          </dt-radio-group>
        </section>
        <section class="d-p-100">
          <dt-input
            :key="indentKey"
            type="number"
            label="Indent Spaces"
            :model-value="settings.code.indent"
            @update:model-value="updateIndent"
          />
        </section>
        <section class="d-p-100">
          <dt-checkbox
            :model-value="settings.code.verbose"
            @update:model-value="e => updateSettings('code', 'verbose', e)"
          >
            Verbose
          </dt-checkbox>
        </section>
      </div>
    </template>
  </dt-popover>
</template>

<script setup>
import { DtIconSettings } from '@dialpad/dialtone-icons/vue';

import {
  DtButton,
  DtPopover,
  DtRadioGroup,
  DtRadio,
  DtCheckbox,
  DtInput,
} from '@dialpad/dialtone-vue';
import { SETTINGS_UPDATE_EVENT } from '@/src/lib/constants';
import { ref } from 'vue';

defineProps({
  settings: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits([SETTINGS_UPDATE_EVENT]);

function updateSettings (group, setting, e) {
  emit(SETTINGS_UPDATE_EVENT, (model) => {
    model[group][setting] = e;
  });
}

const indentKey = ref(0);
function updateIndent (e) {
  const value = parseInt(e);

  if (!Number.isNaN(value) && value >= 0) {
    updateSettings('code', 'indent', value);
  } else {
    indentKey.value += 1;
  }
}
</script>

<script>
export default {
  name: 'DtcSettings',
};
</script>
