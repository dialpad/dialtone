<template>
  <dt-stack
    gap="400"
    class="d-wmx-800"
  >
    <dt-text>
      Every kind shares the default track, a 25% color-mix of border-bold into surface-primary. Check it
      stays visible on surface-secondary and inside an inverted DtModeIsland.
    </dt-text>
    <div
      v-for="surface in surfaces"
      :key="surface.label"
    >
      <h4 class="d-pb-100">
        {{ surface.label }}
      </h4>
      <component
        :is="surface.island ? DtModeIsland : 'div'"
        :mode="surface.island ? 'inverted' : undefined"
        :class="['d-p-400 d-bar-400', surface.class]"
      >
        <dt-stack gap="300">
          <dt-stack
            v-for="kind in kinds"
            :key="kind"
            direction="row"
            gap="300"
            align="center"
          >
            <dt-text
              kind="code"
              size="100"
              class="d-wmn-100"
            >
              {{ kind }}
            </dt-text>
            <dt-progress-bar
              :kind="kind"
              :progress="40"
              :aria-label="`${surface.label}, ${kind}`"
            />
            <dt-text
              v-if="kind === 'ai'"
              kind="code"
              size="100"
            >
              40%
            </dt-text>
          </dt-stack>
        </dt-stack>
      </component>
    </div>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtModeIsland } from '@/components/ModeIsland';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { PROGRESS_BAR_KINDS } from './ProgressBarConstants';

const kinds = Object.keys(PROGRESS_BAR_KINDS);
const surfaces = [
  { label: 'surface-primary', class: 'd-bgc-primary d-ba d-bc-subtle' },
  { label: 'surface-secondary', class: 'd-bgc-secondary' },
  { label: 'DtModeIsland (inverted)', island: true },
];
</script>
