<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-stack gap="200">
      <h4>Next to a 24px DtProgressCircle (size 500)</h4>
      <dt-stack
        v-for="kind in ['default', 'brand', 'ai']"
        :key="kind"
        direction="row"
        gap="300"
        align="center"
      >
        <dt-progress-circle
          :progress="progress"
          :kind="kind"
          :aria-label="`Circle, ${kind}`"
        />
        <dt-progress-bar
          :progress="progress"
          :kind="kind"
          :aria-label="`Bar, ${kind}`"
        />
        <dt-text
          kind="code"
          size="100"
          class="d-wmn-100"
        >
          {{ kind }}
        </dt-text>
      </dt-stack>
      <dt-slider
        v-model="progress"
        label="Progress"
        class="d-wmx-500"
      />
    </dt-stack>

    <dt-stack gap="200">
      <h4>With body text</h4>
      <dt-stack gap="100">
        <dt-stack
          direction="row"
          gap="200"
          align="center"
        >
          <dt-text
            id="ctx-file"
            class="d-fl-grow1"
          >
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
          aria-labelledby="ctx-file"
        />
      </dt-stack>
      <dt-stack
        direction="row"
        gap="200"
        align="center"
      >
        <dt-text>Transcribing call</dt-text>
        <dt-progress-bar
          :progress="progress"
          aria-label="Transcribing call"
        />
        <dt-text numeric>
          {{ progress }}%
        </dt-text>
      </dt-stack>
      <dt-text>
        A paragraph of body text above a bar, to judge weight against the x-height and the
        stroke of the type. The bar sits on its own line, full width of the column.
      </dt-text>
      <dt-progress-bar
        :progress="progress"
        kind="positive"
        aria-label="Syncing"
      />
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { ref } from 'vue';
import { DtProgressBar } from './';
import { DtProgressCircle } from '@/components/ProgressCircle';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtSlider } from '@/components/Slider';

const progress = ref(66);
</script>
