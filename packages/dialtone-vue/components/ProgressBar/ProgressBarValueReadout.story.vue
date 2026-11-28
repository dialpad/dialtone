<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      The bar doesn't draw its value. The parent owns progress and renders the readout from the same
      value, so the two always agree. One slider drives every example below.
    </dt-text>

    <dt-slider
      v-model="progress"
      label="Progress"
      class="d-wmx-500"
    />

    <dt-stack gap="200">
      <h4>Value beside the bar</h4>
      <dt-stack
        direction="row"
        gap="300"
        align="center"
      >
        <dt-progress-bar
          :progress="progress"
          aria-label="Upload progress"
          class="d-fl-grow1"
        />
        <dt-text
          numeric
          class="d-wmn-75 d-ta-end"
        >
          {{ progress }}%
        </dt-text>
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Label above, value at the end</h4>
      <dt-stack gap="100">
        <dt-stack
          direction="row"
          gap="200"
          justify="space-between"
        >
          <dt-text id="value-readout-label">
            quarterly-report.pdf
          </dt-text>
          <dt-text
            tone="tertiary"
            numeric
          >
            {{ progress }}%
          </dt-text>
        </dt-stack>
        <dt-progress-bar
          :progress="progress"
          aria-labelledby="value-readout-label"
        />
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Non-percentage readout</h4>
      <dt-stack gap="100">
        <dt-stack
          direction="row"
          gap="200"
          justify="space-between"
        >
          <dt-text id="value-readout-files-label">
            Uploading files
          </dt-text>
          <dt-text
            tone="tertiary"
            numeric
          >
            {{ filesText }}
          </dt-text>
        </dt-stack>
        <!-- aria-valuetext replaces the announced percentage with the same words as the readout -->
        <dt-progress-bar
          :progress="filesDone / FILES_TOTAL * 100"
          aria-labelledby="value-readout-files-label"
          :aria-valuetext="filesText"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { computed, ref } from 'vue';
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtSlider } from '@/components/Slider';

const FILES_TOTAL = 10;

const progress = ref(30);
const filesDone = computed(() => Math.round(progress.value / 100 * FILES_TOTAL));
const filesText = computed(() => `${filesDone.value} of ${FILES_TOTAL} files`);
</script>
