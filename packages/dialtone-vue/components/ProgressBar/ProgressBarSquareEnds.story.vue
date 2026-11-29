<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      With :rounded="false" the track, the fill and the indeterminate segment have square ends, and a
      tiny value shows as a small square. Use it where the bar runs edge to edge, like along the top of
      a card. The card clips the bar to its own corners.
    </dt-text>

    <dt-stack
      direction="row"
      gap="500"
    >
      <dt-card
        v-for="card in cards"
        :key="card.title"
        class="d-of-hidden d-w50p"
        header-class="d-p0"
      >
        <template #header>
          <dt-progress-bar
            :rounded="false"
            :progress="card.progress"
            :indeterminate="card.indeterminate"
            :aria-labelledby="card.id"
          />
        </template>
        <template #content>
          <dt-stack gap="100">
            <dt-text
              :id="card.id"
              kind="headline"
              size="200"
            >
              {{ card.title }}
            </dt-text>
            <dt-text tone="tertiary">
              {{ card.detail }}
            </dt-text>
          </dt-stack>
        </template>
      </dt-card>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Low values</h4>
      <dt-stack
        v-for="v in [1, 3, 99]"
        :key="v"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-50">{{ v }}%</span>
        <dt-progress-bar
          :rounded="false"
          :progress="v"
          size="400"
          :aria-label="`${v}% complete, square ends`"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtCard } from '@/components/Card';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

const cards = [
  { id: 'square-ends-import', title: 'Importing contacts', detail: '1,240 of 3,100', progress: 40 },
  { id: 'square-ends-sync', title: 'Syncing calendar', detail: 'Waiting for the server', indeterminate: true },
];
</script>
